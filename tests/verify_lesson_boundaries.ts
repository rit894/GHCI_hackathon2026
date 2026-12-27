import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeGraphHash, computeLanguagePackHash } from '../shared/canonicalHash.ts';
import { loadAndVerifyLessonPackage } from '../src/lib/lessonLoader.ts';

const failures: string[] = [];
for (const id of ['reflex_arc', 'human_blood_circulation', 'position_time_graph']) {
  const read = (suffix: string) => JSON.parse(readFileSync('lessons/reference/' + id + '.' + suffix + '.json', 'utf8'));
  const original = read('graph');
  const math = id === 'position_time_graph';
  const cases = ['missing image', 'missing source', 'bad summary', 'bad box', 'partial coordinate',
    'outside image', 'swapped steps', 'missing links', 'bad flag', 'bad cycle', 'invalid ID',
    ...(math ? ['axis range', 'repeated tick', 'invalid anchor', 'split points', 'outside axes', 'duplicate coordinates'] : [])];
  for (const name of cases) {
    const graph = structuredClone(original);
    const pack = read('en');
    const item = math ? graph.math_spec.points[0] : graph.parts[0];
    const route = graph.guided_route;
    switch (name) {
      case 'missing image': delete graph.image; break;
      case 'missing source': delete graph.source; break;
      case 'bad summary': pack.overview.summary = {}; break;
      case 'bad box': item.bbox = [0.8, 0, 0.3, 1]; break;
      case 'partial coordinate': item[math ? 'image_x' : 'x'] = null; break;
      case 'outside image': item[math ? 'image_x' : 'x'] = 1.01; break;
      case 'swapped steps': route.link_ids.reverse(); break;
      case 'missing links': delete route.link_ids; break;
      case 'bad flag': item.needs_attention = 'true'; break;
      case 'bad cycle': route.is_cycle = !route.is_cycle; break;
      case 'invalid ID': item.id = 'bad id'; break;
      case 'axis range': graph.math_spec.axes.x.max = 0; break;
      case 'repeated tick': graph.math_spec.axes.y.tick_values[1] = 0; break;
      case 'invalid anchor': graph.math_spec.calibration.x.anchor_1.image_x = -1; break;
      case 'outside axes': item.math_x = -1; break;
      case 'duplicate coordinates': item.math_x = 1; item.math_y = 20; break;
      case 'split points': route.part_ids.splice(4, 0, route.part_ids.shift()); break;
    }
    graph.structure_review.content_hash = await computeGraphHash(graph);
    pack.linked_graph_hash = graph.structure_review.content_hash;
    pack.review.content_hash = await computeLanguagePackHash(pack);
    const result = await loadAndVerifyLessonPackage(graph, pack, {allowDevDrafts: true});
    if (result.ok || result.error.code !== 'INVALID_JSON_STRUCTURE') failures.push(id + ' ' + name);
  }
}
assert.deepEqual(failures, []);
