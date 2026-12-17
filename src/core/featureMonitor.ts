/**
 * Feature-tagged error reporting, usable from core/data code without importing Sentry
 * (keeps Jest and the web preview free of native modules). The monitoring service plugs in
 * the real reporter at boot; until then everything is a no-op.
 *
 * Tags carry IDs only: feature (e.g. CAP3, D3, E3), journey, bank code. Never amounts,
 * merchants, message text, card digits or names (brief rule 4).
 */
export type FeatureId = 'CAP1' | 'CAP2' | 'CAP3' | 'D3' | 'E3' | 'BL1' | 'B6b' | (string & {});

export interface FeatureTags {
  feature: FeatureId;
  journey?: string;
  bank?: string;
}

export interface FeatureReporter {
  error(e: unknown, tags: FeatureTags): void;
  /** A message we could not read. Counted per bank so a sudden spike means a bank changed its format. */
  parseFailure(tags: FeatureTags & { reason: string }): void;
}

const noop: FeatureReporter = { error() {}, parseFailure() {} };
let reporter: FeatureReporter = noop;

export function setFeatureReporter(r: FeatureReporter | null) {
  reporter = r ?? noop;
}

export function reportFeatureError(e: unknown, tags: FeatureTags) {
  try {
    reporter.error(e, tags);
  } catch {
    // Monitoring must never break the app.
  }
}

export function reportParseFailure(tags: FeatureTags & { reason: string }) {
  try {
    reporter.parseFailure(tags);
  } catch {
    // ignore
  }
}

/** Runs fn; on throw, reports with the feature tag and rethrows. */
export function withFeature<T>(tags: FeatureTags, fn: () => T): T {
  try {
    const out = fn();
    if (out instanceof Promise) return out.catch((e) => { reportFeatureError(e, tags); throw e; }) as T;
    return out;
  } catch (e) {
    reportFeatureError(e, tags);
    throw e;
  }
}
