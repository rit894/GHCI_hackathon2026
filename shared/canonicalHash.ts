/**
 * Browser- and Node-compatible canonical JSON SHA-256 helpers matching
 * `pipeline/hashing.py` (AUDIT-03 cross-language interoperability).
 *
 * Rules:
 * - UTF-8 encoding
 * - Unicode NFC normalization for strings and object keys
 * - Recursive object key sorting by Unicode code-point order
 * - ECMAScript Number.toString() serialization; -0 -> "0"; rejects NaN/Infinity and numbers outside IEEE-754 safe range
 * - Rejects duplicate object keys after NFC normalization; strips JS `undefined` object properties
 * - No extra whitespace
 */

export const LOW_CONFIDENCE_THRESHOLD = 0.80;
const JS_MAX_SAFE_INT = Number.MAX_SAFE_INTEGER;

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
    if (Math.abs(num) > JS_MAX_SAFE_INT) {
      throw new Error(
        `Number outside IEEE-754 safe range cannot be canonically hashed: ${String(num)}`
      );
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
    const seenKeys = new Set<string>();
    const normalizedEntries: [string, unknown][] = [];
    for (const k of Object.keys(obj)) {
      if (obj[k] === undefined) continue;
      const normK = k.normalize("NFC");
      if (seenKeys.has(normK)) {
        throw new Error(
          `Duplicate object key after NFC normalization cannot be canonically hashed: ${JSON.stringify(normK)}`
        );
      }
      seenKeys.add(normK);
      normalizedEntries.push([normK, obj[k]]);
    }
    normalizedEntries.sort((a, b) => compareKeys(a[0], b[0]));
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
  const payload = structuredClone(graph);
  delete payload.structure_review;
  const contentKind = payload.content_kind ?? "science_diagram";
  const mathSpec = payload.math_spec ?? null;
  if (payload.schema_version === "1.0" && contentKind === "science_diagram" && mathSpec === null) {
    delete payload.content_kind;
    delete payload.math_spec;
    if (payload.image && typeof payload.image === "object" && !Array.isArray(payload.image)) {
      const img = payload.image as Record<string, unknown>;
      if (img.sha256 === null || img.sha256 === undefined) {
        delete img.sha256;
      }
    }
    if (Array.isArray(payload.parts)) {
      for (const part of payload.parts) {
        if (part && typeof part === "object" && !Array.isArray(part)) {
          const p = part as Record<string, unknown>;
          if (p.spatial_description === null || p.spatial_description === undefined) {
            delete p.spatial_description;
          }
        }
      }
    }
  }
  return canonicalSha256(payload);
}

export async function computeLanguagePackHash(pack: Record<string, unknown>): Promise<string> {
  const payload = structuredClone(pack);
  delete payload.review;
  delete payload.provenance;
  if (
    payload.schema_version === "1.0" &&
    payload.parts &&
    typeof payload.parts === "object" &&
    !Array.isArray(payload.parts)
  ) {
    for (const part of Object.values(payload.parts as Record<string, unknown>)) {
      if (part && typeof part === "object" && !Array.isArray(part)) {
        const p = part as Record<string, unknown>;
        if (p.spatial_description === null || p.spatial_description === undefined) {
          delete p.spatial_description;
        }
      }
    }
  }
  return canonicalSha256(payload);
}

function isFlaggedItem(item: unknown): boolean {
  if (!item || typeof item !== "object" || Array.isArray(item)) return true;
  const rec = item as Record<string, unknown>;
  if (rec.needs_attention === true) return true;
  if (typeof rec.confidence === "number" && rec.confidence < LOW_CONFIDENCE_THRESHOLD) {
    return true;
  }
  return false;
}

export function hasUnresolvedReviewFlags(graph: Record<string, unknown>): boolean {
  const route = graph.guided_route as Record<string, unknown> | undefined;
  if (!route || !Array.isArray(route.part_ids) || route.part_ids.length === 0) {
    return true;
  }

  const contentKind = graph.content_kind ?? "science_diagram";
  if (contentKind === "math_graph") {
    const spec = graph.math_spec as Record<string, unknown> | null | undefined;
    if (!spec || typeof spec !== "object" || Array.isArray(spec)) return true;

    const varRel = spec.variable_relationship as Record<string, unknown> | undefined;
    if (!varRel || varRel.needs_human_review !== false) return true;

    const axes = spec.axes as Record<string, Record<string, unknown>> | undefined;
    if (!axes || typeof axes !== "object") return true;
    for (const axisKey of ["x", "y"]) {
      const axis = axes[axisKey];
      if (!axis || typeof axis !== "object") return true;
      if (typeof axis.uncertainty_note === "string" && axis.uncertainty_note.trim()) {
        return true;
      }
    }

    const points = Array.isArray(spec.points) ? spec.points : [];
    const segments = Array.isArray(spec.segments) ? spec.segments : [];
    if (points.length === 0) return true;
    if (points.some(isFlaggedItem) || segments.some(isFlaggedItem)) return true;

    const xVals = points
      .map((pt) => (pt as Record<string, unknown>).math_x)
      .filter((v): v is number => typeof v === "number");
    if (xVals.length >= 2 && Math.max(...xVals) - Math.min(...xVals) <= 1e-9) {
      return true;
    }
    return false;
  }

  const parts = Array.isArray(graph.parts) ? graph.parts : [];
  const links = Array.isArray(graph.links) ? graph.links : [];
  if (parts.length === 0) return true;
  return parts.some(isFlaggedItem) || links.some(isFlaggedItem);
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
  if (hasUnresolvedReviewFlags(graph)) {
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
  if (graph.content_kind === "math_graph" && pack.schema_version !== "1.1") return false;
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
