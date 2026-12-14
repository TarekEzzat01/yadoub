import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { openDatabaseAsync } from 'expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import { getDb, DB_NAME } from './db';
import type { Db } from './repo';

interface DataCtx {
  db: Db;
  /** Bumps after every write so screens re-read. */
  version: number;
  mutate: <T>(fn: (db: Db) => T) => T;
  refresh: () => void;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  // Web: the SQLite wasm worker must finish loading before sync calls work.
  const [ready, setReady] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (ready) return;
    openDatabaseAsync(DB_NAME).then(() => setReady(true));
  }, [ready]);
  if (!ready) return <>{fallback ?? null}</>;
  return <DataProviderInner fallback={fallback}>{children}</DataProviderInner>;
}

function DataProviderInner({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const db = getDb();
  const { success, error } = useMigrations(db as any, migrations);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const mutate = useCallback(<T,>(fn: (db: Db) => T) => {
    const r = fn(db);
    setVersion((v) => v + 1);
    return r;
  }, [db]);
  const value = useMemo(() => ({ db, version, mutate, refresh }), [db, version, mutate, refresh]);
  if (error) throw error;
  if (!success) return <>{fallback ?? null}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData outside DataProvider');
  return c;
}

/** Re-runs `read` whenever data changes. */
export function useQuery<T>(read: (db: Db) => T, deps: unknown[] = []): T {
  const { db, version } = useData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(db), [db, version, ...deps]);
}
