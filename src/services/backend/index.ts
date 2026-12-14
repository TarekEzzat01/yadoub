import { SupabaseBackend } from './supabase';
import type { BackendClient } from './types';
import type { LlmClassifier } from '../llm/types';

/** Single backend instance. Unconfigured (no env) → every call fails fast with BackendNotConfigured. */
export const backend: BackendClient = new SupabaseBackend();

/** LLM classification goes through our backend, never straight to a vendor (the API key stays server-side). */
export const backendClassifier: LlmClassifier = {
  classify: (text) => (backend.configured ? backend.classify(text) : Promise.resolve(null)),
};
