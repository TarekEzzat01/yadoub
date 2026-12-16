import { normalizeDigits, parseAmount, type Halalas } from '../money';
import type { BankCode, ParseResult, ParsedTx, TxKind, Direction, BnplProvider } from '../types';
import { BANKS, bankFromSender, isFinancialInstitution } from './banks';
import { detectCountry, looksExternal } from '../remittance';

/**
 * Rule-based parser for Saudi bank SMS / notifications.
 * Saudi bank messages share a "label: value" shape (Arabic or English), so we extract
 * labeled fields generically and detect the transaction kind from keyword tables.
 * Per-bank quirks live in `BANK_QUIRKS`.
 */

const CUR = '(SAR|SR|S\\.R|ر\\.?\\s?س|ريال(?:\\s?سعودي)?|USD|EUR|GBP|AED|EGP|KWD|BHD|QAR|OMR|JOD|TRY|\\$)';
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,3})?|\\d+(?:\\.\\d{1,3})?)';

const CURRENCY_MAP: Record<string, string> = { $: 'USD', SR: 'SAR', 'S.R': 'SAR' };
function normCurrency(c: string): string {
  const up = c.toUpperCase().replace(/\s/g, '');
  if (/^(ر\.?س|ريال)/.test(c)) return 'SAR';
  return CURRENCY_MAP[up] ?? up;
}

export function normalizeText(s: string): string {
  return normalizeDigits(s)
    .replace(/[‎‏‪-‮⁦-⁩]/g, '') // bidi marks
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

// ---------- ignore rules ----------
const OTP = /(رمز التحقق|رمز التفعيل|كلمة المرور لمرة|الرمز السري|OTP|one[- ]time|verification code|passcode|لا تشارك الرمز|do not share)/i;
const PROMO = /(عرض|خصم حصري|استمتع|offer|promo|cashback offer|win|اربح|قسّط مشترياتك)/i;
const DECLINED = /(declined|رفض|مرفوضة|لم تتم|failed|غير ناجحة|insufficient)/i;
const INFO = /(تم تحديث|تم تفعيل|activated|updated your|login|تسجيل الدخول|تم إضافة البطاقة|added to apple pay)/i;

// ---------- kind keywords (order matters: most specific first) ----------
const KIND_RULES: { kind: TxKind; direction: Direction; re: RegExp }[] = [
  { kind: 'refund', direction: 'in', re: /(استرداد|استرجاع|مرتجع|عكس عملية|refund|reversal|returned|credit reversal)/i },
  { kind: 'salary', direction: 'in', re: /(راتب|رواتب|salary|payroll)/i },
  { kind: 'remittance', direction: 'out', re: /(حوالة دولية|حوالة خارجية|تحويل دولي|حوالة سريعة صادرة|international transfer|remittance|western union|ويسترن يونيون)/i },
  { kind: 'card_payment', direction: 'out', re: /(سداد بطاقة|سداد البطاقة الائتمانية|credit card payment|card payment received)/i },
  { kind: 'atm', direction: 'out', re: /(سحب نقدي|سحب صراف|صراف آلي|atm withdrawal|cash withdrawal|سحب)/i },
  // A labelled fee line ("رسوم: 15") inside a transfer message is the fee OF that transfer, not a fee transaction.
  { kind: 'fee', direction: 'out', re: /(رسوم(?!\s*(?:التحويل)?\s*[:：])|عمولة(?!\s*[:：])|fees?\b(?!\s*[:：])|charges?\b(?!\s*[:：])|ضريبة القيمة المضافة على الرسوم)/i },
  { kind: 'transfer_in', direction: 'in', re: /(حوالة واردة|تحويل وارد|حوالة محلية واردة|incoming transfer|transfer received|إيداع|ايداع|deposit|credited to your|received from)/i },
  { kind: 'transfer_out', direction: 'out', re: /(حوالة صادرة|تحويل صادر|حوالة محلية صادرة|حوالة داخلية|outgoing transfer|transfer sent|transferred to|internal transfer|تحويل بين حساباتك|حوالة فورية|سريع)/i },
  { kind: 'purchase', direction: 'out', re: /(شراء|مشتريات|نقاط البيع|سداد فاتورة|سداد|مدفوعات|purchase|pos\b|e-?commerce|online|apple pay|mada pay|paid|payment to|debited|خصم)/i },
];


// ---------- field labels ----------
const L_AMOUNT = '(?:المبلغ|مبلغ|بمبلغ|بقيمة|قيمة|القيمة|amount|amt|for|of)';
const L_BAL = '(?:الرصيد المتاح|الرصيد المتبقي|الرصيد|رصيدك|المتاح|available balance|avail(?:able)?\\.? bal(?:ance)?|balance|bal)';
const L_LIMIT = '(?:الحد المتاح|الحد الائتماني المتاح|available limit|avail(?:able)?\\.? limit)';
const L_MERCHANT = '(?:لدى|عند|التاجر|المتجر|المفوتر|الجهة|merchant|mer|biller|at|from|من|to|إلى|الى|المستفيد|beneficiary)';
const L_CARD = '(?:بطاقة(?:\\s?(?:مدى|ائتمانية|ائتمان|فيزا|ماستركارد))?|البطاقة|card|من حساب|الحساب|حساب|account|acc|a/c|ending|المنتهية ب|منتهية)';

const STOP = '(?=\\s*(?:\\n|;|،|,\\s|\\.\\s|\\.$|$|\\s(?:with|using|on|via|card|بطاقة|عبر|في\\s|بتاريخ|الرصيد|balance|avail|bal\\b|amount|مبلغ|بمبلغ|ref|رقم)))';

function m(re: RegExp, s: string) {
  const r = re.exec(s);
  return r ?? null;
}

function findAmountAfter(label: string, s: string): { amount: Halalas; currency: string } | null {
  const a = m(new RegExp(`${label}\\s*[:：]?\\s*${CUR}\\s*${NUM}`, 'i'), s);
  if (a) return { amount: parseAmount(a[2])!, currency: normCurrency(a[1]) };
  const b = m(new RegExp(`${label}\\s*[:：]?\\s*${NUM}\\s*${CUR}`, 'i'), s);
  if (b) return { amount: parseAmount(b[1])!, currency: normCurrency(b[2]) };
  return null;
}

function findAnyAmount(s: string): { amount: Halalas; currency: string; index: number } | null {
  const a = m(new RegExp(`${CUR}\\s*${NUM}`, 'i'), s);
  const b = m(new RegExp(`${NUM}\\s*${CUR}`, 'i'), s);
  const pick = [a && { amount: parseAmount(a[2])!, currency: normCurrency(a[1]), index: a.index }, b && { amount: parseAmount(b[1])!, currency: normCurrency(b[2]), index: b.index }]
    .filter(Boolean)
    .sort((x, y) => x!.index - y!.index)[0];
  return pick ?? null;
}

function extractBalance(s: string): Halalas | undefined {
  return findAmountAfter(L_BAL, s)?.amount;
}

function extractLast4(s: string): string | undefined {
  const r = m(new RegExp(`${L_CARD}\\s*[:：]?\\s*(?:رقم\\s*)?(?:mada|مدى|visa|فيزا|mastercard)?\\s*[;:]?\\s*[*xX#•.]*\\s*(\\d{4,})`, 'i'), s);
  if (r) return r[1].slice(-4);
  const r2 = m(/[*xX•]{2,}\s*(\d{4})\b/, s);
  return r2?.[1];
}

const CITY_TAIL = /\s+((?:KSA|SA|SAU|RIYADH|JEDDAH|DAMMAM|KHOBAR|AL KHOBAR|MAKKAH|MECCA|MADINAH|MEDINA|TABUK|ABHA|TAIF|BURAIDAH|الرياض|جدة|الدمام|الخبر|مكة|المدينة|تبوك|أبها|الطائف|بريدة)\b.*)$/i;

/** City/branch tail of a merchant string ("HALFMILLION RIYADH" → "RIYADH"), kept separately. */
function merchantTail(raw: string): string | undefined {
  const t = CITY_TAIL.exec(raw.replace(/^[\s:：\-–]+/, ''))?.[1];
  const v = t?.replace(/\b(?:KSA|SA|SAU)\b/gi, '').replace(/[\s.;,،]+$/, '').trim();
  return v || undefined;
}

function cleanMerchant(raw: string): string | undefined {
  let v = raw
    .replace(/^[\s:：\-–]+/, '')
    .replace(CITY_TAIL, '')
    .replace(/[\s.;,،]+$/, '')
    .trim();
  if (!v || v.length < 2) return undefined;
  if (/^(?:حساب|بطاقة|card|account|acc|your|رقم|\*|\d+$)/i.test(v)) return undefined;
  if (v.length > 40) v = v.slice(0, 40).trim();
  return v;
}

function extractMerchant(s: string, kind: TxKind): { name: string; tail?: string } | undefined {
  // Labeled lines first: "لدى: PANDA" / "At: STARBUCKS" / "من: TABBY"
  const lines = s.split('\n');
  const label = new RegExp(`^\\s*${L_MERCHANT}\\s*[:：]\\s*(.+)$`, 'i');
  for (const line of lines) {
    const r = label.exec(line);
    if (r) {
      const v = cleanMerchant(r[1]);
      if (v && !/^(?:حساب|بطاقة)/.test(v)) return { name: v, tail: merchantTail(r[1]) };
    }
  }
  // Inline: "at STARBUCKS on", "لدى بنده بطاقة"
  const inlineLabels = kind === 'transfer_out' || kind === 'remittance' ? '(?:to|إلى|الى|للمستفيد|المستفيد)' : kind === 'transfer_in' ? '(?:from|من)' : '(?:لدى|عند|at|from|من|to|إلى|الى)';
  const re = new RegExp(`(?:^|\\s)${inlineLabels}\\s+(?!حساب|بطاقة|card|account|your|رقم)([^\\n;]+?)${STOP}`, 'i');
  const r = re.exec(s);
  if (r) {
    const v = cleanMerchant(r[1]);
    return v ? { name: v, tail: merchantTail(r[1]) } : undefined;
  }
  return undefined;
}

/** Card network when the message names it. */
function extractNetwork(s: string): ParsedTx['network'] {
  if (/\b(?:mada)\b|مدى/i.test(s)) return 'mada';
  if (/\bvisa\b|فيزا/i.test(s) && !/visa fee|تأشيرة/i.test(s)) return 'visa';
  if (/master\s?card|ماستر\s?كارد/i.test(s)) return 'mastercard';
  return undefined;
}

function extractDate(s: string, receivedAt: Date): string | undefined {
  // 2026-12-14 18:30 | 26-12-14 18:30 | 14/12/2026 18:30 | 14/12/26 18:30
  let r = m(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/, s);
  let y: number, mo: number, d: number, hh = 0, mm = 0;
  if (r) {
    [y, mo, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
    hh = Number(r[4] ?? 0);
    mm = Number(r[5] ?? 0);
  } else {
    r = m(/(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/, s);
    if (!r) return undefined;
    const a = Number(r[1]);
    const c = Number(r[3]);
    // yy-mm-dd (Al Rajhi style) vs dd/mm/yy
    if (r[0].includes('-') && r[3].length === 2 && a > 12 && Number(r[2]) <= 12 && c <= 31 && a >= 20) {
      [y, mo, d] = [2000 + a, Number(r[2]), c];
    } else {
      [d, mo, y] = [a, Number(r[2]), c < 100 ? 2000 + c : c];
    }
    hh = Number(r[4] ?? 0);
    mm = Number(r[5] ?? 0);
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return undefined;
  const dt = new Date(Date.UTC(y, mo - 1, d, hh - 3, mm)); // KSA = UTC+3
  // Sanity: not more than 60 days from receipt.
  if (Math.abs(dt.getTime() - receivedAt.getTime()) > 60 * 86400_000) return undefined;
  return dt.toISOString();
}

function detectKind(s: string): { kind: TxKind; direction: Direction } | null {
  for (const r of KIND_RULES) if (r.re.test(s)) return { kind: r.kind, direction: r.direction };
  return null;
}

function detectBnpl(s: string): BnplProvider | undefined {
  if (/tabby|تابي/i.test(s)) return 'tabby';
  if (/tamara|تمارا/i.test(s)) return 'tamara';
  return undefined;
}

export interface ParseInput {
  body: string;
  sender?: string | null;
  bankHint?: BankCode | null;
  receivedAt?: Date;
}

export function parseMessage({ body, sender, bankHint, receivedAt = new Date() }: ParseInput): ParseResult {
  const s = normalizeText(body);
  const bank = bankHint ?? bankFromSender(sender) ?? guessBankFromBody(s);

  if (OTP.test(s)) return { status: 'ignored', bank, reason: 'otp' };
  if (DECLINED.test(s)) return { status: 'ignored', bank, reason: 'declined' };

  const kd = detectKind(s);
  const labeled = findAmountAfter(L_AMOUNT, s);
  const any = labeled ?? findAnyAmount(s);

  if (!any) {
    if (PROMO.test(s) || INFO.test(s)) return { status: 'ignored', bank, reason: 'no_amount' };
    return { status: 'ignored', bank, reason: 'no_amount' };
  }
  if (!kd) {
    if (PROMO.test(s)) return { status: 'ignored', bank, reason: 'promo' };
    return { status: 'ambiguous', bank, reason: 'unknown_kind', amount: any.amount };
  }

  let { kind, direction } = kd;
  const tx: ParsedTx = {
    kind,
    direction,
    amount: any.amount,
    currency: any.currency,
    confidence: labeled ? 0.95 : 0.85,
  };

  // Foreign currency: look for the SAR equivalent ("ما يعادل SAR 75.30" / "(SAR 75.30)")
  if (tx.currency !== 'SAR') {
    const eq = m(new RegExp(`(?:ما يعادل|يعادل|equivalent(?: to)?|equiv\\.?|\\()\\s*(?:SAR|ر\\.?\\s?س)\\s*${NUM}`, 'i'), s) ?? m(new RegExp(`(?:ما يعادل|يعادل|equivalent(?: to)?|\\()\\s*${NUM}\\s*(?:SAR|ر\\.?\\s?س)`, 'i'), s);
    if (eq) tx.amountSar = parseAmount(eq[1]) ?? undefined;
  }

  // Balance: remove the amount occurrence first so "balance" never steals the tx amount.
  const bal = extractBalance(s);
  if (bal !== undefined && !(labeled === null && bal === tx.amount && /رصيد|balance/i.test(s.slice(0, (any as { index?: number }).index ?? 0)))) {
    tx.balanceAfter = bal;
  }
  const lim = findAmountAfter(L_LIMIT, s);
  if (lim) {
    tx.availableLimit = lim.amount;
    if (tx.balanceAfter === lim.amount) delete tx.balanceAfter;
  }

  tx.last4 = extractLast4(s);
  tx.occurredAt = extractDate(s, receivedAt);

  const bnpl = detectBnpl(s);
  let merchant = extractMerchant(s, kind);

  if (bnpl && bank !== 'tabby' && bank !== 'tamara') {
    tx.bnpl = bnpl;
    if (kind === 'refund') {
      tx.bnplRefund = true;
    } else if (direction === 'out') {
      kind = tx.kind = 'bnpl';
    }
    merchant = { name: bnpl.toUpperCase() };
  }

  // Journey 8: a transfer out to a foreign country / currency / non-Saudi IBAN is an external transfer.
  if (kind === 'transfer_out' && looksExternal(s)) kind = tx.kind = 'remittance';
  if (kind === 'remittance') {
    const c = detectCountry(s);
    if (c) tx.remittanceCountry = c.code;
    const fee = findAmountAfter('(?:رسوم التحويل|رسوم|العمولة|عمولة|fees?|charges?)', s);
    if (fee && fee.amount < tx.amount) tx.feeH = fee.amount;
  }

  // Rule: a bank / wallet is never a merchant.
  if (merchant && isFinancialInstitution(merchant.name)) {
    merchant = undefined;
    if (kind === 'purchase') {
      tx.kind = 'transfer_out';
      tx.confidence = Math.min(tx.confidence, 0.7);
    }
  }
  if (merchant) {
    tx.merchantRaw = merchant.name;
    if (merchant.tail) tx.merchantBranch = merchant.tail;
  }
  const network = extractNetwork(s);
  if (network) tx.network = network;

  // A purchase with no merchant is still useful, but less certain.
  if (tx.kind === 'purchase' && !merchant) tx.confidence = Math.min(tx.confidence, 0.5);

  if (tx.confidence < 0.6) return { status: 'ambiguous', bank, reason: 'low_confidence', amount: tx.amount };

  return { status: 'parsed', bank, tx, parser: `rules:${bank ?? 'generic'}` };
}

function guessBankFromBody(s: string): BankCode | null {
  for (const b of Object.values(BANKS)) {
    if (b.code === 'tabby' || b.code === 'tamara') continue;
    if (b.selfNames.test(s)) return b.code;
  }
  return null;
}
