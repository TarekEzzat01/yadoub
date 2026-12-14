import { ANDROID_ALLOWLIST } from './banks';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const app = require('../../../app.json');

it('Android allowlist baked into the manifest matches the code', () => {
  const plugin = app.expo.plugins.find((p: unknown) => Array.isArray(p) && String(p[0]).includes('yadoub-capture'));
  expect([...plugin[1].androidAllowlist].sort()).toEqual([...ANDROID_ALLOWLIST].sort());
});
