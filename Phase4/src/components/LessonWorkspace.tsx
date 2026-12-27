import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import {
  getAllNavigableIds,
  getMathPointConnections,
  getScienceConnections,
  resolveSpatialDescription,
} from '../lib/lessonCatalog.ts';
import type { FocusDimLevel, LoadedLessonPackage } from '../types/lesson.ts';
import { DiagramCanvas } from './DiagramCanvas.tsx';
import { MathDataTable } from './MathDataTable.tsx';

interface LessonWorkspaceProps {
  lesson: LoadedLessonPackage;
  onExitToLessonList: () => void;
  focusDim: FocusDimLevel;
  onFocusDimChange: (level: FocusDimLevel) => void;
  ui: UiStrings;
}

export function LessonWorkspace({
  lesson,
  onExitToLessonList,
  focusDim,
  onFocusDimChange,
  ui,
}: LessonWorkspaceProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  // null = Lesson Overview screen; string = active part / axis / point ID
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [showWhereAmI, setShowWhereAmI] = useState(false);
  const [englishTermBanner, setEnglishTermBanner] = useState<string | null>(null);
  const [showMathTable, setShowMathTable] = useState(true);

  // Clear English term banner if lesson language switches
  useEffect(() => {
    setEnglishTermBanner(null);
  }, [lesson.language]);

  // Reset state if module changes; preserve active item if only language changes
  const prevDiagramIdRef = useRef(lesson.diagramId);
  useEffect(() => {
    if (prevDiagramIdRef.current !== lesson.diagramId) {
      prevDiagramIdRef.current = lesson.diagramId;
      setActiveItemId(null);
      setHistoryStack([]);
      setShowWhereAmI(false);
      setEnglishTermBanner(null);
      setShowMathTable(true);
    }
  }, [lesson.diagramId]);

  // Move focus cleanly to main heading whenever screen or item changes for TalkBack
  useEffect(() => {
    headingRef.current?.focus();
  }, [activeItemId, lesson.diagramId]);

  const navigateToItem = (targetId: string, customAnnouncement?: string) => {
    if (!(targetId in lesson.pack.parts)) return;
    setHistoryStack((prev) =>
      activeItemId && activeItemId !== targetId ? [...prev, activeItemId] : prev
    );
    setActiveItemId(targetId);
    setEnglishTermBanner(null);

    const targetLabel = lesson.pack.parts[targetId]?.label ?? targetId;
    setLiveAnnouncement(customAnnouncement ?? targetLabel);
  };

  const handleBack = () => {
    if (historyStack.length === 0) {
      setActiveItemId(null);
      setEnglishTermBanner(null);
      setLiveAnnouncement(ui.overviewHeading);
      return;
    }
    const previousId = historyStack[historyStack.length - 1];
    setHistoryStack((prev) => prev.slice(0, -1));
    setActiveItemId(previousId);
    setEnglishTermBanner(null);
    setLiveAnnouncement(lesson.pack.parts[previousId]?.label ?? previousId);
  };

  const handleReturnToOverview = () => {
    setActiveItemId(null);
    setHistoryStack([]);
    setEnglishTermBanner(null);
    setLiveAnnouncement(ui.overviewHeading);
  };

  const { part_ids: steps, is_cycle: isCycleRoute } = lesson.graph.guided_route;
  const routeIds = isCycleRoute && steps.length > 1 && steps.at(-1) === steps[0]
    ? steps.slice(0, -1) : steps;
  const currentRouteIndex = activeItemId ? routeIds.indexOf(activeItemId) : -1;

  const handleGuidedNext = () => {
    if (currentRouteIndex < 0) {
      if (routeIds.length > 0) navigateToItem(routeIds[0]);
      return;
    }
    if (currentRouteIndex < routeIds.length - 1) {
      navigateToItem(routeIds[currentRouteIndex + 1]);
      return;
    }
    if (isCycleRoute && routeIds.length > 0) {
      const startId = routeIds[0];
      const startLabel = lesson.pack.parts[startId]?.label ?? startId;
      navigateToItem(startId, `${ui.cycleCompleteAnnouncement} ${startLabel}`);
    }
  };

  const handleGuidedPrev = () => {
    if (currentRouteIndex > 0) {
      navigateToItem(routeIds[currentRouteIndex - 1]);
    }
  };

  const previousVisitedId =
    historyStack.length > 0 ? historyStack[historyStack.length - 1] : null;
  const previousVisitedLabel = previousVisitedId
    ? lesson.pack.parts[previousVisitedId]?.label ?? previousVisitedId
    : null;

  const allIds = getAllNavigableIds(lesson.graph, lesson.pack);
  const lang = lesson.language;

  return (
    <div>
      {/* Polite TalkBack Live Region */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Persistent Safe Navigation Bar: All Modules, Overview, Back */}
      <nav
        className="workspace-nav-bar"
        aria-label={lang === 'ta' ? 'பாட வழிசெலுத்தல்' : 'Lesson navigation'}
      >
        <button
          id="btn-all-modules"
          type="button"
          className="btn"
          onClick={onExitToLessonList}
        >
          ← {ui.allLessonsBtn}
        </button>

        {activeItemId !== null && (
          <>
            <button
              id="btn-safe-back"
              type="button"
              className="btn"
              onClick={handleBack}
            >
              ↩ {ui.backBtn}
            </button>
            <button
              id="btn-safe-overview"
              type="button"
              className="btn"
              onClick={handleReturnToOverview}
            >
              ⌂ {ui.overviewBtn}
            </button>
          </>
        )}

        <div className="badge-row" style={{ marginLeft: 'auto' }}>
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
      </nav>

      <div className="workspace-grid">
        {/* Primary Semantic TalkBack Column */}
        <div>
          {activeItemId === null ? (
            /* ================= OVERVIEW SCREEN ================= */
            <section className="panel-card" aria-labelledby="lesson-overview-heading">
              <p className="badge" style={{ marginBottom: '0.5rem' }}>
                {ui.diagramTypeLabels[lesson.graph.diagram_type]}
              </p>
              <h1
                id="lesson-overview-heading"
                ref={headingRef}
                tabIndex={-1}
                className="page-heading"
                lang={lang}
              >
                {lesson.pack.overview.title}
              </h1>

              <p className="explanation-text" lang={lang}>
                {lesson.pack.overview.summary}
              </p>
              <p style={{ fontWeight: 700 }} lang={lang}>
                {lesson.pack.overview.part_count_text}
              </p>

              <p className="module-meta">
                <strong>{ui.sourceLabel}:</strong> {lesson.graph.source.attribution}
              </p>

              <div className="action-row" style={{ marginTop: '1.1rem' }}>
                {routeIds.length > 0 && (
                  <button
                    id="btn-start-guided-route"
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigateToItem(routeIds[0])}
                  >
                    {ui.startGuidedBtn}:{' '}
                    {lesson.pack.parts[routeIds[0]]?.label ?? routeIds[0]}
                  </button>
                )}
              </div>

              {/* Direct Jump Controls */}
              {lesson.contentKind === 'science_diagram' ? (
                <div style={{ marginTop: '1.5rem' }}>
                  <h2 className="section-heading">{ui.jumpToSectionHeading}</h2>
                  <ul className="connection-list">
                    {allIds.map((partId) => {
                      const partText = lesson.pack.parts[partId];
                      return (
                        <li key={partId}>
                          <button
                            id={`btn-overview-part-${partId}`}
                            type="button"
                            className="connection-btn"
                            lang={lang}
                            onClick={() => navigateToItem(partId)}
                          >
                            <span className="connection-title">{partText.label}</span>
                            <span className="connection-desc">
                              {partText.explanation}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                /* Math Graph Overview Sections: Axes, Plotted Points, and Data Table */
                lesson.graph.math_spec && (
                  <div style={{ marginTop: '1.4rem' }}>
                    <h2 className="section-heading">{ui.jumpToAxesHeading}</h2>
                    <div className="action-row" style={{ marginBottom: '1.25rem' }}>
                      {(['x_axis', 'y_axis'] as const).map((axisId) => (
                        <button
                          key={axisId}
                          id={`btn-overview-axis-${axisId}`}
                          type="button"
                          className="btn"
                          lang={lang}
                          onClick={() => navigateToItem(axisId)}
                        >
                          {lesson.pack.parts[axisId]?.label ?? axisId}
                        </button>
                      ))}
                    </div>

                    <h2 className="section-heading">{ui.jumpToPointsHeading}</h2>
                    <div className="action-row" style={{ marginBottom: '1.35rem' }}>
                      {lesson.graph.math_spec.points.map((pt) => (
                        <button
                          key={pt.id}
                          id={`btn-overview-point-${pt.id}`}
                          type="button"
                          className="btn"
                          lang={lang}
                          onClick={() => navigateToItem(pt.id)}
                        >
                          {lesson.pack.parts[pt.id]?.label ?? pt.id}
                        </button>
                      ))}
                    </div>

                    <h2 className="section-heading">{ui.dataTableHeading}</h2>
                    <MathDataTable
                      lesson={lesson}
                      activeItemId={activeItemId}
                      onSelectPoint={(pid) => navigateToItem(pid)}
                      ui={ui}
                    />
                  </div>
                )
              )}
            </section>
          ) : (
            /* ================= ACTIVE PART / AXIS / POINT SCREEN ================= */
            (() => {
              const itemText = lesson.pack.parts[activeItemId];
              const spatialDescription = resolveSpatialDescription(lesson, activeItemId);
              const isMath = lesson.contentKind === 'math_graph';
              const mathSpec = lesson.graph.math_spec;
              const isAxis =
                isMath && (activeItemId === 'x_axis' || activeItemId === 'y_axis');

              const scienceLinks = !isMath
                ? getScienceConnections(lesson.graph, activeItemId)
                : { outgoing: [], incoming: [] };
              const mathConnections =
                isMath && !isAxis
                  ? getMathPointConnections(lesson.graph, activeItemId)
                  : { point: null, outgoing: [], incoming: [] };

              const handleAnnounceEnglishTerm = () => {
                const term = itemText.english_term;
                setEnglishTermBanner(term);
                setLiveAnnouncement(`${ui.englishTermAnnouncePrefix} ${term}`);
              };

              const handleToggleWhereAmI = () => {
                const nextOpen = !showWhereAmI;
                setShowWhereAmI(nextOpen);
                if (nextOpen) {
                  const fromMsg = previousVisitedLabel
                    ? `${ui.arrivedFromLabel} ${previousVisitedLabel}.`
                    : `${ui.arrivedStartLabel}.`;
                  const spaceMsg = spatialDescription
                    ? ` ${ui.spatialNoteLabel} ${spatialDescription}`
                    : '';
                  setLiveAnnouncement(`${itemText.label}. ${fromMsg}${spaceMsg}`);
                }
              };

              return (
                <>
                  <section className="panel-card" aria-labelledby="active-item-heading">
                    {currentRouteIndex >= 0 && (
                      <p className="badge" style={{ marginBottom: '0.5rem' }}>
                        {ui.guidedStepHeading}: {currentRouteIndex + 1} / {routeIds.length}
                      </p>
                    )}

                    <h1
                      id="active-item-heading"
                      ref={headingRef}
                      tabIndex={-1}
                      className="page-heading"
                      lang={lang}
                    >
                      {itemText.label}
                    </h1>

                    {/* Math Verified Coordinates Card (invariant across image resize) */}
                    {isMath && mathConnections.point && mathSpec && (
                      <div
                        className="panel-card"
                        style={{
                          margin: '0.8rem 0',
                          padding: '0.9rem 1rem',
                          background: 'var(--bg-subtle)',
                        }}
                      >
                        <h2 className="section-heading" style={{ fontSize: '1rem', marginBottom: '0.4rem' }}>
                          {ui.mathCoordsCardHeading}
                        </h2>
                        <div className="math-coord-grid">
                          <div className="math-coord-item">
                            <span className="math-coord-label">
                              {lesson.pack.parts.x_axis?.label ?? 'X'}
                            </span>
                            <span className="math-coord-value">
                              {mathConnections.point.math_x}
                              {mathSpec.axes.x.unit ? ` ${mathSpec.axes.x.unit}` : ''}
                            </span>
                          </div>
                          <div className="math-coord-item">
                            <span className="math-coord-label">
                              {lesson.pack.parts.y_axis?.label ?? 'Y'}
                            </span>
                            <span className="math-coord-value">
                              {mathConnections.point.math_y}
                              {mathSpec.axes.y.unit ? ` ${mathSpec.axes.y.unit}` : ''}
                            </span>
                          </div>
                        </div>
                        <p className="module-meta" style={{ margin: 0 }}>
                          {ui.mathInvarianceNote}
                        </p>
                      </div>
                    )}

                    {/* Math Axis Specification Card */}
                    {isAxis && mathSpec && (
                      <div
                        className="panel-card"
                        style={{
                          margin: '0.8rem 0',
                          padding: '0.9rem 1rem',
                          background: 'var(--bg-subtle)',
                        }}
                      >
                        {(() => {
                          const axis =
                            activeItemId === 'x_axis'
                              ? mathSpec.axes.x
                              : mathSpec.axes.y;
                          return (
                            <dl
                              style={{
                                margin: 0,
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                                gap: '0.6rem',
                              }}
                            >
                              <div>
                                <dt style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                  {ui.axisRangeLabel}
                                </dt>
                                <dd className="mono" style={{ margin: 0, fontWeight: 700 }}>
                                  {axis.min} → {axis.max} {axis.unit ?? ''}
                                </dd>
                              </div>
                              <div>
                                <dt style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                  {ui.axisUnitLabel}
                                </dt>
                                <dd className="mono" style={{ margin: 0, fontWeight: 700 }}>
                                  {axis.unit ?? ui.unitlessLabel}
                                </dd>
                              </div>
                              <div>
                                <dt style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                  {ui.axisDirectionLabel}
                                </dt>
                                <dd style={{ margin: 0, fontWeight: 700 }}>
                                  {ui.axisDirectionLabels[axis.direction]}
                                </dd>
                              </div>
                              <div>
                                <dt style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                  {ui.axisTicksLabel}
                                </dt>
                                <dd className="mono" style={{ margin: 0, fontWeight: 700 }}>
                                  {axis.tick_values.join(', ')}
                                  {axis.tick_spacing ? ` (Δ = ${axis.tick_spacing})` : ''}
                                </dd>
                              </div>
                            </dl>
                          );
                        })()}
                      </div>
                    )}

                    <p className="explanation-text" lang={lang}>
                      {itemText.explanation}
                    </p>

                    {/* Helper Actions: English Scientific/Math Term (in Tamil mode) & Where Am I? */}
                    <div className="action-row">
                      {lang === 'ta' && (
                        <button
                          id="btn-english-term"
                          type="button"
                          className="btn"
                          onClick={handleAnnounceEnglishTerm}
                        >
                          {ui.englishTermBtn}
                        </button>
                      )}
                      <button
                        id="btn-where-am-i"
                        type="button"
                        className="btn"
                        aria-expanded={showWhereAmI}
                        onClick={handleToggleWhereAmI}
                      >
                        {ui.whereAmIBtn}
                      </button>
                    </div>

                    {englishTermBanner && (
                      <div
                        className="notice-banner notice-ok"
                        style={{ marginTop: '0.85rem', marginBottom: 0 }}
                      >
                        <p className="notice-title">
                          {ui.englishTermAnnouncePrefix}{' '}
                          <span lang="en">{englishTermBanner}</span>
                        </p>
                      </div>
                    )}

                    {showWhereAmI && (
                      <div
                        className="notice-banner"
                        style={{
                          marginTop: '0.85rem',
                          marginBottom: 0,
                          background: 'var(--bg-accent-soft)',
                        }}
                      >
                        <p className="notice-title">{ui.whereAmIHeading}</p>
                        <p className="notice-body">
                          <strong>{itemText.label}</strong> ·{' '}
                          {previousVisitedLabel
                            ? `${ui.arrivedFromLabel} ${previousVisitedLabel}`
                            : ui.arrivedStartLabel}
                        </p>
                        {spatialDescription && (
                          <p className="notice-body">
                            <strong>{ui.spatialNoteLabel}</strong> {spatialDescription}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Guided Route Step Controls */}
                    {routeIds.length > 0 && (
                      <div
                        style={{
                          marginTop: '1.15rem',
                          paddingTop: '0.95rem',
                          borderTop: '1.5px solid var(--border-subtle)',
                        }}
                      >
                        <div className="action-row" style={{ marginTop: 0 }}>
                          <button
                            id="btn-guided-prev"
                            type="button"
                            className="btn"
                            disabled={currentRouteIndex <= 0}
                            onClick={handleGuidedPrev}
                          >
                            ← {ui.prevGuidedBtn}
                          </button>

                          {(currentRouteIndex < routeIds.length - 1 || isCycleRoute) && (
                            <button
                              id="btn-guided-next"
                              type="button"
                              className="btn btn-primary"
                              onClick={handleGuidedNext}
                            >
                              {currentRouteIndex === routeIds.length - 1 && isCycleRoute
                                ? `↻ ${ui.completeCycleBtn}`
                                : `${ui.nextGuidedBtn} →`}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* ================= SCIENCE CONNECTIONS ================= */}
                  {!isMath && (
                    <>
                      <section className="panel-card" aria-labelledby="outgoing-links-heading">
                        <h2 id="outgoing-links-heading" className="section-heading">
                          {ui.outgoingHeading} ({scienceLinks.outgoing.length})
                        </h2>
                        {scienceLinks.outgoing.length === 0 ? (
                          <p className="module-meta">{ui.noOutgoingText}</p>
                        ) : (
                          <ul className="connection-list">
                            {scienceLinks.outgoing.map((link) => {
                              const linkText = lesson.pack.links[link.id];
                              const targetPart = lesson.pack.parts[link.to_part_id];
                              return (
                                <li key={link.id}>
                                  <button
                                    id={`btn-outgoing-${link.id}`}
                                    type="button"
                                    className="connection-btn connection-btn-outgoing"
                                    lang={lang}
                                    onClick={() => navigateToItem(link.to_part_id)}
                                  >
                                    <span className="connection-title">
                                      {ui.followOutgoingPrefix} {linkText?.label} →{' '}
                                      {targetPart?.label ?? link.to_part_id}
                                    </span>
                                    <span className="connection-desc">
                                      {linkText?.explanation}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>

                      <section className="panel-card" aria-labelledby="incoming-links-heading">
                        <h2 id="incoming-links-heading" className="section-heading">
                          {ui.incomingHeading} ({scienceLinks.incoming.length})
                        </h2>
                        {scienceLinks.incoming.length === 0 ? (
                          <p className="module-meta">{ui.noIncomingText}</p>
                        ) : (
                          <ul className="connection-list">
                            {scienceLinks.incoming.map((link) => {
                              const linkText = lesson.pack.links[link.id];
                              const sourcePart = lesson.pack.parts[link.from_part_id];
                              return (
                                <li key={link.id}>
                                  <button
                                    id={`btn-incoming-${link.id}`}
                                    type="button"
                                    className="connection-btn connection-btn-incoming"
                                    lang={lang}
                                    onClick={() => navigateToItem(link.from_part_id)}
                                  >
                                    <span className="connection-title">
                                      {ui.followIncomingPrefix}{' '}
                                      {sourcePart?.label ?? link.from_part_id} ({linkText?.label})
                                    </span>
                                    <span className="connection-desc">
                                      {linkText?.explanation}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>
                    </>
                  )}

                  {/* ================= MATH SEGMENTS, AXES & DATA TABLE ================= */}
                  {isMath && mathSpec && (
                    <>
                      {!isAxis && (
                        <>
                          <section className="panel-card" aria-labelledby="math-out-seg-heading">
                            <h2 id="math-out-seg-heading" className="section-heading">
                              {ui.outgoingHeading} ({mathConnections.outgoing.length})
                            </h2>
                            {mathConnections.outgoing.length === 0 ? (
                              <p className="module-meta">{ui.noOutgoingText}</p>
                            ) : (
                              <ul className="connection-list">
                                {mathConnections.outgoing.map((seg) => {
                                  const segText = lesson.pack.links[seg.id];
                                  const nextPt = lesson.pack.parts[seg.to_point_id];
                                  return (
                                    <li key={seg.id}>
                                      <button
                                        id={`btn-seg-out-${seg.id}`}
                                        type="button"
                                        className="connection-btn connection-btn-outgoing"
                                        lang={lang}
                                        onClick={() => navigateToItem(seg.to_point_id)}
                                      >
                                        <span className="connection-title">
                                          {ui.followOutgoingPrefix}{' '}
                                          {nextPt?.label ?? seg.to_point_id} · [
                                          {ui.trendLabels[seg.trend]}]
                                        </span>
                                        <span className="connection-desc">
                                          {segText?.explanation}
                                        </span>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </section>

                          <section className="panel-card" aria-labelledby="math-in-seg-heading">
                            <h2 id="math-in-seg-heading" className="section-heading">
                              {ui.incomingHeading} ({mathConnections.incoming.length})
                            </h2>
                            {mathConnections.incoming.length === 0 ? (
                              <p className="module-meta">{ui.noIncomingText}</p>
                            ) : (
                              <ul className="connection-list">
                                {mathConnections.incoming.map((seg) => {
                                  const segText = lesson.pack.links[seg.id];
                                  const prevPt = lesson.pack.parts[seg.from_point_id];
                                  return (
                                    <li key={seg.id}>
                                      <button
                                        id={`btn-seg-in-${seg.id}`}
                                        type="button"
                                        className="connection-btn connection-btn-incoming"
                                        lang={lang}
                                        onClick={() => navigateToItem(seg.from_point_id)}
                                      >
                                        <span className="connection-title">
                                          {ui.followIncomingPrefix}{' '}
                                          {prevPt?.label ?? seg.from_point_id} · [
                                          {ui.trendLabels[seg.trend]}]
                                        </span>
                                        <span className="connection-desc">
                                          {segText?.explanation}
                                        </span>
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </section>
                        </>
                      )}

                      {/* Quick Axis & Point Switcher + Accessible Data Table */}
                      <section className="panel-card" aria-labelledby="math-axes-table-heading">
                        <h2 id="math-axes-table-heading" className="section-heading">
                          {ui.jumpToAxesHeading} & {ui.dataTableHeading}
                        </h2>
                        <div className="action-row" style={{ marginTop: 0, marginBottom: '0.85rem' }}>
                          <button
                            id="btn-jump-x-axis"
                            type="button"
                            className="btn"
                            onClick={() => navigateToItem('x_axis')}
                          >
                            {lesson.pack.parts.x_axis?.label ?? 'X-Axis'}
                          </button>
                          <button
                            id="btn-jump-y-axis"
                            type="button"
                            className="btn"
                            onClick={() => navigateToItem('y_axis')}
                          >
                            {lesson.pack.parts.y_axis?.label ?? 'Y-Axis'}
                          </button>
                          <button
                            id="btn-toggle-math-table"
                            type="button"
                            className="btn"
                            aria-expanded={showMathTable}
                            onClick={() => setShowMathTable((v) => !v)}
                          >
                            {showMathTable ? ui.hideDataTableBtn : ui.showDataTableBtn}
                          </button>
                        </div>

                        {showMathTable && (
                          <MathDataTable
                            lesson={lesson}
                            activeItemId={activeItemId}
                            onSelectPoint={(pid) => navigateToItem(pid)}
                            ui={ui}
                          />
                        )}
                      </section>
                    </>
                  )}
                </>
              );
            })()
          )}
        </div>

        {/* Low-Vision Responsive Visual Companion & Focus Mode Column */}
        <DiagramCanvas
          lesson={lesson}
          activeItemId={activeItemId}
          onSelectItem={(id) => navigateToItem(id)}
          focusDim={focusDim}
          onFocusDimChange={onFocusDimChange}
          ui={ui}
        />
      </div>
    </div>
  );
}
