import {Clip} from './Access.tsx';
import {speak} from '../lib/access.ts';
import { useEffect, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import {
  getAllNavigableIds,
  getGuidedOutgoingStepConnection,
  getMathPointConnections,
  getNormalizedGuidedRouteIds,
  getOrderedMathPointIds,
  getScienceConnections,
} from '../lib/lessonCatalog.ts';
import {
  buildVerifiedMathPointNarration,
  buildWhereAmISummary,
  type ResolvedRevisionTarget,
  resolveQuizRevisionTarget,
} from '../lib/quizEngine.ts';
import type {
  FocusDimLevel,
  LoadedLessonPackage,
  QuizQuestion,
} from '../types/lesson.ts';
import { DiagramCanvas } from './DiagramCanvas.tsx';
import { MathDataTable } from './MathDataTable.tsx';
import {
  createInitialQuizSession,
  QuizPanel,
  type QuizSessionState,
} from './QuizPanel.tsx';

interface LessonWorkspaceProps {
  lesson: LoadedLessonPackage;
  initialItemId?: string | null;
  initialWorkspaceView?: 'explore' | 'quiz';
  onExitToLessonList: () => void;
  onVisitItem?: (itemId: string | null, totalStops: number) => void;
  onQuizComplete?: (resolvedCount: number, firstTryCount: number, totalQuestions: number) => void;
  focusDim: FocusDimLevel;
  onFocusDimChange: (level: FocusDimLevel) => void;
  ui: UiStrings;
}

interface ActiveRevisionContext {
  questionIndex: number;
  questionId: string;
  targetPartId: string;
  targetLinkId: string | null;
}

interface LessonHistoryState {
  dwLesson: true;
  diagramId: string;
  workspaceView: 'explore' | 'quiz';
  activeItemId: string | null;
  historyStack: string[];
  revisionContext: ActiveRevisionContext | null;
  depth: number;
}

function formatLessonHash(
  diagramId: string,
  view: 'explore' | 'quiz',
  itemId: string | null,
): string {
  const base = `#/lessons/${diagramId}`;
  if (view === 'quiz') return `${base}?view=quiz`;
  if (itemId) return `${base}?stop=${encodeURIComponent(itemId)}`;
  return base;
}

export function LessonWorkspace({
  lesson,
  initialItemId = null,
  initialWorkspaceView = 'explore',
  onExitToLessonList,
  onVisitItem,
  onQuizComplete,
  focusDim,
  onFocusDimChange,
  ui,
}: LessonWorkspaceProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const historyDepthRef = useRef(0);
  const latestUiRef = useRef(ui);
  latestUiRef.current = ui;
  const latestLessonRef = useRef(lesson);
  latestLessonRef.current = lesson;
  const latestOnVisitRef = useRef(onVisitItem);
  latestOnVisitRef.current = onVisitItem;

  const [workspaceView, setWorkspaceView] = useState<'explore' | 'quiz'>(() =>
    initialWorkspaceView === 'quiz' && lesson.pack.quiz.length > 0 ? 'quiz' : 'explore'
  );
  // null = Lesson Overview screen; string = active part / axis / point ID
  const [activeItemId, setActiveItemId] = useState<string | null>(() =>
    initialItemId && initialItemId in lesson.pack.parts ? initialItemId : null
  );
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [lastGuidedRouteId, setLastGuidedRouteId] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [showWhereAmI, setShowWhereAmI] = useState(false);
  const [showSpatialNote, setShowSpatialNote] = useState(false);
  const [englishTermBanner, setEnglishTermBanner] = useState<string | null>(null);
  const [showMathTable, setShowMathTable] = useState(true);

  const [quizSession, setQuizSession] = useState<QuizSessionState>(() =>
    createInitialQuizSession(lesson)
  );
  const [revisionContext, setRevisionContext] =
    useState<ActiveRevisionContext | null>(null);

  const routeIds = getNormalizedGuidedRouteIds(lesson.graph);
  const isCycleRoute = lesson.graph.guided_route.is_cycle;
  const orderedMathPointIds = getOrderedMathPointIds(lesson.graph);

  // Clear English term banner if lesson language switches
  useEffect(() => {
    setEnglishTermBanner(null);
  }, [lesson.language]);

  // Reset state if module changes; preserve active item & quiz progress if only language changes
  const prevDiagramIdRef = useRef(lesson.diagramId);
  useEffect(() => {
    if (prevDiagramIdRef.current !== lesson.diagramId) {
      prevDiagramIdRef.current = lesson.diagramId;
      setWorkspaceView('explore');
      setActiveItemId(null);
      setHistoryStack([]);
      setLastGuidedRouteId(null);
      setShowWhereAmI(false);
      setShowSpatialNote(false);
      setEnglishTermBanner(null);
      setShowMathTable(true);
      setQuizSession(createInitialQuizSession(lesson));
      setRevisionContext(null);
    }
  }, [lesson]);

  // Remember latest visited guided-route step so off-route branch learners can resume cleanly
  useEffect(() => {
    if (activeItemId && routeIds.includes(activeItemId)) {
      setLastGuidedRouteId(activeItemId);
    }
  }, [activeItemId, routeIds]);

  // Move focus cleanly to main heading whenever explore screen or item changes for TalkBack
  useEffect(() => {
    if (workspaceView === 'explore') {
      headingRef.current?.focus();
    }
  }, [activeItemId, lesson.diagramId, workspaceView]);

  const pushLessonHistory = (
    nextView: 'explore' | 'quiz',
    nextItemId: string | null,
    nextStack: string[],
    nextRevision: ActiveRevisionContext | null,
  ) => {
    if (typeof window === 'undefined') return;
    const nextDepth = historyDepthRef.current + 1;
    historyDepthRef.current = nextDepth;
    const entry: LessonHistoryState = {
      dwLesson: true,
      diagramId: lesson.diagramId,
      workspaceView: nextView,
      activeItemId: nextItemId,
      historyStack: nextStack,
      revisionContext: nextRevision,
      depth: nextDepth,
    };
    window.history.pushState(
      entry,
      '',
      formatLessonHash(lesson.diagramId, nextView, nextItemId),
    );
  };

  // Seed initial lesson history entry on mount/module change and sync Android/browser Back (popstate).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const safeInitialView: 'explore' | 'quiz' =
      initialWorkspaceView === 'quiz' && lesson.pack.quiz.length > 0 ? 'quiz' : 'explore';
    const initialEntry: LessonHistoryState = {
      dwLesson: true,
      diagramId: lesson.diagramId,
      workspaceView: safeInitialView,
      activeItemId: initialItemId && initialItemId in lesson.pack.parts ? initialItemId : null,
      historyStack: [],
      revisionContext: null,
      depth: 0,
    };
    historyDepthRef.current = 0;
    window.history.replaceState(
      initialEntry,
      '',
      formatLessonHash(lesson.diagramId, safeInitialView, initialEntry.activeItemId),
    );

    const onPopState = (event: PopStateEvent) => {
      const st = event.state as Partial<LessonHistoryState> | null;
      if (!st || st.dwLesson !== true || st.diagramId !== latestLessonRef.current.diagramId) {
        return;
      }
      historyDepthRef.current = typeof st.depth === 'number' ? st.depth : 0;
      const nextView = st.workspaceView === 'quiz' ? 'quiz' : 'explore';
      const nextItem =
        st.activeItemId && st.activeItemId in latestLessonRef.current.pack.parts
          ? st.activeItemId
          : null;
      setWorkspaceView(nextView);
      setActiveItemId(nextItem);
      setHistoryStack(Array.isArray(st.historyStack) ? st.historyStack : []);
      setRevisionContext(st.revisionContext ?? null);
      setEnglishTermBanner(null);

      const curLesson = latestLessonRef.current;
      const curUi = latestUiRef.current;
      // Record the restored stop so Dashboard Resume opens the last displayed stop
      // after Back/Forward without pushing extra history or duplicating visit credit (DW-06).
      if (nextView === 'explore' && nextItem !== null) {
        latestOnVisitRef.current?.(
          nextItem,
          getAllNavigableIds(curLesson.graph, curLesson.pack).length
        );
      }
      if (nextView === 'quiz') {
        setLiveAnnouncement(
          `${curUi.quizProgressLabel} ${curLesson.pack.quiz.length}`,
        );
      } else if (nextItem === null) {
        setLiveAnnouncement(curUi.overviewHeading);
      } else if (
        curLesson.contentKind === 'math_graph' &&
        nextItem !== 'x_axis' &&
        nextItem !== 'y_axis'
      ) {
        const nar = buildVerifiedMathPointNarration(curLesson, nextItem, curUi);
        setLiveAnnouncement(nar ?? curLesson.pack.parts[nextItem]?.label ?? nextItem);
      } else {
        setLiveAnnouncement(curLesson.pack.parts[nextItem]?.label ?? nextItem);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // Intentionally keyed only on diagramId so TA/EN switching preserves exact history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.diagramId]);

  const navigateToItem = (targetId: string, customAnnouncement?: string) => {
    if (!(targetId in lesson.pack.parts)) return;
    const nextStack =
      activeItemId && activeItemId !== targetId
        ? [...historyStack, activeItemId]
        : historyStack;
    if (workspaceView !== 'explore' || activeItemId !== targetId) {
      pushLessonHistory('explore', targetId, nextStack, revisionContext);
    }
    setWorkspaceView('explore');
    setHistoryStack(nextStack);
    setActiveItemId(targetId);
    setEnglishTermBanner(null);
    onVisitItem?.(targetId, getAllNavigableIds(lesson.graph, lesson.pack).length);

    if (customAnnouncement) {
      setLiveAnnouncement(customAnnouncement);
      return;
    }

    if (
      lesson.contentKind === 'math_graph' &&
      targetId !== 'x_axis' &&
      targetId !== 'y_axis'
    ) {
      const mathNarration = buildVerifiedMathPointNarration(lesson, targetId, ui);
      if (mathNarration) {
        setLiveAnnouncement(mathNarration);
        return;
      }
    }

    const targetLabel = lesson.pack.parts[targetId]?.label ?? targetId;
    setLiveAnnouncement(targetLabel);
  };

  const handleBack = () => {
    // Keep in-app Back and Android hardware/gesture Back 100% synchronized.
    if (typeof window !== 'undefined' && historyDepthRef.current > 0) {
      window.history.back();
      return;
    }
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
    if (workspaceView !== 'explore' || activeItemId !== null) {
      pushLessonHistory('explore', null, [], null);
    }
    setWorkspaceView('explore');
    setActiveItemId(null);
    setHistoryStack([]);
    setRevisionContext(null);
    setEnglishTermBanner(null);
    setLiveAnnouncement(ui.overviewHeading);
  };

  const currentRouteIndex = activeItemId ? routeIds.indexOf(activeItemId) : -1;

  const handleGuidedNext = () => {
    if (currentRouteIndex < 0) {
      const resumeId =
        lastGuidedRouteId && routeIds.includes(lastGuidedRouteId)
          ? lastGuidedRouteId
          : routeIds[0];
      if (resumeId) {
        const idx = routeIds.indexOf(resumeId);
        const label = lesson.pack.parts[resumeId]?.label ?? resumeId;
        navigateToItem(
          resumeId,
          `${ui.guidedStepHeading}: ${idx + 1} / ${routeIds.length}. ${label}`
        );
      }
      return;
    }
    if (currentRouteIndex < routeIds.length - 1) {
      const nextId = routeIds[currentRouteIndex + 1];
      const nextLabel = lesson.pack.parts[nextId]?.label ?? nextId;
      const mathNarration =
        lesson.contentKind === 'math_graph'
          ? buildVerifiedMathPointNarration(lesson, nextId, ui)
          : null;
      navigateToItem(
        nextId,
        `${ui.guidedStepHeading}: ${currentRouteIndex + 2} / ${routeIds.length}. ${
          mathNarration ?? nextLabel
        }`
      );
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
      const prevId = routeIds[currentRouteIndex - 1];
      const prevLabel = lesson.pack.parts[prevId]?.label ?? prevId;
      const mathNarration =
        lesson.contentKind === 'math_graph'
          ? buildVerifiedMathPointNarration(lesson, prevId, ui)
          : null;
      navigateToItem(
        prevId,
        `${ui.guidedStepHeading}: ${currentRouteIndex} / ${routeIds.length}. ${
          mathNarration ?? prevLabel
        }`
      );
    }
  };

  const handleOpenQuiz = () => {
    if (workspaceView !== 'quiz') {
      pushLessonHistory('quiz', activeItemId, historyStack, revisionContext);
    }
    setWorkspaceView('quiz');
    const qCount = lesson.pack.quiz.length;
    if (qCount > 0) {
      const idx = quizSession.showSummary
        ? ui.quizSummaryHeading
        : `${ui.quizProgressLabel} ${quizSession.currentIndex + 1} / ${qCount}`;
      setLiveAnnouncement(idx);
    }
  };

  const handleReviseFromQuiz = (
    questionIndex: number,
    question: QuizQuestion,
    target: ResolvedRevisionTarget
  ) => {
    const nextRev: ActiveRevisionContext = {
      questionIndex,
      questionId: question.id,
      targetPartId: target.targetItemId,
      targetLinkId: target.targetLinkId,
    };
    const nextStack =
      activeItemId && activeItemId !== target.targetItemId
        ? [...historyStack, activeItemId]
        : historyStack;
    pushLessonHistory('explore', target.targetItemId, nextStack, nextRev);
    setRevisionContext(nextRev);
    setHistoryStack(nextStack);
    setActiveItemId(target.targetItemId);
    setWorkspaceView('explore');
    setEnglishTermBanner(null);

    const spotLink = target.targetLinkLabel ? ` (${target.targetLinkLabel})` : '';
    setLiveAnnouncement(
      `${ui.revisionBannerHeading}: ${target.targetItemLabel}${spotLink}`
    );
  };

  const handleReturnToQuizFromRevision = () => {
    if (!revisionContext) {
      handleOpenQuiz();
      return;
    }
    const qIdx = revisionContext.questionIndex;
    setQuizSession((prev) => ({
      ...prev,
      currentIndex: qIdx,
      showSummary: false,
    }));
    pushLessonHistory('quiz', activeItemId, historyStack, null);
    setRevisionContext(null);
    setWorkspaceView('quiz');
    setLiveAnnouncement(
      `${ui.returnedToQuizAnnouncement} ${qIdx + 1} / ${lesson.pack.quiz.length}`
    );
  };

  const previousVisitedId =
    historyStack.length > 0 ? historyStack[historyStack.length - 1] : null;

  const allIds = getAllNavigableIds(lesson.graph, lesson.pack);
  const lang = lesson.language;
  // Only show intercept_note in English where it is teacher-approved.
  // Withheld in Tamil until independent Tamil teacher approval is obtained,
  // keeping the live app and docs/qa/baselines/position_time_graph.ta.html aligned.
  const interceptText = (segmentId: string | null | undefined): string | null => {
    if (lang !== 'en') return null;
    const spec = lesson.graph.math_spec;
    const seg = spec?.segments.find((s) => s.id === segmentId);
    if (!spec || !seg?.intercept_note) return null;
    return seg.intercept_note;
  };
  const quizCount = lesson.pack.quiz.length;
  const hasStartedQuiz = Object.values(quizSession.attempts).some(
    (a) => a.attemptCount > 0 || a.selectedOptionId !== null || a.selectedOrder.length > 0
  );

  // Dynamically resolve localized revision question & target so TA/EN switching updates live
  const activeRevisionQuestion = revisionContext
    ? lesson.pack.quiz.find((q) => q.id === revisionContext.questionId) ??
      lesson.pack.quiz[revisionContext.questionIndex] ??
      null
    : null;
  const activeRevisionTarget =
    activeRevisionQuestion
      ? resolveQuizRevisionTarget(lesson, activeRevisionQuestion)
      : null;

  return (
    <div>
      {/* Polite TalkBack Live Region */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {speak(liveAnnouncement,lang)}
      </div>

      {/* Persistent Safe Navigation Bar: All Modules, Back, Overview, Quiz */}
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

        {workspaceView === 'explore' && activeItemId !== null && (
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

        {workspaceView === 'quiz' && (
          <button
            id="btn-safe-overview"
            type="button"
            className="btn"
            onClick={handleReturnToOverview}
          >
            ⌂ {ui.overviewBtn}
          </button>
        )}

        {quizCount > 0 && workspaceView === 'explore' && (
          <button
            id="btn-nav-quiz"
            type="button"
            className={revisionContext ? 'btn btn-primary' : 'btn'}
            onClick={
              revisionContext ? handleReturnToQuizFromRevision : handleOpenQuiz
            }
          >
            {revisionContext
              ? `↩ ${ui.returnToQuizBtn} (${revisionContext.questionIndex + 1}/${quizCount})`
              : hasStartedQuiz
                ? `${ui.resumeQuizNavBtn} (${quizSession.currentIndex + 1}/${quizCount})`
                : `${ui.navQuizBtn} (${quizCount})`}
          </button>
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
          {/* Pinned Targeted Revision Spotlight Banner */}
          {workspaceView === 'explore' &&
            revisionContext &&
            activeRevisionQuestion &&
            activeRevisionTarget && (
              <section
                id="targeted-revision-banner"
                className="revision-spotlight-banner"
                aria-labelledby="revision-spotlight-heading"
              >
                <div className="badge-row">
                  <span className="badge badge-warn" id="revision-spotlight-heading">
                    {ui.revisionBannerHeading}
                  </span>
                  <span className="badge">
                    {ui.quizProgressLabel} {revisionContext.questionIndex + 1} /{' '}
                    {quizCount}
                  </span>
                </div>

                <p style={{ margin: 0, fontWeight: 700 }} lang={lang}>
                  {ui.revisionQuestionLabel} {activeRevisionQuestion.prompt}
                </p>

                {activeRevisionTarget.targetLinkLabel && (
                  <p className="notice-body" lang={lang}>
                    <strong>{ui.revisionSpotlightLinkLabel}</strong>{' '}
                    {activeRevisionTarget.fromItemLabel &&
                    activeRevisionTarget.toItemLabel
                      ? `${activeRevisionTarget.fromItemLabel} → ${activeRevisionTarget.toItemLabel} · `
                      : ''}
                    <strong>{activeRevisionTarget.targetLinkLabel}</strong>
                    {activeRevisionTarget.targetLinkExplanation
                      ? ` — ${activeRevisionTarget.targetLinkExplanation}`
                      : ''}
                  </p>
                )}

                {interceptText(activeRevisionTarget.targetLinkId) && (
                  <p className="notice-body" lang="en">
                    <strong>{ui.mathInterceptLabel}</strong>{' '}
                    {interceptText(activeRevisionTarget.targetLinkId)}
                  </p>
                )}

                <div className="action-row" style={{ marginTop: '0.2rem' }}>
                  <button
                    id="btn-return-to-quiz"
                    type="button"
                    className="btn btn-primary"
                    onClick={handleReturnToQuizFromRevision}
                  >
                    ↩ {ui.returnToQuizBtn} ({revisionContext.questionIndex + 1} /{' '}
                    {quizCount})
                  </button>
                  {activeItemId !== activeRevisionTarget.targetItemId && (
                    <button
                      id="btn-jump-revision-target"
                      type="button"
                      className="btn"
                      onClick={() =>
                        navigateToItem(activeRevisionTarget.targetItemId)
                      }
                    >
                      {activeRevisionTarget.targetItemLabel}
                    </button>
                  )}
                </div>
              </section>
            )}

          {workspaceView === 'quiz' ? (
            /* ================= PHASE 5 ONE-AT-A-TIME QUIZ SCREEN ================= */
            <QuizPanel
              lesson={lesson}
              session={quizSession}
              onSessionChange={setQuizSession}
              onReviseTarget={handleReviseFromQuiz}
              onQuizComplete={onQuizComplete}
              onExitQuiz={() => {
                if (typeof window !== 'undefined' && historyDepthRef.current > 0) {
                  window.history.back();
                  return;
                }
                setWorkspaceView('explore');
                setLiveAnnouncement(
                  activeItemId
                    ? lesson.pack.parts[activeItemId]?.label ?? activeItemId
                    : ui.overviewHeading
                );
              }}
              onAnnounce={setLiveAnnouncement}
              ui={ui}
            />
          ) : activeItemId === null ? (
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
              <Clip file={lesson.pack.overview?.audio_file} lang={lang} label={lesson.pack.overview?.title ?? ''}/>
              <p style={{ fontWeight: 700 }} lang={lang}>
                {lesson.pack.overview.part_count_text}
              </p>

              <p className="module-meta">
                <strong>{ui.sourceLabel}:</strong> {lesson.graph.source.attribution}
              </p>

              <div className="action-row" style={{ marginTop: '1.1rem' }}>
                {routeIds.length > 0 && (
                  <button
                    data-feedback="" id="btn-start-guided-route"
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const firstId = routeIds[0];
                      const firstLabel =
                        lesson.pack.parts[firstId]?.label ?? firstId;
                      navigateToItem(
                        firstId,
                        `${ui.guidedStepHeading}: 1 / ${routeIds.length}. ${firstLabel}`
                      );
                    }}
                  >
                    {ui.startGuidedBtn}:{' '}
                    {lesson.pack.parts[routeIds[0]]?.label ?? routeIds[0]}
                  </button>
                )}

                {quizCount > 0 && (
                  <button
                    id="btn-start-quiz"
                    type="button"
                    className="btn"
                    onClick={handleOpenQuiz}
                  >
                    {hasStartedQuiz ? ui.resumeQuizNavBtn : ui.startQuizBtn} ({quizCount})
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
                      {orderedMathPointIds.map((ptId) => (
                        <button
                          key={ptId}
                          id={`btn-overview-point-${ptId}`}
                          type="button"
                          className="btn"
                          lang={lang}
                          onClick={() => navigateToItem(ptId)}
                        >
                          {lesson.pack.parts[ptId]?.label ?? ptId}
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

              const mathPointOrderIndex =
                isMath && !isAxis ? orderedMathPointIds.indexOf(activeItemId) : -1;
              const guidedOutgoingInfo = getGuidedOutgoingStepConnection(
                lesson,
                currentRouteIndex
              );
              const whereSummary = buildWhereAmISummary(
                lesson,
                activeItemId,
                previousVisitedId,
                routeIds,
                showSpatialNote,
                ui
              );
              const mathInterceptNote = isAxis
                ? null
                : interceptText(
                    (
                      mathConnections.outgoing.find((s) => s.intercept_note) ??
                      mathConnections.incoming.find((s) => s.intercept_note)
                    )?.id,
                  );

              const handleAnnounceEnglishTerm = () => {
                const term = itemText.english_term;
                setEnglishTermBanner(term);
                setLiveAnnouncement(`${ui.englishTermAnnouncePrefix} ${term}`);
              };

              const handleToggleWhereAmI = () => {
                const nextOpen = !showWhereAmI;
                setShowWhereAmI(nextOpen);
                if (nextOpen) {
                  setLiveAnnouncement(whereSummary.spokenAnnouncement);
                }
              };

              const handleToggleSpatialNote = () => {
                const nextSpatial = !showSpatialNote;
                setShowSpatialNote(nextSpatial);
                if (nextSpatial) {
                  const text = whereSummary.spatialDescription
                    ? `${ui.spatialNoteLabel} ${whereSummary.spatialDescription}`
                    : ui.noSpatialFallbackText;
                  setLiveAnnouncement(text);
                }
              };

              const handleSpeakMathCoords = () => {
                const narration = buildVerifiedMathPointNarration(
                  lesson,
                  activeItemId,
                  ui
                );
                if (narration) {
                  setLiveAnnouncement(narration);
                }
              };

              return (
                <>
                  <section className="panel-card" aria-labelledby="active-item-heading">
                    <div className="step-progress-strip">
                      <div className="badge-row">
                        {currentRouteIndex >= 0 ? (
                          <span className="badge badge-ok">
                            {ui.guidedStepHeading} {currentRouteIndex + 1} /{' '}
                            {routeIds.length}
                          </span>
                        ) : (
                          <span className="badge badge-warn">{ui.offRouteBadge}</span>
                        )}

                        {mathPointOrderIndex >= 0 && (
                          <span className="badge">
                            {ui.pointStepBadge}: {mathPointOrderIndex + 1} /{' '}
                            {orderedMathPointIds.length}
                          </span>
                        )}
                      </div>

                      {currentRouteIndex >= 0 && routeIds.length > 0 && (
                        <div
                          className="progress-track"
                          role="progressbar"
                          aria-valuenow={currentRouteIndex + 1}
                          aria-valuemin={1}
                          aria-valuemax={routeIds.length}
                          aria-label={`${ui.guidedStepHeading} ${currentRouteIndex + 1} / ${routeIds.length}`}
                        >
                          <div
                            className="progress-fill"
                            style={{
                              width: `${Math.round(((currentRouteIndex + 1) / routeIds.length) * 100)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <h1
                      id="active-item-heading"
                      ref={headingRef}
                      tabIndex={-1}
                      className="page-heading"
                      lang={lang}
                    >
                      {itemText.label}
                    </h1>

                    {/* Math Verified Coordinates Callout (invariant across image resize) */}
                    {isMath && mathConnections.point && mathSpec && (
                      <div className="inline-callout">
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '0.5rem',
                          }}
                        >
                          <h2
                            className="section-heading"
                            style={{ fontSize: '1rem', marginBottom: '0.2rem' }}
                          >
                            {ui.mathCoordsCardHeading}
                          </h2>
                          <button
                            id="btn-speak-math-coords"
                            type="button"
                            className="btn btn-compact"
                            onClick={handleSpeakMathCoords}
                          >
                            {ui.speakCoordsBtn}
                          </button>
                        </div>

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

                        {mathInterceptNote && (
                          <p
                            className="module-meta"
                            style={{ margin: '0 0 0.35rem', fontWeight: 700 }}
                          >
                            {ui.mathInterceptLabel} {mathInterceptNote}
                          </p>
                        )}

                        <p className="module-meta" style={{ margin: 0 }}>
                          {ui.mathInvarianceNote}
                        </p>

                        {/* Ordered Plotted-Point Traversal Strip (p0 -> p6) */}
                        {mathPointOrderIndex >= 0 && orderedMathPointIds.length > 1 && (
                          <div className="ordered-points-bar">
                            <p
                              style={{
                                margin: '0 0 0.45rem',
                                fontWeight: 700,
                                fontSize: '0.9rem',
                              }}
                            >
                              {ui.orderedPointsHeading} ({mathPointOrderIndex + 1} /{' '}
                              {orderedMathPointIds.length})
                            </p>
                            <div className="action-row" style={{ marginTop: 0 }}>
                              <button
                                id="btn-prev-math-point"
                                type="button"
                                className="btn btn-compact"
                                disabled={mathPointOrderIndex <= 0}
                                onClick={() =>
                                  navigateToItem(
                                    orderedMathPointIds[mathPointOrderIndex - 1]
                                  )
                                }
                              >
                                ← {ui.prevPointBtn}
                              </button>
                              <button
                                data-feedback="" id="btn-next-math-point"
                                type="button"
                                className="btn btn-primary btn-compact"
                                disabled={
                                  mathPointOrderIndex >= orderedMathPointIds.length - 1
                                }
                                onClick={() =>
                                  navigateToItem(
                                    orderedMathPointIds[mathPointOrderIndex + 1]
                                  )
                                }
                              >
                                {ui.nextPointBtn} →
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Math Axis Specification Callout */}
                    {isAxis && mathSpec && (
                      <div className="inline-callout">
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
                                gridTemplateColumns:
                                  'repeat(auto-fit, minmax(170px, 1fr))',
                                gap: '0.6rem',
                              }}
                            >
                              <div>
                                <dt
                                  style={{
                                    fontSize: '0.82rem',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  {ui.axisRangeLabel}
                                </dt>
                                <dd
                                  className="mono"
                                  style={{ margin: 0, fontWeight: 700 }}
                                >
                                  {axis.min} → {axis.max} {axis.unit ?? ''}
                                </dd>
                              </div>
                              <div>
                                <dt
                                  style={{
                                    fontSize: '0.82rem',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  {ui.axisUnitLabel}
                                </dt>
                                <dd
                                  className="mono"
                                  style={{ margin: 0, fontWeight: 700 }}
                                >
                                  {axis.unit ?? ui.unitlessLabel}
                                </dd>
                              </div>
                              <div>
                                <dt
                                  style={{
                                    fontSize: '0.82rem',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  {ui.axisDirectionLabel}
                                </dt>
                                <dd style={{ margin: 0, fontWeight: 700 }}>
                                  {ui.axisDirectionLabels[axis.direction]}
                                </dd>
                              </div>
                              <div>
                                <dt
                                  style={{
                                    fontSize: '0.82rem',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  {ui.axisTicksLabel}
                                </dt>
                                <dd
                                  className="mono"
                                  style={{ margin: 0, fontWeight: 700 }}
                                >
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
                    <Clip file={itemText?.audio_file} lang={lang} label={itemText?.label ?? ''}/>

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

                    {/* Phase 5.2: Where am I? with Connections / Axis / Point Context + On-Demand P1 Spatial Description */}
                    {showWhereAmI && (
                      <div
                        id="where-am-i-panel"
                        className="notice-banner"
                        style={{
                          marginTop: '0.85rem',
                          marginBottom: 0,
                          background: 'var(--bg-accent-soft)',
                        }}
                      >
                        <p className="notice-title">{ui.whereAmIHeading}</p>
                        <p className="notice-body">
                          <strong>{whereSummary.currentLabel}</strong> ·{' '}
                          {whereSummary.routePositionText}{' '}
                          {whereSummary.arrivedFromText}
                        </p>
                        <p className="notice-body">
                          <strong>{whereSummary.contextHeading}</strong>{' '}
                          {whereSummary.contextBody}
                        </p>

                        <div className="action-row" style={{ marginTop: '0.35rem' }}>
                          <button
                            id="btn-toggle-spatial-note"
                            type="button"
                            className="btn btn-compact"
                            aria-expanded={showSpatialNote}
                            onClick={handleToggleSpatialNote}
                          >
                            {showSpatialNote ? ui.hideSpatialBtn : ui.showSpatialBtn}
                          </button>
                        </div>

                        {showSpatialNote && (
                          <p className="notice-body" style={{ marginTop: '0.25rem' }}>
                            {whereSummary.spatialDescription ? (
                              <>
                                <strong>{ui.spatialNoteLabel}</strong>{' '}
                                {whereSummary.spatialDescription}
                              </>
                            ) : (
                              ui.noSpatialFallbackText
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Guided Route Step Controls + Off-Route Resume Support */}
                    {routeIds.length > 0 && (
                      <div className="guided-step-footer">
                        {currentRouteIndex >= 0 && guidedOutgoingInfo && (
                          <p className="guided-next-hint" lang={lang}>
                            <strong>{ui.guidedNextLinkLabel}</strong>{' '}
                            {guidedOutgoingInfo.label} →{' '}
                            {lesson.pack.parts[guidedOutgoingInfo.toId]?.label ??
                              guidedOutgoingInfo.toId}
                          </p>
                        )}

                        <div className="action-row" style={{ marginTop: 0 }}>
                          {currentRouteIndex < 0 ? (
                            <button
                              id="btn-resume-guided-route"
                              type="button"
                              className="btn btn-primary"
                              onClick={handleGuidedNext}
                            >
                              {lastGuidedRouteId
                                ? `${ui.resumeGuidedBtn}: ${
                                    lesson.pack.parts[lastGuidedRouteId]?.label ??
                                    lastGuidedRouteId
                                  }`
                                : `${ui.startGuidedBtn}: ${
                                    lesson.pack.parts[routeIds[0]]?.label ??
                                    routeIds[0]
                                  }`}
                            </button>
                          ) : (
                            <>
                              <button
                                id="btn-guided-prev"
                                type="button"
                                className="btn"
                                disabled={currentRouteIndex <= 0}
                                onClick={handleGuidedPrev}
                              >
                                ← {ui.prevGuidedBtn}
                              </button>

                              {(currentRouteIndex < routeIds.length - 1 ||
                                isCycleRoute) && (
                                <button
                                  data-feedback="" id="btn-guided-next"
                                  type="button"
                                  className="btn btn-primary"
                                  onClick={handleGuidedNext}
                                >
                                  {currentRouteIndex === routeIds.length - 1 &&
                                  isCycleRoute
                                    ? `↻ ${ui.completeCycleBtn}`
                                    : `${ui.nextGuidedBtn} →`}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* ================= SCIENCE CONNECTIONS ================= */}
                  {!isMath && (
                    <>
                      <section
                        className="panel-card"
                        aria-labelledby="outgoing-links-heading"
                      >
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
                              const isRevisionMatch =
                                activeRevisionTarget?.targetLinkId === link.id;
                              return (
                                <li key={link.id}>
                                  <button
                                    id={`btn-outgoing-${link.id}`}
                                    type="button"
                                    className="connection-btn connection-btn-outgoing"
                                    data-revision-target={
                                      isRevisionMatch ? 'true' : 'false'
                                    }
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
                                  <Clip
                                    file={linkText?.audio_file}
                                    lang={lang}
                                    label={`${linkText?.label ?? link.id} → ${targetPart?.label ?? link.to_part_id}`}
                                  />
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>

                      <section
                        className="panel-card"
                        aria-labelledby="incoming-links-heading"
                      >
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
                              const isRevisionMatch =
                                activeRevisionTarget?.targetLinkId === link.id;
                              return (
                                <li key={link.id}>
                                  <button
                                    id={`btn-incoming-${link.id}`}
                                    type="button"
                                    className="connection-btn connection-btn-incoming"
                                    data-revision-target={
                                      isRevisionMatch ? 'true' : 'false'
                                    }
                                    lang={lang}
                                    onClick={() => navigateToItem(link.from_part_id)}
                                  >
                                    <span className="connection-title">
                                      {ui.followIncomingPrefix}{' '}
                                      {sourcePart?.label ?? link.from_part_id} (
                                      {linkText?.label})
                                    </span>
                                    <span className="connection-desc">
                                      {linkText?.explanation}
                                    </span>
                                  </button>
                                  <Clip
                                    file={linkText?.audio_file}
                                    lang={lang}
                                    label={`${sourcePart?.label ?? link.from_part_id} (${linkText?.label ?? link.id})`}
                                  />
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
                          <section
                            className="panel-card"
                            aria-labelledby="math-out-seg-heading"
                          >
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
                                  const isRevisionMatch =
                                    activeRevisionTarget?.targetLinkId === seg.id;
                                  return (
                                    <li key={seg.id}>
                                      <button
                                        id={`btn-seg-out-${seg.id}`}
                                        type="button"
                                        className="connection-btn connection-btn-outgoing"
                                        data-revision-target={
                                          isRevisionMatch ? 'true' : 'false'
                                        }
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
                                      <Clip
                                        file={segText?.audio_file}
                                        lang={lang}
                                        label={`${segText?.label ?? seg.id} → ${nextPt?.label ?? seg.to_point_id}`}
                                      />
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </section>

                          <section
                            className="panel-card"
                            aria-labelledby="math-in-seg-heading"
                          >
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
                                  const isRevisionMatch =
                                    activeRevisionTarget?.targetLinkId === seg.id;
                                  return (
                                    <li key={seg.id}>
                                      <button
                                        id={`btn-seg-in-${seg.id}`}
                                        type="button"
                                        className="connection-btn connection-btn-incoming"
                                        data-revision-target={
                                          isRevisionMatch ? 'true' : 'false'
                                        }
                                        lang={lang}
                                        onClick={() =>
                                          navigateToItem(seg.from_point_id)
                                        }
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
                                      <Clip
                                        file={segText?.audio_file}
                                        lang={lang}
                                        label={`${prevPt?.label ?? seg.from_point_id} (${segText?.label ?? seg.id})`}
                                      />
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </section>
                        </>
                      )}

                      {/* Quick Axis & Point Switcher + Accessible Data Table */}
                      <section
                        className="panel-card"
                        aria-labelledby="math-axes-table-heading"
                      >
                        <h2
                          id="math-axes-table-heading"
                          className="section-heading"
                        >
                          {ui.jumpToAxesHeading} & {ui.dataTableHeading}
                        </h2>
                        <div
                          className="action-row"
                          style={{ marginTop: 0, marginBottom: '0.85rem' }}
                        >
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
                            {showMathTable
                              ? ui.hideDataTableBtn
                              : ui.showDataTableBtn}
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
        {/* Neutralize selection & link highlight during quiz so visual cues never spoil quiz answers! */}
        <DiagramCanvas
          lesson={lesson}
          activeItemId={workspaceView === 'quiz' ? null : activeItemId}
          highlightedLinkId={
            workspaceView === 'explore'
              ? activeRevisionTarget?.targetLinkId ?? null
              : null
          }
          onSelectItem={(id) => {
            if (workspaceView === 'explore') navigateToItem(id);
          }}
          focusDim={workspaceView === 'quiz' ? 'off' : focusDim}
          onFocusDimChange={onFocusDimChange}
          ui={ui}
        />
      </div>
    </div>
  );
}
