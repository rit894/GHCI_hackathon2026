import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  canonicalJson,
  canonicalSha256,
  computeGraphHash,
  computeLanguagePackHash,
  verifyGraphApproval,
  verifyLanguagePackApproval,
} from "../shared/canonicalHash.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const fixturePath = path.join(__dirname, "fixtures", "hash_interop_fixtures.json");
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
passed++;

// AUDIT-11: Verify ALL 3 reference modules directly in TypeScript (recomputed, not just compared!)
const modules = [
  { name: "reflex_arc", tamperGraph: (g: any) => { g.parts[0].x = 0.2; }, tamperEnKey: "receptor" },
  { name: "human_blood_circulation", tamperGraph: (g: any) => { g.parts[0].y = 0.15; }, tamperEnKey: "aorta" },
  { name: "position_time_graph", tamperGraph: (g: any) => { g.math_spec.points[1].math_y = 21; }, tamperEnKey: "p1" },
];

for (const mod of modules) {
  const graph = JSON.parse(fs.readFileSync(path.join(refDir, `${mod.name}.graph.json`), "utf-8"));
  const en = JSON.parse(fs.readFileSync(path.join(refDir, `${mod.name}.en.json`), "utf-8"));
  const ta = JSON.parse(fs.readFileSync(path.join(refDir, `${mod.name}.ta.json`), "utf-8"));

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

  // Simulated valid approval passes, then single-field tampering MUST fail!
  const approvedGraph = structuredClone(graph);
  approvedGraph.structure_review = {
    ...approvedGraph.structure_review,
    status: "approved",
    reviewer_name: "Test Teacher",
    reviewed_at: "2026-12-26T08:00:00+05:30",
    content_hash: graphHash,
  };
  const approvedEn = structuredClone(en);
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
  passed++;
}

console.log(`TS/JS hash interop checks passed: ${passed} group(s)`);
