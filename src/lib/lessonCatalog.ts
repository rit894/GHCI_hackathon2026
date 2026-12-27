import circulationEn from '../../lessons/reference/human_blood_circulation.en.json';
import circulationGraph from '../../lessons/reference/human_blood_circulation.graph.json';
import circulationTa from '../../lessons/reference/human_blood_circulation.ta.json';
import mathEn from '../../lessons/reference/position_time_graph.en.json';
import mathGraph from '../../lessons/reference/position_time_graph.graph.json';
import mathTa from '../../lessons/reference/position_time_graph.ta.json';
import reflexEn from '../../lessons/reference/reflex_arc.en.json';
import reflexGraph from '../../lessons/reference/reflex_arc.graph.json';
import reflexTa from '../../lessons/reference/reflex_arc.ta.json';

import type { LanguageCode } from '../types/lesson.ts';
import { loadAndVerifyLessonPackage } from './lessonLoader.ts';

export {
  type GuidedStepConnectionInfo,
  getAllNavigableIds,
  getGuidedOutgoingStepConnection,
  getMathPointConnections,
  getNormalizedGuidedRouteIds,
  getOrderedMathPointIds,
  getScienceConnections,
  resolveSpatialDescription,
} from './lessonNavigation.ts';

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
      result:
        entry.graph === null || entry.packs[language] === null
          ? {
              ok: false as const,
              error: {
                code: 'UNAPPROVED_FOR_STUDENTS' as const,
                title:
                  language === 'ta'
                    ? 'ஒப்புதல் நிலுவையில் உள்ளது'
                    : 'Approval pending',
                detail:
                  language === 'ta'
                    ? 'இந்தப் பாடம் இன்னும் கிடைக்கவில்லை.'
                    : 'This lesson is unavailable.',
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
