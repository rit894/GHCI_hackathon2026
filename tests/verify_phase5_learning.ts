import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI_STRINGS } from '../src/i18n/uiStrings.ts';
import {
  computeContainedImageViewport,
  scaleImagePoint,
} from '../src/lib/coordinateScaling.ts';
import {
  getAllNavigableIds,
  getGuidedOutgoingStepConnection,
  getNormalizedGuidedRouteIds,
  getOrderedMathPointIds,
} from '../src/lib/lessonNavigation.ts';
import { loadAndVerifyLessonPackage } from '../src/lib/lessonLoader.ts';
import {
  addOrderingStep,
  buildVerifiedMathPointNarration,
  buildWhereAmISummary,
  createInitialOrderingPool,
  evaluateQuizSubmission,
  moveOrderingStep,
  removeOrderingStep,
  resolveQuizRevisionTarget,
} from '../src/lib/quizEngine.ts';
import type { LanguageCode, LoadedLessonPackage } from '../src/types/lesson.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const refDir = path.resolve(__dirname, '..', 'lessons', 'reference');

const moduleIds = ['reflex_arc', 'human_blood_circulation', 'position_time_graph'] as const;
const languages: readonly LanguageCode[] = ['ta', 'en'];

const loaded = new Map<string, LoadedLessonPackage>();
for (const id of moduleIds) {
  const graph = JSON.parse(fs.readFileSync(path.join(refDir, `${id}.graph.json`), 'utf-8'));
  for (const lang of languages) {
    const pack = JSON.parse(fs.readFileSync(path.join(refDir, `${id}.${lang}.json`), 'utf-8'));
    const res = await loadAndVerifyLessonPackage(graph, pack, { allowDevDrafts: true });
    assert.equal(res.ok, true, `${id}.${lang} must load cleanly`);
    if (res.ok) loaded.set(`${id}.${lang}`, res.lesson);
  }
}

let groups = 0;

// 1. Guided route, off-route branch detection (reflex_arc), cycle wrap (blood circulation), & ordered points (math)
{
  const reflexTa = loaded.get('reflex_arc.ta')!;
  const reflexRoute = getNormalizedGuidedRouteIds(reflexTa.graph);
  assert.equal(reflexRoute.length, 7);
  assert.equal(reflexRoute.includes('message_to_brain'), false, 'message_to_brain is an off-route branch');
  const step0Conn = getGuidedOutgoingStepConnection(reflexTa, 0);
  assert.ok(step0Conn && step0Conn.linkId === 'l1' && !step0Conn.isCycleWrap);
  assert.equal(getGuidedOutgoingStepConnection(reflexTa, 6), null, 'Non-cyclic terminal step has no guided wrap');

  const circTa = loaded.get('human_blood_circulation.ta')!;
  const circRoute = getNormalizedGuidedRouteIds(circTa.graph);
  assert.equal(circRoute.length, 10);
  const lastCycleConn = getGuidedOutgoingStepConnection(circTa, 9);
  assert.ok(lastCycleConn, 'Cyclic route last step must connect back to start');
  assert.equal(lastCycleConn!.isCycleWrap, true);
  assert.equal(lastCycleConn!.toId, circRoute[0]);

  const mathTa = loaded.get('position_time_graph.ta')!;
  const orderedPts = getOrderedMathPointIds(mathTa.graph);
  assert.deepEqual(orderedPts, ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  groups++;
}

// 2. Spoken mathematical coordinates & next-point trend narration + resize invariance
{
  const mathEn = loaded.get('position_time_graph.en')!;
  const mathTa = loaded.get('position_time_graph.ta')!;

  const p3En = buildVerifiedMathPointNarration(mathEn, 'p3', UI_STRINGS.en);
  assert.ok(p3En && p3En.includes('3 s') && p3En.includes('60 m') && p3En.includes('80 m'));

  const p3Ta = buildVerifiedMathPointNarration(mathTa, 'p3', UI_STRINGS.ta);
  assert.ok(p3Ta && p3Ta.includes('3 s') && p3Ta.includes('60 m') && p3Ta.includes('80 m'));

  const p6En = buildVerifiedMathPointNarration(mathEn, 'p6', UI_STRINGS.en);
  assert.ok(p6En && p6En.includes('6 s') && p6En.includes('120 m') && p6En.includes('final'));
  assert.equal(buildVerifiedMathPointNarration(mathEn, 'x_axis', UI_STRINGS.en), null);

  // Resize viewport drastically and verify narration and mathematical coordinates stay 100% invariant
  const pt3 = mathEn.graph.math_spec!.points.find((p) => p.id === 'p3')!;
  const vpPhone = computeContainedImageViewport(280, 480, 346, 340);
  const vpDesktop = computeContainedImageViewport(1440, 900, 346, 340);
  const sPhone = scaleImagePoint(pt3.image_x, pt3.image_y, 'normalized', 346, 340, vpPhone);
  const sDesktop = scaleImagePoint(pt3.image_x, pt3.image_y, 'normalized', 346, 340, vpDesktop);
  assert.ok(sPhone && sDesktop && sDesktop.renderedX !== sPhone.renderedX);
  assert.equal(pt3.math_x, 3);
  assert.equal(pt3.math_y, 60);
  assert.equal(buildVerifiedMathPointNarration(mathEn, 'p3', UI_STRINGS.en), p3En);
  groups++;
}

// 3. Where am I? P0 connections/axis/point context + P1 on-demand spatial description & v1.0 fallback
{
  const circEn = loaded.get('human_blood_circulation.en')!;
  const circRoute = getNormalizedGuidedRouteIds(circEn.graph);
  const withoutSpatial = buildWhereAmISummary(
    circEn,
    'heart_left_side',
    'pulmonary_vein',
    circRoute,
    false,
    UI_STRINGS.en
  );
  assert.ok(withoutSpatial.contextBody.includes('Pulmonary vein'));
  assert.ok(withoutSpatial.contextBody.includes('Aorta'));
  assert.ok(withoutSpatial.spatialDescription && withoutSpatial.spatialDescription.length > 0);
  assert.equal(
    withoutSpatial.spokenAnnouncement.includes(withoutSpatial.spatialDescription!),
    false,
    'Spatial description must remain strictly on-demand until requested'
  );

  const withSpatial = buildWhereAmISummary(
    circEn,
    'heart_left_side',
    'pulmonary_vein',
    circRoute,
    true,
    UI_STRINGS.en
  );
  assert.equal(
    withSpatial.spokenAnnouncement.includes(withSpatial.spatialDescription!),
    true,
    'Spatial description must be spoken when requested on-demand'
  );

  // v1.0 reflex_arc has no spatial_description -> honest fallback, zero fabricated layout text
  const reflexEn = loaded.get('reflex_arc.en')!;
  const reflexRoute = getNormalizedGuidedRouteIds(reflexEn.graph);
  const branchSummary = buildWhereAmISummary(
    reflexEn,
    'message_to_brain',
    'spinal_cord',
    reflexRoute,
    true,
    UI_STRINGS.en
  );
  assert.equal(branchSummary.spatialDescription, null);
  assert.ok(branchSummary.routePositionText.includes(UI_STRINGS.en.offRouteBadge));
  assert.ok(branchSummary.spokenAnnouncement.includes(UI_STRINGS.en.noSpatialFallbackText));

  // Math axis & point Where am I? context
  const mathTa = loaded.get('position_time_graph.ta')!;
  const mathRoute = getNormalizedGuidedRouteIds(mathTa.graph);
  const xAxisSummary = buildWhereAmISummary(
    mathTa,
    'x_axis',
    null,
    mathRoute,
    true,
    UI_STRINGS.ta
  );
  assert.ok(xAxisSummary.contextBody.includes('0') && xAxisSummary.contextBody.includes('6'));
  assert.ok(xAxisSummary.spatialDescription && xAxisSummary.spokenAnnouncement.includes(xAxisSummary.spatialDescription));
  groups++;
}

// 4. Tamil mode English scientific/mathematical term bridge coverage across all 3 modules
{
  for (const id of moduleIds) {
    const lesson = loaded.get(`${id}.ta`)!;
    const navIds = getAllNavigableIds(lesson.graph, lesson.pack);
    assert.ok(navIds.length > 0);
    for (const itemId of navIds) {
      const term = lesson.pack.parts[itemId]?.english_term;
      assert.equal(typeof term, 'string', `${id}.ta part ${itemId} must provide english_term`);
      assert.ok(term.trim().length > 0, `${id}.ta part ${itemId} english_term must be non-empty`);
    }
  }
  groups++;
}

// 5. All 24 quiz questions across 3 modules × 2 languages: MCQ grading, deterministic non-drag ordering, & revision targets
{
  let totalQuestions = 0;
  for (const [key, lesson] of loaded.entries()) {
    for (const q of lesson.pack.quiz) {
      totalQuestions++;

      // Every question MUST resolve a valid navigable revision target in pack.parts
      const revTarget = resolveQuizRevisionTarget(lesson, q);
      assert.ok(revTarget, `${key}:${q.id} must resolve a targeted revision destination`);
      assert.ok(
        revTarget!.targetItemId in lesson.pack.parts,
        `${key}:${q.id} targetItemId "${revTarget!.targetItemId}" must exist in pack.parts`
      );

      if (q.question_type === 'ordering') {
        const pool1 = createInitialOrderingPool(q.expected_order, `${lesson.diagramId}:${q.id}`);
        const pool2 = createInitialOrderingPool(q.expected_order, `${lesson.diagramId}:${q.id}`);
        assert.deepEqual(pool1, pool2, 'Ordering scramble must be deterministic');
        assert.notDeepEqual(pool1, q.expected_order, 'Ordering pool must never start pre-solved');
        assert.deepEqual([...pool1].sort(), [...q.expected_order].sort());

        // Incomplete ordering submission is invalid
        const incomplete = evaluateQuizSubmission(q, {
          kind: 'ordering',
          selectedOrder: [q.expected_order[0]],
        });
        assert.equal(incomplete.isValidSubmission, false);

        // Assemble correct sequence using tap-to-add
        let curPool = pool1;
        let curSeq: string[] = [];
        for (const expectedId of q.expected_order) {
          const next = addOrderingStep(curPool, curSeq, expectedId);
          curPool = next.availablePool;
          curSeq = next.selectedOrder;
        }
        assert.equal(curPool.length, 0);
        assert.deepEqual(curSeq, q.expected_order);

        const okRes = evaluateQuizSubmission(q, { kind: 'ordering', selectedOrder: curSeq });
        assert.equal(okRes.isValidSubmission, true);
        assert.equal(okRes.isCorrect, true);
        assert.equal(okRes.feedbackText, q.feedback_correct);
        assert.equal(okRes.firstMismatchPosition, null);

        // Swap positions 1 and 2 via moveOrderingStep -> wrong at position 2 (1-based)
        const swapped = moveOrderingStep(curSeq, 1, 1);
        const wrongRes = evaluateQuizSubmission(q, { kind: 'ordering', selectedOrder: swapped });
        assert.equal(wrongRes.isValidSubmission, true);
        assert.equal(wrongRes.isCorrect, false);
        assert.equal(wrongRes.feedbackText, q.feedback_wrong);
        assert.equal(wrongRes.firstMismatchPosition, 2);

        // Move back and remove/re-add test
        const restored = moveOrderingStep(swapped, 2, -1);
        assert.deepEqual(restored, q.expected_order);
        const removed = removeOrderingStep([], restored, 0);
        assert.deepEqual(removed.availablePool, [q.expected_order[0]]);
        assert.equal(removed.selectedOrder.length, q.expected_order.length - 1);
      } else {
        // Empty MCQ submission is invalid
        const emptyRes = evaluateQuizSubmission(q, { kind: 'mcq', selectedOptionId: null });
        assert.equal(emptyRes.isValidSubmission, false);

        // Correct option passes
        const okRes = evaluateQuizSubmission(q, {
          kind: 'mcq',
          selectedOptionId: q.correct_option_id,
        });
        assert.equal(okRes.isValidSubmission, true);
        assert.equal(okRes.isCorrect, true);
        assert.equal(okRes.feedbackText, q.feedback_correct);

        // Wrong options fail with feedback_wrong
        for (const opt of q.options) {
          if (opt.id !== q.correct_option_id) {
            const wrongRes = evaluateQuizSubmission(q, {
              kind: 'mcq',
              selectedOptionId: opt.id,
            });
            assert.equal(wrongRes.isValidSubmission, true);
            assert.equal(wrongRes.isCorrect, false);
            assert.equal(wrongRes.feedbackText, q.feedback_wrong);
          }
        }
      }
    }
  }
  assert.equal(totalQuestions, 24, 'Expected 24 quiz questions across 3 modules × 2 languages');
  groups++;
}

// 6. Link-only and part/axis-only revision target resolution (compat with Phase 3 generated packs)
{
  const reflexEn = loaded.get('reflex_arc.en')!;
  const linkOnlyScience = resolveQuizRevisionTarget(reflexEn, {
    ...reflexEn.pack.quiz[1],
    revisit_link_id: 'l4',
    revisit_part_id: null,
  });
  assert.ok(linkOnlyScience);
  assert.equal(linkOnlyScience!.targetItemId, 'spinal_cord');
  assert.equal(linkOnlyScience!.targetLinkId, 'l4');

  const mathEn = loaded.get('position_time_graph.en')!;
  const linkOnlyMath = resolveQuizRevisionTarget(mathEn, {
    ...mathEn.pack.quiz[0],
    revisit_link_id: 's3',
    revisit_part_id: null,
  });
  assert.ok(linkOnlyMath);
  assert.equal(linkOnlyMath!.targetItemId, 'p2');
  assert.equal(linkOnlyMath!.targetLinkId, 's3');
  assert.equal(linkOnlyMath!.segmentTrend, 'increasing');

  const axisOnlyMath = resolveQuizRevisionTarget(mathEn, {
    ...mathEn.pack.quiz[0],
    revisit_link_id: null,
    revisit_part_id: 'x_axis',
  });
  assert.ok(axisOnlyMath);
  assert.equal(axisOnlyMath!.targetItemId, 'x_axis');
  assert.equal(axisOnlyMath!.targetLinkId, null);
  groups++;
}

// 7. Regression tests: non-hardcoded terminal trend, malformed quiz submissions, & bilingual quiz ID parity
{
  const mathEn = loaded.get('position_time_graph.en')!;
  const p6En = buildVerifiedMathPointNarration(mathEn, 'p6', UI_STRINGS.en);
  assert.ok(
    p6En && p6En.includes('final plotted point') && !p6En.toLowerCase().includes('increasing'),
    'Terminal math point narration must not hardcode "increasing"'
  );

  // Unknown MCQ option ID must be rejected as invalid submission
  const mcq = mathEn.pack.quiz.find((q) => q.question_type !== 'ordering')!;
  const badMcq = evaluateQuizSubmission(mcq, { kind: 'mcq', selectedOptionId: 'nonexistent_opt' });
  assert.equal(badMcq.isValidSubmission, false);
  assert.equal(badMcq.isCorrect, false);

  // Ordering submission of matching length containing duplicate or unknown IDs must be rejected
  const ord = mathEn.pack.quiz.find((q) => q.question_type === 'ordering')!;
  const dupOrd = evaluateQuizSubmission(ord, {
    kind: 'ordering',
    selectedOrder: Array(ord.expected_order.length).fill(ord.expected_order[0]),
  });
  assert.equal(dupOrd.isValidSubmission, false);
  const foreignOrd = evaluateQuizSubmission(ord, {
    kind: 'ordering',
    selectedOrder: ['ghost_node', ...ord.expected_order.slice(1)],
  });
  assert.equal(foreignOrd.isValidSubmission, false);

  // Bilingual TA <-> EN quiz IDs and revision targets must remain 1:1 across all 3 modules
  for (const id of moduleIds) {
    const taLesson = loaded.get(`${id}.ta`)!;
    const enLesson = loaded.get(`${id}.en`)!;
    assert.deepEqual(
      taLesson.pack.quiz.map((q) => q.id),
      enLesson.pack.quiz.map((q) => q.id),
      `${id} TA and EN quiz IDs must match 1:1 for live language switching`
    );
    for (let i = 0; i < taLesson.pack.quiz.length; i++) {
      const taRev = resolveQuizRevisionTarget(taLesson, taLesson.pack.quiz[i]);
      const enRev = resolveQuizRevisionTarget(enLesson, enLesson.pack.quiz[i]);
      assert.equal(taRev?.targetItemId, enRev?.targetItemId);
      assert.equal(taRev?.targetLinkId, enRev?.targetLinkId);
    }
  }
  groups++;
}

console.log(`Phase 5 learning, quiz, ordering & targeted revision checks passed: ${groups} group(s)`);
