/**
 * Temporary in-memory demo data so screens render on web before the SQLite layer (M2) lands.
 * All values are fictional.
 */
import type { BankCode, TxKind } from '../core/types';

export interface DemoAccount {
  id: string;
  bank: BankCode;
  kind: 'debit' | 'credit';
  last4: string;
  network: 'mada' | 'VISA';
  balance: number;
}
export interface DemoTx {
  id: string;
  accountId: string;
  merchant: { ar: string; en: string };
  category: string;
  kind: TxKind;
  direction: 'in' | 'out';
  amount: number;
  occurredAt: Date;
  bnpl?: { provider: 'tabby' | 'tamara'; seq: number; count: number };
}

const now = new Date();
const at = (daysAgo: number, h: number, m = 0) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, h, m);
  return d;
};

export const DEMO_SALARY_DAY = 27;
export const DEMO_SALARY = 1_000_000;

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { id: 'a1', bank: 'alrajhi', kind: 'debit', last4: '4821', network: 'mada', balance: 391000 },
  { id: 'a2', bank: 'snb', kind: 'credit', last4: '1234', network: 'VISA', balance: 212000 },
  { id: 'a3', bank: 'stcbank', kind: 'debit', last4: '7730', network: 'mada', balance: 73000 },
];

export const DEMO_TXS: DemoTx[] = [
  { id: 't1', accountId: 'a2', merchant: { ar: 'بنده', en: 'Panda' }, category: 'groceries', kind: 'purchase', direction: 'out', amount: 6250, occurredAt: at(0, 18, 30) },
  { id: 't2', accountId: 'a1', merchant: { ar: 'نون', en: 'noon' }, category: 'installments', kind: 'bnpl', direction: 'out', amount: 10025, occurredAt: at(0, 10, 2), bnpl: { provider: 'tabby', seq: 2, count: 4 } },
  { id: 't3', accountId: 'a3', merchant: { ar: 'كودو', en: 'Kudu' }, category: 'dining', kind: 'purchase', direction: 'out', amount: 3800, occurredAt: at(0, 14, 10) },
  { id: 't4', accountId: 'a1', merchant: { ar: 'كريم', en: 'Careem' }, category: 'transport', kind: 'purchase', direction: 'out', amount: 2700, occurredAt: at(0, 9, 5) },
  { id: 't5', accountId: 'a1', merchant: { ar: 'تحويل لمصر', en: 'Sent to Egypt' }, category: 'remittance_eg', kind: 'remittance', direction: 'out', amount: 200000, occurredAt: at(3, 20) },
  { id: 't6', accountId: 'a3', merchant: { ar: 'هنقرستيشن', en: 'HungerStation' }, category: 'delivery', kind: 'purchase', direction: 'out', amount: 6400, occurredAt: at(1, 21, 40) },
  { id: 't7', accountId: 'a2', merchant: { ar: 'صيدلية النهدي', en: 'Nahdi' }, category: 'health', kind: 'purchase', direction: 'out', amount: 11240, occurredAt: at(2, 13) },
  { id: 't8', accountId: 'a1', merchant: { ar: 'stc', en: 'stc' }, category: 'bills', kind: 'purchase', direction: 'out', amount: 23000, occurredAt: at(4, 11) },
  { id: 't9', accountId: 'a2', merchant: { ar: 'إكسترا', en: 'eXtra' }, category: 'electronics', kind: 'purchase', direction: 'out', amount: 58333, occurredAt: at(5, 17) },
  { id: 't10', accountId: 'a1', merchant: { ar: 'الجوازات', en: 'Jawazat' }, category: 'residency', kind: 'purchase', direction: 'out', amount: 65000, occurredAt: at(8, 12) },
  { id: 't11', accountId: 'a1', merchant: { ar: 'التميمي', en: 'Tamimi' }, category: 'groceries', kind: 'purchase', direction: 'out', amount: 21530, occurredAt: at(6, 19) },
  { id: 't12', accountId: 'a3', merchant: { ar: 'ستاربكس', en: 'Starbucks' }, category: 'dining', kind: 'purchase', direction: 'out', amount: 2400, occurredAt: at(1, 8, 20) },
];

export interface DemoInstallment {
  provider: 'tabby' | 'tamara';
  merchant: { ar: string; en: string };
  amount: number;
  dueDate: Date;
  paid: boolean;
}

export const DEMO_UPCOMING: DemoInstallment[] = [
  { provider: 'tabby', merchant: { ar: 'نون', en: 'noon' }, amount: 10025, dueDate: at(-1, 9), paid: false },
  { provider: 'tabby', merchant: { ar: 'إكسترا', en: 'eXtra' }, amount: 58333, dueDate: at(-9, 9), paid: false },
  { provider: 'tamara', merchant: { ar: 'شي إن', en: 'SHEIN' }, amount: 16667, dueDate: at(-12, 9), paid: false },
];
