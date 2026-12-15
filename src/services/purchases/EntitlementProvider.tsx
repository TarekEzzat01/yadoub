import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { EntitlementState } from '../../core/entitlement';
import { backend } from '../backend';
import { purchases as defaultClient, type PurchasesClient, type Plan, type PurchaseResult } from './index';

interface Ctx {
  state: EntitlementState;
  /** Live reference for non-React code (capture sync). */
  isActiveNow: () => boolean;
  loadPlans: () => Promise<Plan[]>;
  purchase: (planId: string) => Promise<PurchaseResult>;
  restore: () => Promise<EntitlementState>;
  manage: () => Promise<void>;
  client: PurchasesClient;
}

const EntCtx = createContext<Ctx | null>(null);

export function EntitlementProvider({ children, client = defaultClient }: { children: ReactNode; client?: PurchasesClient }) {
  const [state, setState] = useState<EntitlementState>({ status: 'unknown' });
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    let alive = true;
    const pull = () => client.getState().then((s) => alive && setState(s)).catch(() => {});
    (async () => {
      // Anonymous server session first so RevenueCat's app user id matches the server's user id.
      const uid = backend.configured ? await backend.ensureSession().catch(() => null) : null;
      await client.init(uid).catch(() => {});
      await pull();
    })();
    const off = client.onChange((s) => alive && setState(s));
    // Re-check when coming back from the store's subscription page or after a long background.
    const sub = AppState.addEventListener('change', (st) => st === 'active' && pull());
    return () => {
      alive = false;
      off();
      sub.remove();
    };
  }, [client]);

  const purchase = useCallback(async (id: string) => {
    const r = await client.purchase(id);
    if (r.ok) setState(await client.getState());
    return r;
  }, [client]);
  const restore = useCallback(async () => {
    const s = await client.restore();
    setState(s);
    return s;
  }, [client]);

  const value = useMemo<Ctx>(
    () => ({
      state,
      isActiveNow: () => ref.current.status === 'active',
      loadPlans: () => client.getPlans(),
      purchase,
      restore,
      manage: () => client.manage(),
      client,
    }),
    [state, client, purchase, restore],
  );
  return <EntCtx.Provider value={value}>{children}</EntCtx.Provider>;
}

export function useEntitlement() {
  const c = useContext(EntCtx);
  if (!c) throw new Error('useEntitlement outside EntitlementProvider');
  return c;
}
