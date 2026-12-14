import { sanitizeForLLM, looksSensitive } from './sanitize';
import { FIXTURES } from './parser/__fixtures__/messages';

// All inputs are FICTIONAL.
describe('sanitizeForLLM', () => {
  it('removes masked card numbers including last 4', () => {
    const out = sanitizeForLLM('Purchase SAR 45.00 at STARBUCKS with card **3344 on 14/12/26');
    expect(out).not.toContain('3344');
    expect(out).toContain('STARBUCKS');
    expect(out).toContain('45.00');
  });

  it('removes "بطاقة: 4821;مدى" style numbers', () => {
    const out = sanitizeForLLM('شراء\nبطاقة: 4821;مدى\nمبلغ: SAR 62.50\nلدى: PANDA');
    expect(out).not.toContain('4821');
    expect(out).toContain('62.50');
  });

  it('removes "ending 2299" and "المنتهية ب 3344"', () => {
    expect(sanitizeForLLM('card ending 2299')).not.toContain('2299');
    expect(sanitizeForLLM('من بطاقة مدى المنتهية ب 3344 لدى X')).not.toContain('3344');
  });

  it('removes balances and available limits (ar + en)', () => {
    const a = sanitizeForLLM('Amount: SAR 10.00\nBalance: SAR 2,082.00');
    expect(a).not.toContain('2,082');
    const b = sanitizeForLLM('الرصيد المتاح: 4,512.70 ريال');
    expect(b).not.toContain('4,512');
    const c = sanitizeForLLM('Available Limit: SAR 7,880.00');
    expect(c).not.toContain('7,880');
    const d = sanitizeForLLM('Avl Bal SAR 2,914.00');
    expect(d).not.toContain('2,914');
  });

  it('keeps the transaction amount when a balance is present', () => {
    const out = sanitizeForLLM('مبلغ: 27.00 ر.س\nالرصيد: 2,055.00 ر.س');
    expect(out).toContain('27.00');
    expect(out).not.toContain('2,055');
  });

  it('removes IBANs', () => {
    expect(sanitizeForLLM('to SA03 8000 0000 6080 1016 7519')).not.toMatch(/8000|7519/);
    expect(sanitizeForLLM('IBAN SA0380000000608010167519')).not.toContain('0380000000608010167519');
  });

  it('removes full card and account numbers', () => {
    expect(sanitizeForLLM('account 123456789012 debited')).not.toContain('123456789012');
  });

  it('removes Saudi and Egyptian phone numbers', () => {
    const out = sanitizeForLLM('transfer to +966 55 123 4567 and 0551234567 and +20 100 123 4567 and 01001234567');
    expect(out).not.toMatch(/123 ?4567|1234567/);
  });

  it('removes person names after transfer labels', () => {
    const a = sanitizeForLLM('حوالة محلية صادرة\nمبلغ: SAR 500\nإلى: محمد أحمد');
    expect(a).not.toContain('محمد');
    const b = sanitizeForLLM('Incoming Transfer\nAmount: SAR 250.00\nFrom: KHALID SALEH');
    expect(b).not.toContain('KHALID');
    const c = sanitizeForLLM('International Transfer\nTo: MONA ALI, Egypt');
    expect(c).not.toContain('MONA');
  });

  it('keeps TABBY/TAMARA as merchants', () => {
    expect(sanitizeForLLM('شراء إنترنت\nمن: TABBY\nمبلغ: SAR 100.25')).toContain('TABBY');
  });

  it('removes emails', () => {
    expect(sanitizeForLLM('receipt sent to someone@example.com')).not.toContain('someone@');
  });

  it('leaves nothing sensitive across every fixture', () => {
    for (const f of FIXTURES) {
      const out = sanitizeForLLM(f.body);
      expect({ name: f.name, sensitive: looksSensitive(out) }).toEqual({ name: f.name, sensitive: false });
      // No 4+ digit run that looks like a card/account fragment (amounts have separators/decimals or are short)
      const digitRuns = out.match(/(?<![\d.,])\d{4}(?![\d.,:])/g) ?? [];
      const years = digitRuns.filter((d) => /^20\d\d$/.test(d));
      expect({ name: f.name, runs: digitRuns.length - years.length }).toEqual({ name: f.name, runs: 0 });
    }
  });
});
