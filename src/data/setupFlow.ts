import * as R from './repo';
import { seedDemo } from './seed';
import type { Db } from './repo';

/**
 * UX 1.3 setup order: welcome → subscription → example home + gate → setup sheet (banks + AI,
 * connect, payday, notifications, try) → real empty home.
 */
export type SetupStage = 'example' | 'setup' | 'done' | null;

export function setupStage(db: Db): SetupStage {
  return (R.getSetting(db, R.SettingKeys.setupStage) as SetupStage) ?? null;
}

/** Fictional example data through the real pipeline, shown behind the gate. */
export async function startExampleHome(db: Db) {
  if (setupStage(db) === 'setup' || R.getSetting(db, R.SettingKeys.onboarded) === '1') return;
  await seedDemo(db);
  R.setSetting(db, R.SettingKeys.onboarded, '0'); // seedDemo marks onboarded for the web preview
  R.setSetting(db, R.SettingKeys.setupStage, 'example');
}

/** «ابدأ الإعداد»: every example number goes, then the setup sheet. */
export function beginSetup(db: Db) {
  R.clearExampleData(db);
  R.setSetting(db, R.SettingKeys.setupStage, 'setup');
}

/** App Review code: keep the example data as a working demo account. */
export function enterReviewMode(db: Db) {
  R.setSetting(db, R.SettingKeys.reviewMode, '1');
  R.setSetting(db, R.SettingKeys.onboarded, '1');
  R.setSetting(db, R.SettingKeys.setupStage, 'done');
}
