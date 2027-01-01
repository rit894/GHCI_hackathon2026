import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Access } from './components/Access.tsx';
import {
  AccessibilityToolbar,
  type AppRouteView,
  type ContrastTheme,
  type FontScale,
} from './components/AccessibilityToolbar.tsx';
import { type AuthMode, AuthViews } from './components/AuthViews.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LessonListScreen } from './components/LessonListScreen.tsx';
import { LessonWorkspace } from './components/LessonWorkspace.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { UI_STRINGS } from './i18n/uiStrings.ts';
import {
  type AuthUserProfile,
  createSupabaseAuthAdapter,
  type EmailVerificationStatus,
  inspectAuthCallbackInUrl,
  scrubAuthParamsFromUrl,
} from './lib/authService.ts';
import { type BuiltInModuleId, loadBuiltInCatalog } from './lib/lessonCatalog.ts';
import {
  clearGuestLocalProgress,
  clearUserLocalCache,
  createEmptyProgress,
  createProgressSyncCoordinator,
  getProgressStorageKey,
  type LearningProgressState,
  loadLocalPreferences,
  loadLocalProgress,
  mergeProgressRecords,
  recordModuleOpenOrVisit,
  recordQuizOutcome,
  sanitizeProgress,
  saveLocalPreferences,
  saveLocalProgress,
  type SyncStatus,
} from './lib/progressStore.ts';
import { getSupabaseClient } from './lib/supabaseClient.ts';
import type { FocusDimLevel, LanguageCode, LessonLoadResult } from './types/lesson.ts';

interface CatalogEntry {
  id: BuiltInModuleId;
  result: LessonLoadResult;
}

function parseAppHash(): {
  view: AppRouteView;
  authMode?: AuthMode;
  moduleId?: BuiltInModuleId;
  stopId?: string | null;
  viewMode?: 'explore' | 'quiz';
} | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash || '';
  if (!raw || raw === '#' || raw === '#/') return { view: 'home' };
  // Never consume Supabase recovery/verification/error callback fragments.
  if (
    raw.includes('access_token=') ||
    raw.includes('refresh_token=') ||
    raw.includes('error=') ||
    raw.includes('error_code=') ||
    raw.includes('type=recovery') ||
    raw.includes('type=signup') ||
    raw.includes('type=email') ||
    raw.includes('type=magiclink')
  ) {
    return null;
  }
  const stripped = raw.replace(/^#\/?/, '');
  const qIdx = stripped.indexOf('?');
  const clean = (qIdx >= 0 ? stripped.slice(0, qIdx) : stripped).toLowerCase();
  const query = qIdx >= 0 ? stripped.slice(qIdx + 1) : '';
  if (clean === 'login') return { view: 'auth', authMode: 'login' };
  if (clean === 'signup') return { view: 'auth', authMode: 'signup' };
  if (clean === 'forgot') return { view: 'auth', authMode: 'forgot' };
  if (clean === 'reset') return { view: 'auth', authMode: 'reset' };
  if (clean === 'verify' || clean === 'verified') return { view: 'auth', authMode: 'verify' };
  if (clean === 'dashboard') return { view: 'dashboard' };
  if (clean === 'lessons') return { view: 'explore' };
  if (clean.startsWith('lessons/')) {
    const id = clean.slice('lessons/'.length);
    if (
      id === 'reflex_arc' ||
      id === 'human_blood_circulation' ||
      id === 'position_time_graph'
    ) {
      let stopId: string | null = null;
      let viewMode: 'explore' | 'quiz' = 'explore';
      if (query) {
        const params = new URLSearchParams(query);
        if (params.get('view') === 'quiz') {
          viewMode = 'quiz';
        }
        const rawStop = params.get('stop');
        if (rawStop) {
          stopId = rawStop;
        }
      }
      return { view: 'explore', moduleId: id, stopId, viewMode };
    }
  }
  return { view: 'home' };
}

const GUEST_MODE_KEY = 'dw:guest_mode';

function readGuestModeFlag(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeGuestModeFlag(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    if (enabled) window.localStorage.setItem(GUEST_MODE_KEY, 'true');
    else window.localStorage.removeItem(GUEST_MODE_KEY);
  } catch {
    /* storage optional */
  }
}

function writeAppHash(
  view: AppRouteView,
  authMode: AuthMode,
  moduleId: BuiltInModuleId | null,
  replace = false,
): void {
  if (typeof window === 'undefined') return;
  const current = window.location.hash || '';
  const search = window.location.search || '';
  if (
    current.includes('access_token=') ||
    current.includes('error=') ||
    current.includes('error_code=') ||
    search.includes('code=') ||
    search.includes('error=') ||
    search.includes('error_code=')
  ) {
    return;
  }
  let next = '#/';
  if (view === 'auth') {
    next = `#/${authMode}`;
  } else if (view === 'dashboard') {
    next = '#/dashboard';
  } else if (view === 'explore') {
    next = moduleId ? `#/lessons/${moduleId}` : '#/lessons';
  }
  // Do not clobber LessonWorkspace query params (?stop=... / ?view=quiz) on the same module.
  if (view === 'explore' && moduleId && current.split('?')[0] === next) {
    return;
  }
  if (current !== next) {
    if (replace) {
      window.history.replaceState(null, '', next);
    } else {
      window.history.pushState(null, '', next);
    }
  }
}

export function App() {
  const isDevBuild = Boolean(import.meta.env.DEV);
  const initialPrefs = useMemo(() => loadLocalPreferences(), []);

  // Tamil ('ta') is the primary demonstration language per project spec
  const [language, setLanguage] = useState<LanguageCode>(initialPrefs.language);
  const [contrast, setContrast] = useState<ContrastTheme>(initialPrefs.theme);
  const [fontScale, setFontScale] = useState<FontScale>(initialPrefs.fontScale);
  const [audioSpeed, setAudioSpeed] = useState<number>(initialPrefs.audioSpeed);
  const [focusDim, setFocusDim] = useState<FocusDimLevel>('off');

  // Draft previews are hard-locked off in production builds (P4-SEC-01)
  const [devDraftPreference, setDevDraftPreference] = useState<boolean>(isDevBuild);
  const allowDevDrafts = isDevBuild ? devDraftPreference : false;

  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState<BuiltInModuleId | null>(null);
  const [initialItemId, setInitialItemId] = useState<string | null>(null);
  const [initialWorkspaceView, setInitialWorkspaceView] = useState<'explore' | 'quiz'>('explore');
  const [directRouteSeq, setDirectRouteSeq] = useState(0);
  const initialCallback = useMemo(
    () =>
      typeof window !== 'undefined'
        ? inspectAuthCallbackInUrl(window.location.href)
        : {
            kind: 'none' as const,
            status: 'none' as EmailVerificationStatus,
            hasTokenOrCode: false,
            errorCode: null,
            errorDescription: null,
          },
    []
  );
  const [activeView, setActiveView] = useState<AppRouteView>(() =>
    initialCallback.kind === 'none' ? 'home' : 'auth'
  );
  const selectedModuleIdRef = useRef<BuiltInModuleId | null>(null);
  selectedModuleIdRef.current = selectedModuleId;
  const [authMode, setAuthMode] = useState<AuthMode>(() =>
    initialCallback.kind === 'recovery'
      ? 'reset'
      : initialCallback.kind === 'verification' || initialCallback.kind === 'error'
        ? 'verify'
        : 'login'
  );
  const [verificationStatus, setVerificationStatus] = useState<EmailVerificationStatus>(
    () => (initialCallback.kind === 'verification' || initialCallback.kind === 'error' ? initialCallback.status : 'none')
  );
  const pendingVerificationRef = useRef<boolean>(
    initialCallback.kind === 'verification' && initialCallback.hasTokenOrCode
  );
  const [authResolved, setAuthResolved] = useState(false);
  const [showAuthRedirectNotice, setShowAuthRedirectNotice] = useState(false);
  const [signOutNotice, setSignOutNotice] = useState<string | null>(null);
  const authEpochRef = useRef(0);
  const [guestMode, setGuestMode] = useState<boolean>(() => readGuestModeFlag());
  const replaceNextHashRef = useRef(true);
  const hashInitDoneRef = useRef(false);

  // Managed Supabase Auth (null when VITE_SUPABASE_URL/ANON_KEY are not configured)
  const supabase = useMemo(() => getSupabaseClient(), []);
  const authClient = useMemo(
    () => (supabase ? createSupabaseAuthAdapter(supabase) : null),
    [supabase]
  );
  const [currentUser, setCurrentUser] = useState<AuthUserProfile | null>(null);
  const [progress, setProgress] = useState<LearningProgressState>(() =>
    loadLocalProgress(null)
  );
  const latestProgressRef = useRef<LearningProgressState>(progress);
  const syncCoordinatorRef = useRef(createProgressSyncCoordinator());
  const [localSavedOk, setLocalSavedOk] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local-guest');

  const syncAdapter = useMemo(() => {
    if (!supabase) return null;
    return {
      async fetchRows(userId: string) {
        const { data, error } = await supabase
          .from('lesson_progress')
          .select('*')
          .eq('user_id', userId);
        if (error) throw error;
        return (data ?? []) as import('./lib/progressStore.ts').RemoteProgressRow[];
      },
      async upsertRows(rows: import('./lib/progressStore.ts').RemoteProgressRow[]) {
        const { error } = await supabase
          .from('lesson_progress')
          .upsert(rows, { onConflict: 'user_id,module_id' });
        if (error) throw error;
      },
    };
  }, [supabase]);

  // Persist accessibility & language preferences locally (and sync when signed in)
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.setAttribute('data-contrast', contrast);
  }, [contrast]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
  }, [fontScale]);

  useEffect(() => {
    const prefs = { language, theme: contrast, fontScale, audioSpeed };
    saveLocalPreferences(prefs);
    if (currentUser && authClient?.saveRemotePreferences) {
      void authClient.saveRemotePreferences(currentUser.id, prefs).catch(() => {
        /* offline-first: keep local preferences intact */
      });
    }
  }, [language, contrast, fontScale, audioSpeed, currentUser, authClient]);

  // Load lesson catalog strictly through verification & approval gate
  useEffect(() => {
    let cancelled = false;
    loadBuiltInCatalog(language, { allowDevDrafts })
      .then((entries) => {
        if (!cancelled) setCatalog(entries);
      })
      .catch(() => {
        if (!cancelled) setCatalog([]);
      });
    return () => {
      cancelled = true;
    };
  }, [language, allowDevDrafts]);

  // Subscribe to managed auth session, email-verification, and password-recovery URLs
  useEffect(() => {
    if (initialCallback.kind === 'error' || (initialCallback.kind === 'verification' && !initialCallback.hasTokenOrCode)) {
      replaceNextHashRef.current = true;
      scrubAuthParamsFromUrl('#/verify');
    }
    if (!authClient) {
      if (pendingVerificationRef.current) {
        pendingVerificationRef.current = false;
        setVerificationStatus('invalid');
        scrubAuthParamsFromUrl('#/verify');
      }
      setAuthResolved(true);
      return;
    }

    let mounted = true;
    const initEpoch = authEpochRef.current;
    authClient
      .getCurrentUser()
      .then((user) => {
        if (!mounted || initEpoch !== authEpochRef.current) return;
        setCurrentUser(user);
        if (pendingVerificationRef.current) {
          pendingVerificationRef.current = false;
          setVerificationStatus(user?.emailVerified ? 'verified' : 'invalid');
          setAuthMode('verify');
          setActiveView('auth');
          replaceNextHashRef.current = true;
          scrubAuthParamsFromUrl('#/verify');
        }
        setAuthResolved(true);
      })
      .catch(() => {
        if (!mounted || initEpoch !== authEpochRef.current) return;
        setCurrentUser(null);
        if (pendingVerificationRef.current) {
          pendingVerificationRef.current = false;
          setVerificationStatus('invalid');
          setAuthMode('verify');
          setActiveView('auth');
          replaceNextHashRef.current = true;
          scrubAuthParamsFromUrl('#/verify');
        }
        setAuthResolved(true);
      });

    const unsub = authClient.onAuthChange((user, event) => {
      if (!mounted) return;
      // Let getCurrentUser() be authoritative for initial session restoration so an
      // offline expired-token INITIAL_SESSION(null) never kicks a learner out.
      if (event === 'INITIAL_SESSION' && !user) {
        return;
      }
      if (user) {
        setSignOutNotice(null);
      }
      setCurrentUser(user);
      if (user) {
        setGuestMode(false);
        writeGuestModeFlag(false);
      }
      setAuthResolved(true);
      if (event === 'PASSWORD_RECOVERY') {
        pendingVerificationRef.current = false;
        setVerificationStatus('none');
        setAuthMode('reset');
        setActiveView('auth');
      } else if (pendingVerificationRef.current && user?.emailVerified) {
        pendingVerificationRef.current = false;
        setVerificationStatus('verified');
        setAuthMode('verify');
        setActiveView('auth');
        replaceNextHashRef.current = true;
        scrubAuthParamsFromUrl('#/verify');
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [authClient, initialCallback]);

  // Hash-based routing with offline-safe auth & explicit guest access
  useEffect(() => {
    if (!authResolved) return;
    const applyHashRoute = (fromHashEvent = false) => {
      const parsed = parseAppHash();
      if (!parsed) return;
      const hasAccessNow = Boolean(currentUser || guestMode || readGuestModeFlag());
      if ((parsed.view === 'dashboard' || parsed.view === 'explore') && !hasAccessNow) {
        setShowAuthRedirectNotice(true);
        replaceNextHashRef.current = true;
        setAuthMode('login');
        setActiveView('auth');
        setSelectedModuleId(null);
        setInitialItemId(null);
        setInitialWorkspaceView('explore');
        writeAppHash('auth', 'login', null, true);
        return;
      }
      const histState =
        typeof window !== 'undefined'
          ? (window.history.state as { dwLesson?: boolean } | null)
          : null;
      // In-lesson Back/Forward already restored exact state in LessonWorkspace via popstate.
      if (
        fromHashEvent &&
        histState?.dwLesson === true &&
        parsed.view === 'explore' &&
        parsed.moduleId &&
        selectedModuleIdRef.current === parsed.moduleId
      ) {
        return;
      }
      setShowAuthRedirectNotice(false);
      setActiveView(parsed.view);
      if (parsed.authMode) setAuthMode(parsed.authMode);
      if (parsed.view === 'explore' && parsed.moduleId) {
        setSelectedModuleId(parsed.moduleId);
        setInitialItemId(parsed.stopId ?? null);
        setInitialWorkspaceView(parsed.viewMode ?? 'explore');
        if (fromHashEvent && histState?.dwLesson !== true) {
          setDirectRouteSeq((n) => n + 1);
        }
      } else {
        setSelectedModuleId(null);
        setInitialItemId(null);
        setInitialWorkspaceView('explore');
      }
    };
    // Only apply initial hash once after auth resolves so state transitions like
    // clicking "Continue without signing in" aren't overwritten by the old #/login hash.
    if (!hashInitDoneRef.current) {
      hashInitDoneRef.current = true;
      if (initialCallback.kind === 'none') {
        applyHashRoute(false);
      }
    }
    const onHashChange = () => applyHashRoute(true);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [authResolved, currentUser, guestMode, initialCallback.kind]);

  // Keep URL hash synchronized with active view (pushState preserves Android Back)
  useEffect(() => {
    if (!authResolved) return;
    const replace = replaceNextHashRef.current;
    replaceNextHashRef.current = false;
    writeAppHash(activeView, authMode, selectedModuleId, replace);
  }, [authResolved, activeView, authMode, selectedModuleId]);

  // Guard protected views whenever session/guest state changes
  useEffect(() => {
    if (!authResolved) return;
    if (!currentUser && !guestMode && (activeView === 'dashboard' || activeView === 'explore')) {
      setShowAuthRedirectNotice(true);
      replaceNextHashRef.current = true;
      setAuthMode('login');
      setActiveView('auth');
      setSelectedModuleId(null);
      setInitialItemId(null);
    }
  }, [authResolved, currentUser, guestMode, activeView]);

  // Swap isolated local progress namespace cleanly whenever user identity changes
  useEffect(() => {
    const userId = currentUser?.id ?? null;
    syncCoordinatorRef.current.reset();
    const localState = loadLocalProgress(userId);
    latestProgressRef.current = localState;
    setProgress(localState);

    if (!userId || !syncAdapter) {
      setSyncStatus(localSavedOk ? 'local-guest' : 'memory-only');
      return;
    }

    const myUserId = userId;
    const runSync = () => {
      void syncCoordinatorRef.current.schedule(
        myUserId,
        latestProgressRef.current,
        syncAdapter,
        {
          onStatus: (status) => {
            if (currentUser?.id === myUserId) {
              setSyncStatus(status);
            }
          },
          onMerged: (merged) => {
            if (currentUser?.id !== myUserId) return;
            latestProgressRef.current = merged;
            setProgress(merged);
            const saved = saveLocalProgress(myUserId, merged);
            setLocalSavedOk(saved);
          },
        }
      );
    };

    runSync();

    // Retry pending cloud sync automatically when connectivity returns.
    const onOnline = () => runSync();
    // Merge updates from other browser tabs for the same signed-in user.
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== getProgressStorageKey(myUserId) || !ev.newValue) return;
      try {
        const incoming = sanitizeProgress(JSON.parse(ev.newValue));
        const merged = mergeProgressRecords(latestProgressRef.current, incoming);
        latestProgressRef.current = merged;
        setProgress(merged);
      } catch {
        /* ignore malformed cross-tab value */
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', onStorage);
      syncCoordinatorRef.current.reset();
    };
  }, [currentUser?.id, syncAdapter]);

  // Keep guest cross-tab updates merged safely without overwriting newer visits.
  useEffect(() => {
    if (currentUser?.id) return;
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== getProgressStorageKey(null) || !ev.newValue) return;
      try {
        const incoming = sanitizeProgress(JSON.parse(ev.newValue));
        const merged = mergeProgressRecords(latestProgressRef.current, incoming);
        latestProgressRef.current = merged;
        setProgress(merged);
      } catch {
        /* ignore malformed cross-tab value */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [currentUser?.id]);

  // If user switches to Strict Student Gate while inside an unapproved draft, return safely
  const activeEntry = selectedModuleId
    ? catalog.find((c) => c.id === selectedModuleId)
    : null;

  useEffect(() => {
    if (selectedModuleId && activeEntry && !activeEntry.result.ok) {
      setSelectedModuleId(null);
      setInitialItemId(null);
    }
  }, [activeEntry, selectedModuleId]);

  const persistProgress = useCallback(
    (updater: (prev: LearningProgressState) => LearningProgressState) => {
      const next = updater(latestProgressRef.current);
      latestProgressRef.current = next;
      setProgress(next);

      const userId = currentUser?.id ?? null;
      const saved = saveLocalProgress(userId, next);
      setLocalSavedOk(saved);
      if (!userId || !syncAdapter) {
        setSyncStatus(saved ? 'local-guest' : 'memory-only');
        return;
      }

      const myUserId = userId;
      void syncCoordinatorRef.current.schedule(myUserId, next, syncAdapter, {
        onStatus: (status) => {
          setSyncStatus(status);
        },
        onMerged: (merged) => {
          latestProgressRef.current = merged;
          setProgress(merged);
          const mergedSaved = saveLocalProgress(myUserId, merged);
          setLocalSavedOk(mergedSaved);
        },
      });
    },
    [currentUser?.id, syncAdapter]
  );

  const hasAppAccess = Boolean(currentUser || guestMode);

  const handleNavigateView = (view: AppRouteView) => {
    if (!hasAppAccess && (view === 'dashboard' || view === 'explore')) {
      setShowAuthRedirectNotice(true);
      setAuthMode('login');
      setActiveView('auth');
      setSelectedModuleId(null);
      setInitialItemId(null);
      setInitialWorkspaceView('explore');
      return;
    }
    setShowAuthRedirectNotice(false);
    setActiveView(view);
    setSelectedModuleId(null);
    setInitialItemId(null);
    setInitialWorkspaceView('explore');
  };

  const handleContinueWithoutSignIn = () => {
    setGuestMode(true);
    writeGuestModeFlag(true);
    setShowAuthRedirectNotice(false);
    setSelectedModuleId(null);
    setInitialItemId(null);
    setInitialWorkspaceView('explore');
    setProgress(loadLocalProgress(null));
    setSyncStatus('local-guest');
    setActiveView('explore');
  };

  const handleOpenAuth = (mode: AuthMode) => {
    setShowAuthRedirectNotice(false);
    setSignOutNotice(null);
    setAuthMode(mode);
    setSelectedModuleId(null);
    setInitialItemId(null);
    setInitialWorkspaceView('explore');
    setActiveView('auth');
  };

  const handleOpenLesson = (moduleId: BuiltInModuleId, resumeItemId: string | null = null) => {
    if (!hasAppAccess) {
      handleOpenAuth('login');
      return;
    }
    // Push the lesson URL synchronously BEFORE mounting LessonWorkspace so its mount
    // replaceState attaches history state to the new lesson entry instead of overwriting
    // the originating #/lessons or #/dashboard entry.
    const targetHash = resumeItemId
      ? `#/lessons/${moduleId}?stop=${encodeURIComponent(resumeItemId)}`
      : `#/lessons/${moduleId}`;
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    replaceNextHashRef.current = false;
    setSelectedModuleId(moduleId);
    setInitialItemId(resumeItemId);
    setInitialWorkspaceView('explore');
    setActiveView('explore');
    persistProgress((prev) =>
      recordModuleOpenOrVisit(prev, moduleId, resumeItemId, 0)
    );
  };

  const handleSignOut = async () => {
    const signingOutId = currentUser?.id ?? null;
    const hadUnsyncedChanges =
      syncStatus === 'offline-queued' ||
      syncStatus === 'sync-failed' ||
      syncStatus === 'syncing' ||
      (signingOutId !== null && syncCoordinatorRef.current.hasPending(signingOutId));
    // Advance auth & sync epochs immediately so any in-flight getCurrentUser/sync
    // callback cannot restore the previous learner after sign-out starts.
    authEpochRef.current += 1;
    syncCoordinatorRef.current.reset();
    let localCleared = true;
    let serverRevoked = false;
    try {
      const res = await authClient?.signOut();
      if (res && typeof res === 'object') {
        localCleared = res.localCleared;
        serverRevoked = res.serverRevoked;
      } else {
        serverRevoked = Boolean(authClient);
      }
    } catch {
      serverRevoked = false;
    } finally {
      // Clear cached private progress on shared device once synced; if changes
      // are unsynced, preserve them strictly under the signed-out UUID namespace
      // (invisible to guests and other learners) so offline work is not lost.
      if (signingOutId && !hadUnsyncedChanges) {
        clearUserLocalCache(signingOutId);
      }
      setCurrentUser(null);
      setGuestMode(false);
      writeGuestModeFlag(false);
      setSelectedModuleId(null);
      setInitialItemId(null);
      setProgress(loadLocalProgress(null));
      setSyncStatus('local-guest');
      setAuthMode('login');
      setShowAuthRedirectNotice(false);
      if (!localCleared) {
        setSignOutNotice(
          language === 'ta'
            ? 'இந்தப் பக்கத்திலிருந்து வெளியேறிவிட்டீர்கள், ஆனால் உலாவி சேமிப்பகத்தை முழுமையாக அழிக்க முடியவில்லை. உலாவியை மூடி மீண்டும் திறக்கவும்.'
            : 'Signed out of this screen, but browser storage could not be fully cleared. Please close this tab on a shared device.'
        );
      } else if (authClient && !serverRevoked) {
        setSignOutNotice(
          language === 'ta'
            ? hadUnsyncedChanges
              ? 'இந்தச் சாதனத்திலிருந்து வெளியேறிவிட்டீர்கள் (சேவையக அமர்வு ரத்து உறுதிப்படுத்தப்படவில்லை — ஆஃப்லைன்/சேவையகப் பிழை). ஒத்திசைக்கப்படாத முன்னேற்றம் உங்கள் கணக்கு அடையாளத்தில் மட்டும் பாதுகாப்பாக உள்ளது.'
              : 'இந்தச் சாதனத்திலிருந்து வெளியேறிவிட்டீர்கள். ஆஃப்லைன் அல்லது சேவையகப் பிழையால் சேவையக அமர்வு ரத்து உறுதிப்படுத்தப்படவில்லை.'
            : hadUnsyncedChanges
              ? 'Signed out on this device (server session revocation could not be confirmed). Unsynced progress remains isolated under your account until you sign back in online.'
              : 'Signed out on this device. Server-side session revocation could not be confirmed because you are offline or the auth service was unavailable.'
        );
      } else {
        setSignOutNotice(
          language === 'ta'
            ? hadUnsyncedChanges
              ? 'வெளியேறிவிட்டீர்கள். ஒத்திசைக்கப்படாத முன்னேற்றம் உங்கள் கணக்கு அடையாளத்தில் மட்டும் பாதுகாப்பாக உள்ளது.'
              : 'இந்தச் சாதனத்திலிருந்து பாதுகாப்பாக வெளியேறிவிட்டீர்கள்; சேவையக அமர்வும் ரத்து செய்யப்பட்டது.'
            : hadUnsyncedChanges
              ? 'Signed out and server session revoked. Unsynced progress remains isolated under your account until you sign back in online.'
              : 'Signed out on this device and server session revoked.'
        );
      }
      setActiveView('auth');
    }
  };

  const handleClearLocalProgress = () => {
    if (currentUser) {
      clearUserLocalCache(currentUser.id);
    } else {
      clearGuestLocalProgress();
    }
    setProgress(createEmptyProgress());
  };

  const ui = UI_STRINGS[language];
  const redirectNotice = showAuthRedirectNotice
    ? language === 'ta'
      ? 'பாடங்களைத் திறக்க உள்நுழையவும் அல்லது “உள்நுழையாமல் தொடரவும்” என்பதைத் தேர்ந்தெடுக்கவும்.'
      : 'Please sign in to access your dashboard and lessons, or continue without signing in.'
    : null;
  const currentPrefs = { language, theme: contrast, fontScale, audioSpeed };

  // Keep document.title informative per view and language (UX-01).
  useEffect(() => {
    const appTitle = language === 'ta' ? 'வரைபட வழிகாட்டி' : 'Diagram Walkthrough';
    let page = language === 'ta' ? 'முகப்பு' : 'Home';
    if (activeView === 'auth') {
      page =
        authMode === 'signup'
          ? language === 'ta' ? 'கணக்கை உருவாக்கு' : 'Create Account'
          : authMode === 'forgot'
            ? language === 'ta' ? 'கடவுச்சொல் மீட்பு' : 'Forgot Password'
            : authMode === 'reset'
              ? language === 'ta' ? 'புதிய கடவுச்சொல்' : 'Reset Password'
              : authMode === 'verify'
                ? language === 'ta' ? 'மின்னஞ்சல் சரிபார்ப்பு' : 'Email Verification'
                : language === 'ta' ? 'உள்நுழை' : 'Sign In';
    } else if (activeView === 'dashboard') {
      page = language === 'ta' ? 'என் கற்றல் பலகை' : 'My Learning Dashboard';
    } else if (activeView === 'explore') {
      const modEntry = selectedModuleId
        ? catalog.find((c) => c.id === selectedModuleId)
        : null;
      page =
        modEntry && modEntry.result.ok
          ? modEntry.result.lesson.pack.overview.title
          : language === 'ta' ? 'பாடங்கள்' : 'Lessons';
    }
    document.title = `${page} — ${appTitle}`;
  }, [activeView, authMode, catalog, language, selectedModuleId]);

  const handleSkipToMain = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // Prevent hashchange from exiting the current lesson route (DW-02).
    e.preventDefault();
    const main = document.getElementById('main-app-content');
    if (main) {
      main.focus({ preventScroll: true });
      main.scrollIntoView({ block: 'start' });
    }
  };

  return (
    <ErrorBoundary>
      <div className="app-shell">
        <a
          href="#main-app-content"
          className="skip-link"
          onClick={handleSkipToMain}
        >
          {ui.skipToMain}
        </a>

        <AccessibilityToolbar
          language={language}
          onLanguageChange={setLanguage}
          contrast={contrast}
          onContrastChange={setContrast}
          fontScale={fontScale}
          onFontScaleChange={setFontScale}
          isDevBuild={isDevBuild}
          allowDevDrafts={allowDevDrafts}
          onAllowDevDraftsChange={(allow) => {
            if (isDevBuild) setDevDraftPreference(allow);
          }}
          activeView={activeView}
          onNavigateView={handleNavigateView}
          currentUser={currentUser}
          guestMode={guestMode}
          ui={ui}
        />

        {activeView !== 'home' && (
          <Access
            lang={language}
            speedValue={audioSpeed}
            onSpeedChange={setAudioSpeed}
          />
        )}

        <main id="main-app-content" className="main-content" tabIndex={-1}>
          {activeView === 'home' ? (
            <LandingPage
              onGuest={handleContinueWithoutSignIn}
              language={language}
              onSignIn={() => handleOpenAuth('login')}
              onGetStarted={() => handleOpenAuth('signup')}
            />
          ) : activeView === 'auth' ? (
            <AuthViews
              language={language}
              mode={authMode}
              onModeChange={(nextMode) => {
                if (nextMode !== 'verify') setVerificationStatus('none');
                setAuthMode(nextMode);
              }}
              authClient={authClient}
              currentUser={currentUser}
              syncStatus={syncStatus}
              localSavedOk={localSavedOk}
              preferences={currentPrefs}
              redirectNotice={redirectNotice}
              signOutNotice={signOutNotice}
              verificationStatus={verificationStatus}
              onContinueWithoutSignIn={handleContinueWithoutSignIn}
              onBackToHome={() => handleNavigateView('home')}
              onOpenDashboard={() => {
                setGuestMode(false);
                writeGuestModeFlag(false);
                setShowAuthRedirectNotice(false);
                setActiveView('dashboard');
              }}
              onSignOut={handleSignOut}
              onProfileUpdated={(name) =>
                setCurrentUser((u) => (u ? { ...u, displayName: name } : null))
              }
            />
          ) : activeView === 'dashboard' && hasAppAccess ? (
            <StudentDashboard
              language={language}
              currentUser={currentUser}
              syncStatus={syncStatus}
              localSavedOk={localSavedOk}
              preferences={currentPrefs}
              progress={progress}
              catalog={catalog}
              onResumeLesson={(modId, itemId) => handleOpenLesson(modId, itemId)}
              onOpenAuth={() => handleOpenAuth('login')}
              onClearLocalProgress={handleClearLocalProgress}
              ui={ui}
            />
          ) : hasAppAccess && activeEntry && activeEntry.result.ok ? (
            <LessonWorkspace
              key={`${activeEntry.id}:${directRouteSeq}`}
              lesson={activeEntry.result.lesson}
              initialItemId={initialItemId}
              initialWorkspaceView={initialWorkspaceView}
              onExitToLessonList={() => {
                setSelectedModuleId(null);
                setInitialItemId(null);
                setInitialWorkspaceView('explore');
              }}
              onVisitItem={(itemId, totalStops) =>
                persistProgress((prev) =>
                  recordModuleOpenOrVisit(prev, activeEntry.id, itemId, totalStops)
                )
              }
              onQuizComplete={(resolved, firstTry, total) =>
                persistProgress((prev) =>
                  recordQuizOutcome(prev, activeEntry.id, resolved, firstTry, total)
                )
              }
              focusDim={focusDim}
              onFocusDimChange={setFocusDim}
              ui={ui}
            />
          ) : hasAppAccess ? (
            <LessonListScreen
              language={language}
              allowDevDrafts={allowDevDrafts}
              catalog={catalog}
              onOpenLesson={handleOpenLesson}
              progress={progress}
              currentUser={currentUser}
              onOpenAuth={handleOpenAuth}
              onOpenDashboard={() => handleNavigateView('dashboard')}
              ui={ui}
            />
          ) : (
            <AuthViews
              language={language}
              mode="login"
              onModeChange={setAuthMode}
              authClient={authClient}
              currentUser={null}
              syncStatus={syncStatus}
              localSavedOk={localSavedOk}
              preferences={currentPrefs}
              redirectNotice={redirectNotice}
              onContinueWithoutSignIn={handleContinueWithoutSignIn}
              onBackToHome={() => handleNavigateView('home')}
              onOpenDashboard={() => setActiveView('dashboard')}
              onSignOut={handleSignOut}
              onProfileUpdated={() => {}}
            />
          )}
        </main>

        <footer className="app-footer">
          <div className="app-footer-inner">
            <span>
              {language === 'ta'
                ? 'வரைபட வழிகாட்டி · GHCI 2026 · ஆஃப்லைன் & அணுகல்தன்மை-முதன்மை'
                : 'Diagram Walkthrough · GHCI 2026 · Offline & Accessibility-First'}
            </span>
            <span>
              {language === 'ta'
                ? 'ஆசிரியர் சரிபார்க்கப்பட்ட பாடங்கள் · குறைந்தபட்ச மாணவர் தரவு'
                : 'Teacher-verified lessons · Minimal student data'}
            </span>
            <span lang="en">
              All 130 narration audio clips (65 EN + 65 TA) are AI-generated text-to-speech created with ElevenCreative Producer (labelled Alpha) by ElevenLabs (elevenlabs.io, Free tier — non-commercial, non-production prototype/demo use only; exact underlying TTS model ID not verified).
            </span>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
