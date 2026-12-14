import type { TxKind } from '../types';
import { MERCHANTS, KEYWORD_RULES, type MerchantEntry } from './merchants';

export { CATEGORIES, CATEGORY_BY_KEY, PICKABLE } from './categories';
export { MERCHANTS } from './merchants';

/** Uppercase, unify Arabic letter forms, drop punctuation/digits noise ("UBER *TRIP 123" → "UBER TRIP"). */
export function normalizeMerchant(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[*#_./\\|:;,'"()\-]+/g, ' ')
    .replace(/\b\d{3,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Same string with all spaces removed: "HALF MILLION" ≡ "HALFMILLION". */
const compact = (n: string) => n.replace(/\s+/g, '');

interface AliasIndex {
  exact: Map<string, MerchantEntry>;
  compact: Map<string, MerchantEntry>;
  /** Sorted longest-first so "HYPER PANDA" wins over "PANDA". */
  contains: [string, MerchantEntry][];
}

let INDEX: AliasIndex | null = null;
function index(): AliasIndex {
  if (INDEX) return INDEX;
  const exact = new Map<string, MerchantEntry>();
  const compactMap = new Map<string, MerchantEntry>();
  const contains: [string, MerchantEntry][] = [];
  for (const m of MERCHANTS) {
    for (const a of [...m.aliases, m.en, m.ar]) {
      const n = normalizeMerchant(a);
      if (!n) continue;
      exact.set(n, m);
      if (compact(n).length >= 4) compactMap.set(compact(n), m);
      if (n.length >= 3) contains.push([n, m]);
    }
  }
  contains.sort((a, b) => b[0].length - a[0].length);
  INDEX = { exact, compact: compactMap, contains };
  return INDEX;
}

export function lookupMerchant(raw: string | undefined | null): MerchantEntry | null {
  if (!raw) return null;
  const n = normalizeMerchant(raw);
  if (!n) return null;
  const idx = index();
  const { base } = splitBranch(n);
  const hit = idx.exact.get(n) ?? idx.exact.get(base) ?? idx.compact.get(compact(base));
  if (hit) return hit;
  const padded = ` ${n} `;
  for (const [alias, m] of idx.contains) {
    if (padded.includes(` ${alias} `) || (alias.length >= 5 && n.includes(alias))) return m;
  }
  return null;
}

/** Trailing branch number on a normalized name: "HALF MILLION 23" → base "HALF MILLION", branch "23". */
export function splitBranch(normalized: string): { base: string; branch?: string } {
  const r = /^(.{3,}?)\s+(\d{1,2})$/.exec(normalized);
  return r ? { base: r[1], branch: r[2] } : { base: normalized };
}

/**
 * Stable canonical merchant id: dictionary key if known, else the normalized name without its
 * branch number, spaces removed ("HALF MILLION 23" and "HALFMILLION" → same id).
 */
export function merchantKey(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const hit = lookupMerchant(raw);
  if (hit) return hit.key;
  const n = normalizeMerchant(raw);
  if (!n) return null;
  return compact(splitBranch(n).base).toLowerCase();
}

/** Canonical id + branch for storing a merchant. Branch = city tail from the parser, else a trailing number. */
export function merchantIdentity(raw: string | undefined | null, cityTail?: string): { key: string; alias: string; branch?: string; entry: MerchantEntry | null } | null {
  if (!raw) return null;
  const key = merchantKey(raw);
  if (!key) return null;
  const n = normalizeMerchant(raw);
  const { branch } = splitBranch(n);
  const parts = [cityTail, branch].filter(Boolean);
  return { key, alias: n, branch: parts.length ? parts.join(' ') : undefined, entry: lookupMerchant(raw) };
}

export interface CategorizeInput {
  kind: TxKind;
  merchantRaw?: string | null;
  remittanceCountry?: string;
  llmCategory?: string | null;
}

export type UserRules = ReadonlyMap<string, string>;

export interface CategoryDecision {
  category: string;
  source: 'user' | 'kind' | 'dictionary' | 'keyword' | 'llm' | 'fallback';
  merchantKey: string | null;
}

/** Order: user rule → kind → dictionary → keyword → LLM → other. */
export function categorize(input: CategorizeInput, userRules: UserRules = new Map()): CategoryDecision {
  const mk = merchantKey(input.merchantRaw);
  if (mk && userRules.has(mk)) return { category: userRules.get(mk)!, source: 'user', merchantKey: mk };

  switch (input.kind) {
    case 'salary':
    case 'transfer_in':
      return { category: 'income', source: 'kind', merchantKey: mk };
    case 'refund':
      break; // refunds take the merchant's category (so they offset that spending)
    case 'bnpl':
      return { category: 'installments', source: 'kind', merchantKey: mk };
    case 'remittance':
      return { category: input.remittanceCountry === 'EG' ? 'remittance_eg' : 'transfers', source: 'kind', merchantKey: mk };
    case 'atm':
      return { category: 'cash', source: 'kind', merchantKey: mk };
    case 'fee':
      return { category: 'bank_fees', source: 'kind', merchantKey: mk };
    case 'card_payment':
      return { category: 'card_payment', source: 'kind', merchantKey: mk };
    case 'transfer_out':
      return { category: 'transfers', source: 'kind', merchantKey: mk };
  }

  const dict = lookupMerchant(input.merchantRaw);
  if (dict) return { category: dict.category, source: 'dictionary', merchantKey: dict.key };

  if (input.merchantRaw) {
    for (const r of KEYWORD_RULES) if (r.re.test(input.merchantRaw)) return { category: r.category, source: 'keyword', merchantKey: mk };
  }
  if (input.llmCategory) return { category: input.llmCategory, source: 'llm', merchantKey: mk };
  return { category: 'other', source: 'fallback', merchantKey: mk };
}

/** Share of spending (out, kind=spend categories) that landed in "other". Target < 15%. */
export function otherShare(rows: { amount: number; category: string; direction: 'in' | 'out' }[]): number {
  let total = 0;
  let other = 0;
  for (const r of rows) {
    if (r.direction !== 'out') continue;
    if (['transfers', 'card_payment', 'income'].includes(r.category)) continue;
    total += r.amount;
    if (r.category === 'other') other += r.amount;
  }
  return total === 0 ? 0 : other / total;
}
