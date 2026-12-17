import type { Halalas } from './money';

/**
 * Journey 8 (UX 1.3): external transfers to any country. Pure helpers: detect the destination
 * country/currency from the message, compute the received amount at the day's rate.
 */

/** Display label for a currency: Arabic symbol where common, else the ISO code. */
export function currencyLabel(code: string, lang: 'ar' | 'en'): string {
  if (lang !== 'ar') return code;
  return ({ EGP: 'ج.م', SAR: 'ر.س', JOD: 'د.أ', AED: 'د.إ', SDG: 'ج.س', MAD: 'د.م', TND: 'د.ت' } as Record<string, string>)[code] ?? code;
}

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  currency: string; // ISO 4217
  ar: string;
  en: string;
  re: RegExp;
}

export const COUNTRIES: Country[] = [
  { code: 'EG', currency: 'EGP', ar: 'مصر', en: 'Egypt', re: /مصر|egypt|\bEGP\b|جنيه/i },
  { code: 'IN', currency: 'INR', ar: 'الهند', en: 'India', re: /الهند|india|\bINR\b|روبية هندية/i },
  { code: 'PK', currency: 'PKR', ar: 'باكستان', en: 'Pakistan', re: /باكستان|pakistan|\bPKR\b/i },
  { code: 'PH', currency: 'PHP', ar: 'الفلبين', en: 'Philippines', re: /الفلبين|philippines|\bPHP\b|بيزو/i },
  { code: 'BD', currency: 'BDT', ar: 'بنغلاديش', en: 'Bangladesh', re: /بنغلاديش|bangladesh|\bBDT\b|تاكا/i },
  { code: 'JO', currency: 'JOD', ar: 'الأردن', en: 'Jordan', re: /الأردن|الاردن|jordan|\bJOD\b|دينار أردني/i },
  { code: 'SD', currency: 'SDG', ar: 'السودان', en: 'Sudan', re: /السودان|sudan|\bSDG\b/i },
  { code: 'YE', currency: 'YER', ar: 'اليمن', en: 'Yemen', re: /اليمن|yemen|\bYER\b/i },
  { code: 'SY', currency: 'SYP', ar: 'سوريا', en: 'Syria', re: /سوريا|syria|\bSYP\b/i },
  { code: 'LB', currency: 'LBP', ar: 'لبنان', en: 'Lebanon', re: /لبنان|lebanon|\bLBP\b/i },
  { code: 'ID', currency: 'IDR', ar: 'إندونيسيا', en: 'Indonesia', re: /إندونيسيا|اندونيسيا|indonesia|\bIDR\b/i },
  { code: 'NP', currency: 'NPR', ar: 'نيبال', en: 'Nepal', re: /نيبال|nepal|\bNPR\b/i },
  { code: 'LK', currency: 'LKR', ar: 'سريلانكا', en: 'Sri Lanka', re: /سريلانكا|sri lanka|\bLKR\b/i },
  { code: 'MA', currency: 'MAD', ar: 'المغرب', en: 'Morocco', re: /المغرب|morocco|\bMAD\b/i },
  { code: 'TN', currency: 'TND', ar: 'تونس', en: 'Tunisia', re: /تونس|tunisia|\bTND\b/i },
  { code: 'AE', currency: 'AED', ar: 'الإمارات', en: 'UAE', re: /الإمارات|الامارات|\bUAE\b|\bAED\b/i },
  { code: 'TR', currency: 'TRY', ar: 'تركيا', en: 'Türkiye', re: /تركيا|turkey|türkiye|\bTRY\b/i },
  { code: 'GB', currency: 'GBP', ar: 'بريطانيا', en: 'UK', re: /بريطانيا|united kingdom|\bGBP\b/i },
  { code: 'US', currency: 'USD', ar: 'أمريكا', en: 'USA', re: /أمريكا|امريكا|united states|\bUSA\b/i },
];
export const COUNTRY_BY_CODE = Object.fromEntries(COUNTRIES.map((c) => [c.code, c])) as Record<string, Country>;

/** IBAN country prefix other than SA → that country (e.g. EG38…, PK36…, JO94…). */
const IBAN = /\b([A-Z]{2})\d{2}[\s]?[0-9A-Z]{4}/g;

export function detectCountry(text: string): Country | null {
  for (const c of COUNTRIES) if (c.re.test(text)) return c;
  for (const m of text.matchAll(IBAN)) {
    if (m[1] !== 'SA' && COUNTRY_BY_CODE[m[1]]) return COUNTRY_BY_CODE[m[1]];
  }
  return null;
}

/** A transfer is external if it names a foreign country, currency or a non-Saudi IBAN. */
export function looksExternal(text: string): boolean {
  if (/حوالة دولية|حوالة خارجية|تحويل دولي|international|remittance|western union|ويسترن يونيون/i.test(text)) return true;
  return detectCountry(text) !== null;
}

/** Received amount in the destination currency (minor units ×100), from SAR halalas and a SAR→X rate. */
export function foreignAmount(sarH: Halalas, rate: number | null | undefined): number | null {
  if (!rate || !Number.isFinite(rate) || rate <= 0) return null;
  return Math.round(sarH * rate);
}

export interface FxCache {
  date: string; // YYYY-MM-DD of the source update
  rates: Record<string, number>; // 1 SAR = rates[X] X
}

/** AC8.6: today's rate, else the last known one (with its date), else nothing. */
export function rateFor(cache: FxCache | null, currency: string): { rate: number; date: string } | null {
  const r = cache?.rates?.[currency];
  return cache && r ? { rate: r, date: cache.date } : null;
}
