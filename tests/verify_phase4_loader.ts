import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeGraphHash,
  computeLanguagePackHash,
} from '../shared/canonicalHash.ts';
import {
  computeContainedImageViewport,
  scaleBoundingBox,
  scaleImagePoint,
  sortBoxesLargestToSmallest,
} from '../src/lib/coordinateScaling.ts';
import {
  isSafeRelativeAudioPath,
  loadAndVerifyLessonPackage,
} from '../src/lib/lessonLoader.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const refDir = path.resolve(__dirname, '..', 'lessons', 'reference');
const draftRefDir = path.resolve(__dirname, 'fixtures', 'draft_reference');

const moduleIds = ['reflex_arc', 'human_blood_circulation', 'position_time_graph'] as const;
const languages = ['ta', 'en'] as const;

let checks = 0;

// 1a. All 3 preserved draft fixtures load in Dev Draft mode and block in Strict Student mode
for (const id of moduleIds) {
  const graph = JSON.parse(fs.readFileSync(path.join(draftRefDir, `${id}.graph.json`), 'utf-8'));
  for (const lang of languages) {
    const pack = JSON.parse(fs.readFileSync(path.join(draftRefDir, `${id}.${lang}.json`), 'utf-8'));

    const draftRes = await loadAndVerifyLessonPackage(graph, pack, { allowDevDrafts: true });
    assert.equal(draftRes.ok, true, `${id}.${lang} draft should load in allowDevDrafts mode`);
    if (draftRes.ok) {
      assert.equal(draftRes.lesson.integrity.hashesValid, true);
      assert.equal(draftRes.lesson.integrity.isApprovedForStudents, false);
    }

    const strictRes = await loadAndVerifyLessonPackage(graph, pack, { allowDevDrafts: false });
    assert.equal(strictRes.ok, false, `${id}.${lang} draft MUST block in Strict Student mode`);
    if (!strictRes.ok) {
      assert.equal(strictRes.error.code, 'UNAPPROVED_FOR_STUDENTS');
    }

    // 1b. All 3 live approved release packs load cleanly in Strict Student mode (both TA & EN)
    const liveGraph = JSON.parse(fs.readFileSync(path.join(refDir, `${id}.graph.json`), 'utf-8'));
    const livePack = JSON.parse(fs.readFileSync(path.join(refDir, `${id}.${lang}.json`), 'utf-8'));
    const liveStrict = await loadAndVerifyLessonPackage(liveGraph, livePack, { allowDevDrafts: false });
    assert.equal(liveStrict.ok, true, `${id}.${lang} live release MUST load in Strict Student mode`);
    if (liveStrict.ok) {
      assert.equal(liveStrict.lesson.integrity.hashesValid, true);
      assert.equal(liveStrict.lesson.integrity.isApprovedForStudents, true);
    }
    checks++;
  }
}

// 2. Tampering with graph coordinates or math values MUST fail even in Dev Draft mode
const mathGraph = JSON.parse(
  fs.readFileSync(path.join(draftRefDir, 'position_time_graph.graph.json'), 'utf-8')
);
const mathTa = JSON.parse(
  fs.readFileSync(path.join(draftRefDir, 'position_time_graph.ta.json'), 'utf-8')
);
const tamperedMath = structuredClone(mathGraph);
tamperedMath.math_spec.points[2].math_y = 45;
const tamperRes = await loadAndVerifyLessonPackage(tamperedMath, mathTa, {
  allowDevDrafts: true,
});
assert.equal(tamperRes.ok, false, 'Tampered math coordinate must fail SHA-256 verification');
if (!tamperRes.ok) {
  assert.equal(tamperRes.error.code, 'HASH_INTEGRITY_MISMATCH');
}
checks++;

// 3. Unsafe audio paths are rejected
assert.equal(isSafeRelativeAudioPath(null), true);
assert.equal(isSafeRelativeAudioPath('audio/ta/p0.mp3'), true);
assert.equal(isSafeRelativeAudioPath('../secret.mp3'), false);
assert.equal(isSafeRelativeAudioPath('/etc/passwd.mp3'), false);
assert.equal(isSafeRelativeAudioPath('https://example.com/clip.mp3'), false);
assert.equal(isSafeRelativeAudioPath('audio/clip.exe'), false);
checks++;

// 4. Responsive top-left coordinate scaling & mathematical coordinate invariance across resize
const smallVp = computeContainedImageViewport(320, 240, 346, 340);
const largeVp = computeContainedImageViewport(1024, 768, 346, 340);
const pt3 = mathGraph.math_spec.points[3]; // (3 s, 60 m)
const scaledSmall = scaleImagePoint(
  pt3.image_x,
  pt3.image_y,
  'normalized',
  346,
  340,
  smallVp
);
const scaledLarge = scaleImagePoint(
  pt3.image_x,
  pt3.image_y,
  'normalized',
  346,
  340,
  largeVp
);
assert.ok(scaledSmall && scaledLarge);
assert.ok(scaledLarge.renderedX > scaledSmall.renderedX);
// Mathematical coordinates NEVER mutate when viewport resizes
assert.equal(pt3.math_x, 3);
assert.equal(pt3.math_y, 60);
checks++;

// 5. Nested bounding-box ordering (NEW-09: relay_neuron inside spinal_cord renders AFTER spinal_cord)
const reflexGraph = JSON.parse(
  fs.readFileSync(path.join(draftRefDir, 'reflex_arc.graph.json'), 'utf-8')
);
const reflexVp = computeContainedImageViewport(800, 600, 1340, 920);
const reflexBoxes = reflexGraph.parts
  .map((p: any) =>
    scaleBoundingBox(p.id, p.bbox, 'normalized', 1340, 920, reflexVp)
  )
  .filter(Boolean);
const orderedBoxes = sortBoxesLargestToSmallest(reflexBoxes);
const spinalIdx = orderedBoxes.findIndex((b) => b!.id === 'spinal_cord');
const relayIdx = orderedBoxes.findIndex((b) => b!.id === 'relay_neuron');
assert.ok(
  relayIdx > spinalIdx,
  'Smaller nested relay_neuron box must sort after spinal_cord so it renders on top'
);
checks++;

// 6. Regression checks for P4-BUG-01 loader validation hardening
{
  const circGraph = JSON.parse(
    fs.readFileSync(path.join(draftRefDir, 'human_blood_circulation.graph.json'), 'utf-8')
  );
  const circTa = JSON.parse(
    fs.readFileSync(path.join(draftRefDir, 'human_blood_circulation.ta.json'), 'utf-8')
  );

  // 6a. Unsupported language code rejected (no silent coercion to 'en')
  const badLangPack = structuredClone(mathTa);
  badLangPack.language = 'fr';
  const badLangRes = await loadAndVerifyLessonPackage(mathGraph, badLangPack, {
    allowDevDrafts: true,
  });
  assert.equal(badLangRes.ok, false);
  if (!badLangRes.ok) assert.equal(badLangRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6b. Missing / non-string english_term malformed type rejected
  const badTermPack = structuredClone(reflexGraph);
  const reflexTa = JSON.parse(
    fs.readFileSync(path.join(draftRefDir, 'reflex_arc.ta.json'), 'utf-8')
  );
  const badEnglishTerm = structuredClone(reflexTa);
  badEnglishTerm.parts.stimulus.english_term = 123;
  const badTermRes = await loadAndVerifyLessonPackage(badTermPack, badEnglishTerm, {
    allowDevDrafts: true,
  });
  assert.equal(badTermRes.ok, false);
  if (!badTermRes.ok) assert.equal(badTermRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6c. Science duplicate part ID rejected
  const dupPartGraph = structuredClone(reflexGraph);
  dupPartGraph.parts.push({ ...dupPartGraph.parts[0] });
  const dupPartRes = await loadAndVerifyLessonPackage(dupPartGraph, reflexTa, {
    allowDevDrafts: true,
  });
  assert.equal(dupPartRes.ok, false);
  if (!dupPartRes.ok) assert.equal(dupPartRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6d. Science broken link endpoint rejected
  const brokenLinkGraph = structuredClone(reflexGraph);
  brokenLinkGraph.links[0].to_part_id = 'nonexistent_part';
  const brokenLinkRes = await loadAndVerifyLessonPackage(brokenLinkGraph, reflexTa, {
    allowDevDrafts: true,
  });
  assert.equal(brokenLinkRes.ok, false);
  if (!brokenLinkRes.ok) assert.equal(brokenLinkRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6e. Math missing calibration rejected
  const noCalGraph = structuredClone(mathGraph);
  delete noCalGraph.math_spec.calibration;
  const noCalRes = await loadAndVerifyLessonPackage(noCalGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(noCalRes.ok, false);
  if (!noCalRes.ok) assert.equal(noCalRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6f. Math zero-span calibration (image_x or math_value equal) rejected
  const zeroSpanGraph = structuredClone(mathGraph);
  zeroSpanGraph.math_spec.calibration.x.anchor_2.image_x =
    zeroSpanGraph.math_spec.calibration.x.anchor_1.image_x;
  const zeroSpanRes = await loadAndVerifyLessonPackage(zeroSpanGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(zeroSpanRes.ok, false);
  if (!zeroSpanRes.ok) assert.equal(zeroSpanRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6g. Math fewer than 2 tick_values rejected
  const badTicksGraph = structuredClone(mathGraph);
  badTicksGraph.math_spec.axes.x.tick_values = [0];
  const badTicksRes = await loadAndVerifyLessonPackage(badTicksGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(badTicksRes.ok, false);
  if (!badTicksRes.ok) assert.equal(badTicksRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6h. Math non-finite math_y rejected
  const badMathYGraph = structuredClone(mathGraph);
  badMathYGraph.math_spec.points[0].math_y = Number.NaN;
  const badMathYRes = await loadAndVerifyLessonPackage(badMathYGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(badMathYRes.ok, false);
  if (!badMathYRes.ok) assert.equal(badMathYRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6i. Math broken segment endpoint rejected
  const badSegGraph = structuredClone(mathGraph);
  badSegGraph.math_spec.segments[0].to_point_id = 'p99';
  const badSegRes = await loadAndVerifyLessonPackage(badSegGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(badSegRes.ok, false);
  if (!badSegRes.ok) assert.equal(badSegRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6j. Math duplicate point ID rejected
  const dupPtGraph = structuredClone(mathGraph);
  dupPtGraph.math_spec.points.push({ ...dupPtGraph.math_spec.points[0] });
  const dupPtRes = await loadAndVerifyLessonPackage(dupPtGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(dupPtRes.ok, false);
  if (!dupPtRes.ok) assert.equal(dupPtRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6k. Unpaired image_x / image_y rejected
  const unpairedPtGraph = structuredClone(mathGraph);
  unpairedPtGraph.math_spec.points[0].image_x = null;
  const unpairedPtRes = await loadAndVerifyLessonPackage(unpairedPtGraph, mathTa, {
    allowDevDrafts: true,
  });
  assert.equal(unpairedPtRes.ok, false);
  if (!unpairedPtRes.ok) assert.equal(unpairedPtRes.error.code, 'INVALID_JSON_STRUCTURE');

  // 6l. Both image_x and image_y null on MathPoint ACCEPTED (re-hashed dev draft)
  const nullImgGraph = structuredClone(mathGraph);
  nullImgGraph.math_spec.points[0].image_x = null;
  nullImgGraph.math_spec.points[0].image_y = null;
  nullImgGraph.math_spec.points[0].bbox = null;
  const nullImgHash = await computeGraphHash(nullImgGraph);
  nullImgGraph.structure_review.content_hash = nullImgHash;
  const nullImgPack = structuredClone(mathTa);
  nullImgPack.linked_graph_hash = nullImgHash;
  nullImgPack.review.content_hash = await computeLanguagePackHash(nullImgPack);
  const nullImgRes = await loadAndVerifyLessonPackage(nullImgGraph, nullImgPack, {
    allowDevDrafts: true,
  });
  assert.equal(nullImgRes.ok, true, 'Null paired image_x/image_y must be accepted per schema');

  // 6m. Duplicate guided_route entry in non-cycle rejected; closing cycle repeat accepted
  const dupRouteGraph = structuredClone(reflexGraph);
  dupRouteGraph.guided_route.part_ids.push(dupRouteGraph.guided_route.part_ids[0]);
  const dupRouteRes = await loadAndVerifyLessonPackage(dupRouteGraph, reflexTa, {
    allowDevDrafts: true,
  });
  assert.equal(dupRouteRes.ok, false);
  if (!dupRouteRes.ok) assert.equal(dupRouteRes.error.code, 'INVALID_JSON_STRUCTURE');

  const closedCycleGraph = structuredClone(circGraph);
  closedCycleGraph.guided_route.part_ids.push(closedCycleGraph.guided_route.part_ids[0]);
  const closedCycleHash = await computeGraphHash(closedCycleGraph);
  closedCycleGraph.structure_review.content_hash = closedCycleHash;
  const closedCyclePack = structuredClone(circTa);
  closedCyclePack.linked_graph_hash = closedCycleHash;
  closedCyclePack.review.content_hash = await computeLanguagePackHash(closedCyclePack);
  const closedCycleRes = await loadAndVerifyLessonPackage(closedCycleGraph, closedCyclePack, {
    allowDevDrafts: true,
  });
  assert.equal(closedCycleRes.ok, true, 'Closing cycle repeat on is_cycle=true route must be accepted in dev preview');

  // Strict student / production mode MUST reject legacy repeated closing-cycle node even if validly approved
  const closedCycleApprovedGraph = structuredClone(closedCycleGraph);
  for (const part of closedCycleApprovedGraph.parts) {
    part.needs_attention = false;
    part.uncertainty_note = null;
  }
  for (const link of closedCycleApprovedGraph.links) {
    link.needs_attention = false;
    link.uncertainty_note = null;
  }
  const closedCycleApprovedHash = await computeGraphHash(closedCycleApprovedGraph);
  closedCycleApprovedGraph.structure_review = {
    ...closedCycleApprovedGraph.structure_review,
    status: 'approved',
    reviewer_name: 'Test Teacher',
    reviewed_at: '2026-12-27T10:00:00+05:30',
    content_hash: closedCycleApprovedHash,
  };
  const closedCycleApprovedPack = structuredClone(closedCyclePack);
  closedCycleApprovedPack.linked_graph_hash = closedCycleApprovedHash;
  closedCycleApprovedPack.review = {
    ...closedCycleApprovedPack.review,
    status: 'approved',
    is_dev_draft_only: false,
    approved_by: 'Test Reviewer',
    approved_at: '2026-12-27T10:00:00+05:30',
    content_hash: await computeLanguagePackHash(closedCycleApprovedPack),
  };
  const closedCycleProdRes = await loadAndVerifyLessonPackage(
    closedCycleApprovedGraph,
    closedCycleApprovedPack,
    { allowDevDrafts: false }
  );
  assert.equal(closedCycleProdRes.ok, false, 'Legacy closing cycle repeat must be rejected in strict student mode');
  if (!closedCycleProdRes.ok) {
    assert.equal(closedCycleProdRes.error.code, 'INVALID_JSON_STRUCTURE');
  }

  // 6n. Invalid guided_route.link_ids reference rejected
  const badRouteLinkGraph = structuredClone(circGraph);
  badRouteLinkGraph.guided_route.link_ids.push('l999');
  const badRouteLinkRes = await loadAndVerifyLessonPackage(badRouteLinkGraph, circTa, {
    allowDevDrafts: true,
  });
  assert.equal(badRouteLinkRes.ok, false);
  if (!badRouteLinkRes.ok) assert.equal(badRouteLinkRes.error.code, 'INVALID_JSON_STRUCTURE');

  checks++;
}

console.log(`Phase 4 loader & responsive coordinate checks passed: ${checks} group(s)`);
