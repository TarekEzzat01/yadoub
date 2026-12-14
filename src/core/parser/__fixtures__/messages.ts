/**
 * ⚠️ كل الرسايل هنا **وهمية** ومكتوبة بالإيد على شكل رسايل البنوك السعودية.
 * ALL MESSAGES BELOW ARE FICTIONAL. Card numbers, balances, names and refs are invented.
 */
import type { BankCode, TxKind } from '../../types';

export interface Fixture {
  name: string;
  sender: string;
  body: string;
  expect:
    | {
        status: 'parsed';
        kind: TxKind;
        amount: number; // halalas
        currency?: string;
        merchant?: string | null; // null = must be undefined
        last4?: string;
        balance?: number;
        bank?: BankCode;
        bnpl?: 'tabby' | 'tamara';
        amountSar?: number;
        remittanceCountry?: string;
      }
    | { status: 'ignored' | 'ambiguous' };
}

export const RECEIVED_AT = new Date('2026-12-14T15:00:00Z');

export const FIXTURES: Fixture[] = [
  // ───────── Al Rajhi (وهمي) ─────────
  {
    name: 'rajhi pos ar',
    sender: 'AlRajhiBank',
    body: 'شراء عبر نقاط البيع\nبطاقة: 4821;مدى-ابل باي\nمبلغ: SAR 62.50\nلدى: PANDA\nفي: 26-12-14 18:30',
    expect: { status: 'parsed', kind: 'purchase', amount: 6250, merchant: 'PANDA', last4: '4821', bank: 'alrajhi' },
  },
  {
    name: 'rajhi online tabby',
    sender: 'AlRajhiBank',
    body: 'شراء إنترنت\nبطاقة: 4821;مدى\nمن: TABBY\nمبلغ: SAR 100.25\nفي: 26-12-14 10:02',
    expect: { status: 'parsed', kind: 'bnpl', amount: 10025, merchant: 'TABBY', bnpl: 'tabby', last4: '4821' },
  },
  {
    name: 'rajhi transfer out',
    sender: 'AlRajhiBank',
    body: 'حوالة محلية صادرة\nمن: 9012\nمبلغ: SAR 500\nإلى: محمد أ\nالرصيد: SAR 3,410.00\n26-12-13 21:00',
    expect: { status: 'parsed', kind: 'transfer_out', amount: 50000, balance: 341000 },
  },
  {
    name: 'rajhi salary',
    sender: 'AlRajhiBank',
    body: 'إيداع راتب\nحساب: **9012\nمبلغ: SAR 10,000.00\nالرصيد: SAR 13,120.00',
    expect: { status: 'parsed', kind: 'salary', amount: 1000000, last4: '9012', balance: 1312000 },
  },
  {
    name: 'rajhi atm',
    sender: 'AlRajhiBank',
    body: 'سحب صراف آلي\nبطاقة: 4821;مدى\nمبلغ: SAR 300\nالرصيد: SAR 3,110.00',
    expect: { status: 'parsed', kind: 'atm', amount: 30000, balance: 311000 },
  },
  {
    name: 'rajhi remittance egypt',
    sender: 'AlRajhiBank',
    body: 'حوالة دولية صادرة عبر تحويل\nمبلغ: SAR 2,000.00\nإلى: أحمد م - مصر\nرسوم: SAR 15\nالرصيد: SAR 1,110.00',
    expect: { status: 'parsed', kind: 'remittance', amount: 200000, remittanceCountry: 'EG', balance: 111000 },
  },
  {
    name: 'rajhi refund',
    sender: 'AlRajhiBank',
    body: 'استرداد مبلغ\nبطاقة: 4821\nمبلغ: SAR 79.00\nمن: NOON\n26-12-12 11:11',
    expect: { status: 'parsed', kind: 'refund', amount: 7900, merchant: 'NOON' },
  },
  {
    name: 'rajhi otp',
    sender: 'AlRajhiBank',
    body: 'رمز التحقق: 4417 لعملية شراء بمبلغ 120 ر.س لا تشارك الرمز مع أحد',
    expect: { status: 'ignored' },
  },

  // ───────── SNB / Al Ahli (وهمي) ─────────
  {
    name: 'snb purchase en',
    sender: 'SNB-AlAhli',
    body: 'Purchase\nAmount: SAR 38.00\nAt: KUDU\nCard: **1234 mada\nBalance: SAR 2,082.00\nDate: 2026-12-14 14:10',
    expect: { status: 'parsed', kind: 'purchase', amount: 3800, merchant: 'KUDU', last4: '1234', balance: 208200, bank: 'snb' },
  },
  {
    name: 'snb purchase ar',
    sender: 'SNB-AlAhli',
    body: 'شراء\nمبلغ: 27.00 ر.س\nلدى: CAREEM\nبطاقة: *1234\nالرصيد: 2,055.00 ر.س',
    expect: { status: 'parsed', kind: 'purchase', amount: 2700, merchant: 'CAREEM', last4: '1234', balance: 205500 },
  },
  {
    name: 'snb credit card purchase foreign',
    sender: 'SNB-AlAhli',
    body: 'Credit Card Purchase\nAmount: USD 20.00 (SAR 75.30)\nAt: NETFLIX.COM\nCard: **5566 VISA\nAvailable Limit: SAR 7,880.00',
    expect: { status: 'parsed', kind: 'purchase', amount: 2000, currency: 'USD', amountSar: 7530, merchant: 'NETFLIX.COM', last4: '5566' },
  },
  {
    name: 'snb card payment',
    sender: 'SNB-AlAhli',
    body: 'Credit Card Payment\nAmount: SAR 1,000.00\nCard: **5566\nAvailable Limit: SAR 8,880.00',
    expect: { status: 'parsed', kind: 'card_payment', amount: 100000, last4: '5566' },
  },
  {
    name: 'snb incoming transfer',
    sender: 'SNB-AlAhli',
    body: 'Incoming Transfer\nAmount: SAR 250.00\nFrom: KHALID S\nAccount: **7788\nBalance: SAR 2,305.00',
    expect: { status: 'parsed', kind: 'transfer_in', amount: 25000, last4: '7788', balance: 230500 },
  },
  {
    name: 'snb promo',
    sender: 'SNB-AlAhli',
    body: 'عرض حصري! استمتع بخصم 20% عند استخدام بطاقتك في المطاعم المشاركة',
    expect: { status: 'ignored' },
  },

  // ───────── Riyad Bank (وهمي) ─────────
  {
    name: 'riyad inline en',
    sender: 'RiyadBank',
    body: 'Purchase of SAR 45.00 at STARBUCKS with card **3344 on 14/12/26 09:12. Available balance SAR 3,100.00',
    expect: { status: 'parsed', kind: 'purchase', amount: 4500, merchant: 'STARBUCKS', last4: '3344', balance: 310000, bank: 'riyad' },
  },
  {
    name: 'riyad inline ar',
    sender: 'RiyadBank',
    body: 'تم خصم مبلغ 112.40 ر.س من بطاقة مدى المنتهية ب 3344 لدى صيدلية النهدي بتاريخ 14/12/2026',
    expect: { status: 'parsed', kind: 'purchase', amount: 11240, merchant: 'صيدلية النهدي', last4: '3344' },
  },
  {
    name: 'riyad fee',
    sender: 'RiyadBank',
    body: 'رسوم إصدار بطاقة\nمبلغ: 28.75 ر.س\nحساب: **1100\nالرصيد: 3,071.25 ر.س',
    expect: { status: 'parsed', kind: 'fee', amount: 2875, balance: 307125 },
  },
  {
    name: 'riyad declined',
    sender: 'RiyadBank',
    body: 'Purchase of SAR 900.00 at EXTRA was declined due to insufficient balance',
    expect: { status: 'ignored' },
  },

  // ───────── stc bank (وهمي) ─────────
  {
    name: 'stc apple pay',
    sender: 'STCBANK',
    body: 'Apple Pay purchase\nAmount: 18.00 SAR\nMerchant: DUNKIN\nCard: ****7730\nBalance: 712.00 SAR',
    expect: { status: 'parsed', kind: 'purchase', amount: 1800, merchant: 'DUNKIN', last4: '7730', balance: 71200, bank: 'stcbank' },
  },
  {
    name: 'stc ar purchase',
    sender: 'stc bank',
    body: 'عملية شراء بمبلغ 64 ريال لدى هنقرستيشن بطاقة ****7730 الرصيد 648 ريال',
    expect: { status: 'parsed', kind: 'purchase', amount: 6400, merchant: 'هنقرستيشن', last4: '7730', balance: 64800 },
  },
  {
    name: 'stc transfer to own bank is not merchant',
    sender: 'STCBANK',
    body: 'Purchase\nAmount: 400.00 SAR\nMerchant: Al Rajhi Bank\nCard: ****7730',
    expect: { status: 'parsed', kind: 'transfer_out', amount: 40000, merchant: null },
  },
  {
    name: 'stc incoming',
    sender: 'STCBANK',
    body: 'تحويل وارد بمبلغ 150 ريال من سعد ع الرصيد 798 ريال',
    expect: { status: 'parsed', kind: 'transfer_in', amount: 15000, balance: 79800 },
  },
  {
    name: 'stc tamara',
    sender: 'STCBANK',
    body: 'Online purchase\nAmount: 166.67 SAR\nMerchant: TAMARA\nCard: ****7730',
    expect: { status: 'parsed', kind: 'bnpl', amount: 16667, bnpl: 'tamara' },
  },

  // ───────── Alinma (وهمي) ─────────
  {
    name: 'alinma pos',
    sender: 'alinma',
    body: 'شراء نقاط بيع مدى\nالمبلغ: 215.30 ريال\nالتاجر: TAMIMI MARKETS\nالبطاقة: 6011**\nالرصيد المتاح: 4,512.70 ريال',
    expect: { status: 'parsed', kind: 'purchase', amount: 21530, merchant: 'TAMIMI MARKETS', balance: 451270, bank: 'alinma' },
  },
  {
    name: 'alinma sadad bill',
    sender: 'alinma',
    body: 'سداد فاتورة\nالمبلغ: 230.00 ريال\nالمفوتر: STC\nالحساب: **4410\nالرصيد المتاح: 4,282.70 ريال',
    expect: { status: 'parsed', kind: 'purchase', amount: 23000, merchant: 'STC', last4: '4410' },
  },
  {
    name: 'alinma iqama fee',
    sender: 'alinma',
    body: 'سداد حكومي\nالمبلغ: 650.00 ريال\nالجهة: الجوازات - تجديد إقامة\nالحساب: **4410',
    expect: { status: 'parsed', kind: 'purchase', amount: 65000, merchant: 'الجوازات - تجديد إقامة' },
  },
  {
    name: 'alinma arabic digits',
    sender: 'alinma',
    body: 'شراء\nالمبلغ: ٩٩٫٥٠ ريال\nالتاجر: JARIR\nالبطاقة: **٦٠١١',
    expect: { status: 'parsed', kind: 'purchase', amount: 9950, merchant: 'JARIR', last4: '6011' },
  },

  // ───────── Albilad (وهمي) ─────────
  {
    name: 'albilad pos en',
    sender: 'BankAlbilad',
    body: 'POS Purchase SAR 320.00 at IKEA using card ending 2299. Bal: SAR 1,845.00',
    expect: { status: 'parsed', kind: 'purchase', amount: 32000, merchant: 'IKEA', last4: '2299', balance: 184500, bank: 'albilad' },
  },
  {
    name: 'albilad enjaz remittance',
    sender: 'BankAlbilad',
    body: 'International Transfer via Enjaz\nAmount: SAR 1,500.00\nTo: MONA A, Egypt\nFees: SAR 10.00\nBal: SAR 345.00',
    expect: { status: 'parsed', kind: 'remittance', amount: 150000, remittanceCountry: 'EG', balance: 34500 },
  },
  {
    name: 'albilad login info',
    sender: 'BankAlbilad',
    body: 'تم تسجيل الدخول إلى تطبيق البلاد الساعة 10:15',
    expect: { status: 'ignored' },
  },

  // ───────── ANB (وهمي) ─────────
  {
    name: 'anb purchase ar',
    sender: 'ANB',
    body: 'شراء عبر الإنترنت\nبقيمة: 349.00 SAR\nلدى: AMAZON.SA\nبطاقة ائتمانية: **8890\nالحد المتاح: 9,651.00 SAR',
    expect: { status: 'parsed', kind: 'purchase', amount: 34900, merchant: 'AMAZON.SA', last4: '8890', bank: 'anb' },
  },
  {
    name: 'anb salary en',
    sender: 'ANB',
    body: 'Salary credited to your account **2211 Amount SAR 8,500.00 Balance SAR 9,020.00',
    expect: { status: 'parsed', kind: 'salary', amount: 850000, last4: '2211', balance: 902000 },
  },
  {
    name: 'anb uber',
    sender: 'ANB',
    body: 'Purchase\nAmount: SAR 31.20\nAt: UBER *TRIP\nCard: **8890',
    expect: { status: 'parsed', kind: 'purchase', amount: 3120, merchant: 'UBER *TRIP' },
  },

  // ───────── SAB (وهمي) ─────────
  {
    name: 'sab purchase en',
    sender: 'SAB',
    body: 'SAB: Purchase SAR 86.00 at LULU HYPERMARKET Card xx4455 14/12/2026 19:40 Avl Bal SAR 2,914.00',
    expect: { status: 'parsed', kind: 'purchase', amount: 8600, merchant: 'LULU HYPERMARKET', last4: '4455', balance: 291400, bank: 'sab' },
  },
  {
    name: 'sab mada ar',
    sender: 'SAB',
    body: 'ساب: شراء مدى بمبلغ 23.50 ر.س لدى ALBAIK بطاقة xx4455 الرصيد 2,890.50 ر.س',
    expect: { status: 'parsed', kind: 'purchase', amount: 2350, merchant: 'ALBAIK', last4: '4455', balance: 289050 },
  },
  {
    name: 'sab internal transfer',
    sender: 'SAB',
    body: 'SAB: Internal transfer SAR 1,000.00 from a/c xx1001 to a/c xx1002',
    expect: { status: 'parsed', kind: 'transfer_out', amount: 100000 },
  },
  {
    name: 'sab tabby refund',
    sender: 'SAB',
    body: 'SAB: Refund SAR 401.00 from TABBY to card xx4455',
    expect: { status: 'parsed', kind: 'refund', amount: 40100, bnpl: 'tabby' },
  },

  // ───────── Generic / edge cases (وهمي) ─────────
  {
    name: 'unknown sender clear message',
    sender: '+966500000000',
    body: 'Purchase\nAmount: SAR 54.00\nAt: MCDONALDS\nCard: **0001',
    expect: { status: 'parsed', kind: 'purchase', amount: 5400, merchant: 'MCDONALDS' },
  },
  {
    name: 'ambiguous amount only',
    sender: 'AlRajhiBank',
    body: 'عملية بمبلغ 75 ريال على حسابك **9012',
    expect: { status: 'ambiguous' },
  },
  {
    name: 'ambiguous purchase no merchant',
    sender: 'RiyadBank',
    body: 'Purchase SAR 140.00 card **3344',
    expect: { status: 'ambiguous' },
  },
  {
    name: 'purchase big amount',
    sender: 'SNB-AlAhli',
    body: 'Purchase\nAmount: SAR 1,249,999.99\nAt: TOYOTA ABDUL LATIF JAMEEL\nCard: **1234',
    expect: { status: 'parsed', kind: 'purchase', amount: 124999999 },
  },
  {
    name: 'egp purchase',
    sender: 'SNB-AlAhli',
    body: 'Purchase\nAmount: EGP 850.00 (SAR 64.10)\nAt: VODAFONE EG\nCard: **5566',
    expect: { status: 'parsed', kind: 'purchase', amount: 85000, currency: 'EGP', amountSar: 6410 },
  },
  {
    name: 'mobily bill',
    sender: 'alinma',
    body: 'سداد فاتورة\nالمبلغ: 115.00 ريال\nالتاجر: MOBILY\nالحساب: **4410',
    expect: { status: 'parsed', kind: 'purchase', amount: 11500, merchant: 'MOBILY' },
  },
];
