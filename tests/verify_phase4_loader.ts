import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

const moduleIds = ['reflex_arc', 'human_blood_circulation', 'position_time_graph'] as const;
const languages = ['ta', 'en'] as const;

let checks = 0;

// 1. All 3 reference modules load cleanly in Dev Draft mode (both TA & EN) and block in Strict Student mode
for (const id of moduleIds) {
  const graph = JSON.parse(fs.readFileSync(path.join(refDir, `${id}.graph.json`), 'utf-8'));
  for (const lang of languages) {
    const pack = JSON.parse(fs.readFileSync(path.join(refDir, `${id}.${lang}.json`), 'utf-8'));

    const draftRes = await loadAndVerifyLessonPackage(graph, pack, { allowDevDrafts: true });
    assert.equal(draftRes.ok, true, `${id}.${lang} should load in allowDevDrafts mode`);
    if (draftRes.ok) {
      assert.equal(draftRes.lesson.integrity.hashesValid, true);
      assert.equal(draftRes.lesson.integrity.isApprovedForStudents, false);
    }

    const strictRes = await loadAndVerifyLessonPackage(graph, pack, { allowDevDrafts: false });
    assert.equal(strictRes.ok, false, `${id}.${lang} draft MUST block in Strict Student mode`);
    if (!strictRes.ok) {
      assert.equal(strictRes.error.code, 'UNAPPROVED_FOR_STUDENTS');
    }
    checks++;
  }
}

// 2. Tampering with graph coordinates or math values MUST fail even in Dev Draft mode
const mathGraph = JSON.parse(
  fs.readFileSync(path.join(refDir, 'position_time_graph.graph.json'), 'utf-8')
);
const mathTa = JSON.parse(
  fs.readFileSync(path.join(refDir, 'position_time_graph.ta.json'), 'utf-8')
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
  fs.readFileSync(path.join(refDir, 'reflex_arc.graph.json'), 'utf-8')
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

console.log(`Phase 4 loader & responsive coordinate checks passed: ${checks} group(s)`);
