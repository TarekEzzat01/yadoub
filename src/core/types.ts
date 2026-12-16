import type { Halalas } from './money';

export type BankCode =
  | 'alrajhi'
  | 'snb'
  | 'riyad'
  | 'stcbank'
  | 'alinma'
  | 'albilad'
  | 'anb'
  | 'sab'
  | 'tabby'
  | 'tamara';

export type TxKind =
  | 'purchase'
  | 'transfer_out'
  | 'transfer_in'
  | 'refund'
  | 'fee'
  | 'atm'
  | 'salary'
  | 'remittance'
  | 'bnpl'
  | 'card_payment';

export type Direction = 'out' | 'in';

export type BnplProvider = 'tabby' | 'tamara';

export interface ParsedTx {
  kind: TxKind;
  direction: Direction;
  amount: Halalas;
  currency: string; // ISO 4217
  /** Amount in SAR when the message states it (foreign currency purchases). */
  amountSar?: Halalas;
  merchantRaw?: string;
  /** Branch / city tail of the merchant string, when present ("RIYADH", "23"). */
  merchantBranch?: string;
  last4?: string;
  /** Card network when the message names it. */
  network?: 'mada' | 'visa' | 'mastercard';
  balanceAfter?: Halalas;
  /** Credit cards: available limit stated in the message. */
  availableLimit?: Halalas;
  occurredAt?: string; // ISO
  bnpl?: BnplProvider;
  /** BNPL provider refund (money back from tabby/tamara). */
  bnplRefund?: boolean;
  /** Remittance destination country when stated. */
  remittanceCountry?: string;
  /** Transfer fee when the message states it (shown separately, journey 8). */
  feeH?: Halalas;
  confidence: number; // 0..1
}

export type ParseResult =
  | { status: 'parsed'; bank: BankCode | null; tx: ParsedTx; parser: string }
  | { status: 'ambiguous'; bank: BankCode | null; reason: string; amount?: Halalas }
  | { status: 'ignored'; bank: BankCode | null; reason: string };

/** Hint from a BNPL app notification (Android) — carries the store name. */
export interface BnplHint {
  provider: BnplProvider;
  amount: Halalas;
  merchantName?: string;
  installments?: number;
  kind: 'purchase' | 'installment' | 'refund' | 'reminder';
}
