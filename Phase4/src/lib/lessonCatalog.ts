import circulationEn from '../../lessons/reference/human_blood_circulation.en.json';
import circulationGraph from '../../lessons/reference/human_blood_circulation.graph.json';
import circulationTa from '../../lessons/reference/human_blood_circulation.ta.json';
import mathEn from '../../lessons/reference/position_time_graph.en.json';
import mathGraph from '../../lessons/reference/position_time_graph.graph.json';
import mathTa from '../../lessons/reference/position_time_graph.ta.json';
import reflexEn from '../../lessons/reference/reflex_arc.en.json';
import reflexGraph from '../../lessons/reference/reflex_arc.graph.json';
import reflexTa from '../../lessons/reference/reflex_arc.ta.json';

import type {
  DiagramGraph,
  DiagramLink,
  LanguageCode,
  LanguagePack,
  LoadedLessonPackage,
  MathPoint,
  MathSegment,
} from '../types/lesson.ts';
import { loadAndVerifyLessonPackage } from './lessonLoader.ts';

export type BuiltInModuleId =
  | 'reflex_arc'
  | 'human_blood_circulation'
  | 'position_time_graph';

interface RawModuleEntry {
  id: BuiltInModuleId;
  graph: unknown;
  packs: Record<LanguageCode, unknown>;
}

export const BUILT_IN_MODULES: readonly RawModuleEntry[] = [
  {
    id: 'reflex_arc',
    graph: reflexGraph,
    packs: { ta: reflexTa, en: reflexEn },
  },
  {
    id: 'human_blood_circulation',
    graph: circulationGraph,
    packs: { ta: circulationTa, en: circulationEn },
  },
  {
    id: 'position_time_graph',
    graph: mathGraph,
    packs: { ta: mathTa, en: mathEn },
  },
] as const;

export async function loadBuiltInCatalog(
  language: LanguageCode,
  options: { allowDevDrafts: boolean }
) {
  const results = await Promise.all(
    BUILT_IN_MODULES.map(async (entry) => ({
      id: entry.id,
      result: entry.graph === null || entry.packs[language] === null
        ? {
            ok: false as const,
            error: {
              code: 'UNAPPROVED_FOR_STUDENTS' as const,
              title: language === 'ta' ? 'ஒப்புதல் நிலுவையில் உள்ளது' : 'Approval pending',
              detail: language === 'ta' ? 'இந்தப் பாடம் இன்னும் கிடைக்கவில்லை.' : 'This lesson is unavailable.',
            },
          }
        : await loadAndVerifyLessonPackage(
            entry.graph,
            entry.packs[language],
            options
          ),
    }))
  );
  return results;
}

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
