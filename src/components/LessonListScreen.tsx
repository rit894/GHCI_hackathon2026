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

function renderModuleEmblem(id: BuiltInModuleId) {
  if (id === 'reflex_arc') {
    return (
      <span className="module-emblem" data-theme="chain" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <path
            d="M5 19C9 19 10 9 14 9C18 9 19 19 23 19"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="5" cy="19" r="3" fill="currentColor" />
          <circle cx="14" cy="9" r="3" fill="currentColor" />
          <circle cx="23" cy="19" r="3" fill="currentColor" />
        </svg>
      </span>
    );
  }
  if (id === 'human_blood_circulation') {
    return (
      <span className="module-emblem" data-theme="loop" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
          <rect
            x="5"
            y="6"
            width="18"
            height="16"
            rx="8"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          <path
            d="M15 3.8L18 6L15 8.2M13 19.8L10 22L13 24.2"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }
  return (
    <span className="module-emblem" data-theme="math" aria-hidden="true">
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
        <path
          d="M5 5V23H23"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 20.5L14 14L21.5 7.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="14" cy="14" r="2.6" fill="currentColor" />
        <circle cx="21.5" cy="7.5" r="2.6" fill="currentColor" />
      </svg>
    </span>
  );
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
      {/* Warm, Simple 1-2-3 Welcome Hero */}
      <div className="hero-card">
        <div className="hero-content">
          <p className="hero-eyebrow">
            {ta
              ? 'தமிழ் & English · ஆஃப்லைன் கற்றல் · TalkBack-முதன்மை'
              : 'Tamil & English · Works Offline · TalkBack-First'}
          </p>
          <h1 id="home-main-heading" ref={headingRef} tabIndex={-1} className="hero-heading">
            {ta
              ? 'அறிவியல் மற்றும் கணித வரைபடங்களை எளிமையாகப் புரிந்துகொள்ளுங்கள்'
              : 'Explore science diagrams and math graphs step by step'}
          </h1>
          <p className="page-lead hero-lead">
            {ta
              ? '9–10ஆம் வகுப்பு மாணவர்களுக்காக வடிவமைக்கப்பட்ட எளிய வழிகாட்டி. ஒவ்வொரு பகுதியையும் கேட்டு, தொடர்புகளைப் பின்பற்றி, வினாடி வினா மூலம் பயிற்சி செய்யலாம்—இணையம் இல்லாமலும் இயங்கும்.'
              : 'A calm, accessible guide for Class 9–10 learners. Follow clear connections, calibrated coordinates, spoken audio, and interactive quizzes—even without internet.'}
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
                  ? 'பாடங்களுக்குச் செல் →'
                  : 'Browse Lessons →'
                : ta
                  ? 'இப்போதே கற்கத் தொடங்கு →'
                  : 'Start Learning Now →'}
            </button>

            {currentUser ? (
              <button
                id="btn-hero-dashboard"
                type="button"
                className="btn"
                onClick={onOpenDashboard}
              >
                {ta
                  ? `என் முன்னேற்றம் (${completedCount}/3)`
                  : `My Progress (${completedCount}/3)`}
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
                  {ta ? 'புதிய கணக்கு' : 'Create Account'}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="hero-steps-card">
          <p className="hero-steps-title">
            {ta ? 'எப்படிப் பயன்படுத்துவது (3 எளிய படிகள்)' : 'How It Works in 3 Simple Steps'}
          </p>
          <ol className="hero-pillars" aria-label={ta ? 'பயன்படுத்தும் படிகள்' : 'How to learn'}>
            <li>
              <span className="step-circle" aria-hidden="true">1</span>
              <div className="pillar-copy">
                <span className="pillar-title">
                  {ta ? 'மொழியைத் தேர்ந்தெடுக்கவும்' : 'Pick Tamil or English'}
                </span>
                <span className="pillar-desc">
                  {ta
                    ? 'தமிழ் அல்லது ஆங்கிலப் பாடத் தொகுப்பை ஒரே தட்டலில் மாற்றலாம்.'
                    : 'Switch offline language packs anytime with one tap.'}
                </span>
              </div>
            </li>
            <li>
              <span className="step-circle" aria-hidden="true">2</span>
              <div className="pillar-copy">
                <span className="pillar-title">
                  {ta ? 'படிப்படியாகப் பின்பற்றவும்' : 'Follow Guided Steps'}
                </span>
                <span className="pillar-desc">
                  {ta
                    ? 'அம்புக்குறிகள், சுழற்சிகள் மற்றும் புள்ளிகளை வரிசையாக ஆராயலாம்.'
                    : 'Step through biological pathways, loops, and plotted coordinates.'}
                </span>
              </div>
            </li>
            <li>
              <span className="step-circle" aria-hidden="true">3</span>
              <div className="pillar-copy">
                <span className="pillar-title">
                  {ta ? 'வினாடி வினா & மீள் பார்வை' : 'Practice with Smart Quiz'}
                </span>
                <span className="pillar-desc">
                  {ta
                    ? 'தவறான விடைக்கு நேராக அந்த வரைபடப் பகுதிக்கே சென்று கற்கலாம்.'
                    : 'Jump straight to the exact diagram link whenever you need a refresher.'}
                </span>
              </div>
            </li>
          </ol>
        </div>
      </div>

      {/* Step 1: Simple Pre-Lesson Offline Language Selector */}
      <div
        className="prelesson-lang-card"
        role="region"
        aria-labelledby="prelesson-lang-heading"
      >
        <div>
          <h2
            id="prelesson-lang-heading"
            className="section-heading"
            style={{ marginBottom: '0.15rem' }}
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

      {/* Step 2: Section Heading + Module Cards Front-and-Center */}
      <div className="section-header-block">
        <div>
          <h2
            id="modules-section-heading"
            ref={modulesSectionRef}
            tabIndex={-1}
            className="section-heading"
            style={{ fontSize: '1.35rem', marginBottom: '0.2rem' }}
          >
            {ui.homeHeading}
          </h2>
          <p className="module-meta" style={{ margin: 0 }}>
            {ui.homeIntro}
          </p>
        </div>
      </div>

      {/* If strict student gate is active and blocking drafts, show notice right above blocked cards */}
      {!allowDevDrafts && (
        <div className="notice-banner notice-strict" role="status">
          <p className="notice-title">{ui.strictBannerTitle}</p>
          <p className="notice-body">{ui.strictBannerBody}</p>
        </div>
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
              const typeLabel = ui.diagramTypeLabels[lesson.graph.diagram_type];
              const rec = progress.modules[id];
              const totalStops = getAllNavigableIds(lesson.graph, lesson.pack).length;
              const visited = rec ? Math.min(rec.visitedItemIds.length, totalStops) : 0;
              const pct = totalStops > 0 ? Math.round((visited / totalStops) * 100) : 0;

              return (
                <article key={id} className="module-card" aria-labelledby={`mod-title-${id}`}>
                  <div>
                    <div className="module-visual-header">
                      {renderModuleEmblem(id)}
                      <div className="badge-row" style={{ justifyContent: 'flex-end' }}>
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
                    </div>

                    <p className="badge" style={{ marginBottom: '0.45rem' }}>
                      {typeLabel}
                    </p>

                    <h3 id={`mod-title-${id}`} lang={language} className="module-card-title">
                      {lesson.pack.overview.title}
                    </h3>
                    <p lang={language} className="module-summary-line">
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
                          <span className="module-meta" style={{ margin: 0 }}>
                            {rec?.completed
                              ? ta
                                ? 'நிறைவு பெற்றது'
                                : 'Completed'
                              : ta
                                ? `${visited} / ${totalStops} பகுதிகள் பார்த்தவை`
                                : `${visited} / ${totalStops} stops explored`}
                          </span>
                          <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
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
                      {ui.openLessonBtn}: {lesson.pack.overview.title} →
                    </button>
                  </div>
                </article>
              );
            }

            return (
              <article key={id} className="module-card" aria-labelledby={`mod-err-${id}`}>
                <div>
                  <div className="module-visual-header">
                    {renderModuleEmblem(id)}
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

      {/* Calm, compact preview status note placed below lessons so modules stay front-and-center */}
      {allowDevDrafts && (
        <div className="notice-banner notice-draft notice-compact" role="status">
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
