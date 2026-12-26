/**
 * Browser- and Node-compatible canonical JSON SHA-256 helpers matching
 * `pipeline/hashing.py` (AUDIT-03 cross-language interoperability).
 *
 * Rules:
 * - UTF-8 encoding
 * - Unicode NFC normalization for strings and object keys
 * - Recursive object key sorting by Unicode code-point order
 * - ECMAScript Number.toString() serialization; -0 -> "0"; rejects NaN/Infinity
 * - No extra whitespace
 */

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

function compareKeys(a: string, b: string): number {
  const iterA = Array.from(a);
  const iterB = Array.from(b);
  const len = Math.min(iterA.length, iterB.length);
  for (let i = 0; i < len; i++) {
    const cpA = iterA[i].codePointAt(0)!;
    const cpB = iterB[i].codePointAt(0)!;
    if (cpA !== cpB) return cpA - cpB;
  }
  return iterA.length - iterB.length;
}

export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "boolean") return value ? "true" : "false";
  if (t === "number") {
    const num = value as number;
    if (!Number.isFinite(num)) {
      throw new Error(`Non-finite number cannot be canonically hashed: ${String(num)}`);
    }
    return Object.is(num, -0) ? "0" : String(num);
  }
  if (t === "string") {
    return JSON.stringify((value as string).normalize("NFC"));
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => canonicalJson(item)).join(",") + "]";
  }
  if (t === "object") {
    const obj = value as Record<string, unknown>;
    const normalizedEntries = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .map((k): [string, unknown] => [k.normalize("NFC"), obj[k]])
      .sort((a, b) => compareKeys(a[0], b[0]));
    return (
      "{" +
      normalizedEntries
        .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
        .join(",") +
      "}"
    );
  }
  throw new TypeError(`Unsupported type for canonical JSON hashing: ${t}`);
}

export async function canonicalSha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeGraphHash(graph: Record<string, unknown>): Promise<string> {
  const payload = { ...graph };
  delete payload.structure_review;
  return canonicalSha256(payload);
}

export async function computeLanguagePackHash(pack: Record<string, unknown>): Promise<string> {
  const payload = { ...pack };
  delete payload.review;
  delete payload.provenance;
  return canonicalSha256(payload);
}

export async function verifyGraphApproval(graph: Record<string, unknown>): Promise<boolean> {
  const review = graph.structure_review as Record<string, unknown> | undefined;
  if (
    !review ||
    review.status !== "approved" ||
    typeof review.reviewer_name !== "string" ||
    !review.reviewer_name.trim() ||
    typeof review.reviewed_at !== "string" ||
    !review.reviewed_at.trim() ||
    typeof review.content_hash !== "string" ||
    !review.content_hash.trim()
  ) {
    return false;
  }
  const actual = await computeGraphHash(graph);
  return actual === review.content_hash;
}

export async function verifyLanguagePackApproval(
  pack: Record<string, unknown>,
  graph: Record<string, unknown>
): Promise<boolean> {
  if (pack.diagram_id !== graph.diagram_id) return false;
  const graphOk = await verifyGraphApproval(graph);
  if (!graphOk) return false;

  const review = pack.review as Record<string, unknown> | undefined;
  if (
    !review ||
    review.status !== "approved" ||
    review.is_dev_draft_only !== false ||
    typeof review.approved_by !== "string" ||
    !review.approved_by.trim() ||
    typeof review.approved_at !== "string" ||
    !review.approved_at.trim() ||
    typeof review.content_hash !== "string" ||
    !review.content_hash.trim() ||
    typeof pack.linked_graph_hash !== "string" ||
    !pack.linked_graph_hash.trim()
  ) {
    return false;
  }
  const actualGraphHash = await computeGraphHash(graph);
  if (pack.linked_graph_hash !== actualGraphHash) return false;

  const actualPackHash = await computeLanguagePackHash(pack);
  return actualPackHash === review.content_hash;
}
