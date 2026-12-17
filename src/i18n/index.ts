import { I18nManager, Platform } from 'react-native';
import { ar } from './ar';
import { en } from './en';

export type Lang = 'ar' | 'en';
export type Dict = typeof ar;
type Path<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Path<T[K], `${P}${K}.`>;
}[keyof T & string];
export type TKey = Path<Dict>;

const dicts: Record<Lang, Dict> = { ar, en };
let current: Lang = 'ar';
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  current = lang;
  applyDirection(lang);
  listeners.forEach((l) => l());
}

export function onLangChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Native needs a reload after flipping RTL; web flips the document instantly. */
export function applyDirection(lang: Lang): { needsReload: boolean } {
  const rtl = lang === 'ar';
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    }
    return { needsReload: false };
  }
  if (I18nManager.isRTL !== rtl) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
    return { needsReload: true };
  }
  return { needsReload: false };
}

export function isRTL() {
  return current === 'ar';
}

export function t(key: TKey, vars?: Record<string, string | number>): string {
  const parts = key.split('.');
  let v: any = dicts[current];
  for (const p of parts) v = v?.[p];
  if (typeof v !== 'string') {
    v = parts.reduce((o: any, p) => o?.[p], dicts.ar);
  }
  let s = typeof v === 'string' ? v : key;
  if (vars) for (const [k, val] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(val));
  return s;
}

/** Pick a localized field: tr({ ar: 'بنده', en: 'Panda' }). */
export function tr(o: { ar: string; en: string }): string {
  return o[current];
}

export type CalendarPref = 'gregorian' | 'hijri';
let calendar: CalendarPref = 'gregorian';
export function setCalendar(c: CalendarPref) {
  calendar = c;
  listeners.forEach((l) => l());
}
export function getCalendar(): CalendarPref {
  return calendar;
}
/** Locale for date formatting: Latin digits always; Umm al-Qura when the user picks Hijri. */
export function dateLocale(): string {
  const ca = calendar === 'hijri' ? 'islamic-umalqura' : 'gregory';
  return current === 'ar' ? `ar-SA-u-ca-${ca}-nu-latn` : `en-US-u-ca-${ca}`;
}

/** Arabic day count with correct agreement: يوم واحد / يومان / 3 أيام / 11 يومًا. */
export function daysAr(n: number): string {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يومًا`;
}
