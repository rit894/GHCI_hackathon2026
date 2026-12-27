import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import { BUILT_IN_MODULES, type BuiltInModuleId } from '../lib/lessonCatalog.ts';
import { loadAndVerifyLessonPackage } from '../lib/lessonLoader.ts';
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
  ui: UiStrings;
}

export function LessonListScreen({
  language,
  onLanguageChange,
  allowDevDrafts,
  catalog,
  onOpenLesson,
  ui,
}: LessonListScreenProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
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
    // Tamper plotted mathematical coordinate p1.math_y from 20 -> 25 without teacher re-approval
    tamperedGraph.math_spec.points[1].math_y = 25;
    const gStr = JSON.stringify(tamperedGraph, null, 2);
    const pStr = JSON.stringify(mathEntry.packs[language], null, 2);
    setCustomGraphText(gStr);
    setCustomPackText(pStr);
    await handleValidateCustom(gStr, pStr);
  };

  return (
    <section aria-labelledby="home-main-heading">
      <h1 id="home-main-heading" ref={headingRef} tabIndex={-1} className="page-heading">
        {ui.homeHeading}
      </h1>
      <p className="page-lead">{ui.homeIntro}</p>

      {/* Phase 5.3: Explicit Pre-Lesson Offline Language Pack Selector */}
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

      {/* Three Required Hackathon Modules */}
      <div className="module-grid">
        {catalog.map(({ id, result }) => {
          if (result.ok) {
            const { lesson } = result;
            const typeLabel = ui.diagramTypeLabels[lesson.graph.diagram_type];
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

                  <h2 id={`mod-title-${id}`} lang={language}>
                    {lesson.pack.overview.title}
                  </h2>
                  <p lang={language} style={{ margin: '0.35rem 0 0.6rem' }}>
                    {lesson.pack.overview.part_count_text}
                  </p>
                  <p className="module-meta">
                    <strong>{ui.sourceLabel}:</strong> {lesson.graph.source.textbook} ·{' '}
                    {lesson.graph.source.chapter} ({lesson.graph.source.figure_number}, p.{' '}
                    {lesson.graph.source.page_number})
                  </p>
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
                <h2 id={`mod-err-${id}`} className="mono" lang="en">
                  {id}
                </h2>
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

      {/* Phase 4.2 Invalid / Tampered JSON Verification Drawer */}
      {import.meta.env.DEV && <details className="validator-details" id="json-integrity-tester">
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
      </details>}
    </section>
  );
}
