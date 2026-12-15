import { makeTestDb } from './__tests__/testDb';
import { ingestMessage } from './ingest';
import * as R from './repo';
import { merchantKey, merchantIdentity } from '../core/categorize';
import { parseMessage } from '../core/parser';
import { merchants, merchantAliases } from './schema';

// All messages are FICTIONAL.
const NOW = new Date('2026-12-14T12:00:00Z');
const at = (min: number) => new Date(NOW.getTime() + min * 60_000);
const msg = (body: string, t = NOW) => ({ source: 'ios_shortcut' as const, sender: 'SNB-AlAhli', body, receivedAt: t });

describe('merchant normalization (D-023)', () => {
  it('different spellings → one canonical id', () => {
    expect(merchantKey('HALF MILLION 23')).toBe('halfmillion');
    expect(merchantKey('HALFMILLION')).toBe('halfmillion');
    expect(merchantKey('هاف مليون')).toBe('halfmillion');
    // Unknown merchant: same id with/without spaces and branch number
    expect(merchantKey('CAFE ZED 7')).toBe(merchantKey('CAFEZED'));
  });

  it('branch number / city kept separately', () => {
    expect(merchantIdentity('HALF MILLION 23')?.branch).toBe('23');
    const p = parseMessage({ body: 'Purchase\nAmount: SAR 18.00\nAt: HALFMILLION RIYADH\nCard: **1234 mada', sender: 'SNB-AlAhli', receivedAt: NOW });
    expect(p.status).toBe('parsed');
    if (p.status === 'parsed') {
      expect(p.tx.merchantRaw).toBe('HALFMILLION');
      expect(p.tx.merchantBranch).toBe('RIYADH');
      expect(p.tx.network).toBe('mada');
    }
  });

  it('seed is idempotent and holds the dictionary', () => {
    const db = makeTestDb();
    R.seedMerchants(db, NOW);
    R.seedMerchants(db, NOW);
    const all = db.select().from(merchants).all();
    expect(all.find((m) => m.canonicalId === 'halfmillion')).toMatchObject({ nameAr: 'هاف مليون', source: 'seed' });
    expect(db.select().from(merchantAliases).all().length).toBeGreaterThan(all.length);
  });

  it('three spellings in real messages → counted as one merchant, with branch and card', async () => {
    const db = makeTestDb();
    R.seedMerchants(db, NOW);
    await ingestMessage(db, msg('Purchase\nAmount: SAR 18.00\nAt: HALF MILLION 23\nCard: **1234 mada', at(0)), { llmAllowed: false, now: NOW });
    await ingestMessage(db, msg('Purchase\nAmount: SAR 21.00\nAt: HALFMILLION RIYADH\nCard: **1234', at(60)), { llmAllowed: false, now: NOW });
    await ingestMessage(db, msg('شراء\nمبلغ: 16.00 ريال\nلدى: هاف مليون\nبطاقة: **1234', at(120)), { llmAllowed: false, now: NOW });
    expect(R.merchantSpend(db, 'halfmillion')).toEqual({ count: 3, totalSarH: 5500 });
    const txs = R.listTransactions(db);
    expect(new Set(txs.map((t) => t.accountId)).size).toBe(1);
    expect(txs.map((t) => t.merchantBranch).sort()).toEqual(['23', 'RIYADH', null].sort());
    expect(R.listAccounts(db)[0]).toMatchObject({ last4: '1234', network: 'mada' });
  });

  it('unknown merchant is learned once and reused', async () => {
    const db = makeTestDb();
    await ingestMessage(db, msg('Purchase\nAmount: SAR 9.00\nAt: CAFE ZED 7\nCard: **1234', at(0)), { llmAllowed: false, now: NOW });
    await ingestMessage(db, msg('Purchase\nAmount: SAR 11.00\nAt: CAFEZED\nCard: **1234', at(30)), { llmAllowed: false, now: NOW });
    const learned = db.select().from(merchants).all().filter((m) => m.source === 'learned');
    expect(learned).toHaveLength(1);
    expect(R.merchantSpend(db, learned[0].canonicalId).count).toBe(2);
  });
});

describe('offers consent (D-023)', () => {
  it('is off by default and records version + date', () => {
    const db = makeTestDb();
    expect(R.offersAllowed(db)).toBe(false);
    const c = R.setConsent(db, 'offers', true, NOW);
    expect(c).toEqual({ granted: true, version: R.CONSENT_VERSIONS.offers, at: NOW.toISOString() });
    expect(R.offersAllowed(db)).toBe(true);
    R.setConsent(db, 'offers', false, NOW);
    expect(R.offersAllowed(db)).toBe(false);
  });

  it('privacy consent is stored separately and does not grant offers', () => {
    const db = makeTestDb();
    R.setConsent(db, 'privacy', true, NOW);
    expect(R.getConsent(db, 'privacy')?.granted).toBe(true);
    expect(R.offersAllowed(db)).toBe(false);
  });

  it('wipe removes consents and learned merchants', async () => {
    const db = makeTestDb();
    R.setConsent(db, 'offers', true, NOW);
    await ingestMessage(db, msg('Purchase\nAmount: SAR 9.00\nAt: CAFE ZED\nCard: **1234'), { llmAllowed: false, now: NOW });
    R.wipeAll(db);
    expect(R.getConsent(db, 'offers')).toBeNull();
    expect(db.select().from(merchants).all()).toHaveLength(0);
  });
});
