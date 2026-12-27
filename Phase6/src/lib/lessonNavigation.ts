import type {
  DiagramGraph,
  DiagramLink,
  LanguagePack,
  LoadedLessonPackage,
  MathPoint,
  MathSegment,
} from '../types/lesson.ts';

export function getScienceConnections(graph: DiagramGraph, partId: string): {
  outgoing: DiagramLink[];
  incoming: DiagramLink[];
} {
  const outgoing = graph.links
    .filter((l) => l.from_part_id === partId)
    .sort((a, b) => a.sequence_hint - b.sequence_hint);
  const incoming = graph.links
    .filter((l) => l.to_part_id === partId)
    .sort((a, b) => a.sequence_hint - b.sequence_hint);
  return { outgoing, incoming };
}

export function getMathPointConnections(
  graph: DiagramGraph,
  pointId: string
): {
  point: MathPoint | null;
  outgoing: MathSegment[];
  incoming: MathSegment[];
} {
  const spec = graph.math_spec;
  if (!spec) {
    return { point: null, outgoing: [], incoming: [] };
  }
  const point = spec.points.find((pt) => pt.id === pointId) ?? null;
  const outgoing = spec.segments.filter((s) => s.from_point_id === pointId);
  const incoming = spec.segments.filter((s) => s.to_point_id === pointId);
  return { point, outgoing, incoming };
}

export function resolveSpatialDescription(
  lesson: LoadedLessonPackage,
  itemId: string
): string | null {
  const localized = lesson.pack.parts[itemId]?.spatial_description;
  if (typeof localized === 'string' && localized.trim()) {
    return localized.trim();
  }
  if (lesson.contentKind === 'science_diagram' && lesson.language === 'en') {
    const graphPart = lesson.graph.parts.find((p) => p.id === itemId);
    if (
      graphPart &&
      typeof graphPart.spatial_description === 'string' &&
      graphPart.spatial_description.trim()
    ) {
      return graphPart.spatial_description.trim();
    }
  }
  return null;
}

export function getAllNavigableIds(graph: DiagramGraph, pack: LanguagePack): string[] {
  if (graph.content_kind === 'math_graph' && graph.math_spec) {
    return ['x_axis', 'y_axis', ...graph.math_spec.points.map((p) => p.id)].filter(
      (id) => id in pack.parts
    );
  }
  return graph.parts.map((p) => p.id).filter((id) => id in pack.parts);
}

export function getNormalizedGuidedRouteIds(graph: DiagramGraph): string[] {
  const { part_ids: steps, is_cycle: isCycle } = graph.guided_route;
  return isCycle && steps.length > 1 && steps.at(-1) === steps[0]
    ? steps.slice(0, -1)
    : steps;
}

export function getOrderedMathPointIds(graph: DiagramGraph): string[] {
  if (graph.content_kind !== 'math_graph' || !graph.math_spec) {
    return [];
  }
  const pointSet = new Set(graph.math_spec.points.map((p) => p.id));
  const routedPoints = getNormalizedGuidedRouteIds(graph).filter((id) =>
    pointSet.has(id)
  );
  return routedPoints.length === pointSet.size
    ? routedPoints
    : graph.math_spec.points.map((p) => p.id);
}

export interface GuidedStepConnectionInfo {
  linkId: string;
  fromId: string;
  toId: string;
  label: string;
  explanation: string;
  isCycleWrap: boolean;
}

export function getGuidedOutgoingStepConnection(
  lesson: LoadedLessonPackage,
  routeIndex: number
): GuidedStepConnectionInfo | null {
  const routeIds = getNormalizedGuidedRouteIds(lesson.graph);
  if (routeIndex < 0 || routeIndex >= routeIds.length) return null;

  const isLast = routeIndex === routeIds.length - 1;
  if (isLast && !lesson.graph.guided_route.is_cycle) return null;

  const fromId = routeIds[routeIndex];
  const toId = routeIds[(routeIndex + 1) % routeIds.length];

  if (lesson.contentKind === 'science_diagram') {
    const linkId = lesson.graph.guided_route.link_ids[routeIndex];
    const link =
      lesson.graph.links.find((l) => l.id === linkId) ??
      lesson.graph.links.find((l) => l.from_part_id === fromId && l.to_part_id === toId);
    if (!link) return null;
    const text = lesson.pack.links[link.id];
    return {
      linkId: link.id,
      fromId,
      toId,
      label: text?.label ?? link.id,
      explanation: text?.explanation ?? '',
      isCycleWrap: isLast && lesson.graph.guided_route.is_cycle,
    };
  }

  const spec = lesson.graph.math_spec;
  if (!spec) return null;
  const seg = spec.segments.find(
    (s) => s.from_point_id === fromId && s.to_point_id === toId
  );
  if (!seg) return null;
  const text = lesson.pack.links[seg.id];
  return {
    linkId: seg.id,
    fromId,
    toId,
    label: text?.label ?? seg.id,
    explanation: text?.explanation ?? '',
    isCycleWrap: false,
  };
}
