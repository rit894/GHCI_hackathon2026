import {
  computeGraphHash,
  computeLanguagePackHash,
  hasUnresolvedReviewFlags,
  verifyGraphApproval,
  verifyLanguagePackApproval,
} from '../../shared/canonicalHash.ts';
import type {
  ContentKind,
  DiagramGraph,
  LanguageCode,
  LanguagePack,
  LessonLoadError,
  LessonLoadResult,
} from '../types/lesson.ts';

const SAFE_AUDIO_REL_PATH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const ALLOWED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.opus',
  '.webm',
  '.aac',
]);
const SUPPORTED_VERSIONS = new Set(['1.0', '1.1']);
const SUPPORTED_LANGUAGES = new Set<string>(['ta', 'en']);

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validAxis(axis: Record<string, unknown>): boolean {
  const { min, max, tick_values: ticks, tick_spacing: step } = axis;
  if (!isFiniteNumber(min) || !isFiniteNumber(max) || max <= min ||
      !Array.isArray(ticks) || ticks.length < 2 ||
      (step != null && (!isFiniteNumber(step) || step <= 0)) ||
      (axis.origin_visible === true && (min > 0 || max < 0))) return false;
  return ticks.every((v, i) => isFiniteNumber(v) && v >= min && v <= max &&
    (i === 0 || (v > ticks[i - 1] &&
      (step == null || Math.abs(v - ticks[i - 1] - step) <= 1e-6 * Math.max(1, step)))));
}

function validItem(item: Record<string, unknown>): boolean {
  return typeof item.id === 'string' && /^[a-z0-9_]{1,64}$/.test(item.id) &&
    (item.needs_attention === undefined || typeof item.needs_attention === 'boolean') &&
    (item.confidence == null || (isFiniteNumber(item.confidence) && item.confidence >= 0 && item.confidence <= 1));
}

function isValidCalibrationAxis(axis: unknown, axisName: 'x' | 'y'): boolean {
  if (!isPlainRecord(axis)) return false;
  const a1 = axis.anchor_1;
  const a2 = axis.anchor_2;
  if (!isPlainRecord(a1) || !isPlainRecord(a2)) return false;
  if (
    !isFiniteNumber(a1.image_x) ||
    !isFiniteNumber(a1.image_y) ||
    !isFiniteNumber(a1.math_value) ||
    !isFiniteNumber(a2.image_x) ||
    !isFiniteNumber(a2.image_y) ||
    !isFiniteNumber(a2.math_value)
  ) {
    return false;
  }
  if (a1.math_value === a2.math_value) return false;
  if (axisName === 'x' ? a1.image_x === a2.image_x : a1.image_y === a2.image_y) {
    return false;
  }
  if (
    axis.tolerance !== undefined &&
    (!isFiniteNumber(axis.tolerance) || axis.tolerance < 0)
  ) {
    return false;
  }
  return true;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isSafeRelativeAudioPath(pathValue: unknown): boolean {
  if (pathValue === null || pathValue === undefined) return true;
  if (typeof pathValue !== 'string') return false;
  if (!pathValue || pathValue !== pathValue.trim()) return false;
  if (
    pathValue.includes('\x00') ||
    pathValue.includes('\\') ||
    pathValue.includes(':') ||
    pathValue.startsWith('/') ||
    pathValue.includes('//')
  ) {
    return false;
  }
  const segments = pathValue.split('/');
  if (
    segments.some(
      (seg) =>
        seg === '' ||
        seg === '.' ||
        seg === '..' ||
        seg.startsWith('.') ||
        seg.includes('..')
    )
  ) {
    return false;
  }
  if (!SAFE_AUDIO_REL_PATH_RE.test(pathValue)) return false;
  const lastDot = pathValue.lastIndexOf('.');
  if (lastDot <= 0) return false;
  const ext = pathValue.slice(lastDot).toLowerCase();
  return ALLOWED_AUDIO_EXTENSIONS.has(ext);
}

function fail(
  code: LessonLoadError['code'],
  title: string,
  detail: string
): { ok: false; error: LessonLoadError } {
  return { ok: false, error: { code, title, detail } };
}

function validateStructuralShape(
  rawGraph: unknown,
  rawPack: unknown,
  allowDevDrafts: boolean
): { ok: true; contentKind: ContentKind } | { ok: false; error: LessonLoadError } {
  if (!isPlainRecord(rawGraph) || !isPlainRecord(rawPack)) {
    return fail(
      'INVALID_JSON_STRUCTURE',
      'Invalid lesson file format',
      'Both graph and language-pack files must be valid JSON objects.'
    );
  }

  const graphVersion = rawGraph.schema_version;
  const packVersion = rawPack.schema_version;
  if (
    typeof graphVersion !== 'string' ||
    typeof packVersion !== 'string' ||
    !SUPPORTED_VERSIONS.has(graphVersion) ||
    !SUPPORTED_VERSIONS.has(packVersion)
  ) {
    return fail(
      'UNSUPPORTED_SCHEMA_VERSION',
      'Unsupported schema version',
      `Expected schema_version "1.0" or "1.1" (received graph="${String(graphVersion)}", pack="${String(packVersion)}").`
    );
  }

  const contentKind: ContentKind =
    rawGraph.content_kind === 'math_graph' ? 'math_graph' : 'science_diagram';

  if (
    rawGraph.content_kind !== undefined &&
    rawGraph.content_kind !== 'science_diagram' &&
    rawGraph.content_kind !== 'math_graph'
  ) {
    return fail(
      'INVALID_JSON_STRUCTURE',
      'Unknown content_kind',
      `Unsupported content_kind "${String(rawGraph.content_kind)}".`
    );
  }

  if (contentKind === 'math_graph' && (graphVersion !== '1.1' || packVersion !== '1.1')) {
    return fail(
      'UNSUPPORTED_SCHEMA_VERSION',
      'Mathematical graphs require schema v1.1',
      'Both graph and language pack must declare schema_version "1.1" for math_graph modules.'
    );
  }

  if (
    typeof rawGraph.diagram_id !== 'string' ||
    !rawGraph.diagram_id.trim() ||
    rawGraph.diagram_id !== rawPack.diagram_id
  ) {
    return fail(
      'DIAGRAM_ID_MISMATCH',
      'Lesson diagram ID mismatch',
      `Graph diagram_id "${String(rawGraph.diagram_id)}" does not match language pack diagram_id "${String(rawPack.diagram_id)}".`
    );
  }

  if (
    typeof rawPack.language !== 'string' ||
    !SUPPORTED_LANGUAGES.has(rawPack.language)
  ) {
    return fail(
      'INVALID_JSON_STRUCTURE',
      'Unsupported lesson language',
      `Language pack declares unsupported language "${String(rawPack.language)}" (expected "ta" or "en").`
    );
  }

  if (
    !isPlainRecord(rawGraph.structure_review) ||
    !isPlainRecord(rawPack.review) ||
    !isPlainRecord(rawPack.overview) ||
    !isPlainRecord(rawPack.parts) ||
    !isPlainRecord(rawPack.links) ||
    !isPlainRecord(rawGraph.guided_route) ||
    !Array.isArray(rawGraph.guided_route.part_ids) ||
    rawGraph.guided_route.part_ids.length === 0
  ) {
    return fail(
      'INVALID_JSON_STRUCTURE',
      'Incomplete lesson fields',
      'Required overview, parts, links, guided_route, or review sections are missing.'
    );
  }

  const image = rawGraph.image;
  const invalid = (detail: string) => fail('INVALID_JSON_STRUCTURE', 'Invalid lesson', detail);
  const nonempty = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  if (!isPlainRecord(rawGraph.source) || !nonempty(rawGraph.source.attribution) ||
      !isPlainRecord(image) || !nonempty(image.filename) ||
      ![rawPack.overview.title, rawPack.overview.summary, rawPack.overview.part_count_text].every(nonempty)) {
    return invalid('Missing source, image or overview text.');
  }
  const pixels = image.coordinate_mode === 'pixel';
  const sizeOk = (v: unknown) => isFiniteNumber(v) && Number.isSafeInteger(v) && v > 0;
  if ((!pixels && image.coordinate_mode !== 'normalized') ||
      [image.width, image.height].some(v => (pixels || v != null) && !sizeOk(v))) {
    return invalid('Invalid image dimensions or coordinate mode.');
  }
  const inside = (x: unknown, y: unknown) =>
    isFiniteNumber(x) && isFiniteNumber(y) && x >= 0 && y >= 0 &&
    x <= (pixels ? Number(image.width) : 1) && y <= (pixels ? Number(image.height) : 1);
  function validGeometry(x: unknown, y: unknown, box: unknown) {
    if ((x != null || y != null) && !inside(x, y)) return false;
    return box == null || (Array.isArray(box) && box.length === 4 &&
      inside(box[0], box[1]) && inside(box[2], box[3]) && box[0] < box[2] && box[1] < box[3]);
  }
  const endpoints = new Map<string, [string, string]>();

  // Validate safe relative audio paths across overview, parts, links, and quiz
  const audioCandidates: unknown[] = [rawPack.overview.audio_file];
  for (const part of Object.values(rawPack.parts)) {
    if (!isPlainRecord(part) || typeof part.label !== 'string' || typeof part.explanation !== 'string') {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Malformed localized part entry',
        'Every localized part entry must contain string label and explanation fields.'
      );
    }
    if (
      part.english_term !== undefined &&
      part.english_term !== null &&
      typeof part.english_term !== 'string'
    ) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Malformed english_term field',
        'Localized english_term must be a string or null when provided.'
      );
    }
    audioCandidates.push(part.audio_file);
  }
  for (const link of Object.values(rawPack.links)) {
    if (!isPlainRecord(link) || typeof link.label !== 'string' || typeof link.explanation !== 'string') {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Malformed localized link entry',
        'Every localized link or segment entry must contain string label and explanation fields.'
      );
    }
    audioCandidates.push(link.audio_file);
  }
  if (!Array.isArray(rawPack.quiz)) {
    return invalid('Language pack quiz must be an array.');
  }
  for (const q of rawPack.quiz) {
    if (!isPlainRecord(q)) {
      return invalid('Every quiz entry must be a JSON object.');
    }
    audioCandidates.push(q.audio_file);
  }
  for (const candidate of audioCandidates) {
    if (!isSafeRelativeAudioPath(candidate)) {
      return fail(
        'UNSAFE_AUDIO_PATH',
        'Unsafe audio path rejected',
        `Rejected unsafe or unsupported audio_file path "${String(candidate)}".`
      );
    }
  }

  if (
    rawPack.review.status !== 'approved' &&
    rawPack.review.is_dev_draft_only !== true
  ) {
    return invalid('Unapproved language packs must keep is_dev_draft_only=true.');
  }

  // Verify graph IDs match localized pack keys
  let expectedPartIds: string[] = [];
  let expectedLinkIds: string[] = [];

  if (contentKind === 'science_diagram') {
    if (rawGraph.diagram_type === 'linear_cartesian') {
      return invalid('diagram_type "linear_cartesian" requires content_kind="math_graph".');
    }
    if (rawGraph.math_spec !== undefined && rawGraph.math_spec !== null) {
      return invalid('science_diagram must not define math_spec.');
    }
    if (!Array.isArray(rawGraph.parts) || rawGraph.parts.length === 0 || !Array.isArray(rawGraph.links)) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Invalid science diagram structure',
        'Science diagrams must declare a non-empty parts array and a links array.'
      );
    }
    const partIdSet = new Set<string>();
    for (const p of rawGraph.parts) {
      if (!isPlainRecord(p) || !validItem(p) || typeof p.id !== 'string' || !validGeometry(p.x, p.y, p.bbox)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Invalid diagram part entry',
          'Every science diagram part must be an object with a non-empty string id.'
        );
      }
      if (partIdSet.has(p.id)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Duplicate diagram part ID',
          `Duplicate part id "${p.id}" detected in science diagram.`
        );
      }
      partIdSet.add(p.id);
      expectedPartIds.push(p.id);
    }
    const linkIdSet = new Set<string>();
    for (const l of rawGraph.links) {
      if (
        !isPlainRecord(l) ||
        typeof l.id !== 'string' ||
        !validItem(l) ||
        typeof l.from_part_id !== 'string' ||
        typeof l.to_part_id !== 'string'
      ) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Invalid diagram link entry',
          'Every science diagram link must declare string id, from_part_id, and to_part_id.'
        );
      }
      if (linkIdSet.has(l.id)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Duplicate diagram link ID',
          `Duplicate link id "${l.id}" detected in science diagram.`
        );
      }
      if (!partIdSet.has(l.from_part_id) || !partIdSet.has(l.to_part_id)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Broken diagram link endpoint',
          `Link "${l.id}" references unknown part endpoint ("${l.from_part_id}" -> "${l.to_part_id}").`
        );
      }
      endpoints.set(l.id, [l.from_part_id, l.to_part_id]);
      linkIdSet.add(l.id);
      expectedLinkIds.push(l.id);
    }
  } else {
    if (rawGraph.diagram_type !== 'linear_cartesian') {
      return invalid('content_kind="math_graph" requires diagram_type="linear_cartesian".');
    }
    if (
      (rawGraph.parts !== undefined && (!Array.isArray(rawGraph.parts) || rawGraph.parts.length > 0)) ||
      (rawGraph.links !== undefined && (!Array.isArray(rawGraph.links) || rawGraph.links.length > 0))
    ) {
      return invalid('math_graph must store structure in math_spec and leave parts/links empty.');
    }
    if (!isPlainRecord(rawGraph.math_spec)) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Missing math_spec on math_graph',
        'Mathematical graphs must provide a valid math_spec object.'
      );
    }
    const spec = rawGraph.math_spec;
    if (
      !isPlainRecord(spec.axes) ||
      !isPlainRecord(spec.axes.x) ||
      !isPlainRecord(spec.axes.y) ||
      !Array.isArray(spec.points) ||
      spec.points.length === 0 ||
      !Array.isArray(spec.segments)
    ) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Incomplete math_spec axes or points',
        'math_spec must define x/y axes, at least one plotted point, and segments.'
      );
    }
    if (
      !validAxis(spec.axes.x) || !validAxis(spec.axes.y)
    ) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Invalid axis tick values',
        'Both x and y axes must provide at least two finite numeric tick_values.'
      );
    }
    const xDir = spec.axes.x.direction;
    const yDir = spec.axes.y.direction;
    if (
      spec.axes.x.label_key !== 'x_axis' ||
      spec.axes.y.label_key !== 'y_axis' ||
      (xDir !== 'left_to_right' && xDir !== 'right_to_left') ||
      (yDir !== 'bottom_to_top' && yDir !== 'top_to_bottom')
    ) {
      return invalid('Math axes must use canonical label_keys (x_axis/y_axis) and valid Cartesian directions.');
    }
    if (
      !isPlainRecord(spec.calibration) ||
      !isValidCalibrationAxis(spec.calibration.x, 'x') ||
      !isValidCalibrationAxis(spec.calibration.y, 'y')
    ) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Invalid math calibration',
        'math_spec.calibration must provide valid x and y anchors with finite non-zero math and image spans.'
      );
    }
    for (const axis of [spec.calibration.x, spec.calibration.y]) {
      if (!isPlainRecord(axis) || ![axis.anchor_1, axis.anchor_2].every(a =>
        isPlainRecord(a) && inside(a.image_x, a.image_y))) return invalid('Invalid calibration anchor.');
    }
    const calX = spec.calibration.x as { anchor_1: Record<string, number>; anchor_2: Record<string, number> };
    const calY = spec.calibration.y as { anchor_1: Record<string, number>; anchor_2: Record<string, number> };
    const xProd = (calX.anchor_2.image_x - calX.anchor_1.image_x) * (calX.anchor_2.math_value - calX.anchor_1.math_value);
    const yProd = (calY.anchor_2.image_y - calY.anchor_1.image_y) * (calY.anchor_2.math_value - calY.anchor_1.math_value);
    if (
      (xDir === 'left_to_right' && xProd <= 0) ||
      (xDir === 'right_to_left' && xProd >= 0) ||
      (yDir === 'bottom_to_top' && yProd >= 0) ||
      (yDir === 'top_to_bottom' && yProd <= 0)
    ) {
      return invalid('Calibration anchors contradict declared axis direction.');
    }
    const pointMap = new Map<string, { math_x: number; math_y: number }>();
    const coordinates = new Set<string>();
    const pointIdSet = new Set<string>();
    const pointIds: string[] = [];
    for (const pt of spec.points) {
      if (!isPlainRecord(pt) || typeof pt.id !== 'string' || !validItem(pt) ||
          pt.id === 'x_axis' || pt.id === 'y_axis' || !validGeometry(pt.image_x, pt.image_y, pt.bbox)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Invalid math point entry',
          'Every math point must be an object with a non-empty string id.'
        );
      }
      if (pointIdSet.has(pt.id)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Duplicate math point ID',
          `Duplicate point id "${pt.id}" detected in math_spec.points.`
        );
      }
      if (!isFiniteNumber(pt.math_x) || !isFiniteNumber(pt.math_y)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Invalid math point coordinates',
          `Point "${pt.id}" must define finite numeric math_x and math_y values.`
        );
      }
      const pair = JSON.stringify([pt.math_x, pt.math_y]);
      if (coordinates.has(pair) || pt.math_x < Number(spec.axes.x.min) ||
          pt.math_x > Number(spec.axes.x.max) || pt.math_y < Number(spec.axes.y.min) ||
          pt.math_y > Number(spec.axes.y.max)) {
        return invalid('Duplicate or out-of-range mathematical coordinates.');
      }
      coordinates.add(pair);
      pointMap.set(pt.id, { math_x: pt.math_x, math_y: pt.math_y });
      pointIdSet.add(pt.id);
      pointIds.push(pt.id);
    }
    const segmentIdSet = new Set<string>();
    for (const seg of spec.segments) {
      if (
        !isPlainRecord(seg) ||
        typeof seg.id !== 'string' ||
        !validItem(seg) ||
        typeof seg.from_point_id !== 'string' ||
        typeof seg.to_point_id !== 'string'
      ) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Invalid math segment entry',
          'Every math segment must declare string id, from_point_id, and to_point_id.'
        );
      }
      if (segmentIdSet.has(seg.id)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Duplicate math segment ID',
          `Duplicate segment id "${seg.id}" detected in math_spec.segments.`
        );
      }
      if (!pointIdSet.has(seg.from_point_id) || !pointIdSet.has(seg.to_point_id)) {
        return fail(
          'INVALID_JSON_STRUCTURE',
          'Broken math segment endpoint',
          `Segment "${seg.id}" references unknown point endpoint ("${seg.from_point_id}" -> "${seg.to_point_id}").`
        );
      }
      if (seg.from_point_id !== seg.to_point_id) {
        const p1 = pointMap.get(seg.from_point_id)!;
        const p2 = pointMap.get(seg.to_point_id)!;
        const dx = p2.math_x - p1.math_x;
        const dy = p2.math_y - p1.math_y;
        const eps = 1e-9;
        if (Math.abs(dx) > eps) {
          const slope = dy / dx;
          const expectedTrend = slope > eps ? 'increasing' : slope < -eps ? 'decreasing' : 'constant';
          if (seg.trend !== expectedTrend) {
            return invalid(
              `Segment "${seg.id}" trend "${String(seg.trend)}" contradicts points (expected "${expectedTrend}").`
            );
          }
        }
      }
      endpoints.set(seg.id, [seg.from_point_id, seg.to_point_id]);
      segmentIdSet.add(seg.id);
      expectedLinkIds.push(seg.id);
    }
    expectedPartIds = ['x_axis', 'y_axis', ...pointIds];
  }

  const expectedPartSet = new Set(expectedPartIds);
  const expectedLinkSet = new Set(expectedLinkIds);
  for (const pid of expectedPartIds) {
    if (!Object.hasOwn(rawPack.parts, pid)) {
      return fail(
        'MISSING_LOCALIZED_KEYS',
        'Missing localized text for part or axis',
        `Language pack "${String(rawPack.language)}" is missing required entry parts["${pid}"].`
      );
    }
  }
  for (const pid of Object.keys(rawPack.parts)) {
    if (!expectedPartSet.has(pid)) {
      return invalid(`Language pack "${String(rawPack.language)}" contains unknown entry parts["${pid}"].`);
    }
  }
  for (const lid of expectedLinkIds) {
    if (!Object.hasOwn(rawPack.links, lid)) {
      return fail(
        'MISSING_LOCALIZED_KEYS',
        'Missing localized text for link or segment',
        `Language pack "${String(rawPack.language)}" is missing required entry links["${lid}"].`
      );
    }
  }
  for (const lid of Object.keys(rawPack.links)) {
    if (!expectedLinkSet.has(lid)) {
      return invalid(`Language pack "${String(rawPack.language)}" contains unknown entry links["${lid}"].`);
    }
  }

  // Validate quiz items against QuizItem schema and graph IDs (AUDIT-05 / Phase 5)
  const validQuestionTypes = new Set(['direct', 'two_step', 'reverse', 'ordering']);
  const seenQuizIds = new Set<string>();
  for (const q of rawPack.quiz) {
    if (!isPlainRecord(q)) {
      return invalid('Every quiz entry must be a JSON object.');
    }
    if (typeof q.id !== 'string' || !/^[a-z0-9_]{1,64}$/.test(q.id)) {
      return invalid(`Invalid quiz item id "${String(q.id)}".`);
    }
    if (seenQuizIds.has(q.id)) {
      return invalid(`Duplicate quiz item id "${q.id}".`);
    }
    seenQuizIds.add(q.id);

    if (typeof q.question_type !== 'string' || !validQuestionTypes.has(q.question_type)) {
      return invalid(`Unsupported quiz question_type "${String(q.question_type)}" on "${q.id}".`);
    }
    if (!nonempty(q.prompt) || !nonempty(q.feedback_correct) || !nonempty(q.feedback_wrong)) {
      return invalid(`Quiz item "${q.id}" must provide non-empty prompt, feedback_correct, and feedback_wrong.`);
    }

    const hasRevisitLink = q.revisit_link_id !== null && q.revisit_link_id !== undefined;
    const hasRevisitPart = q.revisit_part_id !== null && q.revisit_part_id !== undefined;
    if (!hasRevisitLink && !hasRevisitPart) {
      return invalid(`Quiz item "${q.id}" must specify revisit_link_id or revisit_part_id.`);
    }
    if (
      hasRevisitLink &&
      (typeof q.revisit_link_id !== 'string' || !expectedLinkSet.has(q.revisit_link_id))
    ) {
      return invalid(
        `Quiz item "${q.id}" references unknown revisit_link_id "${String(q.revisit_link_id)}".`
      );
    }
    if (
      hasRevisitPart &&
      (typeof q.revisit_part_id !== 'string' || !expectedPartSet.has(q.revisit_part_id))
    ) {
      return invalid(
        `Quiz item "${q.id}" references unknown revisit_part_id "${String(q.revisit_part_id)}".`
      );
    }

    if (q.question_type === 'ordering') {
      if (!Array.isArray(q.expected_order) || q.expected_order.length < 2) {
        return invalid(`Ordering quiz item "${q.id}" requires at least 2 items in expected_order.`);
      }
      if (q.options !== undefined && (!Array.isArray(q.options) || q.options.length > 0)) {
        return invalid(`Ordering quiz item "${q.id}" must leave options empty.`);
      }
      if (q.correct_option_id !== undefined && q.correct_option_id !== null) {
        return invalid(`Ordering quiz item "${q.id}" must leave correct_option_id as null.`);
      }
      const seenOrderParts = new Set<string>();
      for (const pid of q.expected_order) {
        if (typeof pid !== 'string' || seenOrderParts.has(pid)) {
          return invalid(`Ordering quiz item "${q.id}" contains invalid or duplicate expected_order ID.`);
        }
        if (contentKind === 'math_graph' && (pid === 'x_axis' || pid === 'y_axis')) {
          return invalid(`Ordering quiz item "${q.id}" cannot order axis ID "${pid}".`);
        }
        if (!expectedPartSet.has(pid)) {
          return invalid(`Ordering quiz item "${q.id}" references unknown part/point "${pid}".`);
        }
        seenOrderParts.add(pid);
      }
    } else {
      if (
        q.expected_order !== undefined &&
        (!Array.isArray(q.expected_order) || q.expected_order.length > 0)
      ) {
        return invalid(`Non-ordering quiz item "${q.id}" must not populate expected_order.`);
      }
      if (!Array.isArray(q.options) || q.options.length < 2) {
        return invalid(`Quiz item "${q.id}" requires at least 2 options.`);
      }
      const optionIds = new Set<string>();
      for (const opt of q.options) {
        if (
          !isPlainRecord(opt) ||
          typeof opt.id !== 'string' ||
          opt.id.trim().length === 0 ||
          opt.id !== opt.id.trim() ||
          opt.id.length > 16 ||
          !nonempty(opt.text)
        ) {
          return invalid(`Quiz item "${q.id}" contains a malformed option entry.`);
        }
        if (optionIds.has(opt.id)) {
          return invalid(`Quiz item "${q.id}" contains duplicate option id "${opt.id}".`);
        }
        optionIds.add(opt.id);
      }
      if (typeof q.correct_option_id !== 'string' || !optionIds.has(q.correct_option_id)) {
        return invalid(`Quiz item "${q.id}" correct_option_id is missing from options.`);
      }
    }
  }

  const seenRouteIds = new Set<string>();
  const isCycle = rawGraph.guided_route.is_cycle === true;
  const routePartIds = rawGraph.guided_route.part_ids;
  for (let i = 0; i < routePartIds.length; i++) {
    const routeId = routePartIds[i];
    if (typeof routeId !== 'string' || !expectedPartIds.includes(routeId)) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Invalid guided_route reference',
        `guided_route references unknown part/point ID "${String(routeId)}".`
      );
    }
    const isClosingCycleRepeat =
      allowDevDrafts &&
      isCycle &&
      routePartIds.length > 1 &&
      i === routePartIds.length - 1 &&
      routeId === routePartIds[0];
    if (seenRouteIds.has(routeId) && !isClosingCycleRepeat) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Duplicate guided_route entry',
        `guided_route contains duplicate part/point ID "${routeId}".`
      );
    }
    seenRouteIds.add(routeId);
  }
  const links = rawGraph.guided_route.link_ids;
  if (!Array.isArray(links) || typeof rawGraph.guided_route.is_cycle !== 'boolean') {
    return invalid('Missing guided route links or cycle flag.');
  }
  // Accept the legacy explicit closing step in dev preview ONLY; strict student mode rejects it to match Python schema.
  const steps =
    allowDevDrafts && isCycle && routePartIds.length > 1 && routePartIds.at(-1) === routePartIds[0]
      ? routePartIds.slice(0, -1)
      : routePartIds;
  let path = steps;
  if (contentKind === 'math_graph') {
    path = steps.filter(id => id !== 'x_axis' && id !== 'y_axis');
    const start = steps.indexOf(path[0]);
    if (isCycle || path.length !== expectedPartIds.length - 2 ||
        path.some((id, i) => steps[start + i] !== id)) {
      return invalid('Math routes must visit all points consecutively without cycling.');
    }
  }
  if (links.length !== path.length - (isCycle ? 0 : 1) || links.some((id, i) => {
    const edge = endpoints.get(id);
    return !edge || edge[0] !== path[i] || edge[1] !== path[(i + 1) % path.length];
  })) {
    return invalid('Guided links must connect each consecutive pair in order.');
  }

  return { ok: true, contentKind };
}

function collectPendingReviewReasons(
  graph: DiagramGraph,
  pack: LanguagePack,
  graphApproved: boolean,
  packApproved: boolean,
  unresolvedFlags: boolean
): string[] {
  const reasons: string[] = [];
  if (graph.structure_review.status !== 'approved' || !graphApproved) {
    reasons.push(
      `Graph structure status is "${graph.structure_review.status}" (awaiting teacher structure sign-off).`
    );
  }
  if (unresolvedFlags) {
    reasons.push(
      'One or more parts, links, axes, or relationships still carry needs_attention / uncertainty review flags.'
    );
  }
  if (pack.review.status !== 'approved' || pack.review.is_dev_draft_only || !packApproved) {
    reasons.push(
      `Language pack (${pack.language.toUpperCase()}) status is "${pack.review.status}" with is_dev_draft_only=${String(pack.review.is_dev_draft_only)}.`
    );
  }
  return reasons;
}

export async function loadAndVerifyLessonPackage(
  rawGraph: unknown,
  rawPack: unknown,
  options: { allowDevDrafts: boolean }
): Promise<LessonLoadResult> {
  const shapeCheck = validateStructuralShape(rawGraph, rawPack, options.allowDevDrafts);
  if ('error' in shapeCheck) {
    return shapeCheck;
  }

  const graphRecord = rawGraph as Record<string, unknown>;
  const packRecord = rawPack as Record<string, unknown>;

  let computedGraphHash: string;
  let computedPackHash: string;
  try {
    computedGraphHash = await computeGraphHash(graphRecord);
    computedPackHash = await computeLanguagePackHash(packRecord);
  } catch (err) {
    return fail(
      'INVALID_JSON_STRUCTURE',
      'Canonical SHA-256 hashing failed',
      err instanceof Error ? err.message : 'Unable to compute canonical lesson digest.'
    );
  }

  const graph = rawGraph as DiagramGraph;
  const pack = rawPack as LanguagePack;

  const storedGraphHash = graph.structure_review?.content_hash;
  const storedPackHash = pack.review?.content_hash;
  const linkedGraphHash = pack.linked_graph_hash;

  if (computedGraphHash !== storedGraphHash) {
    return fail(
      'HASH_INTEGRITY_MISMATCH',
      'Graph SHA-256 integrity mismatch',
      `Graph "${graph.diagram_id}" content changed without re-hashing (stored ${String(storedGraphHash).slice(0, 12)}…, computed ${computedGraphHash.slice(0, 12)}…).`
    );
  }

  if (linkedGraphHash !== computedGraphHash) {
    return fail(
      'HASH_INTEGRITY_MISMATCH',
      'Stale language-pack graph link',
      `Language pack "${pack.diagram_id}.${pack.language}" points to an older graph hash (${String(linkedGraphHash).slice(0, 12)}… != ${computedGraphHash.slice(0, 12)}…).`
    );
  }

  if (computedPackHash !== storedPackHash) {
    return fail(
      'HASH_INTEGRITY_MISMATCH',
      'Language-pack SHA-256 integrity mismatch',
      `Language pack "${pack.diagram_id}.${pack.language}" text was modified after hashing (stored ${String(storedPackHash).slice(0, 12)}…, computed ${computedPackHash.slice(0, 12)}…).`
    );
  }

  const unresolvedFlags = hasUnresolvedReviewFlags(graphRecord);
  const graphApproved = await verifyGraphApproval(graphRecord);
  const isApprovedForStudents = await verifyLanguagePackApproval(packRecord, graphRecord);

  const pendingReviewReasons = isApprovedForStudents
    ? []
    : collectPendingReviewReasons(
        graph,
        pack,
        graphApproved,
        isApprovedForStudents,
        unresolvedFlags
      );

  if (!isApprovedForStudents && !options.allowDevDrafts) {
    return fail(
      'UNAPPROVED_FOR_STUDENTS',
      'Blocked in Strict Student Mode (Teacher Approval Pending)',
      pendingReviewReasons.join(' ')
    );
  }

  const normalizedLang: LanguageCode = pack.language === 'ta' ? 'ta' : 'en';

  return {
    ok: true,
    lesson: {
      diagramId: graph.diagram_id,
      contentKind: shapeCheck.contentKind,
      language: normalizedLang,
      graph,
      pack,
      integrity: {
        computedGraphHash,
        computedPackHash,
        hashesValid: true,
        hasUnresolvedFlags: unresolvedFlags,
        isApprovedForStudents,
        pendingReviewReasons,
      },
    },
  };
}
