import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { BackendClient } from './types';
import { BackendNotConfigured } from './types';
import type { LlmTx } from '../llm/types';
import type { FxCache } from '../../core/remittance';

const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL;
const ANON = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY; // publishable key: safe in the app, RLS protects data
const BUCKET = 'backups';

/** Auth session persisted in the Keychain/Keystore, not AsyncStorage. */
const secureStorage = {
  getItem: (k: string) => (Platform.OS === 'web' ? Promise.resolve(null) : SecureStore.getItemAsync(k)),
  setItem: (k: string, v: string) => (Platform.OS === 'web' ? Promise.resolve() : SecureStore.setItemAsync(k, v)),
  removeItem: (k: string) => (Platform.OS === 'web' ? Promise.resolve() : SecureStore.deleteItemAsync(k)),
};

export class SupabaseBackend implements BackendClient {
  private sb: SupabaseClient | null;
  constructor() {
    this.sb = URL_ && ANON ? createClient(URL_, ANON, { auth: { storage: secureStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;
  }
  get configured() {
    return this.sb !== null;
  }
  private get c(): SupabaseClient {
    if (!this.sb) throw new BackendNotConfigured();
    return this.sb;
  }

  async signInWithApple(identityToken: string, nonce?: string) {
    const { data, error } = await this.c.auth.signInWithIdToken({ provider: 'apple', token: identityToken, nonce });
    if (error || !data.user) throw error ?? new Error('apple sign-in failed');
    return { userId: data.user.id };
  }
  async signInWithGoogle(idToken: string) {
    const { data, error } = await this.c.auth.signInWithIdToken({ provider: 'google', token: idToken });
    if (error || !data.user) throw error ?? new Error('google sign-in failed');
    return { userId: data.user.id };
  }
  /**
   * No accounts in the MVP (Q4): a silent anonymous session gives the server a user id for
   * entitlement checks and rate limits. No email, no name. Requires "anonymous sign-ins" on in Supabase.
   */
  async ensureSession() {
    if (!this.sb) return null;
    const { data } = await this.sb.auth.getSession();
    if (data.session?.user) return data.session.user.id;
    const { data: d, error } = await this.sb.auth.signInAnonymously();
    if (error || !d.user) return null;
    return d.user.id;
  }
  async signOut() {
    await this.c.auth.signOut();
  }
  async currentUserId() {
    if (!this.sb) return null;
    return (await this.sb.auth.getUser()).data.user?.id ?? null;
  }

  async fetchFx(): Promise<FxCache | null> {
    if (!this.sb) return null;
    const { data, error } = await this.sb.functions.invoke<{ date: string | null; rates: Record<string, number> | null }>('fx', { method: 'GET' });
    if (error || !data?.date || !data.rates) return null;
    return { date: data.date, rates: data.rates };
  }

  async classify(sanitizedText: string): Promise<LlmTx | null> {
    const { data, error } = await this.c.functions.invoke<{ result: LlmTx | null }>('classify', { body: { text: sanitizedText } });
    if (error) throw error;
    return data?.result ?? null;
  }

  async uploadBackup(ciphertext: Uint8Array) {
    const uid = await this.currentUserId();
    if (!uid) throw new Error('sign in first');
    const { error } = await this.c.storage.from(BUCKET).upload(`${uid}/backup.ydb`, ciphertext, { upsert: true, contentType: 'application/octet-stream' });
    if (error) throw error;
    return { uploadedAt: new Date().toISOString() };
  }
  async downloadBackup() {
    const uid = await this.currentUserId();
    if (!uid) return null;
    const { data, error } = await this.c.storage.from(BUCKET).download(`${uid}/backup.ydb`);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  }
  async deleteAccount() {
    const { error } = await this.c.functions.invoke('delete-account', { body: {} });
    if (error) throw error;
    await this.c.auth.signOut();
  }
}
