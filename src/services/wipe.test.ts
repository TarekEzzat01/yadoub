import { makeTestDb } from '../data/__tests__/testDb';
import * as R from '../data/repo';
import { ingestMessage } from '../data/ingest';

const mockCancelAll = jest.fn(async () => {});
jest.mock('expo-notifications', () => ({ cancelAllScheduledNotificationsAsync: () => mockCancelAll() }));
const mockDel = jest.fn(async () => {});
jest.mock('./backend', () => ({ backend: { configured: true, currentUserId: async () => 'u1', deleteAccount: () => mockDel(), signOut: async () => {} } }));
const mockDrain = jest.fn(async () => [{ body: 'x' }]);
jest.mock('./capture', () => ({ Capture: { drain: () => mockDrain() } }));
jest.mock('./analytics', () => ({ track: () => {}, resetAnalytics: () => {} }));
jest.mock('expo-secure-store', () => ({ deleteItemAsync: async () => {} }));

import { deleteEverything, retryPendingServerDelete } from './wipe';

// All messages are FICTIONAL.
const NOW = new Date('2026-12-15T12:00:00Z');

describe('delete everything (journey 12)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('wipes local data, server, App Group queue and scheduled notifications (AC12.1–12.3)', async () => {
    const db = makeTestDb();
    await ingestMessage(db, { source: 'ios_shortcut', sender: 'SNB', body: 'Purchase\nAmount: SAR 38.00\nAt: KUDU\nCard: **1234', receivedAt: NOW }, { llmAllowed: false, now: NOW });
    R.setSetting(db, R.SettingKeys.onboarded, '1');
    const r = await deleteEverything(db, NOW);
    expect(r).toEqual({ local: true, server: 'deleted' });
    expect(R.listTransactions(db)).toHaveLength(0);
    expect(R.getSetting(db, R.SettingKeys.onboarded)).toBeNull(); // starts from journey 1
    expect(mockDrain).toHaveBeenCalled();
    expect(mockCancelAll).toHaveBeenCalled();
    expect(R.getSetting(db, R.SettingKeys.captureResetAt)).toBe(NOW.toISOString()); // AC12.5
  });

  it('offline: local goes now, server is retried on next launch', async () => {
    const db = makeTestDb();
    mockDel.mockRejectedValueOnce(new Error('offline'));
    expect((await deleteEverything(db, NOW)).server).toBe('pending');
    expect(R.getSetting(db, R.SettingKeys.pendingServerDelete)).toBe('1');
    await retryPendingServerDelete(db);
    expect(R.getSetting(db, R.SettingKeys.pendingServerDelete)).toBe('0');
  });
});
