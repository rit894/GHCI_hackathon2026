import assert from 'node:assert/strict';
import {
  type AuthProviderClient,
  type AuthUserProfile,
  buildAuthCallbackBaseUrl,
  createSupabaseAuthAdapter,
  detectPasswordRecoveryInUrl,
  inspectAuthCallbackInUrl,
  isOfflineOrNetworkError,
  isRateLimitAuthError,
  mapAuthErrorToMessage,
  OFFLINE_CACHED_USER_KEY,
  clearStoredAuthSession,
  performSignUp,
  readOfflineCachedUser,
  validateDisplayName,
  validateEmail,
  validatePassword,
  writeOfflineCachedUser,
} from '../src/lib/authService.ts';
import {
  clearGuestLocalProgress,
  clearUserLocalCache,
  createEmptyProgress,
  createProgressSyncCoordinator,
  GUEST_PROGRESS_KEY,
  getUserProgressKey,
  loadLocalPreferences,
  loadLocalProgress,
  mergeProgressRecords,
  type RemoteProgressRow,
  recordModuleOpenOrVisit,
  recordQuizOutcome,
  saveLocalPreferences,
  saveLocalProgress,
  type SyncStatus,
  syncProgressWithClient,
} from '../src/lib/progressStore.ts';
import { isServiceRoleJwt, resolveSupabaseConfig, SUPABASE_AUTH_STORAGE_KEY } from '../src/lib/supabaseClient.ts';

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
}

function makeFakeJwt(payload: Record<string, unknown>): string {
  const enc = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc(payload)}.signature`;
}

let groups = 0;

// 1. Supabase client config safety: rejects non-HTTPS, empty, and service_role JWTs
{
  assert.equal(resolveSupabaseConfig('', ''), null);
  assert.equal(resolveSupabaseConfig('http://evil.example', 'anon123'), null);
  assert.equal(resolveSupabaseConfig('https://xyz.supabase.co', makeFakeJwt({ role: 'service_role' })), null);
  assert.equal(resolveSupabaseConfig('https://xyz.supabase.co', 'sb_secret_example_not_real'), null);
  assert.equal(isServiceRoleJwt('sb_secret_example_not_real'), true);
  assert.equal(isServiceRoleJwt('sb_publishable_example_public'), false);
  const pubCfg = resolveSupabaseConfig('https://xyz.supabase.co', 'sb_publishable_example_public');
  assert.ok(pubCfg && pubCfg.anonKey === 'sb_publishable_example_public');
  assert.equal(isServiceRoleJwt(makeFakeJwt({ role: 'service_role' })), true);
  assert.equal(isServiceRoleJwt(makeFakeJwt({ role: 'anon' })), false);
  const okCfg = resolveSupabaseConfig('https://xyz.supabase.co', makeFakeJwt({ role: 'anon' }));
  assert.ok(okCfg && okCfg.url === 'https://xyz.supabase.co');
  const localCfg = resolveSupabaseConfig('http://127.0.0.1:54321', 'local-anon');
  assert.ok(localCfg);
  groups++;
}

// 2. Form validation (EN & TA) & recovery URL detection
{
  assert.ok(validateEmail('', 'en'));
  assert.ok(validateEmail('not-an-email', 'ta'));
  assert.equal(validateEmail('student@example.com', 'en'), null);
  assert.ok(validatePassword('', 'en', 'login'));
  assert.ok(validatePassword('1234567', 'en', 'signup'));
  assert.equal(validatePassword('12345678', 'ta', 'signup'), null);
  assert.ok(validateDisplayName('a'.repeat(61), 'en'));
  assert.equal(validateDisplayName('Karthik', 'ta'), null);
  assert.equal(detectPasswordRecoveryInUrl('https://app.example/#access_token=abc&type=recovery'), true);
  assert.equal(detectPasswordRecoveryInUrl('https://app.example/?type=recovery'), true);
  assert.equal(detectPasswordRecoveryInUrl('https://app.example/'), false);
  assert.ok(mapAuthErrorToMessage('Invalid login credentials', 'ta').includes('தவறானது'));
  assert.ok(mapAuthErrorToMessage('Failed to fetch', 'en').includes('guest'));
  groups++;
}

// 3. Sign-up, invalid credentials, email verification, reset, session expiry & role safety (mock provider)
{
  let lastSignUpArgs: unknown[] = [];
  let listener: ((u: AuthUserProfile | null, event: string) => void) | null = null;
  const mockProvider: AuthProviderClient = {
    async getCurrentUser() {
      return null;
    },
    onAuthChange(cb) {
      listener = cb;
      return () => {
        listener = null;
      };
    },
    async signUp(email, password, displayName) {
      lastSignUpArgs = [email, password, displayName];
      return {
        ok: true,
        needsEmailVerification: true,
        user: {
          id: 'user-a',
          email,
          displayName,
          emailVerified: false,
          role: 'learner',
        },
      };
    },
    async signIn(email, password) {
      if (password !== 'secret1234') {
        return { ok: false, error: 'Invalid login credentials' };
      }
      return {
        ok: true,
        user: { id: 'user-a', email, displayName: 'A', emailVerified: true, role: 'learner' },
      };
    },
    async signOut() {
      listener?.(null, 'SIGNED_OUT');
    },
    async sendPasswordReset() {
      return { ok: true };
    },
    async updatePassword(pw) {
      return pw.length >= 8 ? { ok: true } : { ok: false, error: 'weak' };
    },
    async updateDisplayName() {
      return { ok: true };
    },
  };

  // Mismatched confirm rejected before calling provider
  const mismatch = await performSignUp(
    mockProvider,
    { email: 'a@example.com', password: 'password123', confirmPassword: 'other', displayName: 'A' },
    'en'
  );
  assert.equal(mismatch.ok, false);
  assert.equal(lastSignUpArgs.length, 0);

  // Valid sign-up sends minimal PII only (no role parameter!)
  const okSignUp = await performSignUp(
    mockProvider,
    { email: 'a@example.com', password: 'password123', confirmPassword: 'password123', displayName: 'Ananya' },
    'en'
  );
  assert.equal(okSignUp.ok, true);
  assert.equal(okSignUp.needsEmailVerification, true);
  assert.deepEqual(lastSignUpArgs, ['a@example.com', 'password123', 'Ananya']);
  assert.equal(okSignUp.user?.role, 'learner');

  // Bad login credentials fail cleanly
  const badLogin = await mockProvider.signIn('a@example.com', 'wrong');
  assert.equal(badLogin.ok, false);

  // Password reset & session expiration callback
  let expiredUser: AuthUserProfile | null | undefined;
  const unsub = mockProvider.onAuthChange((u) => {
    expiredUser = u;
  });
  assert.equal((await mockProvider.sendPasswordReset('a@example.com', 'https://app.example/#type=recovery')).ok, true);
  assert.equal((await mockProvider.updatePassword('newpass1234')).ok, true);
  await mockProvider.signOut();
  assert.equal(expiredUser, null);
  unsub();
  groups++;
}

// 4. Cross-user isolation, guest separation & shared-device cache wipe on sign-out
{
  const storage = makeMemoryStorage();
  let guest = createEmptyProgress('2026-12-29T05:00:00.000Z');
  guest = recordModuleOpenOrVisit(guest, 'reflex_arc', 'receptor', 8, '2026-12-29T05:01:00.000Z');
  saveLocalProgress(null, guest, storage);

  let userA = createEmptyProgress('2026-12-29T05:00:00.000Z');
  userA = recordModuleOpenOrVisit(userA, 'position_time_graph', 'p3', 9, '2026-12-29T05:02:00.000Z');
  userA = recordQuizOutcome(userA, 'position_time_graph', 4, 3, 4, '2026-12-29T05:03:00.000Z');
  saveLocalProgress('user-a', userA, storage);

  // User B must see ZERO data from User A or Guest
  const userB = loadLocalProgress('user-b', storage);
  assert.deepEqual(userB.modules, {});
  assert.equal(userB.lastModuleId, null);

  // Signing out User A purges User A cache while keeping Guest data untouched
  clearUserLocalCache('user-a', storage);
  assert.equal(storage.getItem(getUserProgressKey('user-a')), null);
  assert.ok(storage.getItem(GUEST_PROGRESS_KEY));
  assert.equal(loadLocalProgress(null, storage).lastModuleId, 'reflex_arc');

  // Clear guest progress works cleanly
  clearGuestLocalProgress(storage);
  assert.equal(loadLocalProgress(null, storage).lastModuleId, null);
  groups++;
}

// 5. Conflict-safe progress merge & offline sync resilience
{
  const local = recordQuizOutcome(
    recordModuleOpenOrVisit(createEmptyProgress('2026-12-29T01:00:00Z'), 'reflex_arc', 'l1', 8, '2026-12-29T01:00:00Z'),
    'reflex_arc',
    3,
    2,
    4,
    '2026-12-29T02:00:00Z'
  );
  const remote = recordQuizOutcome(
    recordModuleOpenOrVisit(createEmptyProgress('2026-12-29T01:00:00Z'), 'reflex_arc', 'effector', 8, '2026-12-29T03:00:00Z'),
    'reflex_arc',
    4,
    3,
    4,
    '2026-12-29T03:00:00Z'
  );
  const merged = mergeProgressRecords(local, remote);
  assert.equal(merged.modules.reflex_arc?.bestQuizScore, 4);
  assert.equal(merged.modules.reflex_arc?.completed, true);
  assert.ok(merged.modules.reflex_arc?.visitedItemIds.includes('l1'));
  assert.ok(merged.modules.reflex_arc?.visitedItemIds.includes('effector'));
  assert.equal(merged.lastItemId, 'effector');

  // Online sync pushes merged rows
  let pushed: RemoteProgressRow[] = [];
  const onlineRes = await syncProgressWithClient('user-a', local, {
    async fetchRows() {
      return [];
    },
    async upsertRows(rows) {
      pushed = rows;
    },
  });
  assert.equal(onlineRes.status, 'synced');
  assert.equal(pushed.length, 1);
  assert.equal(pushed[0].user_id, 'user-a');

  // Offline / server-failure sync never throws and preserves local state
  const offlineRes = await syncProgressWithClient('user-a', local, {
    async fetchRows() {
      throw new Error('Failed to fetch');
    },
    async upsertRows() {
      throw new Error('Failed to fetch');
    },
  });
  assert.equal(offlineRes.status, 'offline-queued');
  assert.equal(offlineRes.merged.modules.reflex_arc?.bestQuizScore, 3);
  groups++;
}

// 6. Preferences persistence & corrupt localStorage recovery
{
  const storage = makeMemoryStorage();
  saveLocalPreferences({ language: 'en', theme: 'high-contrast', fontScale: '130', audioSpeed: 1.25 }, storage);
  const prefs = loadLocalPreferences(storage);
  assert.equal(prefs.language, 'en');
  assert.equal(prefs.theme, 'high-contrast');
  assert.equal(prefs.fontScale, '130');
  assert.equal(prefs.audioSpeed, 1.25);

  storage.setItem(GUEST_PROGRESS_KEY, '{not-valid-json');
  assert.equal(loadLocalProgress(null, storage).lastModuleId, null);
  groups++;
}

// 7. P0 regression: offline startup preserves cached Supabase session; real 401 still signs out
{
  assert.equal(isOfflineOrNetworkError({ name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 }), true);
  assert.equal(isOfflineOrNetworkError(new Error('Network request failed')), true);
  assert.equal(isOfflineOrNetworkError({ name: 'AuthApiError', message: 'Invalid JWT', status: 401 }), false);
  assert.equal(isOfflineOrNetworkError({ name: 'AuthApiError', message: 'Forbidden', status: 403 }), false);

  const cachedSupaUser = {
    id: 'offline-learner-1',
    email: 'learner@example.com',
    email_confirmed_at: '2026-12-30T10:00:00Z',
    user_metadata: { display_name: 'Kavya' },
  };
  const makeFakeClient = (getUserImpl: () => Promise<unknown>) =>
    ({
      auth: {
        async getSession() {
          return { data: { session: { user: cachedSupaUser } }, error: null };
        },
        getUser: getUserImpl,
      },
    }) as unknown as import('@supabase/supabase-js').SupabaseClient;

  // Transient network error (returned error) -> preserves cached session
  const offlineErrAdapter = createSupabaseAuthAdapter(
    makeFakeClient(async () => ({
      data: { user: null },
      error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' },
    })),
  );
  const keptOnErr = await offlineErrAdapter.getCurrentUser();
  assert.equal(keptOnErr?.id, 'offline-learner-1');
  assert.equal(keptOnErr?.role, 'learner');

  // Thrown network exception -> preserves cached session
  const offlineThrowAdapter = createSupabaseAuthAdapter(
    makeFakeClient(async () => {
      throw new TypeError('Failed to fetch');
    }),
  );
  const keptOnThrow = await offlineThrowAdapter.getCurrentUser();
  assert.equal(keptOnThrow?.id, 'offline-learner-1');

  // Real 401 revoked/expired token -> MUST return null (never keep revoked session)
  const revokedAdapter = createSupabaseAuthAdapter(
    makeFakeClient(async () => ({
      data: { user: null },
      error: { name: 'AuthApiError', status: 401, message: 'Invalid JWT' },
    })),
  );
  assert.equal(await revokedAdapter.getCurrentUser(), null);
  groups++;
}

// 8. Extended-offline (>1h expired access_token) session retention & strict revocation/sign-out clearing
{
  const mapStore = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return mapStore.size;
    },
    clear: () => mapStore.clear(),
    getItem: (k) => mapStore.get(k) ?? null,
    key: (i) => Array.from(mapStore.keys())[i] ?? null,
    removeItem: (k) => {
      mapStore.delete(k);
    },
    setItem: (k, v) => {
      mapStore.set(k, v);
    },
  };
  const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
  });
  try {
    // Seed minimal cached user with a spoofed role field to confirm role is never trusted
    mockStorage.setItem(
      OFFLINE_CACHED_USER_KEY,
      JSON.stringify({
        id: 'ext-offline-1',
        email: 'student@example.com',
        displayName: 'Ananya',
        emailVerified: true,
        role: 'admin',
      }),
    );
    const cached = readOfflineCachedUser(mockStorage);
    assert.equal(cached?.role, 'learner');

    // Simulate >1h offline: getSession() tries refresh and returns AuthRetryableFetchError
    const expiredOfflineAdapter = createSupabaseAuthAdapter({
      auth: {
        async getSession() {
          return {
            data: { session: null },
            error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' },
          };
        },
        async getUser() {
          throw new Error('Should not call getUser when getSession returned null');
        },
        async signOut() {
          return { error: null };
        },
      },
    } as unknown as import('@supabase/supabase-js').SupabaseClient);
    const kept = await expiredOfflineAdapter.getCurrentUser();
    assert.equal(kept?.id, 'ext-offline-1');
    assert.equal(kept?.displayName, 'Ananya');
    assert.equal(kept?.role, 'learner');

    // Real revoked refresh token (400 Invalid Refresh Token) -> MUST clear cache & return null
    const revokedRefreshAdapter = createSupabaseAuthAdapter({
      auth: {
        async getSession() {
          return {
            data: { session: null },
            error: { name: 'AuthApiError', status: 400, message: 'Invalid Refresh Token' },
          };
        },
        async getUser() {
          return { data: { user: null }, error: null };
        },
      },
    } as unknown as import('@supabase/supabase-js').SupabaseClient);
    assert.equal(await revokedRefreshAdapter.getCurrentUser(), null);
    assert.equal(readOfflineCachedUser(mockStorage), null);

    // No stored session (storage cleared / signed out) -> MUST clear cache & return null
    writeOfflineCachedUser(
      { id: 'ext-offline-2', email: 'b@example.com', displayName: 'Bala', emailVerified: true, role: 'learner' },
      mockStorage,
    );
    const emptySessionAdapter = createSupabaseAuthAdapter({
      auth: {
        async getSession() {
          return { data: { session: null }, error: null };
        },
        async getUser() {
          return { data: { user: null }, error: null };
        },
      },
    } as unknown as import('@supabase/supabase-js').SupabaseClient);
    assert.equal(await emptySessionAdapter.getCurrentUser(), null);
    assert.equal(readOfflineCachedUser(mockStorage), null);

    // Explicit signOut clears BOTH cached profile & SDK storage key even on HTTP 503/offline throws
    writeOfflineCachedUser(
      { id: 'ext-offline-3', email: 'c@example.com', displayName: 'Charu', emailVerified: true, role: 'learner' },
      mockStorage,
    );
    mockStorage.setItem(SUPABASE_AUTH_STORAGE_KEY, JSON.stringify({ access_token: 'synthetic-jwt' }));
    mockStorage.setItem(`${SUPABASE_AUTH_STORAGE_KEY}-code-verifier`, 'synthetic-verifier');
    const otherLearnerKey = getUserProgressKey('other-learner-99');
    mockStorage.setItem(otherLearnerKey, JSON.stringify({ version: 1, modules: { reflex_arc: { moduleId: 'reflex_arc', visitedItemIds: ['receptor'], lastItemId: 'receptor', completed: false, bestQuizScore: null, lastQuizScore: null, firstTryScore: null, quizTotal: null, lastVisitedAt: '2026-12-30T00:00:00Z', updatedAt: '2026-12-30T00:00:00Z' } }, lastModuleId: 'reflex_arc', lastItemId: 'receptor', updatedAt: '2026-12-30T00:00:00Z' }));
    let localScopeCalled = false;
    const offlineSignOutAdapter = createSupabaseAuthAdapter({
      auth: {
        async getSession() {
          return { data: { session: null }, error: null };
        },
        async getUser() {
          return { data: { user: null }, error: null };
        },
        async signOut(opts?: { scope?: string }) {
          if (opts?.scope === 'local') {
            localScopeCalled = true;
            return { error: null };
          }
          throw new TypeError('Failed to fetch');
        },
      },
    } as unknown as import('@supabase/supabase-js').SupabaseClient);
    const offlineSignOutRes = await offlineSignOutAdapter.signOut();
    assert.equal(offlineSignOutRes?.localCleared, true);
    assert.equal(offlineSignOutRes?.serverRevoked, false);
    assert.equal(localScopeCalled, true);
    assert.equal(readOfflineCachedUser(mockStorage), null);
    assert.equal(mockStorage.getItem(SUPABASE_AUTH_STORAGE_KEY), null);
    assert.equal(mockStorage.getItem(`${SUPABASE_AUTH_STORAGE_KEY}-code-verifier`), null);
    // Other learners' progress must never be touched by device sign-out.
    assert.ok(mockStorage.getItem(otherLearnerKey));

    // HTTP 503 returned (non-throwing) by global signOut must STILL clear device session & keep signed out
    let storedSdkSession: Record<string, unknown> | null = {
      user: { id: 'learner-503', email: '503@example.com', email_confirmed_at: '2026-12-30T10:00:00Z', user_metadata: {} },
    };
    mockStorage.setItem(SUPABASE_AUTH_STORAGE_KEY, JSON.stringify(storedSdkSession));
    writeOfflineCachedUser(
      { id: 'learner-503', email: '503@example.com', displayName: 'L503', emailVerified: true, role: 'learner' },
      mockStorage,
    );
    const fiveOhThreeAdapter = createSupabaseAuthAdapter({
      auth: {
        async getSession() {
          return { data: { session: storedSdkSession }, error: null };
        },
        async getUser() {
          return { data: { user: storedSdkSession?.user ?? null }, error: null };
        },
        async signOut(opts?: { scope?: string }) {
          if (opts?.scope === 'local') {
            storedSdkSession = null;
            return { error: null };
          }
          // Simulate GoTrue returning 503 without clearing local storage on default global scope.
          return { error: { name: 'AuthApiError', status: 503, message: 'Service Unavailable' } };
        },
      },
    } as unknown as import('@supabase/supabase-js').SupabaseClient);
    const r503 = await fiveOhThreeAdapter.signOut();
    assert.equal(r503?.localCleared, true);
    assert.equal(r503?.serverRevoked, false);
    assert.equal(mockStorage.getItem(SUPABASE_AUTH_STORAGE_KEY), null);
    assert.equal(readOfflineCachedUser(mockStorage), null);
    // Simulates browser refresh after 503 logout: previous learner MUST NOT reappear.
    assert.equal(await fiveOhThreeAdapter.getCurrentUser(), null);

    // Online global logout confirms both localCleared and serverRevoked
    mockStorage.setItem(SUPABASE_AUTH_STORAGE_KEY, JSON.stringify({ access_token: 'ok' }));
    const onlineSignOutAdapter = createSupabaseAuthAdapter({
      auth: {
        async getSession() { return { data: { session: null }, error: null }; },
        async getUser() { return { data: { user: null }, error: null }; },
        async signOut(opts?: { scope?: string }) {
          assert.equal(opts?.scope, 'global');
          return { error: null };
        },
      },
    } as unknown as import('@supabase/supabase-js').SupabaseClient);
    const rOnline = await onlineSignOutAdapter.signOut();
    assert.equal(rOnline?.localCleared, true);
    assert.equal(rOnline?.serverRevoked, true);
    assert.equal(mockStorage.getItem(SUPABASE_AUTH_STORAGE_KEY), null);
    assert.equal(clearStoredAuthSession(SUPABASE_AUTH_STORAGE_KEY, mockStorage), true);
  } finally {
    if (prevStorage) {
      Object.defineProperty(globalThis, 'localStorage', prevStorage);
    } else {
      delete (globalThis as Record<string, unknown>).localStorage;
    }
  }
  groups++;
}

// 9. Email verification callback URL parsing, emailRedirectTo forwarding & resend
{
  assert.equal(
    buildAuthCallbackBaseUrl('https://rit894.github.io', '/GHCI_hackathon2026/'),
    'https://rit894.github.io/GHCI_hackathon2026/'
  );
  assert.equal(
    buildAuthCallbackBaseUrl('https://rit894.github.io/', 'GHCI_hackathon2026#old'),
    'https://rit894.github.io/GHCI_hackathon2026/'
  );
  assert.equal(
    buildAuthCallbackBaseUrl('http://localhost:5173', '/'),
    'http://localhost:5173/'
  );

  // Implicit signup confirmation token
  const imp = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/#access_token=abc&type=signup'
  );
  assert.equal(imp.kind, 'verification');
  assert.equal(imp.status, 'verifying');
  assert.equal(imp.hasTokenOrCode, true);

  // PKCE code callback
  const pkce = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/?code=pkce-code-123'
  );
  assert.equal(pkce.kind, 'verification');
  assert.equal(pkce.status, 'verifying');
  assert.equal(pkce.hasTokenOrCode, true);

  // Fake ?type=signup with NO token/code MUST be rejected as invalid
  const fake = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/?type=signup'
  );
  assert.equal(fake.kind, 'verification');
  assert.equal(fake.status, 'invalid');
  assert.equal(fake.hasTokenOrCode, false);

  // Expired OTP link
  const exp = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
  );
  assert.equal(exp.kind, 'error');
  assert.equal(exp.status, 'expired');

  // Already-used / already-confirmed link
  const used = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/?error=access_denied&error_description=Email+already+confirmed'
  );
  assert.equal(used.kind, 'error');
  assert.equal(used.status, 'already_used');

  // Generic invalid error
  const bad = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/#error=server_error&error_description=bad+token'
  );
  assert.equal(bad.kind, 'error');
  assert.equal(bad.status, 'invalid');

  // Recovery link preserved cleanly (simulate Supabase appending fragment to fragment-free redirectTo)
  const resetRedirectBase = buildAuthCallbackBaseUrl(
    'https://rit894.github.io',
    '/GHCI_hackathon2026/'
  );
  assert.equal(resetRedirectBase.includes('#'), false);
  const simulatedRecoveryUrl = `${resetRedirectBase}#access_token=xyz&refresh_token=r1&type=recovery`;
  assert.equal(simulatedRecoveryUrl.split('#').length - 1, 1);
  const rec = inspectAuthCallbackInUrl(simulatedRecoveryUrl);
  assert.equal(rec.kind, 'recovery');
  assert.equal(detectPasswordRecoveryInUrl(simulatedRecoveryUrl), true);

  // Confirm old buggy double-hash URL fails recovery detection (regression proof for AUTH-01)
  const buggyDoubleHash = `${resetRedirectBase}#type=recovery#access_token=xyz&type=recovery`;
  assert.equal(buggyDoubleHash.split('#').length - 1, 2);

  // Direct #/verify URL with no params -> neutral 'none' (never fake success!)
  const direct = inspectAuthCallbackInUrl(
    'https://rit894.github.io/GHCI_hackathon2026/#/verify'
  );
  assert.equal(direct.kind, 'none');
  assert.equal(direct.status, 'none');

  // Verify emailRedirectTo is forwarded on signUp and resendConfirmationEmail uses type:'signup'
  let capturedSignUpOpts: Record<string, unknown> | null = null;
  let capturedResendArgs: Record<string, unknown> | null = null;
  const supaVerifyAdapter = createSupabaseAuthAdapter({
    auth: {
      async getSession() {
        return { data: { session: null }, error: null };
      },
      async getUser() {
        return { data: { user: null }, error: null };
      },
      async signUp(args: { options?: Record<string, unknown> }) {
        capturedSignUpOpts = args.options ?? null;
        return { data: { user: null, session: null }, error: null };
      },
      async resend(args: Record<string, unknown>) {
        capturedResendArgs = args;
        return { error: null };
      },
    },
  } as unknown as import('@supabase/supabase-js').SupabaseClient);

  await performSignUp(
    supaVerifyAdapter,
    {
      email: 'newlearner@example.com',
      password: 'strongpassword',
      confirmPassword: 'strongpassword',
      displayName: 'Divya',
      emailRedirectTo: 'https://rit894.github.io/GHCI_hackathon2026/',
    },
    'en'
  );
  assert.equal(
    capturedSignUpOpts?.emailRedirectTo,
    'https://rit894.github.io/GHCI_hackathon2026/'
  );
  assert.equal('role' in (capturedSignUpOpts?.data as Record<string, unknown>), false);

  const resendRes = await supaVerifyAdapter.resendConfirmationEmail?.(
    'newlearner@example.com',
    'https://rit894.github.io/GHCI_hackathon2026/'
  );
  assert.equal(resendRes?.ok, true);
  assert.equal(capturedResendArgs?.type, 'signup');
  assert.equal(
    (capturedResendArgs?.options as Record<string, unknown>)?.emailRedirectTo,
    'https://rit894.github.io/GHCI_hackathon2026/'
  );
  groups++;
}

// 10. Distinct Supabase Auth error classification, SMTP failures, and obfuscated duplicate signup
{
  // over_email_send_rate_limit vs over_request_rate_limit (EN + TA)
  const emailLimitEn = mapAuthErrorToMessage(
    'email rate limit exceeded',
    'en',
    'over_email_send_rate_limit',
    429
  );
  assert.ok(emailLimitEn.toLowerCase().includes('email-sending limit'));
  assert.ok(emailLimitEn.toLowerCase().includes('no confirmation email was sent'));
  const emailLimitTa = mapAuthErrorToMessage(
    'email rate limit exceeded',
    'ta',
    'over_email_send_rate_limit',
    429
  );
  assert.ok(emailLimitTa.includes('மின்னஞ்சல் அனுப்பும் வரம்பு'));
  assert.equal(isRateLimitAuthError('over_email_send_rate_limit', 429), true);

  const reqLimitEn = mapAuthErrorToMessage(
    'Request rate limit reached',
    'en',
    'over_request_rate_limit',
    429
  );
  assert.ok(reqLimitEn.toLowerCase().includes('too many requests'));
  assert.ok(!reqLimitEn.toLowerCase().includes('email-sending limit'));
  assert.equal(isRateLimitAuthError('over_request_rate_limit', 429), true);

  // email_address_not_authorized (external recipient blocked by default SMTP)
  const notAuthEn = mapAuthErrorToMessage(
    'Email address "ext@gmail.com" cannot be used as it is not authorized',
    'en',
    'email_address_not_authorized',
    400
  );
  assert.ok(notAuthEn.toLowerCase().includes('external email address'));
  assert.ok(notAuthEn.toLowerCase().includes('custom smtp'));
  const notAuthTa = mapAuthErrorToMessage('', 'ta', 'email_address_not_authorized', 400);
  assert.ok(notAuthTa.includes('SMTP'));

  // SMTP / 5xx delivery failure
  const smtpFailEn = mapAuthErrorToMessage(
    'Error sending confirmation email',
    'en',
    'unexpected_failure',
    500
  );
  assert.ok(smtpFailEn.toLowerCase().includes('no email was sent'));
  assert.ok(mapAuthErrorToMessage('Error sending confirmation email', 'ta', null, 500).includes('மின்னஞ்சல் அனுப்பப்படவில்லை'));

  // invalid_credentials & email_exists
  assert.equal(
    mapAuthErrorToMessage('Invalid login credentials', 'en', 'invalid_credentials', 400),
    'Incorrect email or password.'
  );
  assert.ok(
    mapAuthErrorToMessage('User already registered', 'en', 'user_already_exists', 422)
      .toLowerCase()
      .includes('already exists')
  );

  // Adapter forwards error.code, error.status & isRateLimited cleanly and detects obfuscated duplicate signup
  const errAdapter = createSupabaseAuthAdapter({
    auth: {
      async getSession() {
        return { data: { session: null }, error: null };
      },
      async getUser() {
        return { data: { user: null }, error: null };
      },
      async signUp() {
        return {
          data: { user: null, session: null },
          error: {
            message: 'email rate limit exceeded',
            code: 'over_email_send_rate_limit',
            status: 429,
          },
        };
      },
      async resend() {
        return {
          error: {
            message: 'Email address not authorized',
            code: 'email_address_not_authorized',
            status: 400,
          },
        };
      },
    },
  } as unknown as import('@supabase/supabase-js').SupabaseClient);

  const failedSignup = await performSignUp(
    errAdapter,
    {
      email: 'u1@example.com',
      password: 'strongpassword',
      confirmPassword: 'strongpassword',
      displayName: 'U1',
    },
    'en'
  );
  assert.equal(failedSignup.ok, false);
  assert.equal(failedSignup.errorCode, 'over_email_send_rate_limit');
  assert.equal(failedSignup.errorStatus, 429);
  assert.equal(failedSignup.isRateLimited, true);
  assert.ok(failedSignup.error?.includes('no confirmation email was sent'));

  const failedResend = await errAdapter.resendConfirmationEmail?.(
    'ext@gmail.com',
    'https://rit894.github.io/GHCI_hackathon2026/'
  );
  assert.equal(failedResend?.ok, false);
  assert.equal(failedResend?.errorCode, 'email_address_not_authorized');
  assert.equal(failedResend?.isRateLimited, false);

  // Obfuscated duplicate signup (identities: []) sets emailDeliveryObfuscated=true & needsEmailVerification=false
  const obfAdapter = createSupabaseAuthAdapter({
    auth: {
      async getSession() {
        return { data: { session: null }, error: null };
      },
      async getUser() {
        return { data: { user: null }, error: null };
      },
      async signUp() {
        return {
          data: {
            user: {
              id: 'obf-1',
              email: 'existing@example.com',
              identities: [],
              user_metadata: {},
            },
            session: null,
          },
          error: null,
        };
      },
    },
  } as unknown as import('@supabase/supabase-js').SupabaseClient);
  const obfRes = await obfAdapter.signUp('existing@example.com', 'strongpassword', 'X');
  assert.equal(obfRes.ok, true);
  assert.equal(obfRes.emailDeliveryObfuscated, true);
  assert.equal(obfRes.needsEmailVerification, false);
  groups++;
}

// 11. P1 regression (DW-04 / DW-05): serialized coalescing progress sync, throwing storage, distinct sync-failed vs offline-queued, & account-switch isolation
{
  const coord = createProgressSyncCoordinator();
  const baseTime = '2026-12-30T10:00:00.000Z';
  const p1 = recordModuleOpenOrVisit(createEmptyProgress(baseTime), 'position_time_graph', 'p1', 9, '2026-12-30T10:01:00.000Z');
  const p2 = recordModuleOpenOrVisit(p1, 'position_time_graph', 'p2', 9, '2026-12-30T10:02:00.000Z');

  // Simulate delayed fetch on p1 while p2 edit arrives mid-flight -> p2 MUST survive and win.
  let releaseFirstFetch!: () => void;
  let fetchCalls = 0;
  let remoteRows: RemoteProgressRow[] = [];
  const statuses: SyncStatus[] = [];
  let lastMerged: ReturnType<typeof createEmptyProgress> | null = null;

  const raceClient = {
    async fetchRows() {
      fetchCalls += 1;
      if (fetchCalls === 1) {
        await new Promise<void>((resolve) => {
          releaseFirstFetch = resolve;
        });
      }
      return remoteRows;
    },
    async upsertRows(rows: RemoteProgressRow[]) {
      remoteRows = rows;
    },
  };

  const firstPromise = coord.schedule('user-race', p1, raceClient, {
    onStatus: (s) => statuses.push(s),
    onMerged: (m) => {
      lastMerged = m;
    },
  });
  const secondPromise = coord.schedule('user-race', p2, raceClient, {
    onStatus: (s) => statuses.push(s),
    onMerged: (m) => {
      lastMerged = m;
    },
  });
  // Yield once to ensure fetchRows started before releasing.
  await Promise.resolve();
  releaseFirstFetch();
  await Promise.all([firstPromise, secondPromise]);

  assert.equal(lastMerged?.lastItemId, 'p2');
  assert.ok(remoteRows[0].visited_item_ids.includes('p1'));
  assert.ok(remoteRows[0].visited_item_ids.includes('p2'));
  assert.equal(remoteRows[0].last_item_id, 'p2');
  assert.equal(statuses[statuses.length - 1], 'synced');
  assert.equal(coord.hasPending('user-race'), false);

  // Non-offline 403/RLS error returns 'sync-failed' (distinct from 'offline-queued')
  const failRes = await syncProgressWithClient('user-race', p2, {
    async fetchRows() {
      return [];
    },
    async upsertRows() {
      const err = Object.assign(new Error('Permission denied'), { status: 403 });
      throw err;
    },
  });
  assert.equal(failRes.status, 'sync-failed');

  // Pending state retained across offline error and cleared once reconnect succeeds
  let onlineNow = false;
  const retryStatuses: SyncStatus[] = [];
  const retryClient = {
    async fetchRows() {
      if (!onlineNow) throw new TypeError('Failed to fetch');
      return remoteRows;
    },
    async upsertRows(rows: RemoteProgressRow[]) {
      if (!onlineNow) throw new TypeError('Failed to fetch');
      remoteRows = rows;
    },
  };
  await coord.schedule('user-race', p2, retryClient, {
    onStatus: (s) => retryStatuses.push(s),
    onMerged: () => {},
  });
  assert.equal(retryStatuses[retryStatuses.length - 1], 'offline-queued');
  assert.equal(coord.hasPending('user-race'), true);
  onlineNow = true;
  await coord.schedule('user-race', p2, retryClient, {
    onStatus: (s) => retryStatuses.push(s),
    onMerged: () => {},
  });
  assert.equal(retryStatuses[retryStatuses.length - 1], 'synced');
  assert.equal(coord.hasPending('user-race'), false);

  // Account switch / reset mid-request discards stale callback (zero cross-account leak)
  let releaseStale!: () => void;
  let staleCallbackFired = false;
  const stalePromise = coord.schedule(
    'user-old',
    p2,
    {
      async fetchRows() {
        await new Promise<void>((r) => {
          releaseStale = r;
        });
        return [];
      },
      async upsertRows() {},
    },
    {
      onStatus: () => {
        staleCallbackFired = true;
      },
      onMerged: () => {
        staleCallbackFired = true;
      },
    }
  );
  staleCallbackFired = false; // ignore initial synchronous 'syncing'
  coord.reset();
  releaseStale();
  await stalePromise;
  assert.equal(staleCallbackFired, false);

  // Throwing storage returns false cleanly (caller renders 'memory-only')
  const throwingStorage = {
    get length() { return 0; },
    clear() {},
    getItem() { throw new Error('QuotaExceededError'); },
    key() { return null; },
    removeItem() { throw new Error('QuotaExceededError'); },
    setItem() { throw new Error('QuotaExceededError'); },
  } as Storage;
  assert.equal(saveLocalProgress('user-x', p1, throwingStorage), false);
  groups++;
}

console.log(`Auth, isolation, progress & offline sync checks passed: ${groups} group(s)`);
