import type { BankCode } from '../types';

export interface BankInfo {
  code: BankCode;
  nameAr: string;
  nameEn: string;
  /** Letters shown instead of a real logo. */
  mark: string;
  /** Arabic initials for the logo tile (DESIGN.md §7). */
  markAr: string;
  /** Approximate brand hue — used only for the letter badge. */
  hue: string;
  /** SMS sender IDs / notification titles (lowercased, spaces removed). */
  senders: string[];
  /** Android package names whose notifications we read. */
  androidPackages: string[];
  /** Words that mean "this is the bank itself", never a merchant. */
  selfNames: RegExp;
}

export const BANKS: Record<BankCode, BankInfo> = {
  alrajhi: {
    code: 'alrajhi',
    nameAr: 'الراجحي',
    nameEn: 'Al Rajhi',
    mark: 'ARB',
    markAr: 'رج',
    hue: '#1F3C88',
    senders: ['alrajhibank', 'alrajhi', 'الراجحي'],
    androidPackages: ['com.alrajhiretailapp'],
    selfNames: /al\s?rajhi|alrajhi|الراجحي|urpay|يورباي/i,
  },
  snb: {
    code: 'snb',
    nameAr: 'الأهلي',
    nameEn: 'SNB',
    mark: 'SNB',
    markAr: 'أه',
    hue: '#00754A',
    senders: ['snb-alahli', 'snb', 'alahli', 'ncb', 'الأهلي', 'الاهلي'],
    androidPackages: ['com.alahli.mobile.android', 'com.snb.alahlimobile'],
    selfNames: /\bsnb\b|al\s?ahli|الأهلي|الاهلي|البنك الأهلي|ncb/i,
  },
  riyad: {
    code: 'riyad',
    nameAr: 'الرياض',
    nameEn: 'Riyad Bank',
    mark: 'RB',
    markAr: 'رض',
    hue: '#0D4F8B',
    senders: ['riyadbank', 'riyad', 'بنكالرياض'],
    androidPackages: ['com.riyadbank.mobile'],
    selfNames: /riyad\s?bank|بنك الرياض/i,
  },
  stcbank: {
    code: 'stcbank',
    nameAr: 'stc bank',
    nameEn: 'stc bank',
    mark: 'stc',
    markAr: 'إس',
    hue: '#4F008C',
    senders: ['stcbank', 'stcpay', 'stc bank'],
    androidPackages: ['com.stc.pay', 'sa.com.stcbank'],
    selfNames: /stc\s?bank|stc\s?pay|اس تي سي باي/i,
  },
  alinma: {
    code: 'alinma',
    nameAr: 'الإنماء',
    nameEn: 'Alinma',
    mark: 'ALN',
    markAr: 'إن',
    hue: '#7A5A2B',
    senders: ['alinma', 'alinmabank', 'الإنماء', 'الانماء'],
    androidPackages: ['com.alinma.retail.mobile'],
    selfNames: /alinma|الإنماء|الانماء/i,
  },
  albilad: {
    code: 'albilad',
    nameAr: 'البلاد',
    nameEn: 'Bank Albilad',
    mark: 'BLD',
    markAr: 'بل',
    hue: '#C8102E',
    senders: ['bankalbilad', 'albilad', 'البلاد'],
    androidPackages: ['sa.com.bankalbilad.mobile'],
    selfNames: /albilad|بنك البلاد|enjaz|إنجاز/i,
  },
  anb: {
    code: 'anb',
    nameAr: 'العربي',
    nameEn: 'ANB',
    mark: 'ANB',
    markAr: 'عر',
    hue: '#00843D',
    senders: ['anb', 'arabnationalbank', 'العربي'],
    androidPackages: ['com.anb.mobile'],
    selfNames: /\banb\b|arab national|البنك العربي/i,
  },
  sab: {
    code: 'sab',
    nameAr: 'ساب',
    nameEn: 'SAB',
    mark: 'SAB',
    markAr: 'سا',
    hue: '#DB0011',
    senders: ['sab', 'sabb', 'ساب'],
    androidPackages: ['com.sabb.mobile'],
    selfNames: /\bsabb?\b|البنك السعودي البريطاني|ساب/i,
  },
  tabby: {
    code: 'tabby',
    nameAr: 'تابي',
    nameEn: 'tabby',
    mark: 'tabby',
    markAr: 'تب',
    hue: '#3BFFC1',
    senders: ['tabby'],
    androidPackages: ['ai.tabby.android'],
    selfNames: /tabby|تابي/i,
  },
  tamara: {
    code: 'tamara',
    nameAr: 'تمارا',
    nameEn: 'tamara',
    mark: 'tmr',
    markAr: 'تم',
    hue: '#FFB3C1',
    senders: ['tamara'],
    androidPackages: ['co.tamara.app'],
    selfNames: /tamara|تمارا/i,
  },
};

export const BANK_LIST: BankCode[] = ['alrajhi', 'snb', 'riyad', 'stcbank', 'alinma', 'albilad', 'anb', 'sab'];

/** Android allowlist — the native listener ignores every other package. */
export const ANDROID_ALLOWLIST = Object.values(BANKS).flatMap((b) => b.androidPackages);

export function bankFromSender(sender?: string | null): BankCode | null {
  if (!sender) return null;
  const s = sender.toLowerCase().replace(/\s+/g, '');
  for (const b of Object.values(BANKS)) {
    if (b.senders.some((x) => s === x.replace(/\s+/g, '') || s.includes(x.replace(/\s+/g, '')))) return b.code;
  }
  return null;
}

export function bankFromPackage(pkg?: string | null): BankCode | null {
  if (!pkg) return null;
  for (const b of Object.values(BANKS)) if (b.androidPackages.includes(pkg)) return b.code;
  return null;
}

/** Other wallets / banks that must never be classified as merchants. */
const OTHER_FINANCIAL = /\b(bank|banque)\b|مصرف|بنك|wallet|محفظة|mada\s?pay|apple\s?pay|stc\s?pay|urpay|barq|بَرق|d360|vision\s?bank/i;

export function isFinancialInstitution(name: string): boolean {
  if (OTHER_FINANCIAL.test(name)) return true;
  return Object.values(BANKS).some((b) => b.code !== 'tabby' && b.code !== 'tamara' && b.selfNames.test(name));
}
