import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import type { AuthUserProfile } from '../lib/authService.ts';
import type { BuiltInModuleId } from '../lib/lessonCatalog.ts';
import { getAllNavigableIds } from '../lib/lessonNavigation.ts';
import type {
  LearningProgressState,
  SyncStatus,
  UserPreferences,
} from '../lib/progressStore.ts';
import type { LanguageCode, LessonLoadResult } from '../types/lesson.ts';

interface CatalogItem {
  id: BuiltInModuleId;
  result: LessonLoadResult;
}

interface StudentDashboardProps {
  language: LanguageCode;
  currentUser: AuthUserProfile | null;
  syncStatus: SyncStatus;
  localSavedOk?: boolean;
  preferences: UserPreferences;
  progress: LearningProgressState;
  catalog: CatalogItem[];
  onResumeLesson: (moduleId: BuiltInModuleId, itemId: string | null) => void;
  onOpenAuth: () => void;
  onClearLocalProgress: () => void;
  ui: UiStrings;
}

export function StudentDashboard({
  language,
  currentUser,
  syncStatus,
  localSavedOk = true,
  preferences,
  progress,
  catalog,
  onResumeLesson,
  onOpenAuth,
  onClearLocalProgress,
  ui,
}: StudentDashboardProps) {
  const ta = language === 'ta';
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const records = Object.values(progress.modules).filter(Boolean);
  const exploredCount = records.filter((r) => r && r.visitedItemIds.length > 0).length;
  const completedCount = records.filter((r) => r?.completed).length;

  let totalBest = 0;
  let totalPossible = 0;
  for (const r of records) {
    if (r && r.bestQuizScore !== null && r.quizTotal !== null && r.quizTotal > 0) {
      totalBest += r.bestQuizScore;
      totalPossible += r.quizTotal;
    }
  }
  const bestQuizText =
    totalPossible > 0
      ? `${totalBest} / ${totalPossible}`
      : ta
        ? 'இன்னும் இல்லை'
        : 'Not started';

  const resumeEntry = progress.lastModuleId
    ? catalog.find((c) => c.id === progress.lastModuleId && c.result.ok)
    : null;
  const resumeLesson = resumeEntry && resumeEntry.result.ok ? resumeEntry.result.lesson : null;
  const resumeItemLabel =
    resumeLesson && progress.lastItemId
      ? resumeLesson.pack.parts[progress.lastItemId]?.label ?? null
      : null;

  const recentRecords = [...records]
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .sort((a, b) => Date.parse(b.lastVisitedAt) - Date.parse(a.lastVisitedAt));

  const statusText = !localSavedOk
    ? currentUser
      ? syncStatus === 'synced'
        ? ta
          ? 'கணக்குடன் ஒத்திசைக்கப்பட்டது (இந்தச் சாதன சேமிப்பு கிடைக்கவில்லை)'
          : 'Synced with your account (device storage unavailable)'
        : ta
          ? 'நினைவகத்தில் மட்டுமே உள்ளது — இந்தச் சாதனத்தில் சேமிக்க முடியவில்லை'
          : 'Temporarily stored in memory only — could not save on this device'
      : ta
        ? 'நினைவகத்தில் மட்டுமே உள்ளது — இந்தப் பக்கம் மூடப்பட்டால் முன்னேற்றம் அழியும்'
        : 'Temporarily stored in memory only — progress clears if you close this tab'
    : currentUser
      ? syncStatus === 'synced'
        ? ta
          ? 'கணக்குடன் ஒத்திசைக்கப்பட்டது'
          : 'Synced with your account'
        : syncStatus === 'syncing'
          ? ta
            ? 'கணக்குடன் ஒத்திசைக்கிறது…'
            : 'Syncing with your account…'
          : syncStatus === 'sync-failed'
            ? ta
              ? 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — கிளவுட் ஒத்திசைவு தோல்வியடைந்தது'
              : 'Saved on this device — cloud sync failed (retries on reconnect)'
            : ta
              ? 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — இணையம் திரும்பும்போது ஒத்திசைக்கப்படும்'
              : 'Saved on this device — pending sync when back online'
      : syncStatus === 'memory-only'
        ? ta
          ? 'நினைவகத்தில் மட்டுமே உள்ளது — இந்தச் சாதனத்தில் சேமிக்க முடியவில்லை'
          : 'Temporarily stored in memory only — could not save on this device'
        : ta
          ? 'விருந்தினர் நிலை — இந்தச் சாதனத்தில் மட்டுமே சேமிக்கப்பட்டது'
          : 'Guest mode — saved on this device only';

  return (
    <section aria-labelledby="dashboard-main-heading">
      <div className="dashboard-header-card">
        <div>
          <span className={`badge ${currentUser ? 'badge-ok' : ''}`}>
            {currentUser
              ? currentUser.displayName || currentUser.email
              : ta
                ? 'விருந்தினர் கற்பவர்'
                : 'Guest Learner'}
          </span>
          <h1
            id="dashboard-main-heading"
            ref={headingRef}
            tabIndex={-1}
            className="page-heading"
            style={{ marginTop: '0.45rem', marginBottom: '0.25rem' }}
          >
            {ta ? 'என் கற்றல் பலகை' : 'My Learning Dashboard'}
          </h1>
          <p className="module-meta" style={{ margin: 0 }}>
            {statusText}
          </p>
        </div>

        {!currentUser && (
          <button
            id="btn-dashboard-signin"
            type="button"
            className="btn btn-primary"
            onClick={onOpenAuth}
          >
            {ta ? 'முன்னேற்றத்தைச் சேமிக்க உள்நுழை' : 'Sign In to Sync Progress'}
          </button>
        )}
      </div>

      {/* Calm 4-tile summary strip */}
      <div className="stats-grid" role="region" aria-label={ta ? 'கற்றல் சுருக்கம்' : 'Learning summary'}>
        <div className="stat-card">
          <span className="stat-label">{ta ? 'ஆராய்ந்த பாடங்கள்' : 'Modules Explored'}</span>
          <span className="stat-value">
            {exploredCount} / {catalog.length || 3}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{ta ? 'முடித்த பாடங்கள்' : 'Lessons Completed'}</span>
          <span className="stat-value">
            {completedCount} / {catalog.length || 3}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{ta ? 'சிறந்த வினாடி வினா மதிப்பெண்' : 'Best Quiz Score'}</span>
          <span className="stat-value">{bestQuizText}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">{ta ? 'ஒலி வேகம் & மொழி' : 'Speed & Language'}</span>
          <span className="stat-value">
            {preferences.audioSpeed}× · {preferences.language === 'ta' ? 'தமிழ்' : 'EN'}
          </span>
        </div>
      </div>

      {/* Resume Learning card */}
      {resumeLesson && progress.lastModuleId && (
        <article className="resume-card" aria-labelledby="resume-heading">
          <div>
            <span className="badge badge-ok">
              {ta ? 'கடைசியாகப் படித்த பாடம்' : 'Resume Learning'}
            </span>
            <h2 id="resume-heading" lang={language} style={{ margin: '0.4rem 0 0.2rem' }}>
              {resumeLesson.pack.overview.title}
            </h2>
            {resumeItemLabel && (
              <p className="module-meta" lang={language} style={{ margin: 0 }}>
                {ta ? 'கடைசியாகப் பார்த்த பகுதி:' : 'Last visited stop:'} {resumeItemLabel}
              </p>
            )}
          </div>
          <button
            id="btn-resume-learning"
            type="button"
            className="btn btn-primary"
            onClick={() => onResumeLesson(progress.lastModuleId!, progress.lastItemId)}
          >
            {ta ? 'தொடர்ந்து கற்கவும் →' : 'Continue Learning →'}
          </button>
        </article>
      )}

      {/* Per-module progress cards */}
      <h2 className="section-heading" style={{ marginTop: '1.5rem' }}>
        {ta ? 'பாட முன்னேற்றம்' : 'Module Progress'}
      </h2>

      {catalog.length === 0 ? (
        <div className="panel-card" role="status">
          <p className="explanation-text" style={{ margin: 0 }}>
            {ta
              ? 'பாடப் பட்டியல் ஏற்றப்படுகிறது…'
              : 'Loading available modules…'}
          </p>
        </div>
      ) : (
        <div className="module-grid">
          {catalog.map(({ id, result }) => {
            const rec = progress.modules[id];
            if (!result.ok) {
              return (
                <article key={id} className="module-card">
                  <div>
                    <span className="badge badge-err">{result.error.code}</span>
                    <h3 className="mono" lang="en" style={{ margin: '0.5rem 0 0.25rem' }}>
                      {id}
                    </h3>
                    <p className="module-meta">{result.error.title}</p>
                  </div>
                  <button type="button" className="btn" disabled>
                    {ui.blockedLessonLabel}
                  </button>
                </article>
              );
            }

            const { lesson } = result;
            const totalStops = getAllNavigableIds(lesson.graph, lesson.pack).length;
            const visited = rec ? Math.min(rec.visitedItemIds.length, totalStops) : 0;
            const pct = totalStops > 0 ? Math.round((visited / totalStops) * 100) : 0;

            return (
              <article key={id} className="module-card">
                <div>
                  <div className="badge-row">
                    <span className={`badge ${rec?.completed ? 'badge-ok' : ''}`}>
                      {rec?.completed
                        ? ta
                          ? 'நிறைவு'
                          : 'Completed'
                        : visited > 0
                          ? ta
                            ? 'தொடர்கிறது'
                            : 'In Progress'
                          : ta
                            ? 'தொடங்கவில்லை'
                            : 'Not Started'}
                    </span>
                    {rec?.bestQuizScore !== null &&
                      rec?.bestQuizScore !== undefined &&
                      rec.quizTotal !== null && (
                        <span className="badge badge-ok">
                          {ta ? 'வினாடி வினா:' : 'Quiz:'} {rec.bestQuizScore}/{rec.quizTotal}
                        </span>
                      )}
                  </div>

                  <h3 lang={language} style={{ margin: '0.45rem 0 0.25rem', fontSize: '1.12rem' }}>
                    {lesson.pack.overview.title}
                  </h3>

                  <div className="progress-meta-row">
                    <span className="module-meta">
                      {ta
                        ? `பார்த்த பகுதிகள்: ${visited} / ${totalStops}`
                        : `Stops explored: ${visited} / ${totalStops}`}
                    </span>
                    <span className="mono" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                      {pct}%
                    </span>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${lesson.pack.overview.title}: ${pct}%`}
                  >
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <button
                  id={`btn-dash-open-${id}`}
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => onResumeLesson(id, rec?.lastItemId ?? null)}
                >
                  {visited > 0
                    ? ta
                      ? 'மீண்டும் தொடர்'
                      : 'Resume Module'
                    : ta
                      ? 'பாடத்தைத் தொடங்கு'
                      : 'Start Module'}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Recent activity + clear local progress control */}
      {recentRecords.length > 0 && (
        <div className="panel-card" style={{ marginTop: '1.4rem' }}>
          <div className="section-split-header">
            <h2 className="section-heading" style={{ marginBottom: 0 }}>
              {ta ? 'சமீபத்திய செயல்பாடுகள்' : 'Recent Activity'}
            </h2>
            {!confirmClear ? (
              <button
                id="btn-clear-progress"
                type="button"
                className="btn btn-compact"
                onClick={() => setConfirmClear(true)}
              >
                {ta ? 'உள்ளூர் முன்னேற்றத்தை அழி' : 'Clear Saved Progress'}
              </button>
            ) : (
              <div className="action-row" style={{ marginTop: 0 }}>
                <button
                  id="btn-confirm-clear-progress"
                  type="button"
                  className="btn btn-compact btn-danger"
                  onClick={() => {
                    onClearLocalProgress();
                    setConfirmClear(false);
                  }}
                >
                  {ta ? 'உறுதியாக அழி' : 'Confirm Clear'}
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => setConfirmClear(false)}
                >
                  {ta ? 'ரத்து' : 'Cancel'}
                </button>
              </div>
            )}
          </div>

          <ul className="recent-list">
            {recentRecords.map((rec) => {
              const entry = catalog.find((c) => c.id === rec.moduleId);
              const title =
                entry && entry.result.ok
                  ? entry.result.lesson.pack.overview.title
                  : rec.moduleId;
              return (
                <li key={rec.moduleId} className="recent-row">
                  <span lang={language} style={{ fontWeight: 700 }}>
                    {title}
                  </span>
                  <span className="module-meta">
                    {new Date(rec.lastVisitedAt).toLocaleDateString(
                      ta ? 'ta-IN' : 'en-IN',
                      { day: 'numeric', month: 'short' }
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
