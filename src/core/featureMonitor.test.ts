import { reportFeatureError, reportParseFailure, setFeatureReporter, withFeature } from './featureMonitor';
import { scrubEvent, scrubTransaction } from './telemetry';

describe('featureMonitor', () => {
  afterEach(() => setFeatureReporter(null));

  it('is a no-op without a reporter', () => {
    expect(() => reportFeatureError(new Error('x'), { feature: 'D3' })).not.toThrow();
  });

  it('tags thrown errors with the feature and rethrows', () => {
    const seen: string[] = [];
    setFeatureReporter({ error: (_e, t) => seen.push(t.feature), parseFailure: () => {} });
    expect(() => withFeature({ feature: 'CAP3' }, () => { throw new Error('boom'); })).toThrow('boom');
    expect(seen).toEqual(['CAP3']);
  });

  it('tags rejected promises', async () => {
    const seen: string[] = [];
    setFeatureReporter({ error: (_e, t) => seen.push(t.feature), parseFailure: () => {} });
    await expect(withFeature({ feature: 'E3' }, async () => { throw new Error('x'); })).rejects.toThrow();
    expect(seen).toEqual(['E3']);
  });

  it('never lets a broken reporter break the app', () => {
    setFeatureReporter({ error: () => { throw new Error('sdk'); }, parseFailure: () => { throw new Error('sdk'); } });
    expect(() => reportFeatureError(new Error('x'), { feature: 'D3' })).not.toThrow();
    expect(() => reportParseFailure({ feature: 'CAP3', reason: 'unknown_kind' })).not.toThrow();
  });
});

describe('Sentry tag and transaction scrubbing', () => {
  it('keeps ID tags, drops user-made values in our tags', () => {
    const e = scrubEvent({ tags: { feature: 'D3', bank: 'alrajhi', journey: 'مشتريات 120 ريال', os: 'iOS 18' } });
    expect(e.tags).toEqual({ feature: 'D3', bank: 'alrajhi', os: 'iOS #' });
  });

  it('strips query strings and span data from transactions', () => {
    const t = scrubTransaction({
      transaction: '/tx/123?merchant=JARIR',
      spans: [{ op: 'http.client', description: 'GET https://x.supabase.co/functions/v1/fx?amount=500', data: { body: 'secret' } }],
    });
    expect(t.transaction).toBe('/tx/#');
    expect(t.spans?.[0].description).not.toMatch(/amount|500/);
    expect(t.spans?.[0].data).toBeUndefined();
  });
});
