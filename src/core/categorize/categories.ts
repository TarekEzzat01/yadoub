export type CategoryKind = 'spend' | 'income' | 'transfer' | 'debt';

export interface Category {
  key: string;
  ar: string;
  en: string;
  /** Icon name from our icon set (src/design/icons). */
  icon: string;
  /** Design token name, never a hex. */
  color: string;
  kind: CategoryKind;
}

export const CATEGORIES: Category[] = [
  { key: 'groceries', ar: 'بقالة', en: 'Groceries', icon: 'cart', color: 'cat.groceries', kind: 'spend' },
  { key: 'dining', ar: 'مطاعم وقهوة', en: 'Dining & coffee', icon: 'fork', color: 'cat.dining', kind: 'spend' },
  { key: 'delivery', ar: 'توصيل', en: 'Delivery', icon: 'bag', color: 'cat.delivery', kind: 'spend' },
  { key: 'transport', ar: 'مواصلات', en: 'Transport', icon: 'car', color: 'cat.transport', kind: 'spend' },
  { key: 'fuel', ar: 'بنزين', en: 'Fuel', icon: 'fuel', color: 'cat.fuel', kind: 'spend' },
  { key: 'shopping', ar: 'تسوق', en: 'Shopping', icon: 'shirt', color: 'cat.shopping', kind: 'spend' },
  { key: 'electronics', ar: 'إلكترونيات', en: 'Electronics', icon: 'device', color: 'cat.electronics', kind: 'spend' },
  { key: 'health', ar: 'صحة وصيدلية', en: 'Health & pharmacy', icon: 'pill', color: 'cat.health', kind: 'spend' },
  { key: 'bills', ar: 'فواتير واتصالات', en: 'Bills & telecom', icon: 'bolt', color: 'cat.bills', kind: 'spend' },
  { key: 'subscriptions', ar: 'اشتراكات', en: 'Subscriptions', icon: 'repeat', color: 'cat.subscriptions', kind: 'spend' },
  { key: 'housing', ar: 'سكن', en: 'Housing', icon: 'home', color: 'cat.housing', kind: 'spend' },
  { key: 'residency', ar: 'إقامة وتأشيرة', en: 'Iqama & visa', icon: 'id', color: 'cat.residency', kind: 'spend' },
  /** Journey 8 (UX 1.3): any country. Deducted from "left", excluded from spending analysis. */
  { key: 'external_transfer', ar: 'حوالة خارجية', en: 'External transfer', icon: 'send', color: 'cat.remittance', kind: 'transfer' },
  { key: 'installments', ar: 'أقساط تابي وتمارا', en: 'Tabby & Tamara', icon: 'calendar', color: 'cat.installments', kind: 'debt' },
  { key: 'education', ar: 'تعليم', en: 'Education', icon: 'book', color: 'cat.education', kind: 'spend' },
  { key: 'entertainment', ar: 'ترفيه', en: 'Entertainment', icon: 'ticket', color: 'cat.entertainment', kind: 'spend' },
  { key: 'travel', ar: 'سفر', en: 'Travel', icon: 'plane', color: 'cat.travel', kind: 'spend' },
  { key: 'bank_fees', ar: 'رسوم بنكية', en: 'Bank fees', icon: 'receipt', color: 'cat.fees', kind: 'spend' },
  { key: 'cash', ar: 'سحب كاش', en: 'Cash', icon: 'cash', color: 'cat.cash', kind: 'spend' },
  { key: 'transfers', ar: 'تحويلات', en: 'Transfers', icon: 'arrows', color: 'cat.transfers', kind: 'transfer' },
  { key: 'card_payment', ar: 'سداد بطاقة', en: 'Card payment', icon: 'card', color: 'cat.transfers', kind: 'transfer' },
  { key: 'income', ar: 'دخل', en: 'Income', icon: 'arrowDown', color: 'cat.income', kind: 'income' },
  { key: 'other', ar: 'أخرى', en: 'Other', icon: 'dots', color: 'cat.other', kind: 'spend' },
  /** UX 1.3: questions cleared without an answer. Still counted; findable by filter. Never deleted. */
  { key: 'uncategorized', ar: 'غير مصنّف', en: 'Uncategorized', icon: 'question', color: 'cat.other', kind: 'spend' },
];

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<string, Category>;

/** Categories offered for manual choice (excludes system-only ones). */
export const PICKABLE = CATEGORIES.filter((c) => !['card_payment', 'income', 'uncategorized'].includes(c.key));
