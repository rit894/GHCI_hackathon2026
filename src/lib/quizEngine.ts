import type { UiStrings } from '../i18n/uiStrings.ts';
import {
  getMathPointConnections,
  getScienceConnections,
  resolveSpatialDescription,
} from './lessonNavigation.ts';
import type {
  LoadedLessonPackage,
  QuizQuestion,
  SegmentTrend,
} from '../types/lesson.ts';

export type QuizSubmissionInput =
  | { kind: 'mcq'; selectedOptionId: string | null }
  | { kind: 'ordering'; selectedOrder: readonly string[] };

export interface QuizEvaluationResult {
  isValidSubmission: boolean;
  isCorrect: boolean;
  feedbackText: string;
  /** 1-based step index where an ordering answer first differed from expected_order, or null */
  firstMismatchPosition: number | null;
}

export interface ResolvedRevisionTarget {
  targetItemId: string;
  targetItemLabel: string;
  targetLinkId: string | null;
  targetLinkLabel: string | null;
  targetLinkExplanation: string | null;
  fromItemId: string | null;
  fromItemLabel: string | null;
  toItemId: string | null;
  toItemLabel: string | null;
  segmentTrend: SegmentTrend | null;
  interceptNote: string | null;
}

export interface WhereAmISummary {
  currentLabel: string;
  routePositionText: string;
  arrivedFromText: string;
  contextHeading: string;
  contextBody: string;
  spatialDescription: string | null;
  spokenAnnouncement: string;
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/**
 * Deterministically scrambles `expectedOrder` so TalkBack learners receive
 * a reproducible, genuinely unordered pool (never pre-solved when length >= 2).
 */
export function createInitialOrderingPool(
  expectedOrder: readonly string[],
  seedKey: string
): string[] {
  const pool = [...expectedOrder];
  if (pool.length < 2) return pool;

  let state = hashSeed(`${seedKey}:${expectedOrder.join('|')}`);
  for (let i = pool.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const isIdentical = pool.every((id, idx) => id === expectedOrder[idx]);
  if (isIdentical) {
    const first = pool[0];
    pool[0] = pool[pool.length - 1];
    pool[pool.length - 1] = first;
  }
  return pool;
}

export function addOrderingStep(
  availablePool: readonly string[],
  selectedOrder: readonly string[],
  partId: string
): { availablePool: string[]; selectedOrder: string[] } {
  if (!availablePool.includes(partId) || selectedOrder.includes(partId)) {
    return {
      availablePool: [...availablePool],
      selectedOrder: [...selectedOrder],
    };
  }
  return {
    availablePool: availablePool.filter((id) => id !== partId),
    selectedOrder: [...selectedOrder, partId],
  };
}

export function removeOrderingStep(
  availablePool: readonly string[],
  selectedOrder: readonly string[],
  index: number
): { availablePool: string[]; selectedOrder: string[] } {
  if (index < 0 || index >= selectedOrder.length) {
    return {
      availablePool: [...availablePool],
      selectedOrder: [...selectedOrder],
    };
  }
  const removed = selectedOrder[index];
  const nextSelected = selectedOrder.filter((_, idx) => idx !== index);
  const nextPool = availablePool.includes(removed)
    ? [...availablePool]
    : [...availablePool, removed];
  return {
    availablePool: nextPool,
    selectedOrder: nextSelected,
  };
}

export function moveOrderingStep(
  selectedOrder: readonly string[],
  index: number,
  direction: -1 | 1
): string[] {
  const targetIndex = index + direction;
  if (
    index < 0 ||
    index >= selectedOrder.length ||
    targetIndex < 0 ||
    targetIndex >= selectedOrder.length
  ) {
    return [...selectedOrder];
  }
  const next = [...selectedOrder];
  const tmp = next[index];
  next[index] = next[targetIndex];
  next[targetIndex] = tmp;
  return next;
}

export function evaluateQuizSubmission(
  question: QuizQuestion,
  submission: QuizSubmissionInput
): QuizEvaluationResult {
  if (question.question_type === 'ordering') {
    const expectedSet = new Set(question.expected_order);
    if (
      submission.kind !== 'ordering' ||
      submission.selectedOrder.length !== question.expected_order.length ||
      new Set(submission.selectedOrder).size !== question.expected_order.length ||
      submission.selectedOrder.some((id) => !expectedSet.has(id))
    ) {
      return {
        isValidSubmission: false,
        isCorrect: false,
        feedbackText: '',
        firstMismatchPosition: null,
      };
    }

    let mismatchIdx = -1;
    for (let i = 0; i < question.expected_order.length; i++) {
      if (submission.selectedOrder[i] !== question.expected_order[i]) {
        mismatchIdx = i;
        break;
      }
    }

    const isCorrect = mismatchIdx === -1;
    return {
      isValidSubmission: true,
      isCorrect,
      feedbackText: isCorrect ? question.feedback_correct : question.feedback_wrong,
      firstMismatchPosition: isCorrect ? null : mismatchIdx + 1,
    };
  }

  if (
    submission.kind !== 'mcq' ||
    !submission.selectedOptionId ||
    !question.options.some((opt) => opt.id === submission.selectedOptionId)
  ) {
    return {
      isValidSubmission: false,
      isCorrect: false,
      feedbackText: '',
      firstMismatchPosition: null,
    };
  }

  const isCorrect = submission.selectedOptionId === question.correct_option_id;
  return {
    isValidSubmission: true,
    isCorrect,
    feedbackText: isCorrect ? question.feedback_correct : question.feedback_wrong,
    firstMismatchPosition: null,
  };
}

/**
 * Resolves a quiz item's targeted revision destination across both science diagrams
 * and linear Cartesian graphs, supporting:
 *   1. Both revisit_part_id and revisit_link_id
 *   2. Only revisit_link_id (revisit_part_id === null)
 *   3. Only revisit_part_id (revisit_link_id === null, including 'x_axis' / 'y_axis')
 */
export function resolveQuizRevisionTarget(
  lesson: LoadedLessonPackage,
  question: QuizQuestion
): ResolvedRevisionTarget | null {
  const { graph, pack, contentKind } = lesson;
  const linkId = question.revisit_link_id ?? null;

  let fromItemId: string | null = null;
  let toItemId: string | null = null;
  let segmentTrend: SegmentTrend | null = null;
  let interceptNote: string | null = null;

  if (linkId) {
    if (contentKind === 'science_diagram') {
      const link = graph.links.find((l) => l.id === linkId);
      if (link) {
        fromItemId = link.from_part_id;
        toItemId = link.to_part_id;
      }
    } else if (graph.math_spec) {
      const seg = graph.math_spec.segments.find((s) => s.id === linkId);
      if (seg) {
        fromItemId = seg.from_point_id;
        toItemId = seg.to_point_id;
        segmentTrend = seg.trend;
        interceptNote = seg.intercept_note ?? null;
      }
    }
  }

  const candidatePartId =
    question.revisit_part_id && question.revisit_part_id in pack.parts
      ? question.revisit_part_id
      : fromItemId && fromItemId in pack.parts
        ? fromItemId
        : toItemId && toItemId in pack.parts
          ? toItemId
          : null;

  if (!candidatePartId) {
    return null;
  }

  const linkText = linkId ? pack.links[linkId] ?? null : null;

  return {
    targetItemId: candidatePartId,
    targetItemLabel: pack.parts[candidatePartId]?.label ?? candidatePartId,
    targetLinkId: linkId && linkId in pack.links ? linkId : null,
    targetLinkLabel: linkText?.label ?? null,
    targetLinkExplanation: linkText?.explanation ?? null,
    fromItemId,
    fromItemLabel: fromItemId ? pack.parts[fromItemId]?.label ?? fromItemId : null,
    toItemId,
    toItemLabel: toItemId ? pack.parts[toItemId]?.label ?? toItemId : null,
    segmentTrend,
    interceptNote,
  };
}

/**
 * Builds deterministic, strictly verified spoken coordinate & next-point trend narration
 * from `math_spec` (never modified by image resize and never inventing unapproved numbers).
 */
export function buildVerifiedMathPointNarration(
  lesson: LoadedLessonPackage,
  pointId: string,
  _ui?: UiStrings
): string | null {
  if (lesson.contentKind !== 'math_graph' || !lesson.graph.math_spec) {
    return null;
  }
  const spec = lesson.graph.math_spec;
  const conn = getMathPointConnections(lesson.graph, pointId);
  if (!conn.point) return null;

  const pt = conn.point;
  const xLabel = lesson.pack.parts.x_axis?.label ?? 'X';
  const yLabel = lesson.pack.parts.y_axis?.label ?? 'Y';
  const xVal = `${pt.math_x}${spec.axes.x.unit ? ` ${spec.axes.x.unit}` : ''}`;
  const yVal = `${pt.math_y}${spec.axes.y.unit ? ` ${spec.axes.y.unit}` : ''}`;
  const ptLabel = lesson.pack.parts[pt.id]?.label ?? pt.id;

  const nextSeg = conn.outgoing[0] ?? null;
  const nextPt = nextSeg
    ? spec.points.find((p) => p.id === nextSeg.to_point_id) ?? null
    : null;

  if (lesson.language === 'ta') {
    const base = `${ptLabel}: ${xLabel} மதிப்பு ${xVal}, ${yLabel} மதிப்பு ${yVal}.`;
    if (!nextSeg || !nextPt) {
      return `${base} இது வரைபடத்தில் குறிக்கப்பட்ட இறுதிப் புள்ளி.`;
    }
    const nextYVal = `${nextPt.math_y}${spec.axes.y.unit ? ` ${spec.axes.y.unit}` : ''}`;
    const trendPhrase =
      nextSeg.trend === 'increasing'
        ? `அடுத்த புள்ளியில் ${yLabel} மதிப்பு ${nextYVal} ஆக உயர்கிறது.`
        : nextSeg.trend === 'decreasing'
          ? `அடுத்த புள்ளியில் ${yLabel} மதிப்பு ${nextYVal} ஆகக் குறைகிறது.`
          : `அடுத்த புள்ளியில் ${yLabel} மதிப்பு ${nextYVal} என மாறாமல் உள்ளது.`;
    return `${base} ${trendPhrase}`;
  }

  const base = `${ptLabel}: ${xLabel} is ${xVal} and ${yLabel} is ${yVal}.`;
  if (!nextSeg || !nextPt) {
    return `${base} This is the final plotted point on the graph.`;
  }
  const nextYVal = `${nextPt.math_y}${spec.axes.y.unit ? ` ${spec.axes.y.unit}` : ''}`;
  const trendPhrase =
    nextSeg.trend === 'increasing'
      ? `The next point shows a higher ${yLabel} value of ${nextYVal}.`
      : nextSeg.trend === 'decreasing'
        ? `The next point shows a lower ${yLabel} value of ${nextYVal}.`
        : `The next point keeps a constant ${yLabel} value of ${nextYVal}.`;
  return `${base} ${trendPhrase}`;
}

export function buildWhereAmISummary(
  lesson: LoadedLessonPackage,
  activeItemId: string,
  previousVisitedId: string | null,
  routeIds: readonly string[],
  includeSpatial: boolean,
  ui: UiStrings
): WhereAmISummary {
  const itemText = lesson.pack.parts[activeItemId];
  const currentLabel = itemText?.label ?? activeItemId;
  const previousLabel = previousVisitedId
    ? lesson.pack.parts[previousVisitedId]?.label ?? previousVisitedId
    : null;

  const arrivedFromText = previousLabel
    ? `${ui.arrivedFromLabel} ${previousLabel}.`
    : `${ui.arrivedStartLabel}.`;

  const routeIdx = routeIds.indexOf(activeItemId);
  const routePositionText =
    routeIdx >= 0
      ? `${ui.guidedStepHeading}: ${routeIdx + 1} / ${routeIds.length}.`
      : `${ui.offRouteBadge}.`;

  let contextHeading = ui.connectionsSummaryLabel;
  let contextBody = '';

  if (lesson.contentKind === 'science_diagram') {
    const { incoming, outgoing } = getScienceConnections(lesson.graph, activeItemId);
    const inNames = incoming
      .map((l) => lesson.pack.parts[l.from_part_id]?.label ?? l.from_part_id)
      .join(', ');
    const outNames = outgoing
      .map((l) => lesson.pack.parts[l.to_part_id]?.label ?? l.to_part_id)
      .join(', ');

    if (lesson.language === 'ta') {
      const inPart =
        incoming.length > 0
          ? `உள்வரும் இணைப்புகள் (${incoming.length}): ${inNames}.`
          : ui.noIncomingText;
      const outPart =
        outgoing.length > 0
          ? `வெளிச்செல்லும் இணைப்புகள் (${outgoing.length}): ${outNames}.`
          : ui.noOutgoingText;
      contextBody = `${inPart} ${outPart}`;
    } else {
      const inPart =
        incoming.length > 0
          ? `Incoming (${incoming.length}): ${inNames}.`
          : ui.noIncomingText;
      const outPart =
        outgoing.length > 0
          ? `Outgoing (${outgoing.length}): ${outNames}.`
          : ui.noOutgoingText;
      contextBody = `${inPart} ${outPart}`;
    }
  } else if (lesson.graph.math_spec) {
    const spec = lesson.graph.math_spec;
    if (activeItemId === 'x_axis' || activeItemId === 'y_axis') {
      contextHeading = ui.axisContextSummaryLabel;
      const axis = activeItemId === 'x_axis' ? spec.axes.x : spec.axes.y;
      const unitStr = axis.unit ? ` ${axis.unit}` : '';
      const dirStr = ui.axisDirectionLabels[axis.direction];
      const originStr = axis.origin_visible
        ? ui.axisOriginVisibleYes
        : ui.axisOriginVisibleNo;
      const ticksStr = axis.tick_values.join(', ');
      contextBody =
        lesson.language === 'ta'
          ? `${axis.min}${unitStr} முதல் ${axis.max}${unitStr} வரை (${dirStr}); குறிக்கப்பட்ட அளவுகள்: ${ticksStr}. ${originStr}. மொத்தம் ${spec.points.length} புள்ளிகள்.`
          : `Range ${axis.min}${unitStr} to ${axis.max}${unitStr} (${dirStr}); labelled ticks: ${ticksStr}. ${originStr}. ${spec.points.length} plotted points.`;
    } else {
      contextHeading = ui.pointContextSummaryLabel;
      const narration = buildVerifiedMathPointNarration(lesson, activeItemId, ui) ?? '';
      const conn = getMathPointConnections(lesson.graph, activeItemId);
      const inTrend = conn.incoming[0]
        ? ui.trendLabels[conn.incoming[0].trend]
        : null;
      const outTrend = conn.outgoing[0]
        ? ui.trendLabels[conn.outgoing[0].trend]
        : null;
      const trendSummary =
        lesson.language === 'ta'
          ? [
              inTrend ? `முந்தைய துண்டு போக்கு: ${inTrend}.` : '',
              outTrend ? `அடுத்த துண்டு போக்கு: ${outTrend}.` : '',
            ]
              .filter(Boolean)
              .join(' ')
          : [
              inTrend ? `Incoming segment trend: ${inTrend}.` : '',
              outTrend ? `Outgoing segment trend: ${outTrend}.` : '',
            ]
              .filter(Boolean)
              .join(' ');
      contextBody = `${narration} ${trendSummary}`.trim();
    }
  }

  const spatialDescription = resolveSpatialDescription(lesson, activeItemId);
  const spatialSpoken = includeSpatial
    ? spatialDescription
      ? ` ${ui.spatialNoteLabel} ${spatialDescription}`
      : ` ${ui.noSpatialFallbackText}`
    : '';

  const spokenAnnouncement = `${currentLabel}. ${routePositionText} ${arrivedFromText} ${contextHeading} ${contextBody}${spatialSpoken}`.trim();

  return {
    currentLabel,
    routePositionText,
    arrivedFromText,
    contextHeading,
    contextBody,
    spatialDescription,
    spokenAnnouncement,
  };
}
