import { normalizeText } from './parser';

/**
 * Strips everything personal from a bank message before it may leave the phone (LLM only).
 * Removes: card/account numbers (even last 4), balances / limits, IBANs, person names,
 * phone numbers, emails, reference numbers. Keeps: kind words, amount, currency, merchant, date.
 */

const IBAN = /\bSA\s?\d{2}(?:\s?[0-9A-Z]{4}){5}\b|\bSA\d{22}\b/gi;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
// +966 5x xxx xxxx, 05xxxxxxxx, 9665xxxxxxxx, Egyptian +20 1x...
const PHONE = /(?:\+|00)?(?:966|20)\s?-?\d[\d\s-]{7,12}\d|\b05\d{8}\b|\b01[0125]\d{8}\b/g;
// Masked or partial card/account numbers: **1234, xx4455, 4821;, ending 2299, 6011**
const MASKED = /(?:[*xX•#]{1,}\s?\d{2,}|\d{2,}\s?[*xX•#]{2,})/g;
const LONG_DIGITS = /\b\d{9,19}\b/g; // full card / account numbers

const LABEL_NUMBER = new RegExp(
  '((?:بطاقة(?:\\s?(?:مدى|ائتمانية|ائتمان))?|البطاقة|card|حساب|الحساب|من حساب|account|acc|a/c|ending|المنتهية ب|منتهية|رقم|ref|reference|المرجع|مرجع)\\s*[:：]?\\s*(?:mada|مدى|visa|فيزا)?\\s*[;:]?\\s*)\\d{3,}',
  'gi'
);

const BALANCE_LINE = new RegExp(
  '(?:الرصيد المتاح|الرصيد المتبقي|الرصيد|رصيدك|المتاح|الحد المتاح|الحد الائتماني المتاح|available balance|available limit|avail(?:able)?\\.? (?:bal(?:ance)?|limit)|avl\\.? bal|balance|bal)\\s*[:：]?\\s*(?:SAR|SR|ر\\.?\\s?س|ريال)?\\s*[\\d,]+(?:\\.\\d+)?\\s*(?:SAR|SR|ر\\.?\\s?س|ريال)?',
  'gi'
);

// Person names follow transfer labels.
const PERSON_AFTER = new RegExp(
  '((?:إلى|الى|للمستفيد|المستفيد|من|to|from|beneficiary|sender|المرسل|اسم)\\s*[:：]?\\s*)(?!TABBY|TAMARA|تابي|تمارا)([^\\n;,،]{2,40})',
  'gi'
);

const TRANSFER_WORDS = /(حوالة|تحويل|transfer|إيداع|ايداع|deposit|راتب|salary|remittance|received from|credited)/i;

export function sanitizeForLLM(body: string): string {
  let s = normalizeText(body);
  s = s.replace(/((?:رمز(?:\s?التحقق|\s?التفعيل)?|كلمة المرور|OTP|code|passcode|PIN)\s*[:：]?\s*)\d{3,8}/gi, '$1[CODE]');
  s = s.replace(IBAN, '[IBAN]');
  s = s.replace(EMAIL, '[EMAIL]');
  s = s.replace(BALANCE_LINE, '[BALANCE]');
  s = s.replace(LABEL_NUMBER, '$1[NUM]');
  s = s.replace(MASKED, '[NUM]');
  s = s.replace(LONG_DIGITS, '[NUM]');
  s = s.replace(PHONE, '[PHONE]');
  if (TRANSFER_WORDS.test(s)) {
    s = s.replace(PERSON_AFTER, (_m, label: string, who: string) => {
      // Keep account placeholders / countries, drop the human name.
      if (/^\s*\[/.test(who) || /^(?:حساب|account|a\/c|card|بطاقة)/i.test(who.trim())) return label + who;
      const country = /(مصر|egypt|india|الهند|pakistan|باكستان)/i.exec(who);
      return label + '[NAME]' + (country ? ` - ${country[1]}` : '');
    });
  }
  // Last 4 digits that slipped through after a card word ("ending 2299" handled above), and lone 4-digit tokens next to ;.
  s = s.replace(/\b\d{4}\s?;/g, '[NUM];');
  return s;
}

/** For tests and for the Edge Function guard: true when text still contains something sensitive. */
export function looksSensitive(s: string): boolean {
  return (
    IBAN.test(s) ||
    /[*xX•]{2,}\s?\d{2,}/.test(s) ||
    /\b\d{9,19}\b/.test(s) ||
    /(?:\+|00)966|\b05\d{8}\b/.test(s) ||
    /(?:الرصيد|balance|bal)\s*[:：]?\s*(?:SAR|ر\.?س)?\s*\d/i.test(s)
  );
}
