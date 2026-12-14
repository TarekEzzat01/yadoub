/**
 * Web build (preview / demo only): in-memory SQLite via sql.js with the wasm inlined,
 * so the preview runs anywhere without COOP/COEP headers. Same schema and migrations as native.
 * Nothing is persisted on web — it's a demo surface, not a product surface.
 */
import { drizzle } from 'drizzle-orm/sql-js';
import * as schema from './schema';
import type { Db } from './repo';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');

export const DB_NAME = 'yadoub.db';

let instance: Db | null = null;
let loading: Promise<void> | null = null;

export function initDb(): Promise<void> {
  if (instance) return Promise.resolve();
  loading ??= (async () => {
    const SQL = await initSqlJs();
    const sqlite = new SQL.Database();
    sqlite.run('PRAGMA foreign_keys = ON;');
    instance = drizzle(sqlite, { schema }) as unknown as Db;
  })();
  return loading;
}

export function getDb(): Db {
  if (!instance) throw new Error('initDb() first');
  return instance;
}
