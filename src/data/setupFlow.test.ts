import { makeTestDb } from './__tests__/testDb';
import * as R from './repo';
import { beginSetup, enterReviewMode, setupStage, startExampleHome } from './setupFlow';

const NOW = new Date('2026-12-16T12:00:00');

describe('UX 1.3 setup order', () => {
  it('example home has data; starting setup removes every example number but keeps consents', async () => {
    const db = makeTestDb();
    R.setConsent(db, 'ai', false, NOW);
    R.setSetting(db, R.SettingKeys.lang, 'ar');
    await startExampleHome(db, );
    expect(setupStage(db)).toBe('example');
    expect(R.listTransactions(db).length).toBeGreaterThan(5);
    expect(R.getSetting(db, R.SettingKeys.onboarded)).toBe('0');
    beginSetup(db);
    expect(setupStage(db)).toBe('setup');
    expect(R.listTransactions(db)).toHaveLength(0);
    expect(R.loadPlans(db)).toHaveLength(0);
    expect(R.listAccounts(db)).toHaveLength(0);
    expect(R.getSetting(db, R.SettingKeys.salaryH)).toBeNull();
    expect(R.getSetting(db, R.SettingKeys.banks)).toBeNull();
    expect(R.getConsent(db, 'ai')?.granted).toBe(false);
    expect(R.getSetting(db, R.SettingKeys.lang)).toBe('ar');
  });

  it('review code keeps the example as a working demo', async () => {
    const db = makeTestDb();
    await startExampleHome(db);
    enterReviewMode(db);
    expect(R.getSetting(db, R.SettingKeys.onboarded)).toBe('1');
    expect(R.getSetting(db, R.SettingKeys.reviewMode)).toBe('1');
    expect(R.listTransactions(db).length).toBeGreaterThan(5);
  });

  it('an unfinished setup is not refilled with example data', async () => {
    const db = makeTestDb();
    await startExampleHome(db);
    beginSetup(db);
    await startExampleHome(db);
    expect(R.listTransactions(db)).toHaveLength(0);
  });
});
