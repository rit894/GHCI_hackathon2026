import {
  OrbitArt,
  lessonTitle,
  PendingLesson,
  Subject,
} from './LibraryArt.tsx';
import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import type { AuthUserProfile } from '../lib/authService.ts';
import {
  BUILT_IN_MODULES,
  type BuiltInModuleId,
} from '../lib/lessonCatalog.ts';
import { getAllNavigableIds } from '../lib/lessonNavigation.ts';
import { loadAndVerifyLessonPackage } from '../lib/lessonLoader.ts';
import type { LearningProgressState } from '../lib/progressStore.ts';
import type { LanguageCode, LessonLoadResult } from '../types/lesson.ts';

interface CatalogItem {
  id: BuiltInModuleId;
  result: LessonLoadResult;
}

interface LessonListScreenProps {
  language: LanguageCode;
  allowDevDrafts: boolean;
  catalog: CatalogItem[];
  onOpenLesson: (id: BuiltInModuleId, item: string | null) => void;
  progress: LearningProgressState;
  currentUser: AuthUserProfile | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenDashboard: () => void;
  ui: UiStrings;
}

export function LessonListScreen({
  language,
  allowDevDrafts,
  catalog,
  onOpenLesson,
  progress,
  currentUser,
  onOpenAuth,
  onOpenDashboard,
  ui,
}: LessonListScreenProps) {
  const ta = language === 'ta';
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const modulesSectionRef = useRef<HTMLHeadingElement | null>(null);
  const [customGraphText, setCustomGraphText] = useState('');
  const [customPackText, setCustomPackText] = useState('');
  const [validatorOutcome, setValidatorOutcome] = useState<{
    status: 'idle' | 'valid' | 'error';
    title: string;
    detail: string;
  }>({ status: 'idle', title: '', detail: '' });

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const handleContinueAsGuest = () => {
    modulesSectionRef.current?.scrollIntoView({
      behavior: 'auto',
      block: 'start',
    });
    modulesSectionRef.current?.focus();
  };

  const handleValidateCustom = async (graphStr: string, packStr: string) => {
    try {
      const parsedGraph = JSON.parse(graphStr);
      const parsedPack = JSON.parse(packStr);
      const res = await loadAndVerifyLessonPackage(parsedGraph, parsedPack, {
        allowDevDrafts,
      });
      if (res.ok) {
        setValidatorOutcome({
          status: 'valid',
          title: `${res.lesson.pack.overview.title} (${res.lesson.diagramId}) — ${ui.shaVerifiedBadge}`,
          detail: `Graph SHA-256: ${res.lesson.integrity.computedGraphHash.slice(0, 16)}… · Pack SHA-256: ${res.lesson.integrity.computedPackHash.slice(0, 16)}…`,
        });
      } else {
        setValidatorOutcome({
          status: 'error',
          title: `${res.error.code}: ${res.error.title}`,
          detail: res.error.detail,
        });
      }
    } catch (err) {
      setValidatorOutcome({
        status: 'error',
        title: 'JSON_PARSE_ERROR: Invalid JSON syntax',
        detail:
          err instanceof Error ? err.message : 'Could not parse JSON text.',
      });
    }
  };

  const handleTamperedDemo = async () => {
    const mathEntry = BUILT_IN_MODULES.find(
      (m) => m.id === 'position_time_graph',
    );
    if (!mathEntry) return;
    const tamperedGraph = structuredClone(mathEntry.graph) as Record<
      string,
      any
    >;
    tamperedGraph.math_spec.points[1].math_y = 25;
    const gStr = JSON.stringify(tamperedGraph, null, 2);
    const pStr = JSON.stringify(mathEntry.packs[language], null, 2);
    setCustomGraphText(gStr);
    setCustomPackText(pStr);
    await handleValidateCustom(gStr, pStr);
  };

  const completedCount = Object.values(progress.modules).filter(
    (m) => m?.completed,
  ).length;

  return (
    <section aria-labelledby="home-main-heading">
      <div className="study-hero">
        <div>
          <span className="kicker">
            {ta ? 'வகுப்புகள் 9 – 10' : 'Grades 9 – 10'}
          </span>
          <h1 id="home-main-heading" ref={headingRef} tabIndex={-1}>
            {ta ? 'வரைபடங்களுடன் கற்போம்' : 'Learn through diagrams'}
          </h1>
          <p>
            {ta
              ? 'ஒவ்வொரு இணைப்பையும் படிப்படியாக ஆராய்ந்து, சிறு வினாடி வினா மூலம் உங்கள் புரிதலைச் சோதியுங்கள்.'
              : 'Explore each connection step by step, then check your understanding with a short quiz.'}
          </p>
          <div className="hero-links">
            <button className="btn" onClick={handleContinueAsGuest}>
              {ta ? 'பாடங்களைப் பார்' : 'Browse lessons'}{' '}
              <span aria-hidden="true">↓</span>
            </button>
            <button
              className="text-link"
              onClick={() =>
                currentUser ? onOpenDashboard() : onOpenAuth('signup')
              }
            >
              {currentUser
                ? ta
                  ? 'முன்னேற்றம்'
                  : 'View progress'
                : ta
                  ? 'கணக்கை உருவாக்கு'
                  : 'Create account'}{' '}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
        <OrbitArt />
      </div>
      <div className="library-heading">
        <h2 id="modules-section-heading" tabIndex={-1} ref={modulesSectionRef}>
          {ta ? 'பாடங்கள்' : 'Lesson library'}
        </h2>
        <span>
          {ta ? 'நிறைவு' : 'Completed'} {completedCount} / {catalog.length || 3}
        </span>
      </div>
      {catalog.length > 0 &&
        catalog.every(
          (entry) =>
            !entry.result.ok &&
            entry.result.error.code === 'UNAPPROVED_FOR_STUDENTS',
        ) && (
          <p role="status" className="review-message">
            {ta
              ? 'ஆசிரியர் மதிப்பாய்வுக்குப் பின் பாடங்கள் திறக்கப்படும்.'
              : 'Lessons will open after teacher review.'}
          </p>
        )}
      {/* Three Core Modules */}
      {catalog.length === 0 ? (
        <div className="panel-card" role="status">
          <p className="explanation-text" style={{ margin: 0 }}>
            {ta ? 'பாடங்கள் ஏற்றப்படுகின்றன…' : 'Loading verified learning modules…'}
          </p>
        </div>
      ) : (
        <div className="module-grid">
          {catalog.map(({ id, result }) => {
            if (result.ok) {
              const { lesson } = result;

              const rec = progress.modules[id];
              const totalStops = getAllNavigableIds(
                lesson.graph,
                lesson.pack,
              ).length;
              const visited = rec
                ? Math.min(rec.visitedItemIds.length, totalStops)
                : 0;
              const pct =
                totalStops > 0 ? Math.round((visited / totalStops) * 100) : 0;

              return (
                <article
                  key={id}
                  className="module-card ready-lesson"
                  aria-labelledby={`mod-title-${id}`}
                >
                  <div>
                    <Subject id={id} ta={ta} />
                    <h3 id={`mod-title-${id}`} className="module-card-title">
                      {lessonTitle(id, ta)}
                    </h3>
                    <p className="module-meta">
                      {ta
                        ? `${totalStops} பகுதிகள் · ${lesson.pack.quiz.length} வினாக்கள்`
                        : `${totalStops} stops · ${lesson.pack.quiz.length} questions`}
                    </p>
                  </div>
                  <div className="lesson-bottom">
                    <div className="card-progress">
                      <div className="progress-meta-row">
                        <span className="module-meta" style={{ margin: 0 }}>
                          {rec?.completed
                            ? ta
                              ? 'நிறைவு பெற்றது'
                              : 'Completed'
                            : ta
                              ? `${visited} / ${totalStops} பகுதிகள் பார்த்தவை`
                              : `${visited} / ${totalStops} stops explored`}
                        </span>
                        <span
                          className="mono"
                          style={{ fontSize: '0.82rem', fontWeight: 700 }}
                        >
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
                        <div
                          className="progress-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <button
                      id={`btn-open-module-${id}`}
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%' }}
                      onClick={() => onOpenLesson(id, rec?.lastItemId ?? null)}
                    >
                      {visited
                        ? ta
                          ? 'தொடரவும்'
                          : 'Continue lesson'
                        : ta
                          ? 'பாடத்தைத் தொடங்கு'
                          : 'Start lesson'}
                      <span className="sr-only">
                        {' '}
                        {lesson.pack.overview.title}
                      </span>{' '}
                      →
                    </button>
                  </div>
                </article>
              );
            }

            return (
              <PendingLesson
                key={id}
                id={id}
                ta={ta}
                pending={result.error.code === 'UNAPPROVED_FOR_STUDENTS'}
              />
            );
          })}
        </div>
      )}

      {/* Calm, compact preview status note placed below lessons so modules stay front-and-center */}
      {allowDevDrafts && (
        <div
          className="notice-banner notice-draft notice-compact"
          role="status"
        >
          <p className="notice-title">{ui.draftBannerTitle}</p>
          <p className="notice-body">{ui.draftBannerBody}</p>
        </div>
      )}

      {/* Phase 4.2 Invalid / Tampered JSON Verification Drawer (dev-only) */}
      {import.meta.env.DEV && (
        <details className="validator-details" id="json-integrity-tester">
          <summary>{ui.validatorHeading}</summary>
          <p className="module-meta" style={{ marginBottom: '0.75rem' }}>
            {ui.validatorIntro}
          </p>

          <div className="action-row" style={{ marginBottom: '0.75rem' }}>
            <button
              id="btn-simulate-tamper"
              type="button"
              className="btn"
              onClick={handleTamperedDemo}
            >
              {ui.loadTamperedDemoBtn}
            </button>
            <button
              id="btn-validate-custom-json"
              type="button"
              className="btn btn-primary"
              onClick={() =>
                handleValidateCustom(customGraphText, customPackText)
              }
            >
              {ui.validateCustomBtn}
            </button>
            {validatorOutcome.status !== 'idle' && (
              <button
                id="btn-reset-validator"
                type="button"
                className="btn"
                onClick={() => {
                  setCustomGraphText('');
                  setCustomPackText('');
                  setValidatorOutcome({
                    status: 'idle',
                    title: '',
                    detail: '',
                  });
                }}
              >
                {ui.resetValidatorBtn}
              </button>
            )}
          </div>

          {validatorOutcome.status !== 'idle' && (
            <div
              role="alert"
              className={`notice-banner ${
                validatorOutcome.status === 'valid'
                  ? 'notice-ok'
                  : 'notice-strict'
              }`}
            >
              <p className="notice-title">{validatorOutcome.title}</p>
              <p className="notice-body">{validatorOutcome.detail}</p>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '0.85rem',
            }}
          >
            <div>
              <label
                htmlFor="input-custom-graph"
                style={{ fontWeight: 700, fontSize: '0.9rem' }}
              >
                *.graph.json
              </label>
              <textarea
                id="input-custom-graph"
                className="json-textarea"
                value={customGraphText}
                onChange={(e) => setCustomGraphText(e.target.value)}
                placeholder='{"schema_version": "1.1", ...}'
              />
            </div>
            <div>
              <label
                htmlFor="input-custom-pack"
                style={{ fontWeight: 700, fontSize: '0.9rem' }}
              >
                *.{language}.json
              </label>
              <textarea
                id="input-custom-pack"
                className="json-textarea"
                value={customPackText}
                onChange={(e) => setCustomPackText(e.target.value)}
                placeholder='{"schema_version": "1.1", "language": "ta", ...}'
              />
            </div>
          </div>
        </details>
      )}
    </section>
  );
}
