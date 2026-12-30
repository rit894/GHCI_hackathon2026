import type { LanguageCode } from '../types/lesson.ts';
import type { UserPreferences } from './progressStore.ts';

export type UserRole = 'learner' | 'reviewer';

export interface AuthUserProfile {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  /** Strictly read-only on client; public sign-up always creates 'learner'. */
  role: UserRole;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  needsEmailVerification?: boolean;
  user?: AuthUserProfile | null;
}

export interface AuthProviderClient {
  getCurrentUser(): Promise<AuthUserProfile | null>;
  onAuthChange(cb: (user: AuthUserProfile | null, event: string) => void): () => void;
  signUp(email: string, password: string, displayName: string): Promise<AuthActionResult>;
  signIn(email: string, password: string): Promise<AuthActionResult>;
  signOut(): Promise<void>;
  sendPasswordReset(email: string, redirectTo: string): Promise<AuthActionResult>;
  updatePassword(newPassword: string): Promise<AuthActionResult>;
  updateDisplayName(userId: string, displayName: string): Promise<AuthActionResult>;
  saveRemotePreferences?(userId: string, prefs: UserPreferences): Promise<void>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email: string, lang: LanguageCode): string | null {
  const clean = email.trim();
  if (!clean) {
    return lang === 'ta'
      ? 'மின்னஞ்சல் முகவரியை உள்ளிடவும்.'
      : 'Please enter an email address.';
  }
  if (!EMAIL_RE.test(clean) || clean.length > 254) {
    return lang === 'ta'
      ? 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.'
      : 'Please enter a valid email address.';
  }
  return null;
}

export function validatePassword(
  password: string,
  lang: LanguageCode,
  mode: 'login' | 'signup'
): string | null {
  if (!password) {
    return lang === 'ta' ? 'கடவுச்சொல்லை உள்ளிடவும்.' : 'Please enter a password.';
  }
  if (mode === 'signup' && password.length < 8) {
    return lang === 'ta'
      ? 'கடவுச்சொல் குறைந்தது 8 எழுத்துகள் இருக்க வேண்டும்.'
      : 'Password must be at least 8 characters long.';
  }
  return null;
}

export function validateDisplayName(name: string, lang: LanguageCode): string | null {
  const clean = name.trim();
  if (clean.length > 60) {
    return lang === 'ta'
      ? 'பெயர் 60 எழுத்துகளுக்குள் இருக்க வேண்டும்.'
      : 'Display name must be 60 characters or fewer.';
  }
  return null;
}

export function mapAuthErrorToMessage(rawMessage: string, lang: LanguageCode): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid_credentials')) {
    return lang === 'ta'
      ? 'மின்னஞ்சல் அல்லது கடவுச்சொல் தவறானது.'
      : 'Incorrect email or password.';
  }
  if (lower.includes('email not confirmed')) {
    return lang === 'ta'
      ? 'உள்நுழையும் முன் உங்கள் மின்னஞ்சலைச் சரிபார்க்கவும்.'
      : 'Please verify your email address before logging in.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return lang === 'ta'
      ? 'இந்த மின்னஞ்சலில் ஏற்கனவே கணக்கு உள்ளது. உள்நுழையவும்.'
      : 'An account with this email already exists. Please log in instead.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return lang === 'ta'
      ? 'பல முயற்சிகள் செய்யப்பட்டன. சிறிது நேரம் கழித்து முயலவும்.'
      : 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return lang === 'ta'
      ? 'இணைய இணைப்பு இல்லை. விருந்தினர் நிலையில் தொடர்ந்து கற்கலாம்.'
      : 'Cannot reach the sign-in server right now. You can continue learning offline as a guest.';
  }
  return lang === 'ta'
    ? 'கணக்குச் செயல்பாட்டை நிறைவேற்ற முடியவில்லை. மீண்டும் முயலவும்.'
    : 'Unable to complete the request. Please try again.';
}

/**
 * Validates and executes sign-up via an injected provider while strictly keeping
 * public registration at learner level (never accepts/forwards a role field).
 */
export async function performSignUp(
  provider: AuthProviderClient,
  input: { email: string; password: string; confirmPassword: string; displayName: string },
  lang: LanguageCode
): Promise<AuthActionResult> {
  const emailErr = validateEmail(input.email, lang);
  if (emailErr) return { ok: false, error: emailErr };
  const passErr = validatePassword(input.password, lang, 'signup');
  if (passErr) return { ok: false, error: passErr };
  if (input.password !== input.confirmPassword) {
    return {
      ok: false,
      error:
        lang === 'ta'
          ? 'இரு கடவுச்சொற்களும் பொருந்தவில்லை.'
          : 'Passwords do not match.',
    };
  }
  const nameErr = validateDisplayName(input.displayName, lang);
  if (nameErr) return { ok: false, error: nameErr };

  const res = await provider.signUp(
    input.email.trim(),
    input.password,
    input.displayName.trim()
  );
  if (!res.ok && res.error) {
    return { ...res, error: mapAuthErrorToMessage(res.error, lang) };
  }
  return res;
}

export function detectPasswordRecoveryInUrl(href: string): boolean {
  try {
    const parsed = new URL(href);
    if (parsed.searchParams.get('type') === 'recovery') return true;
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    return hashParams.get('type') === 'recovery';
  } catch {
    return false;
  }
}

export const OFFLINE_CACHED_USER_KEY = 'dw:offline:user:v1';

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : typeof globalThis !== 'undefined' && 'localStorage' in globalThis ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function readOfflineCachedUser(
  storage: Storage | null = getDefaultStorage()
): AuthUserProfile | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(OFFLINE_CACHED_USER_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
    return {
      id: obj.id,
      email: typeof obj.email === 'string' ? obj.email : '',
      displayName:
        typeof obj.displayName === 'string' ? obj.displayName.slice(0, 60) : '',
      emailVerified: Boolean(obj.emailVerified),
      // Never trust a cached role claim; authoritative role stays server-side in RLS.
      role: 'learner',
    };
  } catch {
    return null;
  }
}

export function writeOfflineCachedUser(
  user: AuthUserProfile,
  storage: Storage | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    // Store minimal non-secret profile fields only (never tokens or passwords).
    storage.setItem(
      OFFLINE_CACHED_USER_KEY,
      JSON.stringify({
        id: user.id,
        email: user.email,
        displayName: user.displayName.slice(0, 60),
        emailVerified: Boolean(user.emailVerified),
      })
    );
  } catch {
    /* storage optional */
  }
}

export function clearOfflineCachedUser(
  storage: Storage | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(OFFLINE_CACHED_USER_KEY);
  } catch {
    /* storage optional */
  }
}

export function isOfflineOrNetworkError(error: unknown): boolean {
  if (error && typeof error === 'object') {
    const err = error as { name?: unknown; status?: unknown; message?: unknown };
    const name = typeof err.name === 'string' ? err.name : '';
    const message = typeof err.message === 'string' ? err.message.toLowerCase() : '';
    const status = typeof err.status === 'number' ? err.status : null;
    // Never treat real HTTP auth rejections (401/403/400) as offline network errors.
    if (status !== null && status >= 400 && status < 500) return false;
    if (name === 'AuthRetryableFetchError' || status === 0) return true;
    if (
      message.includes('failed to fetch') ||
      message.includes('network') ||
      message.includes('fetch failed') ||
      message.includes('load failed') ||
      message.includes('offline') ||
      message.includes('timeout')
    ) {
      return true;
    }
  }
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function createSupabaseAuthAdapter(
  supabase: import('@supabase/supabase-js').SupabaseClient
): AuthProviderClient {
  const mapUser = (
    user: import('@supabase/supabase-js').User | null
  ): AuthUserProfile | null => {
    if (!user) return null;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    return {
      id: user.id,
      email: user.email ?? '',
      displayName: typeof meta.display_name === 'string' ? meta.display_name.slice(0, 60) : '',
      emailVerified: Boolean(user.email_confirmed_at),
      // Safe client default; authoritative role is enforced server-side in public.profiles RLS.
      role: 'learner',
    };
  };

  return {
    async getCurrentUser() {
      const storage = getDefaultStorage();
      const offlineNow =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      const sessionTimeoutMs = offlineNow ? 200 : 2500;
      const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error('Auth request timeout')),
            ms
          );
          promise.then(
            (val) => {
              clearTimeout(timer);
              resolve(val);
            },
            (err) => {
              clearTimeout(timer);
              reject(err);
            }
          );
        });

      let cachedUser: AuthUserProfile | null = null;
      try {
        const { data: sessionData, error: sessionError } = await withTimeout(
          supabase.auth.getSession(),
          sessionTimeoutMs
        );
        if (sessionError) {
          if (isOfflineOrNetworkError(sessionError)) {
            // Extended offline (>1h expired access_token): Supabase keeps the refresh
            // token in storage and returns AuthRetryableFetchError. Keep the minimal
            // cached profile for local-only offline learning; RLS still blocks remote calls.
            return readOfflineCachedUser(storage);
          }
          clearOfflineCachedUser(storage);
          return null;
        }
        cachedUser = mapUser(sessionData?.session?.user ?? null);
      } catch (err) {
        if (isOfflineOrNetworkError(err)) {
          return readOfflineCachedUser(storage);
        }
        clearOfflineCachedUser(storage);
        return null;
      }

      if (!cachedUser) {
        // No stored session (never signed in, signed out, or storage cleared).
        clearOfflineCachedUser(storage);
        return null;
      }

      writeOfflineCachedUser(cachedUser, storage);

      // Offline startup: preserve persisted local session without forcing sign-out.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return cachedUser;
      }
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!error && data.user) {
          const verified = mapUser(data.user);
          if (verified) writeOfflineCachedUser(verified, storage);
          return verified;
        }
        if (error && isOfflineOrNetworkError(error)) {
          return cachedUser;
        }
        clearOfflineCachedUser(storage);
        return null;
      } catch (err) {
        if (isOfflineOrNetworkError(err)) {
          return cachedUser;
        }
        clearOfflineCachedUser(storage);
        return null;
      }
    },
    onAuthChange(cb) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        const storage = getDefaultStorage();
        if (event === 'SIGNED_OUT') {
          clearOfflineCachedUser(storage);
          cb(null, event);
          return;
        }
        const mapped = mapUser(session?.user ?? null);
        if (mapped) {
          writeOfflineCachedUser(mapped, storage);
        }
        cb(mapped, event);
      });
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password, displayName) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // Minimal PII only; never pass a role claim from the browser.
          data: { display_name: displayName.slice(0, 60) },
        },
      });
      if (error) return { ok: false, error: error.message };
      const mapped = mapUser(data.user);
      const needsVerification = Boolean(data.user && !data.session);
      return {
        ok: true,
        user: mapped,
        needsEmailVerification: needsVerification,
      };
    },
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: error.message };
      const mapped = mapUser(data.user);
      if (mapped) writeOfflineCachedUser(mapped);
      return { ok: true, user: mapped };
    },
    async signOut() {
      try {
        await supabase.auth.signOut();
      } finally {
        clearOfflineCachedUser();
      }
    },
    async sendPasswordReset(email, redirectTo) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    async updatePassword(newPassword) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    },
    async updateDisplayName(userId, displayName) {
      const clean = displayName.trim().slice(0, 60);
      const { error: authErr } = await supabase.auth.updateUser({
        data: { display_name: clean },
      });
      if (authErr) return { ok: false, error: authErr.message };
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ display_name: clean })
        .eq('id', userId);
      if (profErr) return { ok: false, error: profErr.message };
      const cached = readOfflineCachedUser();
      if (cached && cached.id === userId) {
        writeOfflineCachedUser({ ...cached, displayName: clean });
      }
      return { ok: true };
    },
    async saveRemotePreferences(userId, prefs) {
      await supabase.from('profiles').update({
        preferred_language: prefs.language,
        preferred_theme: prefs.theme,
        font_scale: prefs.fontScale,
        audio_speed: prefs.audioSpeed,
      }).eq('id', userId);
    },
  };
}
