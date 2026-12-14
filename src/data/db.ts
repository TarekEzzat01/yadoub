import { openDatabaseSync } from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as schema from './schema';
import type { Db } from './repo';

export const DB_NAME = 'yadoub.db';

let instance: Db | null = null;

/** Native: nothing to load. (Web has its own implementation in db.web.ts.) */
export async function initDb(): Promise<void> {}

export function getDb(): Db {
  if (instance) return instance;
  const sqlite = openDatabaseSync(DB_NAME, { enableChangeListener: true });
  sqlite.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  instance = drizzle(sqlite, { schema }) as unknown as Db;
  return instance;
}
