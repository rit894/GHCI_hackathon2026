import type { LanguageCode } from '../types/lesson.ts';
import type { UserPreferences } from './progressStore.ts';
import { SUPABASE_AUTH_STORAGE_KEY } from './supabaseClient.ts';

export type UserRole = 'learner' | 'reviewer';

export interface SignOutResult {
  /** True when local device credentials and cached identity were cleared. */
  localCleared: boolean;
  /** True only when the auth server explicitly confirmed session revocation. */
  serverRevoked: boolean;
  serverError?: string | null;
}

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
  errorCode?: string | null;
  errorStatus?: number | null;
  isRateLimited?: boolean;
  emailDeliveryObfuscated?: boolean;
  message?: string;
  needsEmailVerification?: boolean;
  user?: AuthUserProfile | null;
}

export const RESEND_COOLDOWN_SECONDS = 60;

export function extractAuthErrorMeta(error: unknown): {
  message: string;
  code: string | null;
  status: number | null;
} {
  if (!error || typeof error !== 'object') {
    return { message: typeof error === 'string' ? error : '', code: null, status: null };
  }
  const err = error as { message?: unknown; code?: unknown; status?: unknown };
  return {
    message: typeof err.message === 'string' ? err.message : '',
    code: typeof err.code === 'string' ? err.code : null,
    status: typeof err.status === 'number' ? err.status : null,
  };
}

export function isRateLimitAuthError(
  errorCode?: string | null,
  errorStatus?: number | null,
  rawMessage = ''
): boolean {
  const code = (errorCode ?? '').toLowerCase();
  const msg = rawMessage.toLowerCase();
  return (
    errorStatus === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    msg.includes('rate limit') ||
    msg.includes('too many')
  );
}

export interface AuthProviderClient {
  getCurrentUser(): Promise<AuthUserProfile | null>;
  onAuthChange(cb: (user: AuthUserProfile | null, event: string) => void): () => void;
  signUp(
    email: string,
    password: string,
    displayName: string,
    emailRedirectTo?: string
  ): Promise<AuthActionResult>;
  signIn(email: string, password: string): Promise<AuthActionResult>;
  signOut(): Promise<SignOutResult | void>;
  resendConfirmationEmail?(
    email: string,
    emailRedirectTo: string
  ): Promise<AuthActionResult>;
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

export function mapAuthErrorToMessage(
  rawMessage: string,
  lang: LanguageCode,
  errorCode?: string | null,
  errorStatus?: number | null
): string {
  const code = (errorCode ?? '').toLowerCase();
  const lower = rawMessage.toLowerCase();

  if (
    code === 'invalid_credentials' ||
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_credentials')
  ) {
    return lang === 'ta'
      ? 'மின்னஞ்சல் அல்லது கடவுச்சொல் தவறானது.'
      : 'Incorrect email or password.';
  }
  if (
    code === 'email_not_confirmed' ||
    lower.includes('email not confirmed')
  ) {
    return lang === 'ta'
      ? 'உள்நுழையும் முன் உங்கள் மின்னஞ்சலைச் சரிபார்க்கவும்.'
      : 'Please verify your email address before logging in.';
  }
  if (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    lower.includes('already registered') ||
    lower.includes('already exists')
  ) {
    return lang === 'ta'
      ? 'இந்த மின்னஞ்சலில் ஏற்கனவே கணக்கு உள்ளது. உள்நுழையவும்.'
      : 'An account with this email already exists. Please log in instead.';
  }
  if (
    code === 'email_address_not_authorized' ||
    lower.includes('email address not authorized') ||
    lower.includes('not authorized')
  ) {
    return lang === 'ta'
      ? 'இந்த வெளிப்புற மின்னஞ்சல் முகவரிக்கு உறுதிப்படுத்தல் மின்னஞ்சல் அனுப்ப அனுமதி இல்லை. அமைப்பாளர் தனிப்பயன் SMTP அமைப்பை இயக்க வேண்டும். நீங்கள் விருந்தினர் நிலையில் தொடர்ந்து கற்கலாம்.'
      : 'Confirmation emails cannot currently be sent to this external email address because the mail server is restricted. Ask the project organizer to configure custom SMTP, or continue without signing in.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    lower.includes('email rate limit')
  ) {
    return lang === 'ta'
      ? 'மின்னஞ்சல் அனுப்பும் வரம்பு தற்காலிகமாக எட்டப்பட்டுள்ளது. உறுதிப்படுத்தல் மின்னஞ்சல் அனுப்பப்படவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயலவும் அல்லது விருந்தினர் நிலையில் தொடர்ந்து கற்கலாம்.'
      : 'The project email-sending limit has been reached, so no confirmation email was sent. Please wait before trying again or continue without signing in.';
  }
  if (
    code === 'over_request_rate_limit' ||
    errorStatus === 429 ||
    lower.includes('rate limit') ||
    lower.includes('too many')
  ) {
    return lang === 'ta'
      ? 'மிக அதிக கோரிக்கைகள் அனுப்பப்பட்டுள்ளன. தயவுசெய்து ஒரு நிமிடம் காத்திருந்து மீண்டும் முயலவும்.'
      : 'Too many requests were sent in a short time. Please wait a minute before trying again.';
  }
  if (
    code === 'signup_disabled' ||
    code === 'email_provider_disabled' ||
    lower.includes('signups not allowed')
  ) {
    return lang === 'ta'
      ? 'புதிய கணக்குப் பதிவு தற்காலிகமாக நிறுத்தப்பட்டுள்ளது. விருந்தினர் நிலையில் தொடர்ந்து கற்கலாம்.'
      : 'New account registration is currently disabled. You can continue without signing in.';
  }
  if (
    code === 'weak_password' ||
    lower.includes('password should be at least')
  ) {
    return lang === 'ta'
      ? 'கடவுச்சொல் வலுவாக இல்லை. குறைந்தது 8 எழுத்துகளைப் பயன்படுத்தவும்.'
      : 'Password is too weak. Please use at least 8 characters.';
  }
  if (
    code === 'otp_expired' ||
    lower.includes('otp_expired') ||
    lower.includes('expired')
  ) {
    return lang === 'ta'
      ? 'இந்தச் சரிபார்ப்பு இணைப்பு காலாவதியாகிவிட்டது. புதிய இணைப்பைக் கோரவும்.'
      : 'This verification link has expired. Please request a new confirmation email.';
  }
  if (lower.includes('already confirmed') || lower.includes('already verified')) {
    return lang === 'ta'
      ? 'இந்த மின்னஞ்சல் ஏற்கனவே சரிபார்க்கப்பட்டுள்ளது. நீங்கள் உள்நுழையலாம்.'
      : 'This email address is already verified. You can sign in directly.';
  }
  if (
    code === 'unexpected_failure' ||
    code === 'email_send_failed' ||
    lower.includes('error sending confirmation') ||
    lower.includes('error sending email') ||
    lower.includes('smtp') ||
    (errorStatus !== null && errorStatus !== undefined && errorStatus >= 500)
  ) {
    return lang === 'ta'
      ? 'உறுதிப்படுத்தல் மின்னஞ்சலை இப்போது அனுப்ப முடியவில்லை. மின்னஞ்சல் அனுப்பப்படவில்லை; சிறிது நேரம் கழித்து முயலவும் அல்லது விருந்தினர் நிலையில் தொடர்ந்து கற்கலாம்.'
      : 'The mail server could not deliver the confirmation email right now, so no email was sent. Please try again later or continue without signing in.';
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
  input: {
    email: string;
    password: string;
    confirmPassword: string;
    displayName: string;
    emailRedirectTo?: string;
  },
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
    input.displayName.trim(),
    input.emailRedirectTo
  );
  if (!res.ok) {
    return {
      ...res,
      error: mapAuthErrorToMessage(
        res.error ?? '',
        lang,
        res.errorCode,
        res.errorStatus
      ),
      isRateLimited:
        res.isRateLimited ??
        isRateLimitAuthError(res.errorCode, res.errorStatus, res.error ?? ''),
    };
  }
  return res;
}

export type EmailVerificationStatus =
  | 'none'
  | 'verifying'
  | 'verified'
  | 'expired'
  | 'already_used'
  | 'invalid';

export interface AuthCallbackInfo {
  kind: 'none' | 'recovery' | 'verification' | 'error';
  status: EmailVerificationStatus;
  hasTokenOrCode: boolean;
  errorCode: string | null;
  errorDescription: string | null;
}

/**
 * Builds the clean origin + base path URL (no hash, no query) so Supabase appends
 * #access_token=...&type=signup or ?code=... cleanly on GitHub Pages subpaths
 * without double-hash corruption or 404 responses.
 */
export function buildAuthCallbackBaseUrl(origin: string, baseUrl: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  let cleanBase = (baseUrl || '/').split('#')[0].split('?')[0];
  if (!cleanBase.startsWith('/')) cleanBase = `/${cleanBase}`;
  if (!cleanBase.endsWith('/')) cleanBase = `${cleanBase}/`;
  return `${cleanOrigin}${cleanBase}`;
}

export function inspectAuthCallbackInUrl(href: string): AuthCallbackInfo {
  try {
    const parsed = new URL(href);
    const rawHash = parsed.hash.replace(/^#/, '');
    const hashParams = new URLSearchParams(
      rawHash.startsWith('/') ? '' : rawHash
    );
    const getParam = (key: string): string | null =>
      hashParams.get(key) ?? parsed.searchParams.get(key);

    const err = getParam('error');
    const errCode = getParam('error_code');
    const errDesc = getParam('error_description');
    if (err || errCode) {
      const descLower = `${err ?? ''} ${errCode ?? ''} ${errDesc ?? ''}`.toLowerCase();
      let status: EmailVerificationStatus = 'invalid';
      if (errCode === 'otp_expired' || descLower.includes('expired')) {
        status = 'expired';
      } else if (
        descLower.includes('already') ||
        descLower.includes('confirmed') ||
        descLower.includes('used')
      ) {
        status = 'already_used';
      }
      return {
        kind: 'error',
        status,
        hasTokenOrCode: false,
        errorCode: errCode,
        errorDescription: errDesc,
      };
    }

    const type = (getParam('type') ?? '').toLowerCase();
    if (type === 'recovery') {
      return {
        kind: 'recovery',
        status: 'none',
        hasTokenOrCode: Boolean(getParam('access_token') || getParam('code')),
        errorCode: null,
        errorDescription: null,
      };
    }

    const hasToken = Boolean(getParam('access_token'));
    const hasCode = Boolean(parsed.searchParams.get('code'));
    const isVerifyType =
      type === 'signup' ||
      type === 'email' ||
      type === 'email_change' ||
      type === 'magiclink';
    if (isVerifyType || hasToken || hasCode) {
      return {
        kind: 'verification',
        status: hasToken || hasCode ? 'verifying' : 'invalid',
        hasTokenOrCode: hasToken || hasCode,
        errorCode: null,
        errorDescription: null,
      };
    }

    return {
      kind: 'none',
      status: 'none',
      hasTokenOrCode: false,
      errorCode: null,
      errorDescription: null,
    };
  } catch {
    return {
      kind: 'none',
      status: 'none',
      hasTokenOrCode: false,
      errorCode: null,
      errorDescription: null,
    };
  }
}

export function scrubAuthParamsFromUrl(targetHash = '#/verify'): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanUrl = `${window.location.pathname}${targetHash}`;
    window.history.replaceState(null, '', cleanUrl);
  } catch {
    /* ignore restricted history */
  }
}

export function detectPasswordRecoveryInUrl(href: string): boolean {
  return inspectAuthCallbackInUrl(href).kind === 'recovery';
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

/**
 * Remove the persisted Supabase auth session, PKCE verifier, and minimal
 * offline profile cache for this device without touching any learner's
 * progress namespace.
 */
export function clearStoredAuthSession(
  storageKey: string = SUPABASE_AUTH_STORAGE_KEY,
  storage: Storage | null = getDefaultStorage()
): boolean {
  if (!storage) return true;
  try {
    storage.removeItem(storageKey);
    storage.removeItem(`${storageKey}-code-verifier`);
    storage.removeItem(OFFLINE_CACHED_USER_KEY);
    return (
      storage.getItem(storageKey) === null &&
      storage.getItem(OFFLINE_CACHED_USER_KEY) === null
    );
  } catch {
    return false;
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
      const pendingCallback =
        typeof window !== 'undefined' &&
        inspectAuthCallbackInUrl(window.location.href).hasTokenOrCode;
      const sessionTimeoutMs = offlineNow ? 200 : pendingCallback ? 5000 : 2500;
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
    async signUp(email, password, displayName, emailRedirectTo) {
      const options: { data: { display_name: string }; emailRedirectTo?: string } = {
        // Minimal PII only; never pass a role claim from the browser.
        data: { display_name: displayName.slice(0, 60) },
      };
      if (emailRedirectTo) {
        options.emailRedirectTo = emailRedirectTo;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options,
      });
      if (error) {
        const meta = extractAuthErrorMeta(error);
        return {
          ok: false,
          error: meta.message,
          errorCode: meta.code,
          errorStatus: meta.status,
          isRateLimited: isRateLimitAuthError(meta.code, meta.status, meta.message),
        };
      }
      const mapped = mapUser(data.user);
      // When confirmations are ON and an already-confirmed email signs up,
      // Supabase returns a user with identities: [] and sends NO confirmation email.
      const obfuscated = Boolean(
        data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
      );
      const needsVerification = Boolean(data.user && !data.session && !obfuscated);
      return {
        ok: true,
        user: mapped,
        needsEmailVerification: needsVerification,
        emailDeliveryObfuscated: obfuscated,
      };
    },
    async resendConfirmationEmail(email, emailRedirectTo) {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo },
      });
      if (error) {
        const meta = extractAuthErrorMeta(error);
        return {
          ok: false,
          error: meta.message,
          errorCode: meta.code,
          errorStatus: meta.status,
          isRateLimited: isRateLimitAuthError(meta.code, meta.status, meta.message),
        };
      }
      return { ok: true };
    },
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const meta = extractAuthErrorMeta(error);
        return {
          ok: false,
          error: meta.message,
          errorCode: meta.code,
          errorStatus: meta.status,
          isRateLimited: isRateLimitAuthError(meta.code, meta.status, meta.message),
        };
      }
      const mapped = mapUser(data.user);
      if (mapped) writeOfflineCachedUser(mapped);
      return { ok: true, user: mapped };
    },
    async signOut(): Promise<SignOutResult> {
      const storage = getDefaultStorage();
      const offlineNow =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      let serverRevoked = false;
      let serverError: string | null = null;

      try {
        if (!offlineNow) {
          const globalRes = await new Promise<{ error: unknown }>((resolve, reject) => {
            const timer = setTimeout(
              () => reject(new Error('Auth sign-out timeout')),
              2500
            );
            supabase.auth.signOut({ scope: 'global' }).then(
              (val) => {
                clearTimeout(timer);
                resolve({ error: val?.error ?? null });
              },
              (err) => {
                clearTimeout(timer);
                reject(err);
              }
            );
          });
          if (!globalRes.error) {
            serverRevoked = true;
          } else {
            const meta = extractAuthErrorMeta(globalRes.error);
            serverError = meta.message || meta.code || 'server_revocation_failed';
          }
        } else {
          serverError = 'offline';
        }
      } catch (err) {
        const meta = extractAuthErrorMeta(err);
        serverError = meta.message || 'server_revocation_failed';
      }

      if (!serverRevoked) {
        // Default global signOut can return an error (e.g., 503/offline/expired)
        // before GoTrue removes the stored session. Always run local-scope signOut.
        try {
          await supabase.auth.signOut({ scope: 'local' });
        } catch {
          /* fallback storage cleanup below still removes device tokens */
        }
      }

      const localCleared = clearStoredAuthSession(SUPABASE_AUTH_STORAGE_KEY, storage);
      return { localCleared, serverRevoked, serverError };
    },
    async sendPasswordReset(email, redirectTo) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) {
        const meta = extractAuthErrorMeta(error);
        return {
          ok: false,
          error: meta.message,
          errorCode: meta.code,
          errorStatus: meta.status,
          isRateLimited: isRateLimitAuthError(meta.code, meta.status, meta.message),
        };
      }
      return { ok: true };
    },
    async updatePassword(newPassword) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        const meta = extractAuthErrorMeta(error);
        return {
          ok: false,
          error: meta.message,
          errorCode: meta.code,
          errorStatus: meta.status,
          isRateLimited: isRateLimitAuthError(meta.code, meta.status, meta.message),
        };
      }
      return { ok: true };
    },
    async updateDisplayName(userId, displayName) {
      const clean = displayName.trim().slice(0, 60);
      const { error: authErr } = await supabase.auth.updateUser({
        data: { display_name: clean },
      });
      if (authErr) {
        const meta = extractAuthErrorMeta(authErr);
        return { ok: false, error: meta.message, errorCode: meta.code, errorStatus: meta.status };
      }
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ display_name: clean })
        .eq('id', userId);
      if (profErr) {
        const meta = extractAuthErrorMeta(profErr);
        return { ok: false, error: meta.message, errorCode: meta.code, errorStatus: meta.status };
      }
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
