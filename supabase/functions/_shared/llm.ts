// Provider-agnostic classifier. Anthropic (Claude Haiku 5.5) today; swap the implementation, keep the contract.
import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0';
import { z } from 'npm:zod@4.6.7';
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk@1.20.0/helpers/zod';

export const CATEGORY_KEYS = [
  'groceries', 'dining', 'delivery', 'transport', 'fuel', 'shopping', 'electronics', 'health', 'bills',
  'subscriptions', 'housing', 'residency', 'remittance_eg', 'installments', 'education', 'entertainment',
  'travel', 'bank_fees', 'cash', 'transfers', 'income', 'other',
] as const;
export const KINDS = ['purchase', 'transfer_out', 'transfer_in', 'refund', 'fee', 'atm', 'salary', 'remittance', 'bnpl', 'card_payment'] as const;

export const LlmTxSchema = z.object({
  isTransaction: z.boolean(),
  kind: z.enum(KINDS).nullable(),
  direction: z.enum(['in', 'out']).nullable(),
  amount: z.number().nullable(),
  currency: z.string().nullable(),
  merchant: z.string().nullable(),
  category: z.enum(CATEGORY_KEYS).nullable(),
  confidence: z.number(),
});
export type LlmTx = z.infer<typeof LlmTxSchema>;

export interface LlmProvider {
  classify(sanitizedText: string): Promise<LlmTx | null>;
}

const SYSTEM = `You read one bank SMS or app notification from Saudi Arabia (Arabic or English) and extract the transaction.
Personal data was already removed and replaced with [NUM], [BALANCE], [NAME], [PHONE], [IBAN], [CODE].
Rules:
- amount is the transaction amount in its currency, never a balance or limit.
- merchant is the shop or service. A bank, wallet or payment app (Al Rajhi, SNB, stc pay, Apple Pay, mada) is never the merchant; use null.
- TABBY or TAMARA as the payee means kind "bnpl".
- International transfers are "remittance"; salary credits are "salary".
- category must be one of the given keys; use "other" only when nothing fits.
- If the text is not a completed money movement (OTP, promotion, declined, reminder), set isTransaction false.
- confidence is your probability (0-1) that every field is right.`;

export class AnthropicProvider implements LlmProvider {
  private client = new Anthropic(); // reads ANTHROPIC_API_KEY from the function's secrets
  async classify(text: string): Promise<LlmTx | null> {
    const response = await this.client.messages.parse({
      model: 'claude-haiku-5-5',
      max_tokens: 1024,
      output_config: { effort: 'low', format: zodOutputFormat(LlmTxSchema) },
      system: SYSTEM,
      messages: [{ role: 'user', content: text }],
    });
    // Haiku 5.5 has no server-side refusal fallback: a refusal means "ask the user instead".
    if (response.stop_reason === 'refusal') return null;
    return response.parsed_output ?? null;
  }
}
