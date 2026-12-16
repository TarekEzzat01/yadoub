import { makeTestDb } from './__tests__/testDb';
import { ingestMessage } from './ingest';
import * as R from './repo';
import { externalTransfersModel, insightsModel } from './selectors';
import { detectCountry, foreignAmount, rateFor } from '../core/remittance';
import { parseMessage } from '../core/parser';

// All messages are FICTIONAL.
const NOW = new Date('2026-12-16T12:00:00');
const opts = { llmAllowed: false, now: NOW };
const msg = (body: string, t = NOW) => ({ source: 'ios_shortcut' as const, sender: 'AlRajhiBank', body, receivedAt: t });

describe('journey 8: external transfers (any country)', () => {
  it('detects country by name, currency or non-Saudi IBAN', () => {
    expect(detectCountry('حوالة إلى أحمد - مصر')?.code).toBe('EG');
    expect(detectCountry('transfer 500 PKR')?.code).toBe('PK');
    expect(detectCountry('IBAN: JO94 CBJO 0010 0000 0000 0131 0003 02')?.code).toBe('JO');
    expect(detectCountry('IBAN: SA03 8000 0000 6080 1016 7519')).toBeNull();
  });

  it('AC8.1: an outgoing transfer to a foreign IBAN is classified as external, with fees apart', () => {
    const p = parseMessage({ body: 'تحويل صادر\nمبلغ: SAR 1,500.00\nإلى: IBAN PK36SCBL0000001123456702\nرسوم: SAR 15.00', sender: 'AlRajhiBank', receivedAt: NOW });
    expect(p.status).toBe('parsed');
    if (p.status === 'parsed') expect(p.tx).toMatchObject({ kind: 'remittance', remittanceCountry: 'PK', feeH: 1500 });
  });

  it('AC8.4: received amount = SAR × saved rate; a later rate update does not change it', async () => {
    const db = makeTestDb();
    R.setFxCache(db, { date: '2026-12-16', rates: { EGP: 13.2 } });
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 2,000.00\nإلى: أحمد م - مصر'), opts);
    R.setFxCache(db, { date: '2026-12-17', rates: { EGP: 14 } });
    const m = externalTransfersModel(db, NOW);
    expect(m.visible).toBe(true);
    expect(m.monthH).toBe(200000);
    expect(m.recent[0]).toMatchObject({ country: 'EG', currency: 'EGP', rate: 13.2, rateDate: '2026-12-16', foreignMinor: 2640000 });
  });

  it('AC8.6: no rate at all → "—" (null), no crash; stale cache → last rate with its date', () => {
    expect(foreignAmount(200000, null)).toBeNull();
    expect(rateFor(null, 'EGP')).toBeNull();
    expect(rateFor({ date: '2026-12-10', rates: { EGP: 13 } }, 'EGP')).toEqual({ rate: 13, date: '2026-12-10' });
  });

  it('AC8.2: reduces "left" via spending kinds but stays out of the spending analysis', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 2,000.00\nإلى: أحمد م - مصر'), opts);
    const ins = insightsModel(db, NOW);
    expect(ins.cats.find((c) => c.category === 'external_transfer')).toBeUndefined();
  });

  it('AC8.3: section hidden before the first transfer; first transfer asks once to track', async () => {
    const db = makeTestDb();
    expect(externalTransfersModel(db, NOW).visible).toBe(false);
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 300.00\nإلى: محمد - الهند'), opts);
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 400.00\nإلى: محمد - الهند', new Date('2026-12-16T15:00:00')), opts);
    expect(R.listOpenCards(db).filter((c) => c.type === 'remittance_track')).toHaveLength(1);
  });

  it('AC8.5: "no" → transfers recorded as ordinary transfers, and the question never returns', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 300.00\nإلى: محمد - الهند'), opts);
    const card = R.listOpenCards(db).find((c) => c.type === 'remittance_track')!;
    R.setRemittanceTracking(db, false);
    R.closeReviewCard(db, card.id);
    await ingestMessage(db, msg('حوالة دولية صادرة\nمبلغ: SAR 500.00\nإلى: محمد - الهند', new Date('2026-12-16T18:00:00')), opts);
    expect(R.listTransactions(db).every((t) => t.category === 'transfers')).toBe(true);
    expect(R.listOpenCards(db).filter((c) => c.type === 'remittance_track')).toHaveLength(0);
  });
});
