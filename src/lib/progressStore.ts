import type { BuiltInModuleId } from './lessonCatalog.ts';
import type { LanguageCode } from '../types/lesson.ts';
import { rate } from './access.ts';

export type ContrastTheme = 'day' | 'night' | 'high-contrast';
export type FontScale = '100' | '115' | '130';

export interface UserPreferences {
  language: LanguageCode;
  theme: ContrastTheme;
  fontScale: FontScale;
  audioSpeed: number;
}

export interface ModuleProgressRecord {
  moduleId: BuiltInModuleId;
  visitedItemIds: string[];
  lastItemId: string | null;
  completed: boolean;
  bestQuizScore: number | null;
  lastQuizScore: number | null;
  firstTryScore: number | null;
  quizTotal: number | null;
  lastVisitedAt: string;
  updatedAt: string;
}

export interface LearningProgressState {
  version: 1;
  lastModuleId: BuiltInModuleId | null;
  lastItemId: string | null;
  modules: Partial<Record<BuiltInModuleId, ModuleProgressRecord>>;
  updatedAt: string;
}

export interface RemoteProgressRow {
  user_id: string;
  module_id: BuiltInModuleId;
  visited_item_ids: string[];
  last_item_id: string | null;
  completed: boolean;
  best_quiz_score: number | null;
  last_quiz_score: number | null;
  first_try_score: number | null;
  quiz_total: number | null;
  last_visited_at: string;
  updated_at: string;
}

export interface ProgressSyncClient {
  fetchRows: (userId: string) => Promise<RemoteProgressRow[]>;
  upsertRows: (rows: RemoteProgressRow[]) => Promise<void>;
}

export const GUEST_PROGRESS_KEY = 'dw:guest:progress:v1';
export const PREFS_KEY = 'dw:prefs:v1';

const VALID_MODULE_IDS = new Set<string>([
  'reflex_arc',
  'human_blood_circulation',
  'position_time_graph',
]);
const VALID_THEMES = new Set<string>(['day', 'night', 'high-contrast']);
const VALID_SCALES = new Set<string>(['100', '115', '130']);

export function getUserProgressKey(userId: string): string {
  return `dw:user:${userId}:progress:v1`;
}

export function getProgressStorageKey(userId: string | null): string {
  return userId ? getUserProgressKey(userId) : GUEST_PROGRESS_KEY;
}

export function createEmptyProgress(nowIso = new Date().toISOString()): LearningProgressState {
  return {
    version: 1,
    lastModuleId: null,
    lastItemId: null,
    modules: {},
    updatedAt: nowIso,
  };
}

export function getDefaultPreferences(): UserPreferences {
  return {
    language: 'ta',
    theme: 'day',
    fontScale: '100',
    audioSpeed: 1,
  };
}

function safeStorageGet(storage: Storage | null, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(storage: Storage | null, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeStorageRemove(storage: Storage | null, key: string): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function defaultBrowserStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function isIsoString(val: unknown): val is string {
  return typeof val === 'string' && !Number.isNaN(Date.parse(val));
}

function sanitizeModuleRecord(
  moduleId: BuiltInModuleId,
  raw: unknown
): ModuleProgressRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawVisited = Array.isArray(obj.visitedItemIds) ? obj.visitedItemIds : [];
  const visitedItemIds = Array.from(
    new Set(
      rawVisited.filter(
        (id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64
      )
    )
  ).slice(0, 128);
  const nonNegInt = (v: unknown): number | null =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null;
  const nowIso = new Date().toISOString();
  const lastVisitedAt = isIsoString(obj.lastVisitedAt) ? obj.lastVisitedAt : nowIso;
  const updatedAt = isIsoString(obj.updatedAt) ? obj.updatedAt : lastVisitedAt;

  return {
    moduleId,
    visitedItemIds,
    lastItemId:
      typeof obj.lastItemId === 'string' && obj.lastItemId.length > 0
        ? obj.lastItemId
        : null,
    completed: obj.completed === true,
    bestQuizScore: nonNegInt(obj.bestQuizScore),
    lastQuizScore: nonNegInt(obj.lastQuizScore),
    firstTryScore: nonNegInt(obj.firstTryScore),
    quizTotal: nonNegInt(obj.quizTotal),
    lastVisitedAt,
    updatedAt,
  };
}

export function sanitizeProgress(raw: unknown): LearningProgressState {
  const empty = createEmptyProgress();
  if (!raw || typeof raw !== 'object') return empty;
  const obj = raw as Record<string, unknown>;
  const modules: Partial<Record<BuiltInModuleId, ModuleProgressRecord>> = {};
  if (obj.modules && typeof obj.modules === 'object') {
    for (const [key, val] of Object.entries(obj.modules as Record<string, unknown>)) {
      if (!VALID_MODULE_IDS.has(key)) continue;
      const clean = sanitizeModuleRecord(key as BuiltInModuleId, val);
      if (clean) modules[key as BuiltInModuleId] = clean;
    }
  }
  const lastModuleId =
    typeof obj.lastModuleId === 'string' && VALID_MODULE_IDS.has(obj.lastModuleId)
      ? (obj.lastModuleId as BuiltInModuleId)
      : null;
  return {
    version: 1,
    lastModuleId,
    lastItemId:
      typeof obj.lastItemId === 'string' && obj.lastItemId.length > 0
        ? obj.lastItemId
        : null,
    modules,
    updatedAt: isIsoString(obj.updatedAt) ? obj.updatedAt : empty.updatedAt,
  };
}

export function loadLocalProgress(
  userId: string | null,
  storage: Storage | null = defaultBrowserStorage()
): LearningProgressState {
  const raw = safeStorageGet(storage, getProgressStorageKey(userId));
  if (!raw) return createEmptyProgress();
  try {
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return createEmptyProgress();
  }
}

export function saveLocalProgress(
  userId: string | null,
  state: LearningProgressState,
  storage: Storage | null = defaultBrowserStorage()
): boolean {
  return safeStorageSet(storage, getProgressStorageKey(userId), JSON.stringify(state));
}

/**
 * Shared-device safeguard: remove private cached account data on logout
 * without touching independent guest progress.
 */
export function clearUserLocalCache(
  userId: string,
  storage: Storage | null = defaultBrowserStorage()
): void {
  safeStorageRemove(storage, getUserProgressKey(userId));
}

export function clearGuestLocalProgress(
  storage: Storage | null = defaultBrowserStorage()
): void {
  safeStorageRemove(storage, GUEST_PROGRESS_KEY);
}

export function loadLocalPreferences(
  storage: Storage | null = defaultBrowserStorage()
): UserPreferences {
  const defaults = getDefaultPreferences();
  const raw = safeStorageGet(storage, PREFS_KEY);
  const fallbackSpeed = rate(safeStorageGet(storage, 'dw-speed'));
  if (!raw) {
    return { ...defaults, audioSpeed: fallbackSpeed };
  }
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    return {
      language: obj.language === 'en' ? 'en' : 'ta',
      theme:
        typeof obj.theme === 'string' && VALID_THEMES.has(obj.theme)
          ? (obj.theme as ContrastTheme)
          : defaults.theme,
      fontScale:
        typeof obj.fontScale === 'string' && VALID_SCALES.has(obj.fontScale)
          ? (obj.fontScale as FontScale)
          : defaults.fontScale,
      audioSpeed: rate(obj.audioSpeed ?? fallbackSpeed),
    };
  } catch {
    return { ...defaults, audioSpeed: fallbackSpeed };
  }
}

export function saveLocalPreferences(
  prefs: UserPreferences,
  storage: Storage | null = defaultBrowserStorage()
): boolean {
  safeStorageSet(storage, 'dw-speed', String(rate(prefs.audioSpeed)));
  return safeStorageSet(storage, PREFS_KEY, JSON.stringify(prefs));
}

export function recordModuleOpenOrVisit(
  prev: LearningProgressState,
  moduleId: BuiltInModuleId,
  itemId: string | null,
  totalGuidedStops: number,
  nowIso = new Date().toISOString()
): LearningProgressState {
  const existing = prev.modules[moduleId];
  const visitedSet = new Set(existing?.visitedItemIds ?? []);
  if (itemId) visitedSet.add(itemId);
  const visitedItemIds = Array.from(visitedSet);
  const completed =
    Boolean(existing?.completed) ||
    (totalGuidedStops > 0 && visitedItemIds.length >= totalGuidedStops);

  const nextRec: ModuleProgressRecord = {
    moduleId,
    visitedItemIds,
    lastItemId: itemId ?? existing?.lastItemId ?? null,
    completed,
    bestQuizScore: existing?.bestQuizScore ?? null,
    lastQuizScore: existing?.lastQuizScore ?? null,
    firstTryScore: existing?.firstTryScore ?? null,
    quizTotal: existing?.quizTotal ?? null,
    lastVisitedAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    version: 1,
    lastModuleId: moduleId,
    lastItemId: nextRec.lastItemId,
    modules: {
      ...prev.modules,
      [moduleId]: nextRec,
    },
    updatedAt: nowIso,
  };
}

export function recordQuizOutcome(
  prev: LearningProgressState,
  moduleId: BuiltInModuleId,
  resolvedCount: number,
  firstTryCount: number,
  totalQuestions: number,
  nowIso = new Date().toISOString()
): LearningProgressState {
  const existing = prev.modules[moduleId];
  const safeResolved = Math.max(0, Math.min(resolvedCount, totalQuestions));
  const safeFirstTry = Math.max(0, Math.min(firstTryCount, totalQuestions));
  const prevBest = existing?.bestQuizScore ?? -1;
  const bestQuizScore = Math.max(prevBest, safeResolved);
  const completed =
    Boolean(existing?.completed) ||
    (totalQuestions > 0 && safeResolved === totalQuestions);

  const nextRec: ModuleProgressRecord = {
    moduleId,
    visitedItemIds: existing?.visitedItemIds ?? [],
    lastItemId: existing?.lastItemId ?? null,
    completed,
    bestQuizScore,
    lastQuizScore: safeResolved,
    firstTryScore: existing?.firstTryScore !== null && existing?.firstTryScore !== undefined
      ? Math.max(existing.firstTryScore, safeFirstTry)
      : safeFirstTry,
    quizTotal: totalQuestions,
    lastVisitedAt: existing?.lastVisitedAt ?? nowIso,
    updatedAt: nowIso,
  };

  return {
    version: 1,
    lastModuleId: moduleId,
    lastItemId: nextRec.lastItemId,
    modules: {
      ...prev.modules,
      [moduleId]: nextRec,
    },
    updatedAt: nowIso,
  };
}

function mergeModuleRecords(
  a: ModuleProgressRecord,
  b: ModuleProgressRecord
): ModuleProgressRecord {
  const newer = Date.parse(b.updatedAt) >= Date.parse(a.updatedAt) ? b : a;
  const visitedItemIds = Array.from(new Set([...a.visitedItemIds, ...b.visitedItemIds]));
  const maxOpt = (x: number | null, y: number | null): number | null => {
    if (x === null) return y;
    if (y === null) return x;
    return Math.max(x, y);
  };
  return {
    moduleId: a.moduleId,
    visitedItemIds,
    lastItemId: newer.lastItemId ?? (newer === a ? b.lastItemId : a.lastItemId),
    completed: a.completed || b.completed,
    bestQuizScore: maxOpt(a.bestQuizScore, b.bestQuizScore),
    lastQuizScore: newer.lastQuizScore ?? (newer === a ? b.lastQuizScore : a.lastQuizScore),
    firstTryScore: maxOpt(a.firstTryScore, b.firstTryScore),
    quizTotal: maxOpt(a.quizTotal, b.quizTotal),
    lastVisitedAt:
      Date.parse(b.lastVisitedAt) >= Date.parse(a.lastVisitedAt)
        ? b.lastVisitedAt
        : a.lastVisitedAt,
    updatedAt: newer.updatedAt,
  };
}

export function mergeProgressRecords(
  local: LearningProgressState,
  remote: LearningProgressState
): LearningProgressState {
  const modules: Partial<Record<BuiltInModuleId, ModuleProgressRecord>> = {
    ...local.modules,
  };
  for (const [key, rRec] of Object.entries(remote.modules)) {
    const id = key as BuiltInModuleId;
    const lRec = modules[id];
    modules[id] = lRec && rRec ? mergeModuleRecords(lRec, rRec) : rRec;
  }

  let lastModuleId: BuiltInModuleId | null = null;
  let lastItemId: string | null = null;
  let newestMs = -1;
  for (const rec of Object.values(modules)) {
    if (!rec) continue;
    const ms = Date.parse(rec.lastVisitedAt);
    if (ms >= newestMs) {
      newestMs = ms;
      lastModuleId = rec.moduleId;
      lastItemId = rec.lastItemId;
    }
  }

  const updatedAt =
    Date.parse(remote.updatedAt) >= Date.parse(local.updatedAt)
      ? remote.updatedAt
      : local.updatedAt;

  return {
    version: 1,
    lastModuleId,
    lastItemId,
    modules,
    updatedAt,
  };
}

export function rowsToProgressState(rows: readonly RemoteProgressRow[]): LearningProgressState {
  const modules: Partial<Record<BuiltInModuleId, ModuleProgressRecord>> = {};
  let latestUpdated = new Date(0).toISOString();
  let lastModuleId: BuiltInModuleId | null = null;
  let lastItemId: string | null = null;
  let latestVisitedMs = -1;

  for (const row of rows) {
    if (!VALID_MODULE_IDS.has(row.module_id)) continue;
    const clean = sanitizeModuleRecord(row.module_id, {
      visitedItemIds: row.visited_item_ids,
      lastItemId: row.last_item_id,
      completed: row.completed,
      bestQuizScore: row.best_quiz_score,
      lastQuizScore: row.last_quiz_score,
      firstTryScore: row.first_try_score,
      quizTotal: row.quiz_total,
      lastVisitedAt: row.last_visited_at,
      updatedAt: row.updated_at,
    });
    if (!clean) continue;
    modules[row.module_id] = clean;
    if (Date.parse(clean.updatedAt) >= Date.parse(latestUpdated)) {
      latestUpdated = clean.updatedAt;
    }
    const visMs = Date.parse(clean.lastVisitedAt);
    if (visMs >= latestVisitedMs) {
      latestVisitedMs = visMs;
      lastModuleId = clean.moduleId;
      lastItemId = clean.lastItemId;
    }
  }

  return {
    version: 1,
    lastModuleId,
    lastItemId,
    modules,
    updatedAt: latestUpdated,
  };
}

export function progressStateToRows(
  userId: string,
  state: LearningProgressState
): RemoteProgressRow[] {
  return Object.values(state.modules)
    .filter((rec): rec is ModuleProgressRecord => Boolean(rec))
    .map((rec) => ({
      user_id: userId,
      module_id: rec.moduleId,
      visited_item_ids: rec.visitedItemIds,
      last_item_id: rec.lastItemId,
      completed: rec.completed,
      best_quiz_score: rec.bestQuizScore,
      last_quiz_score: rec.lastQuizScore,
      first_try_score: rec.firstTryScore,
      quiz_total: rec.quizTotal,
      last_visited_at: rec.lastVisitedAt,
      updated_at: rec.updatedAt,
    }));
}

export type SyncStatus =
  | 'memory-only'
  | 'local-guest'
  | 'synced'
  | 'syncing'
  | 'offline-queued'
  | 'sync-failed';

export function isOfflineSyncError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (!error || typeof error !== 'object') return false;
  const err = error as { status?: unknown; name?: unknown; message?: unknown };
  if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
    return false;
  }
  const msg = typeof err.message === 'string' ? err.message.toLowerCase() : '';
  const name = typeof err.name === 'string' ? err.name : '';
  return (
    name === 'TypeError' ||
    err.status === 0 ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('load failed')
  );
}

export async function syncProgressWithClient(
  userId: string,
  localState: LearningProgressState,
  client: ProgressSyncClient
): Promise<{ status: SyncStatus; merged: LearningProgressState; error?: unknown }> {
  try {
    const remoteRows = await client.fetchRows(userId);
    const remoteState = rowsToProgressState(remoteRows);
    const merged = mergeProgressRecords(localState, remoteState);
    const outRows = progressStateToRows(userId, merged);
    if (outRows.length > 0) {
      await client.upsertRows(outRows);
    }
    return { status: 'synced', merged };
  } catch (error) {
    return {
      status: isOfflineSyncError(error) ? 'offline-queued' : 'sync-failed',
      merged: localState,
      error,
    };
  }
}

export interface ProgressSyncCoordinator {
  schedule(
    userId: string,
    latestLocal: LearningProgressState,
    client: ProgressSyncClient,
    callbacks: {
      onStatus: (status: SyncStatus) => void;
      onMerged: (merged: LearningProgressState) => void;
    }
  ): Promise<void>;
  hasPending(userId: string): boolean;
  reset(): void;
}

/**
 * Serializes and coalesces cloud progress writes per authenticated user.
 * - Delayed earlier requests can never overwrite newer edits.
 * - Initial cloud reads merge against the latest queued local state rather
 *   than replacing fresh visits made while the read was in flight.
 * - reset() advances an epoch counter so stale callbacks from a signed-out
 *   or previous learner are silently discarded.
 */
export function createProgressSyncCoordinator(): ProgressSyncCoordinator {
  let epoch = 0;
  let activeUserId: string | null = null;
  let activeLoop: Promise<void> | null = null;
  let pendingUserId: string | null = null;
  let pendingSnapshot: LearningProgressState | null = null;
  let dirtyUserIds = new Set<string>();

  return {
    async schedule(userId, latestLocal, client, callbacks) {
      if (activeUserId !== userId) {
        epoch += 1;
        activeUserId = userId;
        pendingUserId = userId;
        pendingSnapshot = latestLocal;
        activeLoop = null;
      } else {
        pendingUserId = userId;
        pendingSnapshot = pendingSnapshot
          ? mergeProgressRecords(pendingSnapshot, latestLocal)
          : latestLocal;
      }
      dirtyUserIds.add(userId);

      if (activeLoop) {
        await activeLoop;
        return;
      }

      const myEpoch = epoch;
      const loop = (async () => {
        while (
          epoch === myEpoch &&
          pendingUserId === userId &&
          pendingSnapshot !== null
        ) {
          const snapshotToSend = pendingSnapshot;
          pendingSnapshot = null;
          callbacks.onStatus('syncing');
          try {
            const remoteRows = await client.fetchRows(userId);
            if (epoch !== myEpoch) return;
            const remoteState = rowsToProgressState(remoteRows);
            // Re-merge any edits that arrived while fetchRows() was in flight.
            const latestCombined = pendingSnapshot
              ? mergeProgressRecords(snapshotToSend, pendingSnapshot)
              : snapshotToSend;
            const merged = mergeProgressRecords(latestCombined, remoteState);
            const outRows = progressStateToRows(userId, merged);
            if (outRows.length > 0) {
              await client.upsertRows(outRows);
              if (epoch !== myEpoch) return;
            }
            const afterUpsert = pendingSnapshot
              ? mergeProgressRecords(merged, pendingSnapshot)
              : merged;
            callbacks.onMerged(afterUpsert);
            if (pendingSnapshot === null) {
              dirtyUserIds.delete(userId);
              callbacks.onStatus('synced');
            }
          } catch (error) {
            if (epoch !== myEpoch) return;
            // Re-queue failed snapshot so reconnect retry can flush it monotonically.
            pendingSnapshot = pendingSnapshot
              ? mergeProgressRecords(snapshotToSend, pendingSnapshot)
              : snapshotToSend;
            dirtyUserIds.add(userId);
            callbacks.onStatus(
              isOfflineSyncError(error) ? 'offline-queued' : 'sync-failed'
            );
            // Stop loop on error instead of spinning; reconnect/next edit retries.
            return;
          }
        }
      })().finally(() => {
        if (epoch === myEpoch) {
          activeLoop = null;
        }
      });

      activeLoop = loop;
      await loop;
    },
    hasPending(userId) {
      return dirtyUserIds.has(userId) || (pendingUserId === userId && pendingSnapshot !== null);
    },
    reset() {
      epoch += 1;
      activeUserId = null;
      activeLoop = null;
      pendingUserId = null;
      pendingSnapshot = null;
      dirtyUserIds = new Set<string>();
    },
  };
}
