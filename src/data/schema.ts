import { sqliteTable, text, integer, index, uniqueIndex, real } from 'drizzle-orm/sqlite-core';

/** Money columns end in `_h` = integer halalas. Dates are ISO strings (UTC). */

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  bank: text('bank').notNull(), // BankCode
  kind: text('kind', { enum: ['debit', 'credit', 'wallet'] }).notNull(),
  last4: text('last4'),
  network: text('network'), // mada | VISA | Mastercard
  nickname: text('nickname'),
  openingBalanceH: integer('opening_balance_h'),
  openingBalanceAt: text('opening_balance_at'),
  lastBalanceH: integer('last_balance_h'),
  lastBalanceAt: text('last_balance_at'),
  creditLimitH: integer('credit_limit_h'),
  dueDay: integer('due_day'),
  minDueH: integer('min_due_h'),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
}, (t) => [uniqueIndex('accounts_bank_last4').on(t.bank, t.last4)]);

/**
 * Canonical merchants (one row per real business). Seeded from the built-in Saudi dictionary,
 * extended on-device as new merchants appear. Never synced to a server in the MVP (D-023).
 */
export const merchants = sqliteTable('merchants', {
  canonicalId: text('canonical_id').primaryKey(),
  nameAr: text('name_ar'),
  nameEn: text('name_en'),
  category: text('category'),
  source: text('source', { enum: ['seed', 'learned'] }).notNull(),
  createdAt: text('created_at').notNull(),
});

/** Every spelling seen in messages ("HALFMILLION RIYADH", "هاف مليون") → one canonical merchant. */
export const merchantAliases = sqliteTable('merchant_aliases', {
  alias: text('alias').primaryKey(), // normalized (normalizeMerchant)
  canonicalId: text('canonical_id').notNull().references(() => merchants.canonicalId, { onDelete: 'cascade' }),
}, (t) => [index('alias_canonical').on(t.canonicalId)]);

export const categoryRules = sqliteTable('category_rules', {
  merchantKey: text('merchant_key').primaryKey(),
  category: text('category').notNull(),
  source: text('source', { enum: ['user', 'system'] }).notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const rawMessages = sqliteTable('raw_messages', {
  id: text('id').primaryKey(),
  source: text('source', { enum: ['ios_shortcut', 'android_notification', 'manual_test'] }).notNull(),
  sender: text('sender'),
  pkg: text('package'),
  /** Raw text. NEVER leaves the device. */
  body: text('body').notNull(),
  bodyHash: text('body_hash').notNull(),
  receivedAt: text('received_at').notNull(),
  status: text('status', { enum: ['pending', 'parsed', 'ambiguous', 'ignored', 'failed', 'held'] }).notNull(),
  parser: text('parser'),
  error: text('error'),
}, (t) => [uniqueIndex('raw_hash').on(t.bodyHash), index('raw_status').on(t.status)]);

export const transactions = sqliteTable('transactions', {
  id: text('id').primaryKey(),
  /** The card/account used = card_id. `accounts` rows are cards: bank + kind + network + last4 (device only). */
  accountId: text('account_id').references(() => accounts.id),
  amountH: integer('amount_h').notNull(), // positive, in `currency`
  currency: text('currency').notNull().default('SAR'),
  amountSarH: integer('amount_sar_h').notNull(), // positive, SAR (what budgets use)
  direction: text('direction', { enum: ['out', 'in'] }).notNull(),
  kind: text('kind').notNull(), // TxKind
  merchantKey: text('merchant_key'),
  merchantRaw: text('merchant_raw'),
  merchantName: text('merchant_name'), // user-facing override (e.g. store from tabby notif)
  /** Branch / city when the message shows it. Optional. */
  merchantBranch: text('merchant_branch'),
  category: text('category').notNull(),
  occurredAt: text('occurred_at').notNull(),
  note: text('note'),
  source: text('source', { enum: ['sms', 'notification', 'manual', 'llm', 'demo'] }).notNull(),
  rawMessageId: text('raw_message_id').references(() => rawMessages.id),
  installmentId: text('installment_id'),
  balanceAfterH: integer('balance_after_h'),
  splitParentId: text('split_parent_id'),
  needsReview: integer('needs_review', { mode: 'boolean' }).notNull().default(false),
  /** Card ignored 7 days → best guess kept and labelled "auto-classified" (AC5.4). */
  autoClassified: integer('auto_classified', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
}, (t) => [index('tx_occurred').on(t.occurredAt), index('tx_account').on(t.accountId), index('tx_merchant').on(t.merchantKey)]);

export const bnplPlans = sqliteTable('bnpl_plans', {
  id: text('id').primaryKey(),
  provider: text('provider', { enum: ['tabby', 'tamara'] }).notNull(),
  planType: text('plan_type', { enum: ['installments', 'pay_later', 'pay_in_full'] }).notNull(),
  merchantName: text('merchant_name'),
  category: text('category'),
  totalH: integer('total_h').notNull(),
  count: integer('count').notNull(),
  installmentH: integer('installment_h').notNull(),
  firstDue: text('first_due').notNull(),
  intervalDays: integer('interval_days').notNull().default(30),
  status: text('status', { enum: ['open', 'closed', 'refunded'] }).notNull(),
  closedReason: text('closed_reason'),
  createdAt: text('created_at').notNull(),
});

export const installments = sqliteTable('installments', {
  id: text('id').primaryKey(),
  planId: text('plan_id').notNull().references(() => bnplPlans.id, { onDelete: 'cascade' }),
  seq: integer('seq').notNull(),
  dueDate: text('due_date').notNull(), // YYYY-MM-DD
  amountH: integer('amount_h').notNull(),
  status: text('status', { enum: ['scheduled', 'paid', 'paid_elsewhere', 'waived'] }).notNull(),
  paidAt: text('paid_at'),
  transactionId: text('transaction_id'),
  /** User said "not yet" to "was it paid?" — the only way an installment becomes late (R4). */
  unpaidConfirmedAt: text('unpaid_confirmed_at'),
}, (t) => [index('inst_plan').on(t.planId), index('inst_due').on(t.dueDate)]);

export const subscriptions = sqliteTable('subscriptions', {
  id: text('id').primaryKey(),
  merchantKey: text('merchant_key').notNull(),
  amountH: integer('amount_h').notNull(),
  cadence: text('cadence', { enum: ['monthly', 'yearly'] }).notNull(),
  nextDate: text('next_date').notNull(),
  status: text('status', { enum: ['suggested', 'tracked', 'dismissed'] }).notNull(),
}, (t) => [uniqueIndex('sub_merchant').on(t.merchantKey)]);

export const reviewCards = sqliteTable('review_cards', {
  id: text('id').primaryKey(),
  type: text('type', { enum: ['bnpl_unknown', 'bnpl_paid_elsewhere', 'bnpl_late_fee', 'category', 'opening_balance', 'unknown_tx', 'salary_check', 'remittance_track'] }).notNull(),
  refId: text('ref_id'),
  payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>(),
  status: text('status', { enum: ['open', 'answered', 'dismissed', 'expired'] }).notNull(),
  createdAt: text('created_at').notNull(),
  /** Local day (YYYY-MM-DD) the card was last shown — R7 allows 3 cards a day. */
  shownOn: text('shown_on'),
  /** UX 1.3: read / unread. */
  readAt: text('read_at'),
  closedAt: text('closed_at'),
}, (t) => [index('review_status').on(t.status)]);

export const remittances = sqliteTable('remittances', {
  transactionId: text('transaction_id').primaryKey().references(() => transactions.id, { onDelete: 'cascade' }),
  /** @deprecated pre-1.3 (Egypt only). Kept for old rows. */
  egpH: integer('egp_h'),
  /** 1 SAR = rate × currency, saved on the day of the transfer; later updates never change it (AC8.4). */
  rate: real('rate'),
  country: text('country'), // ISO 3166 alpha-2, null = unknown
  currency: text('currency'),
  foreignMinor: integer('foreign_minor'), // received amount ×100 in `currency`
  rateDate: text('rate_date'),
  feeH: integer('fee_h'),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type Account = typeof accounts.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type BnplPlan = typeof bnplPlans.$inferSelect;
export type Installment = typeof installments.$inferSelect;
export type ReviewCard = typeof reviewCards.$inferSelect;
export type RawMessage = typeof rawMessages.$inferSelect;
export type Merchant = typeof merchants.$inferSelect;
export type Remittance = typeof remittances.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
