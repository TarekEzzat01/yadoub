import * as s from './schema';
import type { Db } from './repo';

/** Everything in a backup. raw_messages are excluded: raw bank text never leaves the phone, even encrypted. */
export function exportData(db: Db): string {
  return JSON.stringify({
    v: 1,
    accounts: db.select().from(s.accounts).all(),
    transactions: db.select().from(s.transactions).all().map((t) => ({ ...t, rawMessageId: null })),
    categoryRules: db.select().from(s.categoryRules).all(),
    bnplPlans: db.select().from(s.bnplPlans).all(),
    installments: db.select().from(s.installments).all(),
    subscriptions: db.select().from(s.subscriptions).all(),
    remittances: db.select().from(s.remittances).all(),
    settings: db.select().from(s.settings).all(),
  });
}

/** Replaces local data with a backup (new phone). Runs in one transaction. */
export function importData(db: Db, json: string) {
  const d = JSON.parse(json);
  if (d?.v !== 1) throw new Error('unsupported backup version');
  db.transaction((t) => {
    for (const tbl of [s.remittances, s.reviewCards, s.subscriptions, s.installments, s.bnplPlans, s.transactions, s.rawMessages, s.categoryRules, s.accounts, s.settings]) t.delete(tbl).run();
    const ins = (tbl: any, rows: any[]) => rows?.length && t.insert(tbl).values(rows).run();
    ins(s.accounts, d.accounts);
    ins(s.transactions, d.transactions);
    ins(s.categoryRules, d.categoryRules);
    ins(s.bnplPlans, d.bnplPlans);
    ins(s.installments, d.installments);
    ins(s.subscriptions, d.subscriptions);
    ins(s.remittances, d.remittances);
    ins(s.settings, d.settings);
  });
}
