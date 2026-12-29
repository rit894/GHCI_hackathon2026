import {Clip} from './Access.tsx';
import { useEffect, useRef } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import {
  addOrderingStep,
  createInitialOrderingPool,
  evaluateQuizSubmission,
  moveOrderingStep,
  removeOrderingStep,
  type ResolvedRevisionTarget,
  resolveQuizRevisionTarget,
} from '../lib/quizEngine.ts';
import type { LoadedLessonPackage, QuizQuestion } from '../types/lesson.ts';

export interface QuestionAttemptState {
  selectedOptionId: string | null;
  availablePool: string[];
  selectedOrder: string[];
  submitted: boolean;
  isCorrect: boolean;
  firstMismatchPosition: number | null;
  attemptCount: number;
  correctOnFirstTry: boolean;
}

export interface QuizSessionState {
  currentIndex: number;
  showSummary: boolean;
  attempts: Record<string, QuestionAttemptState>;
}

export function createInitialQuizSession(lesson: LoadedLessonPackage): QuizSessionState {
  const attempts: Record<string, QuestionAttemptState> = {};
  for (const q of lesson.pack.quiz) {
    attempts[q.id] = {
      selectedOptionId: null,
      availablePool:
        q.question_type === 'ordering'
          ? createInitialOrderingPool(q.expected_order, `${lesson.diagramId}:${q.id}`)
          : [],
      selectedOrder: [],
      submitted: false,
      isCorrect: false,
      firstMismatchPosition: null,
      attemptCount: 0,
      correctOnFirstTry: false,
    };
  }
  return {
    currentIndex: 0,
    showSummary: false,
    attempts,
  };
}

interface QuizPanelProps {
  lesson: LoadedLessonPackage;
  session: QuizSessionState;
  onSessionChange: (next: QuizSessionState) => void;
  onReviseTarget: (
    questionIndex: number,
    question: QuizQuestion,
    target: ResolvedRevisionTarget
  ) => void;
  onQuizComplete?: (resolvedCount: number, firstTryCount: number, totalQuestions: number) => void;
  onExitQuiz: () => void;
  onAnnounce: (message: string) => void;
  ui: UiStrings;
}

export function QuizPanel({
  lesson,
  session,
  onSessionChange,
  onReviseTarget,
  onQuizComplete,
  onExitQuiz,
  onAnnounce,
  ui,
}: QuizPanelProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFocusIdRef = useRef<string | null>(null);

  const questions = lesson.pack.quiz;
  const lang = lesson.language;

  const clearFeedbackFocusTimer = () => {
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearFeedbackFocusTimer();
    headingRef.current?.focus();
    return clearFeedbackFocusTimer;
  }, [session.currentIndex, session.showSummary, lesson.diagramId]);

  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;
    pendingFocusIdRef.current = null;
    const el = document.getElementById(targetId);
    if (el instanceof HTMLElement && !el.hasAttribute('disabled')) {
      el.focus();
    }
  }, [session]);

  if (questions.length === 0) {
    return (
      <section className="panel-card" aria-labelledby="quiz-empty-heading">
        <h1
          id="quiz-empty-heading"
          ref={headingRef}
          tabIndex={-1}
          className="page-heading"
        >
          {ui.navQuizBtn}
        </h1>
        <p className="explanation-text">{ui.quizEmptyText}</p>
        <button
          id="btn-quiz-empty-exit"
          type="button"
          className="btn"
          onClick={onExitQuiz}
        >
          ← {ui.exitQuizBtn}
        </button>
      </section>
    );
  }

  // ================= QUIZ SUMMARY SCREEN =================
  if (session.showSummary) {
    const resolvedCount = questions.filter(
      (q) => session.attempts[q.id]?.isCorrect
    ).length;
    const firstTryCount = questions.filter(
      (q) => session.attempts[q.id]?.correctOnFirstTry
    ).length;

    return (
      <section className="panel-card" aria-labelledby="quiz-summary-heading">
        <h1
          id="quiz-summary-heading"
          ref={headingRef}
          tabIndex={-1}
          className="page-heading"
        >
          {ui.quizSummaryHeading}
        </h1>

        <div
          className={`notice-banner ${
            resolvedCount === questions.length ? 'notice-ok' : 'notice-draft'
          }`}
          role="status"
        >
          <p className="notice-title">
            {ui.quizScoreLabel} {resolvedCount} / {questions.length}
          </p>
          <p className="notice-body">
            {ui.quizFirstTryLabel} {firstTryCount} / {questions.length}
          </p>
        </div>

        <ol className="quiz-summary-list">
          {questions.map((q, idx) => {
            const att = session.attempts[q.id];
            const revTarget = resolveQuizRevisionTarget(lesson, q);
            const statusBadge = !att || att.attemptCount === 0
              ? { label: ui.quizStatusUnanswered, cls: 'badge' }
              : att.isCorrect && att.correctOnFirstTry
                ? { label: ui.quizStatusCorrect, cls: 'badge badge-ok' }
                : att.isCorrect
                  ? { label: ui.quizStatusRevised, cls: 'badge badge-ok' }
                  : { label: ui.quizStatusNeedsReview, cls: 'badge badge-err' };

            return (
              <li key={q.id} className="quiz-summary-item">
                <div className="badge-row">
                  <span className="badge">
                    {ui.quizProgressLabel} {idx + 1} / {questions.length}
                  </span>
                  <span className="badge">{ui.quizTypeLabels[q.question_type]}</span>
                  <span className={statusBadge.cls}>{statusBadge.label}</span>
                </div>
                <p style={{ margin: 0, fontWeight: 700 }} lang={lang}>
                  {q.prompt}
                </p>
                <div className="action-row" style={{ marginTop: '0.25rem' }}>
                  <button
                    id={`btn-summary-open-q-${q.id}`}
                    type="button"
                    className="btn btn-compact"
                    onClick={() => {
                      onSessionChange({
                        ...session,
                        currentIndex: idx,
                        showSummary: false,
                      });
                    }}
                  >
                    {ui.quizProgressLabel} {idx + 1}
                  </button>
                  {revTarget && (
                    <button
                      id={`btn-summary-revise-${q.id}`}
                      type="button"
                      className="btn btn-compact"
                      onClick={() => {
                        if (att && !att.isCorrect && att.submitted) {
                          onSessionChange({
                            ...session,
                            attempts: {
                              ...session.attempts,
                              [q.id]: {
                                ...att,
                                submitted: false,
                                firstMismatchPosition: null,
                              },
                            },
                          });
                        }
                        onReviseTarget(idx, q, revTarget);
                      }}
                    >
                      {att?.isCorrect ? ui.quizInspectRelatedBtn : ui.quizReviseTargetBtn}:{' '}
                      {revTarget.targetItemLabel}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="action-row">
          <button
            id="btn-quiz-retake"
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const fresh = createInitialQuizSession(lesson);
              onSessionChange(fresh);
              onAnnounce(`${ui.quizProgressLabel} 1 / ${questions.length}`);
            }}
          >
            ↻ {ui.quizRetakeBtn}
          </button>
          <button
            id="btn-quiz-summary-exit"
            type="button"
            className="btn"
            onClick={onExitQuiz}
          >
            ⌂ {ui.overviewBtn}
          </button>
        </div>
      </section>
    );
  }

  // ================= SINGLE QUESTION SCREEN =================
  const safeIndex = Math.min(Math.max(0, session.currentIndex), questions.length - 1);
  const question = questions[safeIndex];
  const attempt: QuestionAttemptState = session.attempts[question.id] ?? {
    selectedOptionId: null,
    availablePool:
      question.question_type === 'ordering'
        ? createInitialOrderingPool(
            question.expected_order,
            `${lesson.diagramId}:${question.id}`
          )
        : [],
    selectedOrder: [],
    submitted: false,
    isCorrect: false,
    firstMismatchPosition: null,
    attemptCount: 0,
    correctOnFirstTry: false,
  };

  const updateAttempt = (patch: Partial<QuestionAttemptState>) => {
    onSessionChange({
      ...session,
      attempts: {
        ...session.attempts,
        [question.id]: {
          ...attempt,
          ...patch,
        },
      },
    });
  };

  const isOrdering = question.question_type === 'ordering';
  const canSubmit =
    !attempt.submitted &&
    (isOrdering
      ? attempt.selectedOrder.length === question.expected_order.length
      : Boolean(attempt.selectedOptionId));

  const revisionTarget = resolveQuizRevisionTarget(lesson, question);

  const handleCheckAnswer = () => {
    const evalRes = evaluateQuizSubmission(
      question,
      isOrdering
        ? { kind: 'ordering', selectedOrder: attempt.selectedOrder }
        : { kind: 'mcq', selectedOptionId: attempt.selectedOptionId }
    );
    if (!evalRes.isValidSubmission) return;

    const nextAttemptCount = attempt.attemptCount + 1;
    const earnedFirstTry =
      attempt.correctOnFirstTry || (nextAttemptCount === 1 && evalRes.isCorrect);

    updateAttempt({
      submitted: true,
      isCorrect: evalRes.isCorrect,
      firstMismatchPosition: evalRes.firstMismatchPosition,
      attemptCount: nextAttemptCount,
      correctOnFirstTry: earnedFirstTry,
    });

    const prefix = evalRes.isCorrect ? ui.quizCorrectHeading : ui.quizWrongHeading;
    onAnnounce(`${prefix} ${evalRes.feedbackText}`);
    clearFeedbackFocusTimer();
    feedbackTimerRef.current = setTimeout(() => {
      feedbackTimerRef.current = null;
      feedbackRef.current?.focus();
    }, 30);
  };

  const handleTryAgain = () => {
    clearFeedbackFocusTimer();
    updateAttempt({
      submitted: false,
      firstMismatchPosition: null,
    });
    headingRef.current?.focus();
  };

  const handleAddOrderItem = (partId: string) => {
    const next = addOrderingStep(attempt.availablePool, attempt.selectedOrder, partId);
    pendingFocusIdRef.current =
      next.availablePool.length > 0
        ? `btn-order-add-${next.availablePool[0]}`
        : 'btn-quiz-submit';
    updateAttempt(next);
    const label = lesson.pack.parts[partId]?.label ?? partId;
    onAnnounce(
      `${ui.quizAddedAnnouncement} ${label} (${next.selectedOrder.length} / ${question.expected_order.length})`
    );
  };

  const handleMoveOrderItem = (idx: number, direction: -1 | 1) => {
    const partId = attempt.selectedOrder[idx];
    const nextIdx = idx + direction;
    const nextOrder = moveOrderingStep(attempt.selectedOrder, idx, direction);
    if (direction === -1 && nextIdx === 0) {
      pendingFocusIdRef.current = `btn-order-down-${partId}`;
    } else if (direction === 1 && nextIdx === nextOrder.length - 1) {
      pendingFocusIdRef.current = `btn-order-up-${partId}`;
    }
    updateAttempt({ selectedOrder: nextOrder });
    const label = lesson.pack.parts[partId]?.label ?? partId;
    onAnnounce(`${ui.quizMovedAnnouncement} ${idx + direction + 1} (${label})`);
  };

  const handleRemoveOrderItem = (idx: number) => {
    const partId = attempt.selectedOrder[idx];
    const next = removeOrderingStep(attempt.availablePool, attempt.selectedOrder, idx);
    pendingFocusIdRef.current = `btn-order-add-${partId}`;
    updateAttempt(next);
    const label = lesson.pack.parts[partId]?.label ?? partId;
    onAnnounce(`${ui.quizRemovedAnnouncement} ${label}`);
  };

  const handleClearOrder = () => {
    pendingFocusIdRef.current = 'quiz-pool-heading';
    updateAttempt({
      availablePool: createInitialOrderingPool(
        question.expected_order,
        `${lesson.diagramId}:${question.id}`
      ),
      selectedOrder: [],
      firstMismatchPosition: null,
    });
    onAnnounce(ui.quizClearOrderBtn);
  };

  return (
    <section className="panel-card" aria-labelledby="quiz-question-heading">
      <div className="quiz-progress-header">
        <div className="badge-row">
          <span className="badge">
            {ui.quizProgressLabel} {safeIndex + 1} / {questions.length}
          </span>
          <span className="badge">{ui.quizTypeLabels[question.question_type]}</span>
        </div>

        <button
          id="btn-quiz-exit-to-lesson"
          type="button"
          className="btn btn-compact"
          onClick={onExitQuiz}
        >
          ← {ui.exitQuizBtn}
        </button>
      </div>

      <div
        className="progress-track"
        style={{ marginBottom: '0.85rem' }}
        role="progressbar"
        aria-valuenow={safeIndex + 1}
        aria-valuemin={1}
        aria-valuemax={questions.length}
        aria-label={`${ui.quizProgressLabel} ${safeIndex + 1} / ${questions.length}`}
      >
        <div
          className="progress-fill"
          style={{ width: `${Math.round(((safeIndex + 1) / questions.length) * 100)}%` }}
        />
      </div>

      <h1
        id="quiz-question-heading"
        ref={headingRef}
        tabIndex={-1}
        className="page-heading"
        lang={lang}
      >
        {question.prompt}
      </h1>
      <Clip file={question.audio_file} label={question.prompt} lang={lang}/>

      {/* Multiple-Choice Question (direct / two_step / reverse) */}
      {!isOrdering ? (
        <fieldset className="quiz-fieldset">
          <legend className="quiz-legend">{ui.quizMcqLegend}</legend>
          <div className="quiz-option-list">
            {question.options.map((opt) => {
              const isSelected = attempt.selectedOptionId === opt.id;
              return (
                <label
                  key={opt.id}
                  htmlFor={`quiz-opt-${question.id}-${opt.id}`}
                  className="quiz-option-card"
                  data-selected={isSelected ? 'true' : 'false'}
                  data-locked={attempt.submitted ? 'true' : 'false'}
                >
                  <input
                    id={`quiz-opt-${question.id}-${opt.id}`}
                    type="radio"
                    name={`quiz-${question.id}`}
                    value={opt.id}
                    checked={isSelected}
                    disabled={attempt.submitted}
                    onChange={() => updateAttempt({ selectedOptionId: opt.id })}
                  />
                  <span className="quiz-option-key" aria-hidden="true">
                    {opt.id.toUpperCase()}
                  </span>
                  <span lang={lang}>{opt.text}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : (
        /* Accessible Two-Zone Sequence Ordering Question (zero drag-and-drop) */
        <div className="quiz-order-zones">
          <p className="module-meta" style={{ margin: 0 }}>
            {ui.quizOrderingInstructions}
          </p>

          {/* Zone 1: Scrambled Pool of Available Items */}
          <div className="quiz-order-box" role="group" aria-labelledby="quiz-pool-heading">
            <h2
              id="quiz-pool-heading"
              tabIndex={-1}
              className="section-heading"
              style={{ marginBottom: 0 }}
            >
              {ui.quizPoolHeading} ({attempt.availablePool.length})
            </h2>
            {attempt.availablePool.length === 0 ? (
              <p className="module-meta">{ui.quizPoolEmptyText}</p>
            ) : (
              <ul className="quiz-pool-list">
                {attempt.availablePool.map((partId) => {
                  const partLabel = lesson.pack.parts[partId]?.label ?? partId;
                  return (
                    <li key={partId}>
                      <button
                        id={`btn-order-add-${partId}`}
                        type="button"
                        className="btn"
                        style={{ width: '100%', justifyContent: 'flex-start' }}
                        lang={lang}
                        disabled={attempt.submitted}
                        onClick={() => handleAddOrderItem(partId)}
                      >
                        + {ui.quizAddStepPrefix} {partLabel}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Zone 2: Learner's Assembled Ordered Sequence */}
          <div className="quiz-order-box" role="group" aria-labelledby="quiz-sequence-heading">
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
                id="quiz-sequence-heading"
                className="section-heading"
                style={{ marginBottom: 0 }}
              >
                {ui.quizSequenceHeading} ({attempt.selectedOrder.length} /{' '}
                {question.expected_order.length})
              </h2>
              {attempt.selectedOrder.length > 0 && !attempt.submitted && (
                <button
                  id="btn-ordering-clear"
                  type="button"
                  className="btn btn-compact"
                  onClick={handleClearOrder}
                >
                  {ui.quizClearOrderBtn}
                </button>
              )}
            </div>

            {attempt.selectedOrder.length === 0 ? (
              <p className="module-meta">{ui.quizSequenceEmptyText}</p>
            ) : (
              <ol className="quiz-order-list">
                {attempt.selectedOrder.map((partId, idx) => {
                  const partLabel = lesson.pack.parts[partId]?.label ?? partId;
                  return (
                    <li key={partId} className="quiz-order-row">
                      <div className="quiz-order-item-main">
                        <span className="quiz-order-step-num">{idx + 1}</span>
                        <span className="quiz-order-item-label" lang={lang}>
                          {partLabel}
                        </span>
                      </div>

                      <div className="quiz-order-actions">
                        <button
                          id={`btn-order-up-${partId}`}
                          type="button"
                          className="btn btn-compact"
                          disabled={attempt.submitted || idx === 0}
                          aria-label={`${ui.quizMoveUpBtn}: ${partLabel} (${idx + 1} → ${idx})`}
                          onClick={() => handleMoveOrderItem(idx, -1)}
                        >
                          ↑ {ui.quizMoveUpBtn}
                        </button>
                        <button
                          id={`btn-order-down-${partId}`}
                          type="button"
                          className="btn btn-compact"
                          disabled={
                            attempt.submitted || idx === attempt.selectedOrder.length - 1
                          }
                          aria-label={`${ui.quizMoveDownBtn}: ${partLabel} (${idx + 1} → ${idx + 2})`}
                          onClick={() => handleMoveOrderItem(idx, 1)}
                        >
                          ↓ {ui.quizMoveDownBtn}
                        </button>
                        <button
                          id={`btn-order-remove-${partId}`}
                          type="button"
                          className="btn btn-compact"
                          disabled={attempt.submitted}
                          aria-label={`${ui.quizRemoveStepBtn}: ${partLabel}`}
                          onClick={() => handleRemoveOrderItem(idx)}
                        >
                          ✕ {ui.quizRemoveStepBtn}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      )}

      {/* Explicit Submit Action (never auto-submits on selection) */}
      {!attempt.submitted && (
        <div className="action-row">
          <button
            id="btn-quiz-submit"
            type="button"
            className="btn btn-primary"
            disabled={!canSubmit}
            onClick={handleCheckAnswer}
          >
            ✓ {ui.quizSubmitBtn}
          </button>
        </div>
      )}

      {/* Spoken & Visual Feedback + Targeted Revision Jump */}
      {attempt.submitted && (
        <div
          id="quiz-feedback-banner"
          ref={feedbackRef}
          tabIndex={-1}
          className={`notice-banner ${
            attempt.isCorrect ? 'notice-ok' : 'notice-strict'
          }`}
          style={{ marginTop: '0.9rem', marginBottom: '0.9rem' }}
        >
          <p className="notice-title">
            {attempt.isCorrect ? ui.quizCorrectHeading : ui.quizWrongHeading}
          </p>
          <p className="notice-body" lang={lang}>
            {attempt.isCorrect ? question.feedback_correct : question.feedback_wrong}
          </p>

          {!attempt.isCorrect &&
            isOrdering &&
            attempt.firstMismatchPosition !== null && (
              <p className="notice-body" style={{ fontWeight: 700 }}>
                {ui.quizOrderingMismatchNote} {attempt.firstMismatchPosition} /{' '}
                {question.expected_order.length}
              </p>
            )}

          <div className="action-row" style={{ marginTop: '0.55rem' }}>
            {!attempt.isCorrect && revisionTarget && (
              <button
                id="btn-quiz-revise-target"
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  clearFeedbackFocusTimer();
                  // Unlock current question so learner can immediately answer on return
                  onSessionChange({
                    ...session,
                    attempts: {
                      ...session.attempts,
                      [question.id]: {
                        ...attempt,
                        submitted: false,
                        firstMismatchPosition: null,
                      },
                    },
                  });
                  onReviseTarget(safeIndex, question, revisionTarget);
                }}
              >
                {ui.quizReviseTargetBtn}: {revisionTarget.targetItemLabel}
                {revisionTarget.targetLinkLabel
                  ? ` (${revisionTarget.targetLinkLabel})`
                  : ''}
              </button>
            )}

            {!attempt.isCorrect && (
              <button
                id="btn-quiz-try-again"
                type="button"
                className="btn"
                onClick={handleTryAgain}
              >
                ↺ {ui.quizTryAgainBtn}
              </button>
            )}

            {attempt.isCorrect && revisionTarget && (
              <button
                id="btn-quiz-inspect-related"
                type="button"
                className="btn"
                onClick={() => onReviseTarget(safeIndex, question, revisionTarget)}
              >
                {ui.quizInspectRelatedBtn}: {revisionTarget.targetItemLabel}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Question-by-Question Paging */}
      <div
        className="action-row"
        style={{
          marginTop: '1.1rem',
          paddingTop: '0.9rem',
          borderTop: '1.5px solid var(--border-subtle)',
        }}
      >
        <button
          id="btn-quiz-prev"
          type="button"
          className="btn"
          disabled={safeIndex === 0}
          onClick={() => {
            const prevIdx = safeIndex - 1;
            onSessionChange({ ...session, currentIndex: prevIdx });
            onAnnounce(`${ui.quizProgressLabel} ${prevIdx + 1} / ${questions.length}`);
          }}
        >
          ← {ui.quizPrevQuestionBtn}
        </button>

        {safeIndex < questions.length - 1 ? (
          <button
            id="btn-quiz-next"
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const nextIdx = safeIndex + 1;
              onSessionChange({ ...session, currentIndex: nextIdx });
              onAnnounce(`${ui.quizProgressLabel} ${nextIdx + 1} / ${questions.length}`);
            }}
          >
            {ui.quizNextQuestionBtn} →
          </button>
        ) : (
          <button
            id="btn-quiz-finish"
            type="button"
            className="btn btn-primary"
            onClick={() => {
              const resolvedCount = questions.filter(
                (q) => session.attempts[q.id]?.isCorrect
              ).length;
              const firstTryCount = questions.filter(
                (q) => session.attempts[q.id]?.correctOnFirstTry
              ).length;
              onQuizComplete?.(resolvedCount, firstTryCount, questions.length);
              onSessionChange({ ...session, showSummary: true });
              onAnnounce(ui.quizSummaryHeading);
            }}
          >
            {ui.quizFinishBtn} →
          </button>
        )}
      </div>
    </section>
  );
}
