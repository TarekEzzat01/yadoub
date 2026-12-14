import { makeTestDb } from './__tests__/testDb';
import { seedDemo } from './seed';
import { exportData, importData } from './backupData';
import * as R from './repo';
import * as s from './schema';

describe('backup export/import', () => {
  it('round-trips everything except raw messages', async () => {
    const a = makeTestDb();
    await seedDemo(a, new Date(2026, 11, 14, 19));
    const json = exportData(a);
    expect(json).not.toMatch(/شراء عبر نقاط البيع|Credit Card Purchase/); // raw SMS text is not in the backup
    const b = makeTestDb();
    importData(b, json);
    expect(R.listTransactions(b, { limit: 1000 }).length).toBe(R.listTransactions(a, { limit: 1000 }).length);
    expect(R.loadPlans(b)).toEqual(R.loadPlans(a));
    expect(R.getSetting(b, R.SettingKeys.salaryDay)).toBe('27');
    expect(b.select().from(s.rawMessages).all()).toHaveLength(0);
  });
  it('rejects unknown versions', () => {
    expect(() => importData(makeTestDb(), '{"v":2}')).toThrow();
  });
});
