import type { LlmTx } from '../llm/types';
import type { FxCache } from '../../core/remittance';

/**
 * Everything the app needs from a server. Supabase implements it today (D-007);
 * a NestJS + Prisma backend would implement the same interface and nothing else changes.
 */
export interface BackendClient {
  readonly configured: boolean;
  signInWithApple(identityToken: string, nonce?: string): Promise<{ userId: string }>;
  signInWithGoogle(idToken: string): Promise<{ userId: string }>;
  /** Anonymous session (no account). Returns the user id, or null if offline / not configured. */
  ensureSession(): Promise<string | null>;
  signOut(): Promise<void>;
  currentUserId(): Promise<string | null>;
  /** Sanitized text only (see core/sanitize). Pro only; the server re-checks entitlement and rate limits. */
  classify(sanitizedText: string): Promise<LlmTx | null>;
  uploadBackup(ciphertext: Uint8Array): Promise<{ uploadedAt: string }>;
  downloadBackup(): Promise<Uint8Array | null>;
  /** Deletes the auth user, backups and entitlement rows on the server. */
  deleteAccount(): Promise<void>;
  /** Daily SAR exchange rates (no user data in the request). Null when offline / unavailable. */
  fetchFx(): Promise<FxCache | null>;
}

export class BackendNotConfigured extends Error {
  constructor() {
    super('Backend not configured: set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY');
  }
}
