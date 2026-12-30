import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeGraphHash, computeLanguagePackHash } from '../shared/canonicalHash.ts';
import { loadAndVerifyLessonPackage } from '../src/lib/lessonLoader.ts';

const failures: string[] = [];
for (const id of ['reflex_arc', 'human_blood_circulation', 'position_time_graph']) {
  const read = (suffix: string) => JSON.parse(readFileSync('tests/fixtures/draft_reference/' + id + '.' + suffix + '.json', 'utf8'));
  const original = read('graph');
  const math = id === 'position_time_graph';
  const cases = ['missing image', 'missing source', 'bad summary', 'bad box', 'partial coordinate',
    'outside image', 'swapped steps', 'missing links', 'bad flag', 'bad cycle', 'invalid ID',
    'unapproved dev flag false', 'extra pack part', 'extra pack link', 'wrong diagram_type',
    'quiz not array', 'duplicate quiz id', 'missing revisit targets', 'bad revisit link',
    'bad revisit part', 'bad mcq correct_option_id', 'padded option id',
    'mcq with expected_order', 'ordering with options', 'ordering with correct_option_id',
    'ordering with duplicate step',
    ...(math
      ? ['axis range', 'repeated tick', 'invalid anchor', 'split points', 'outside axes', 'duplicate coordinates',
         'math parts non-empty', 'bad axis label_key', 'reversed calibration direction', 'segment trend mismatch',
         'axis in ordering quiz']
      : ['science math_spec present'])];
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
      case 'unapproved dev flag false': pack.review.is_dev_draft_only = false; break;
      case 'extra pack part': pack.parts.ghost_part = { label: 'x', explanation: 'y', english_term: 'x' }; break;
      case 'extra pack link': pack.links.ghost_link = { label: 'x', explanation: 'y' }; break;
      case 'wrong diagram_type': graph.diagram_type = math ? 'loop' : 'linear_cartesian'; break;
      case 'quiz not array': pack.quiz = null; break;
      case 'duplicate quiz id': pack.quiz[1].id = pack.quiz[0].id; break;
      case 'missing revisit targets':
        pack.quiz[0].revisit_link_id = null;
        pack.quiz[0].revisit_part_id = null;
        break;
      case 'bad revisit link': pack.quiz[0].revisit_link_id = 'unknown_link'; break;
      case 'bad revisit part': pack.quiz[0].revisit_part_id = 'unknown_part'; break;
      case 'bad mcq correct_option_id': pack.quiz[0].correct_option_id = 'z'; break;
      case 'padded option id': pack.quiz[0].options[0].id = ' ' + pack.quiz[0].options[0].id + ' '; break;
      case 'mcq with expected_order': pack.quiz[0].expected_order = [math ? 'p0' : graph.parts[0].id]; break;
      case 'ordering with options': {
        const ord = pack.quiz.find((q: any) => q.question_type === 'ordering');
        ord.options = [{ id: 'a', text: 'extra' }];
        break;
      }
      case 'ordering with correct_option_id': {
        const ord = pack.quiz.find((q: any) => q.question_type === 'ordering');
        ord.correct_option_id = 'a';
        break;
      }
      case 'ordering with duplicate step': {
        const ord = pack.quiz.find((q: any) => q.question_type === 'ordering');
        ord.expected_order[1] = ord.expected_order[0];
        break;
      }
      case 'axis in ordering quiz': {
        const ord = pack.quiz.find((q: any) => q.question_type === 'ordering');
        ord.expected_order[0] = 'x_axis';
        break;
      }
      case 'science math_spec present': graph.math_spec = {}; break;
      case 'axis range': graph.math_spec.axes.x.max = 0; break;
      case 'repeated tick': graph.math_spec.axes.y.tick_values[1] = 0; break;
      case 'invalid anchor': graph.math_spec.calibration.x.anchor_1.image_x = -1; break;
      case 'outside axes': item.math_x = -1; break;
      case 'duplicate coordinates': item.math_x = 1; item.math_y = 20; break;
      case 'split points': route.part_ids.splice(4, 0, route.part_ids.shift()); break;
      case 'math parts non-empty': graph.parts = [{ id: 'p0', x: 0.2, y: 0.2 }]; break;
      case 'bad axis label_key': graph.math_spec.axes.x.label_key = 'time'; break;
      case 'reversed calibration direction': graph.math_spec.axes.x.direction = 'right_to_left'; break;
      case 'segment trend mismatch': graph.math_spec.segments[0].trend = 'decreasing'; break;
    }
    graph.structure_review.content_hash = await computeGraphHash(graph);
    pack.linked_graph_hash = graph.structure_review.content_hash;
    pack.review.content_hash = await computeLanguagePackHash(pack);
    const result = await loadAndVerifyLessonPackage(graph, pack, {allowDevDrafts: true});
    if (result.ok || result.error.code !== 'INVALID_JSON_STRUCTURE') failures.push(id + ' ' + name);
  }
}
assert.deepEqual(failures, []);
