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

// Verify real reference files match Python-stored hashes directly (recomputed in TS, not just compared!)
const graph = JSON.parse(fs.readFileSync(path.join(refDir, "reflex_arc.graph.json"), "utf-8"));
const en = JSON.parse(fs.readFileSync(path.join(refDir, "reflex_arc.en.json"), "utf-8"));
const ta = JSON.parse(fs.readFileSync(path.join(refDir, "reflex_arc.ta.json"), "utf-8"));

const graphHash = await computeGraphHash(graph);
assert.equal(graphHash, graph.structure_review.content_hash, "TS graph hash != stored hash");
assert.equal(graphHash, en.linked_graph_hash, "TS graph hash != EN linked_graph_hash");
assert.equal(graphHash, ta.linked_graph_hash, "TS graph hash != TA linked_graph_hash");
assert.equal(await computeLanguagePackHash(en), en.review.content_hash, "TS EN hash != stored hash");
assert.equal(await computeLanguagePackHash(ta), ta.review.content_hash, "TS TA hash != stored hash");
passed++;

// Draft graph/packs MUST fail approval verification even with valid hashes
assert.equal(await verifyGraphApproval(graph), false);
assert.equal(await verifyLanguagePackApproval(en, graph), false);

// Simulated valid approval passes, then single-character tampering MUST fail!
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
assert.equal(await verifyGraphApproval(approvedGraph), true);
assert.equal(await verifyLanguagePackApproval(approvedEn, approvedGraph), true);

// Tamper with graph after approval -> both graph & pack approval fail
const tamperedGraph = structuredClone(approvedGraph);
tamperedGraph.parts[0].x = 0.2;
assert.equal(await verifyGraphApproval(tamperedGraph), false);
assert.equal(await verifyLanguagePackApproval(approvedEn, tamperedGraph), false);

// Tamper with EN pack text while leaving stored hash untouched -> MUST fail
const tamperedEn = structuredClone(approvedEn);
tamperedEn.parts.receptor.explanation += " ";
assert.equal(await verifyLanguagePackApproval(tamperedEn, approvedGraph), false);

// Approved pack paired with unapproved draft graph -> MUST fail (AUDIT-02)
assert.equal(await verifyLanguagePackApproval(approvedEn, graph), false);
passed++;

console.log(`TS/JS hash interop checks passed: ${passed} group(s)`);
