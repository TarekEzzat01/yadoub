import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import { getDb, initDb } from './db';
import { seedMerchants, type Db } from './repo';

interface DataCtx {
  db: Db;
  /** Bumps after every write so screens re-read. */
  version: number;
  mutate: <T>(fn: (db: Db) => T) => T;
  refresh: () => void;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    initDb().then(() => setReady(true));
  }, []);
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
  const [seeded, setSeeded] = useState(false);
  useEffect(() => {
    if (!success) return;
    seedMerchants(db, new Date()); // idempotent; picks up new dictionary entries after an update
    setSeeded(true);
  }, [success, db]);
  if (error) throw error;
  if (!success || !seeded) return <>{fallback ?? null}</>;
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
