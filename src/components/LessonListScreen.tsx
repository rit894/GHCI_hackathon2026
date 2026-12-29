import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import type { AuthUserProfile } from '../lib/authService.ts';
import { BUILT_IN_MODULES, type BuiltInModuleId } from '../lib/lessonCatalog.ts';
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
  onLanguageChange: (lang: LanguageCode) => void;
  allowDevDrafts: boolean;
  catalog: CatalogItem[];
  onOpenLesson: (id: BuiltInModuleId) => void;
  progress: LearningProgressState;
  currentUser: AuthUserProfile | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenDashboard: () => void;
  ui: UiStrings;
}

export function LessonListScreen({
  language,
  onLanguageChange,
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
    modulesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
        detail: err instanceof Error ? err.message : 'Could not parse JSON text.',
      });
    }
  };

  const handleTamperedDemo = async () => {
    const mathEntry = BUILT_IN_MODULES.find((m) => m.id === 'position_time_graph');
    if (!mathEntry) return;
    const tamperedGraph = structuredClone(mathEntry.graph) as Record<string, any>;
    tamperedGraph.math_spec.points[1].math_y = 25;
    const gStr = JSON.stringify(tamperedGraph, null, 2);
    const pStr = JSON.stringify(mathEntry.packs[language], null, 2);
    setCustomGraphText(gStr);
    setCustomPackText(pStr);
    await handleValidateCustom(gStr, pStr);
  };

  const completedCount = Object.values(progress.modules).filter((m) => m?.completed).length;

  return (
    <section aria-labelledby="home-main-heading">
      {/* Calm, Accessible Public Landing Hero */}
      <div className="hero-card">
        <div className="hero-content">
          <p className="hero-eyebrow">
            {ta ? 'GHCI 2026 · தமிழ் & English · ஆஃப்லைன் கற்றல்' : 'GHCI 2026 · Tamil & English · Offline-First'}
          </p>
          <h1 id="home-main-heading" ref={headingRef} tabIndex={-1} className="hero-heading">
            {ta
              ? 'அறிவியல் மற்றும் கணித வரைபடங்களைத் தன்னிச்சையாகக் கற்கலாம்'
              : 'Understand science diagrams and math graphs independently'}
          </h1>
          <p className="page-lead hero-lead">
            {ta
              ? 'பார்வையற்ற மற்றும் குறைந்த பார்வை கொண்ட 9–10ஆம் வகுப்பு மாணவர்களுக்காக TalkBack-முதன்மையில் வடிவமைக்கப்பட்ட, ஆசிரியர் சரிபார்த்த, ஆஃப்லைன் கற்றல் தளம்.'
              : 'Built Android TalkBack-first for blind and low-vision Class 9–10 learners. Follow verified relationships, calibrated graphs, quizzes, and spoken Tamil or English audio—even without internet.'}
          </p>

          <div className="hero-actions">
            <button
              id="btn-hero-guest"
              type="button"
              className="btn btn-primary"
              onClick={handleContinueAsGuest}
            >
              {currentUser
                ? ta
                  ? 'பாடங்களுக்குச் செல்'
                  : 'Browse Modules'
                : ta
                  ? 'விருந்தினராகத் தொடரவும்'
                  : 'Continue as Guest'}
            </button>

            {currentUser ? (
              <button
                id="btn-hero-dashboard"
                type="button"
                className="btn"
                onClick={onOpenDashboard}
              >
                {ta
                  ? `என் கற்றல் பலகை (${completedCount}/3)`
                  : `My Dashboard (${completedCount}/3)`}
              </button>
            ) : (
              <>
                <button
                  id="btn-hero-login"
                  type="button"
                  className="btn"
                  onClick={() => onOpenAuth('login')}
                >
                  {ta ? 'உள்நுழைக' : 'Log In'}
                </button>
                <button
                  id="btn-hero-signup"
                  type="button"
                  className="btn"
                  onClick={() => onOpenAuth('signup')}
                >
                  {ta ? 'கணக்கை உருவாக்கு' : 'Create Account'}
                </button>
              </>
            )}
          </div>
        </div>

        <ul className="hero-pillars" aria-label={ta ? 'முக்கிய சிறப்பம்சங்கள்' : 'Core features'}>
          <li>
            <span className="pillar-title">{ta ? 'தொடர்பு-வழிப் பயணம்' : 'Relationship-first'}</span>
            <span className="pillar-desc">
              {ta ? 'பெயர்கள் மட்டும் அல்ல, அம்புக்குறிகள் மற்றும் சுழற்சிகளைப் பின்பற்றலாம்.' : 'Navigate arrows, loops, and linear trends step by step.'}
            </span>
          </li>
          <li>
            <span className="pillar-title">{ta ? 'மனித சரிபார்ப்பு' : 'Verified content'}</span>
            <span className="pillar-desc">
              {ta ? 'ஆசிரியர் ஒப்புதல் பெற்ற பாடங்கள் மட்டுமே மாணவர்களுக்குத் திறக்கப்படும்.' : 'SHA-256 integrity locks keep drafts out of student mode.'}
            </span>
          </li>
          <li>
            <span className="pillar-title">{ta ? 'கணக்கு கட்டாயமில்லை' : 'Guest & offline ready'}</span>
            <span className="pillar-desc">
              {ta ? 'முழுப் பாடங்கள் மற்றும் தமிழ் எழுத்துருக்கள் இணையமின்றி இயங்கும்.' : 'Learn immediately offline with bundled Tamil fonts.'}
            </span>
          </li>
        </ul>
      </div>

      {/* Explicit Pre-Lesson Offline Language Pack Selector */}
      <div
        className="prelesson-lang-card"
        role="region"
        aria-labelledby="prelesson-lang-heading"
      >
        <div>
          <h2
            id="prelesson-lang-heading"
            className="section-heading"
            style={{ marginBottom: '0.2rem' }}
          >
            {ui.preLessonLangHeading}
          </h2>
          <p className="module-meta" style={{ margin: 0 }}>
            {ui.preLessonLangNote}
          </p>
        </div>

        <div className="control-group" role="group" aria-label={ui.preLessonLangHeading}>
          <button
            id="btn-prelesson-lang-ta"
            type="button"
            className="btn-chip"
            lang="ta"
            aria-pressed={language === 'ta'}
            onClick={() => onLanguageChange('ta')}
          >
            {ui.tamilName}
          </button>
          <button
            id="btn-prelesson-lang-en"
            type="button"
            className="btn-chip"
            lang="en"
            aria-pressed={language === 'en'}
            onClick={() => onLanguageChange('en')}
          >
            {ui.englishName}
          </button>
        </div>
      </div>

      {/* Mode banner */}
      <div
        className={`notice-banner ${allowDevDrafts ? 'notice-draft' : 'notice-strict'}`}
        role="status"
      >
        <p className="notice-title">
          {allowDevDrafts ? ui.draftBannerTitle : ui.strictBannerTitle}
        </p>
        <p className="notice-body">
          {allowDevDrafts ? ui.draftBannerBody : ui.strictBannerBody}
        </p>
      </div>

      <h2
        id="modules-section-heading"
        ref={modulesSectionRef}
        tabIndex={-1}
        className="section-heading"
        style={{ fontSize: '1.35rem', marginTop: '0.4rem' }}
      >
        {ui.homeHeading}
      </h2>
      <p className="module-meta" style={{ marginTop: '-0.25rem', marginBottom: '1rem' }}>
        {ui.homeIntro}
      </p>

      {/* Three Required Hackathon Modules */}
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
              const typeLabel = ui.diagramTypeLabels[lesson.graph.diagram_type];
              const rec = progress.modules[id];
              const totalStops = getAllNavigableIds(lesson.graph, lesson.pack).length;
              const visited = rec ? Math.min(rec.visitedItemIds.length, totalStops) : 0;
              const pct = totalStops > 0 ? Math.round((visited / totalStops) * 100) : 0;

              return (
                <article key={id} className="module-card" aria-labelledby={`mod-title-${id}`}>
                  <div>
                    <div className="badge-row">
                      <span className="badge">{typeLabel}</span>
                      <span className="badge badge-ok">{ui.shaVerifiedBadge}</span>
                      <span
                        className={`badge ${
                          lesson.integrity.isApprovedForStudents ? 'badge-ok' : 'badge-warn'
                        }`}
                      >
                        {lesson.integrity.isApprovedForStudents
                          ? ui.approvedStatusBadge
                          : ui.draftStatusBadge}
                      </span>
                    </div>

                    <h3 id={`mod-title-${id}`} lang={language} className="module-card-title">
                      {lesson.pack.overview.title}
                    </h3>
                    <p lang={language} style={{ margin: '0.35rem 0 0.6rem' }}>
                      {lesson.pack.overview.part_count_text}
                    </p>
                    <p className="module-meta">
                      <strong>{ui.sourceLabel}:</strong> {lesson.graph.source.textbook} ·{' '}
                      {lesson.graph.source.chapter} ({lesson.graph.source.figure_number}, p.{' '}
                      {lesson.graph.source.page_number})
                    </p>

                    {visited > 0 && (
                      <div className="card-progress">
                        <div className="progress-meta-row">
                          <span className="module-meta">
                            {rec?.completed
                              ? ta
                                ? 'நிறைவு பெற்றது'
                                : 'Completed'
                              : ta
                                ? `${visited} / ${totalStops} பார்த்தவை`
                                : `${visited} / ${totalStops} explored`}
                          </span>
                          <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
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
                    )}
                  </div>

                  <div>
                    <button
                      id={`btn-open-module-${id}`}
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%' }}
                      onClick={() => onOpenLesson(id)}
                    >
                      {ui.openLessonBtn}: {lesson.pack.overview.title}
                    </button>
                  </div>
                </article>
              );
            }

            return (
              <article key={id} className="module-card" aria-labelledby={`mod-err-${id}`}>
                <div>
                  <div className="badge-row">
                    <span className="badge badge-err">{result.error.code}</span>
                  </div>
                  <h3 id={`mod-err-${id}`} className="mono" lang="en">
                    {id}
                  </h3>
                  <p style={{ fontWeight: 700, margin: '0.4rem 0 0.25rem' }}>
                    {result.error.title}
                  </p>
                  <p className="module-meta">{result.error.detail}</p>
                </div>
                <button
                  id={`btn-blocked-module-${id}`}
                  type="button"
                  className="btn"
                  disabled
                >
                  {ui.blockedLessonLabel}
                </button>
              </article>
            );
          })}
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
              onClick={() => handleValidateCustom(customGraphText, customPackText)}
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
                  setValidatorOutcome({ status: 'idle', title: '', detail: '' });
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
                validatorOutcome.status === 'valid' ? 'notice-ok' : 'notice-strict'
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
              <label htmlFor="input-custom-graph" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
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
              <label htmlFor="input-custom-pack" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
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
