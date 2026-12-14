import type { TxKind } from '../../core/types';

/** What the LLM returns for an ambiguous (already sanitized) message. */
export interface LlmTx {
  isTransaction: boolean;
  kind: TxKind | null;
  direction: 'in' | 'out' | null;
  amount: number | null; // SAR, decimal
  currency: string | null;
  merchant: string | null;
  category: string | null; // one of our category keys
  confidence: number; // 0..1
}

/**
 * Provider-agnostic classifier. The app talks to our backend (Supabase Edge Function today),
 * never to an LLM vendor directly, so swapping Anthropic or the backend doesn't touch screens.
 */
export interface LlmClassifier {
  classify(sanitizedText: string): Promise<LlmTx | null>;
}
