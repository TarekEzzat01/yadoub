import { scrubProps, scrubText, scrubEvent, scrubBreadcrumb, otherShareBucket } from './telemetry';

// All values are FICTIONAL.
describe('analytics props: events only', () => {
  it('drops amounts, merchants and free text', () => {
    expect(scrubProps({ amount: 6250, merchant: 'PANDA', note: 'بنده', provider: 'tabby', ok: true, count: 4, body: 'Purchase SAR 62.50' })).toEqual({ provider: 'tabby', ok: true, count: 4 });
  });
  it('drops big numbers even under an allowed key', () => {
    expect(scrubProps({ count: 6250 })).toEqual({});
  });
  it('drops enum-looking strings that hide numbers', () => {
    expect(scrubProps({ type: 'card_4821_1234' })).toEqual({});
  });
  it('other share bucket', () => {
    expect([0.02, 0.07, 0.15, 0.4].map(otherShareBucket)).toEqual(['lt5', '5to10', '10to20', 'gt20']);
  });
});

describe('sentry scrub', () => {
  const sms = 'شراء بمبلغ 62.50 ريال لدى PANDA بطاقة **4821 الرصيد 3,910.00';
  it('removes amounts, card digits, Arabic text and caps merchants', () => {
    const out = scrubText(`Parse failed for "${sms}"`);
    expect(out).not.toMatch(/62|4821|3,910|PANDA|بنده|شراء/);
    const out2 = scrubText(`Cannot map ${sms}`);
    expect(out2).not.toMatch(/62|4821|3,910|PANDA|شراء/);
  });
  it('removes IBAN, phone, email, OTP', () => {
    const out = scrubText('ibn SA03 8000 0000 6080 1016 7519 phone 0551234567 mail a.b@x.com otp 482913');
    expect(out).not.toMatch(/8000|0551234567|a\.b@x\.com|482913/);
  });
  it('keeps the shape of ordinary errors readable', () => {
    expect(scrubText("TypeError: Cannot read property 'id' of undefined")).toBe('TypeError: Cannot read property [text] of undefined');
  });
  it('event: drops extra/request/user, scrubs exception + message, keeps device context', () => {
    const e = scrubEvent({
      message: 'boom 62.50',
      exception: { values: [{ type: 'Error', value: 'bad PANDA 4821' }] },
      extra: { body: sms },
      request: { data: sms },
      user: { id: 'u1' },
      contexts: { os: { name: 'iOS' }, state: { tx: sms } },
      breadcrumbs: [
        { category: 'console', message: sms },
        { category: 'navigation', message: '/transaction/t_1', data: { from: '/', to: '/transaction/t_1' } },
      ],
    });
    expect(JSON.stringify(e)).not.toMatch(/62|4821|PANDA|شراء/);
    expect(e.extra).toBeUndefined();
    expect(e.user).toBeUndefined();
    expect(e.contexts).toEqual({ os: { name: 'iOS' }, device: undefined, app: undefined, runtime: undefined });
    expect(e.breadcrumbs).toHaveLength(1);
    expect(e.exception!.values![0].type).toBe('Error');
  });
  it('console breadcrumbs are dropped', () => {
    expect(scrubBreadcrumb({ category: 'console', message: 'x' })).toBeNull();
  });
});
