import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

function isSafeSupabaseUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

/**
 * Defense-in-depth check so an accidentally pasted Supabase `service_role` JWT
 * or `sb_secret_...` key is rejected before initializing a browser client.
 * Explicitly allows public `sb_publishable_...` keys and legacy `anon` JWTs.
 */
export function isServiceRoleJwt(token: string): boolean {
  if (token.startsWith('sb_secret_')) return true;
  if (token.startsWith('sb_publishable_')) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const jsonText = atob(padded);
    const payload = JSON.parse(jsonText) as Record<string, unknown>;
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

export function resolveSupabaseConfig(
  rawUrl: unknown,
  rawAnonKey: unknown
): SupabaseEnvConfig | null {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const anonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';
  if (!url || !anonKey) return null;
  if (!isSafeSupabaseUrl(url)) return null;
  if (isServiceRoleJwt(anonKey)) return null;
  return { url, anonKey };
}

export const SUPABASE_AUTH_STORAGE_KEY = 'dw:supabase:auth';

let cachedClient: SupabaseClient | null = null;
let initialized = false;

export function getSupabaseConfig(): SupabaseEnvConfig | null {
  const env = (typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env
    : {}) as Record<string, unknown>;
  return resolveSupabaseConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
}

export function isAuthConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (initialized) return cachedClient;
  initialized = true;
  const config = getSupabaseConfig();
  if (!config) return null;

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: SUPABASE_AUTH_STORAGE_KEY,
    },
  });
  return cachedClient;
}
