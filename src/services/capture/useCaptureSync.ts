import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { Capture } from './index';
import { useData } from '../../data/store';
import { ingestMessage, runFollowUps } from '../../data/ingest';
import * as R from '../../data/repo';
import { BANKS } from '../../core/parser/banks';
import { formatAmount } from '../../core/money';
import { showToast } from '../../components/CaptureToast';
import { backend, backendClassifier } from '../backend';
import { merchantLabel } from '../../components/TxRow';
import { tr } from '../../i18n';
import type { BankCode } from '../../core/types';
import { track } from '../analytics';

/**
 * Drains the native capture queue on launch and every time the app comes to the foreground,
 * feeds each message through the pipeline, and shows a banner for the newest one.
 */
export function useCaptureSync(isEntitled: () => boolean) {
  const { db, refresh } = useData();
  const busy = useRef(false);

  useEffect(() => {
    const sync = async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        // Android listener only accepts the banks the user picked (+ Tabby/Tamara apps).
        const picked = JSON.parse(R.getSetting(db, R.SettingKeys.banks) ?? '[]') as BankCode[];
        const pkgs = [...new Set([...picked, 'tabby', 'tamara'] as BankCode[])].flatMap((b) => BANKS[b]?.androidPackages ?? []);
        await Capture.setAllowlist(pkgs);

        // Journey 8: refresh the SAR rates once a day (before ingesting, so new transfers get today's rate).
        const fx = R.getFxCache(db);
        const today = new Date().toISOString().slice(0, 10);
        if (backend.configured && fx?.date !== today) {
          const fresh = await backend.fetchFx().catch(() => null);
          if (fresh) R.setFxCache(db, fresh);
        }
        // Before setup is finished the onboarding "try it" screen owns the queue.
        if (R.getSetting(db, R.SettingKeys.onboarded) !== '1') return;
        const resetAt = R.getSetting(db, R.SettingKeys.captureResetAt);
        const queued = (await Capture.drain()).filter((q) => !resetAt || q.receivedAt >= resetAt);
        let last: string | null = null;
        let count = 0;
        for (const q of queued) {
          const r = await ingestMessage(db, { source: q.source, sender: q.sender ?? q.title, pkg: q.pkg, body: q.body, receivedAt: new Date(q.receivedAt) }, { llmAllowed: isEntitled() && R.aiAllowed(db), llm: backendClassifier });
          if (r.status === 'recorded') {
            if (r.bnpl === 'matched' || r.bnpl === 'early_payoff') track('installment_auto_matched', { provider: (R.getTransaction(db, r.transactionId)?.merchantKey === 'tamara' ? 'tamara' : 'tabby') });
            if (R.getSetting(db, R.SettingKeys.firstAutoTracked) !== '1') {
              R.setSetting(db, R.SettingKeys.firstAutoTracked, '1');
              track('first_auto_txn');
            }
            count++;
            last = r.transactionId;
          }
        }
        runFollowUps(db);
        refresh();
        if (last) {
          const tx = R.getTransaction(db, last)!;
          showToast({
            title: count > 1 ? tr({ ar: `سُجّلت ${count} عمليات تلقائيًا`, en: `${count} transactions logged` }) : tr({ ar: `سُجّلت تلقائيًا · ${merchantLabel(tx)}`, en: `Logged · ${merchantLabel(tx)}` }),
            subtitle: count > 1 ? undefined : `${tx.direction === 'out' ? '-' : '+'}${formatAmount(tx.amountSarH)}`,
          });
        }
        if ((await Capture.consumePendingAction()) === 'add') router.push('/add');
      } finally {
        busy.current = false;
      }
    };
    sync();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    return () => sub.remove();
  }, [db, refresh, isEntitled]);
}
