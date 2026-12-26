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
  rawPack: unknown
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
  if (Array.isArray(rawPack.quiz)) {
    for (const q of rawPack.quiz) {
      if (isPlainRecord(q)) {
        audioCandidates.push(q.audio_file);
      }
    }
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

  // Verify graph IDs match localized pack keys
  let expectedPartIds: string[] = [];
  let expectedLinkIds: string[] = [];

  if (contentKind === 'science_diagram') {
    if (!Array.isArray(rawGraph.parts) || rawGraph.parts.length === 0 || !Array.isArray(rawGraph.links)) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Invalid science diagram structure',
        'Science diagrams must declare a non-empty parts array and a links array.'
      );
    }
    expectedPartIds = rawGraph.parts
      .map((p) => (isPlainRecord(p) && typeof p.id === 'string' ? p.id : ''))
      .filter(Boolean);
    expectedLinkIds = rawGraph.links
      .map((l) => (isPlainRecord(l) && typeof l.id === 'string' ? l.id : ''))
      .filter(Boolean);
  } else {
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
    const pointIds = spec.points
      .map((pt) => (isPlainRecord(pt) && typeof pt.id === 'string' ? pt.id : ''))
      .filter(Boolean);
    expectedPartIds = ['x_axis', 'y_axis', ...pointIds];
    expectedLinkIds = spec.segments
      .map((seg) => (isPlainRecord(seg) && typeof seg.id === 'string' ? seg.id : ''))
      .filter(Boolean);
  }

  for (const pid of expectedPartIds) {
    if (!(pid in rawPack.parts)) {
      return fail(
        'MISSING_LOCALIZED_KEYS',
        'Missing localized text for part or axis',
        `Language pack "${String(rawPack.language)}" is missing required entry parts["${pid}"].`
      );
    }
  }
  for (const lid of expectedLinkIds) {
    if (!(lid in rawPack.links)) {
      return fail(
        'MISSING_LOCALIZED_KEYS',
        'Missing localized text for link or segment',
        `Language pack "${String(rawPack.language)}" is missing required entry links["${lid}"].`
      );
    }
  }

  for (const routeId of rawGraph.guided_route.part_ids) {
    if (typeof routeId !== 'string' || !expectedPartIds.includes(routeId)) {
      return fail(
        'INVALID_JSON_STRUCTURE',
        'Invalid guided_route reference',
        `guided_route references unknown part/point ID "${String(routeId)}".`
      );
    }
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
  const shapeCheck = validateStructuralShape(rawGraph, rawPack);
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
