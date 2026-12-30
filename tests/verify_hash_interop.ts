import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  canonicalJson,
  canonicalSha256,
  computeGraphHash,
  computeLanguagePackHash,
  hasUnresolvedReviewFlags,
  verifyGraphApproval,
  verifyLanguagePackApproval,
} from "../shared/canonicalHash.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const fixturePath = path.join(__dirname, "fixtures", "hash_interop_fixtures.json");
const draftRefDir = path.join(__dirname, "fixtures", "draft_reference");
const refDir = path.join(repoRoot, "lessons", "reference");

const fixtures = JSON.parse(fs.readFileSync(fixturePath, "utf-8"));
let passed = 0;

for (const tc of fixtures.cases) {
  const actualJson = canonicalJson(tc.payload);
  assert.equal(actualJson, tc.expected_canonical_json, `canonical JSON mismatch for ${tc.name}`);
  const actualHash = await canonicalSha256(tc.payload);
  assert.equal(actualHash, tc.expected_sha256, `SHA-256 mismatch for ${tc.name}`);
  passed++;
}

// Verify NFD vs NFC string equivalence in TypeScript matches Python hash
const nfcSample = { ta: "\u0b89\u0ba3\u0bb0\u0bcd\u0bb5\u0bc7\u0bb1\u0bcd\u0baa\u0bbf".normalize("NFC") };
const nfdSample = { ta: "\u0b89\u0ba3\u0bb0\u0bcd\u0bb5\u0bc7\u0bb1\u0bcd\u0baa\u0bbf".normalize("NFD") };
assert.equal(await canonicalSha256(nfcSample), await canonicalSha256(nfdSample), "NFC/NFD mismatch");
assert.equal(await canonicalSha256({ v: -0 }), await canonicalSha256({ v: 0 }), "-0 vs 0 mismatch");
assert.throws(() => canonicalJson({ bad: Number.NaN }));
assert.throws(() => canonicalJson({ bad: Number.POSITIVE_INFINITY }));
// NEW-06: unsafe IEEE-754 integers/floats and post-NFC duplicate keys rejected
assert.throws(() => canonicalJson({ unsafe: Number.MAX_SAFE_INTEGER + 2 }));
assert.throws(() => canonicalJson({ huge: 1e21 }));
assert.throws(() => canonicalJson({ "\u00e9": 1, "e\u0301": 2 }));
passed++;

// NEW-01: v1.0 graph & language pack with explicit default/null v1.1 keys hash identically to omitted form
const v1Reflex = JSON.parse(fs.readFileSync(path.join(draftRefDir, "reflex_arc.graph.json"), "utf-8"));
const v1ReflexNoSha = structuredClone(v1Reflex);
delete v1ReflexNoSha.image.sha256;
const v1ReflexExplicit = structuredClone(v1ReflexNoSha);
v1ReflexExplicit.content_kind = "science_diagram";
v1ReflexExplicit.math_spec = null;
v1ReflexExplicit.image.sha256 = null;
v1ReflexExplicit.parts[0].spatial_description = null;
const legacyHash = "326537a2b65b930e043c1388eb8d72b5634203fa4e42195076e1367c813c6f38";
assert.equal(await computeGraphHash(v1ReflexNoSha), legacyHash, "NEW-01: omitted v1.0 hash changed");
assert.equal(await computeGraphHash(v1ReflexExplicit), legacyHash, "NEW-01: explicit-default v1.0 hash diverged");
assert.equal(v1ReflexExplicit.content_kind, "science_diagram", "NEW-01: computeGraphHash mutated caller");
assert.equal(v1ReflexExplicit.parts[0].spatial_description, null, "NEW-01: computeGraphHash mutated nested part");

const v1ReflexEn = JSON.parse(fs.readFileSync(path.join(draftRefDir, "reflex_arc.en.json"), "utf-8"));
const v1ReflexEnExplicit = structuredClone(v1ReflexEn);
v1ReflexEnExplicit.parts.receptor.spatial_description = null;
assert.equal(
  await computeLanguagePackHash(v1ReflexEnExplicit),
  await computeLanguagePackHash(v1ReflexEn),
  "NEW-01: v1.0 language pack explicit null spatial_description diverged"
);
passed++;

function clearReviewFlagsForTest(graph: any): void {
  if (graph.content_kind === "math_graph" && graph.math_spec) {
    graph.math_spec.variable_relationship.needs_human_review = false;
    graph.math_spec.axes.x.uncertainty_note = null;
    graph.math_spec.axes.y.uncertainty_note = null;
    for (const pt of graph.math_spec.points) {
      pt.needs_attention = false;
      pt.uncertainty_note = null;
      if (typeof pt.confidence === "number" && pt.confidence < 0.8) pt.confidence = 0.95;
    }
    for (const seg of graph.math_spec.segments) {
      seg.needs_attention = false;
      seg.uncertainty_note = null;
      if (typeof seg.confidence === "number" && seg.confidence < 0.8) seg.confidence = 0.95;
    }
  } else {
    for (const part of graph.parts ?? []) {
      part.needs_attention = false;
      part.uncertainty_note = null;
      if (typeof part.confidence === "number" && part.confidence < 0.8) part.confidence = 0.95;
    }
    for (const link of graph.links ?? []) {
      link.needs_attention = false;
      link.uncertainty_note = null;
      if (typeof link.confidence === "number" && link.confidence < 0.8) link.confidence = 0.95;
    }
  }
}

// AUDIT-11: Verify ALL 3 reference modules directly in TypeScript (recomputed, not just compared!)
const modules = [
  { name: "reflex_arc", tamperGraph: (g: any) => { g.parts[0].x = 0.2; }, tamperEnKey: "receptor" },
  { name: "human_blood_circulation", tamperGraph: (g: any) => { g.parts[0].y = 0.15; }, tamperEnKey: "aorta" },
  { name: "position_time_graph", tamperGraph: (g: any) => { g.math_spec.points[1].math_y = 21; }, tamperEnKey: "p1" },
];

for (const mod of modules) {
  const graph = JSON.parse(fs.readFileSync(path.join(draftRefDir, `${mod.name}.graph.json`), "utf-8"));
  const en = JSON.parse(fs.readFileSync(path.join(draftRefDir, `${mod.name}.en.json`), "utf-8"));
  const ta = JSON.parse(fs.readFileSync(path.join(draftRefDir, `${mod.name}.ta.json`), "utf-8"));

  // Verify live approved release lessons in lessons/reference/ also verify cleanly in TS
  const liveGraph = JSON.parse(fs.readFileSync(path.join(refDir, `${mod.name}.graph.json`), "utf-8"));
  const liveEn = JSON.parse(fs.readFileSync(path.join(refDir, `${mod.name}.en.json`), "utf-8"));
  const liveTa = JSON.parse(fs.readFileSync(path.join(refDir, `${mod.name}.ta.json`), "utf-8"));
  assert.equal(await verifyGraphApproval(liveGraph), true, `${mod.name}: live approved graph failed`);
  assert.equal(await verifyLanguagePackApproval(liveEn, liveGraph), true, `${mod.name}: live approved EN failed`);
  assert.equal(await verifyLanguagePackApproval(liveTa, liveGraph), true, `${mod.name}: live approved TA failed`);

  const graphHash = await computeGraphHash(graph);
  assert.equal(graphHash, graph.structure_review.content_hash, `${mod.name}: TS graph hash != stored hash`);
  assert.equal(graphHash, en.linked_graph_hash, `${mod.name}: TS graph hash != EN linked_graph_hash`);
  assert.equal(graphHash, ta.linked_graph_hash, `${mod.name}: TS graph hash != TA linked_graph_hash`);
  assert.equal(await computeLanguagePackHash(en), en.review.content_hash, `${mod.name}: TS EN hash != stored hash`);
  assert.equal(await computeLanguagePackHash(ta), ta.review.content_hash, `${mod.name}: TS TA hash != stored hash`);

  // Draft graph/packs MUST fail approval verification even with valid hashes
  assert.equal(await verifyGraphApproval(graph), false, `${mod.name}: draft graph passed approval`);
  assert.equal(await verifyLanguagePackApproval(en, graph), false, `${mod.name}: draft EN passed approval`);
  assert.equal(await verifyLanguagePackApproval(ta, graph), false, `${mod.name}: draft TA passed approval`);

  // NEW-02 / NEW-03: approving a graph while unresolved flags remain MUST be rejected in TS too!
  assert.equal(hasUnresolvedReviewFlags(graph), true, `${mod.name}: expected unresolved flags on draft`);
  const unresolvedApprovedGraph = structuredClone(graph);
  unresolvedApprovedGraph.structure_review = {
    ...unresolvedApprovedGraph.structure_review,
    status: "approved",
    reviewer_name: "Test Teacher",
    reviewed_at: "2026-12-26T08:00:00+05:30",
    content_hash: graphHash,
  };
  const unresolvedApprovedEn = structuredClone(en);
  unresolvedApprovedEn.review = {
    ...unresolvedApprovedEn.review,
    status: "approved",
    is_dev_draft_only: false,
    approved_by: "Test Reviewer",
    approved_at: "2026-12-26T08:00:00+05:30",
    content_hash: await computeLanguagePackHash(unresolvedApprovedEn),
  };
  assert.equal(await verifyGraphApproval(unresolvedApprovedGraph), false, `${mod.name}: approved with unresolved flags`);
  assert.equal(await verifyLanguagePackApproval(unresolvedApprovedEn, unresolvedApprovedGraph), false, `${mod.name}: pack approved with unresolved graph flags`);

  // Simulated valid approval (flags explicitly cleared) passes, then single-field tampering MUST fail!
  const approvedGraph = structuredClone(graph);
  clearReviewFlagsForTest(approvedGraph);
  const resolvedGraphHash = await computeGraphHash(approvedGraph);
  approvedGraph.structure_review = {
    ...approvedGraph.structure_review,
    status: "approved",
    reviewer_name: "Test Teacher",
    reviewed_at: "2026-12-26T08:00:00+05:30",
    content_hash: resolvedGraphHash,
  };
  const approvedEn = structuredClone(en);
  approvedEn.linked_graph_hash = resolvedGraphHash;
  approvedEn.review = {
    ...approvedEn.review,
    status: "approved",
    is_dev_draft_only: false,
    approved_by: "Test Reviewer",
    approved_at: "2026-12-26T08:00:00+05:30",
    content_hash: await computeLanguagePackHash(approvedEn),
  };
  assert.equal(await verifyGraphApproval(approvedGraph), true, `${mod.name}: approved graph failed`);
  assert.equal(await verifyLanguagePackApproval(approvedEn, approvedGraph), true, `${mod.name}: approved EN failed`);

  // NEW-08: math_graph rejects v1.0 language pack even with matching hashes
  if (mod.name === "position_time_graph") {
    const v1MathEn = structuredClone(approvedEn);
    v1MathEn.schema_version = "1.0";
    v1MathEn.review.content_hash = await computeLanguagePackHash(v1MathEn);
    assert.equal(await verifyLanguagePackApproval(v1MathEn, approvedGraph), false, "NEW-08: v1.0 math pack passed");
  }

  // Tamper with graph structure / math values -> both graph & pack approval fail
  const tamperedGraph = structuredClone(approvedGraph);
  mod.tamperGraph(tamperedGraph);
  assert.equal(await verifyGraphApproval(tamperedGraph), false, `${mod.name}: tampered graph passed`);
  assert.equal(await verifyLanguagePackApproval(approvedEn, tamperedGraph), false, `${mod.name}: pack passed with tampered graph`);

  // Tamper with image.sha256 -> graph & pack approval fail
  const tamperedImgHashGraph = structuredClone(approvedGraph);
  tamperedImgHashGraph.image.sha256 = "0".repeat(64);
  assert.equal(await verifyGraphApproval(tamperedImgHashGraph), false, `${mod.name}: tampered image.sha256 passed`);

  // Tamper with EN pack text while leaving stored hash untouched -> MUST fail
  const tamperedEn = structuredClone(approvedEn);
  tamperedEn.parts[mod.tamperEnKey].explanation += " ";
  assert.equal(await verifyLanguagePackApproval(tamperedEn, approvedGraph), false, `${mod.name}: tampered EN passed`);

  // Approved pack paired with unapproved draft graph -> MUST fail (AUDIT-02)
  assert.equal(await verifyLanguagePackApproval(approvedEn, graph), false, `${mod.name}: approved EN passed with draft graph`);

  // AUDIT-17: Edited graph with status 'needs_review' MUST fail both graph & pack approval
  const needsReviewGraph = structuredClone(approvedGraph);
  needsReviewGraph.structure_review = {
    ...needsReviewGraph.structure_review,
    status: "needs_review",
    reviewer_name: null,
    reviewed_at: null,
  };
  assert.equal(await verifyGraphApproval(needsReviewGraph), false, `${mod.name}: needs_review graph passed approval`);
  assert.equal(await verifyLanguagePackApproval(approvedEn, needsReviewGraph), false, `${mod.name}: approved EN passed with needs_review graph`);
  passed++;
}

console.log(`TS/JS hash interop checks passed: ${passed} group(s)`);
