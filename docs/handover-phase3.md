# Phase 3 Handover Guide (Yashika → Divendraa)

> **Release status:** Handover manifests strictly distinguish **content approval** from **complete student release readiness** (zero schema changes required):
> - **`"dev_draft_only"`** — graph or any pack is unapproved (`content_approved: false`, `student_release_ready: false`, `is_dev_draft_only: true`). Student mode **must reject** these (`shared/canonicalHash.ts`).
> - **`"content_approved_missing_assets"`** — graph + packs are approved (`content_approved: true`, `is_dev_draft_only: false`), **but mandatory audio clips are still missing** (`student_release_ready: false`, `missing_assets: ["audio_clips"]`). Useful for Phase 4–6 integration while audio is being recorded — **not** ready to ship to students.
> - **`"approved_student_ready"`** — graph + packs are approved **AND** all expected audio clips are present (`student_release_ready: true`, `missing_assets: []`, `audio_status: "complete"`).

## 1. Exported Bundle Layout (`dist/handover/`)

Run the exporter locally without calling Gemini:

```bash
# Development preview ONLY (blocks student mode via is_dev_draft_only=true):
python -m pipeline.run_phase3 --module all --export-only --dev-draft

# Approved JSON handover (succeeds once content is approved; labels missing audio honestly):
python -m pipeline.run_phase3 --module all --export-only

# Final student-release build (hard-blocks if ANY audio clip is missing):
python -m pipeline.run_phase3 --module all --export-only --require-complete-assets
```

Output directory:

```text
dist/handover/
├── index.json
├── reflex_arc/
│   ├── manifest.json
│   ├── reflex_arc.graph.json
│   ├── reflex_arc.en.json
│   └── reflex_arc.ta.json
├── human_blood_circulation/
│   ├── manifest.json
│   ├── human_blood_circulation.graph.json
│   ├── human_blood_circulation.en.json
│   └── human_blood_circulation.ta.json
└── position_time_graph/
    ├── manifest.json
    ├── position_time_graph.graph.json
    ├── position_time_graph.en.json
    └── position_time_graph.ta.json
```

*Raw copyrighted NCERT textbook scans are **never** included in exported bundles (`raw_image_included: false`).*

## 2. Verification Rules in Phases 4–6 (TypeScript PWA)

1. Verify every `*.graph.json` and `*.<lang>.json` with `shared/canonicalHash.ts`:
   - `verifyGraphApproval(graph)` must return `true` in student mode (checks `status === "approved"`, exact SHA-256 match, and **zero unresolved review flags**).
   - `verifyLanguagePackApproval(pack, graph)` must return `true` (rejects `is_dev_draft_only === true`, `status !== "approved"`, stale `linked_graph_hash`, or modified text).
2. **Integrity vs. identity:** Canonical SHA-256 digests prove **tamper detection only** — not cryptographic teacher identity (no authentication/signing service exists in this hackathon build).
3. **Focus Mode z-order:** `manifest.json` reports `overlapping_bbox_pairs` directly from the graph (`reflex_arc` and `human_blood_circulation` both contain overlapping/nested boxes). Render larger boxes first so smaller nested boxes stay selectable on top.
4. **Coordinate invariance:** For `position_time_graph` (`content_kind: "math_graph"`), resizing the image scales `image_x`/`image_y` overlays **only** — never modify `math_x`/`math_y` values in the accessible HTML `<table>` or narration.
5. **Tamil English-term button:** Use each part's `english_term` field (kept in English inside `*.ta.json`).

## 3. Pending Human & Media Tasks (Honest Boundary)

| Item | Current Status |
| --- | --- |
| Reference graph human approval (`reflex_arc`, `human_blood_circulation`, `position_time_graph`) | Pending — all 3 stay `status: "draft"` |
| Bilingual EN/TA terminology review | Pending — cross-checked draft glossary in `lessons/glossary/ta_terms.json` |
| Recorded audio clips (`audio_status: "pending_recording"`) | **0 / 130 recorded** (`65` EN + `65` TA across the 3 reference triples; actual count tracked per `manifest.json`) |
| `human_blood_circulation` raw AI draft route | Empty `guided_route` (hand-encoded reference route exists in `lessons/reference/human_blood_circulation.graph.json`) |
| Divendraa `v1.1` schema confirmation & blind/low-vision tester outreach | Pending team confirmation |
| Optional P2 DBpedia lookup | Not started (optional, non-blocking) |

## 4. Known Phase 2/3 Technical Limits

- Structural validation success (`valid=True`) does **not** guarantee scientific accuracy; self-reported AI confidence scores cannot replace human review.
- Pure-Pillow math CV extraction supports clean straight-on **first-quadrant** (`x_min >= 0, y_min >= 0`) blue-stroke graph-paper plots only.
- `evaluate_science_extraction()` reports both topology-only `(from, to)` metrics and relation-type-aware `typed_link_*` metrics (`930d9e1`), and `metadata_change_count` is separated from semantic `human_correction_count`.
- Undetected math graph strokes omit the tick instead of fabricating `y_min`, flag spanning segments `needs_attention=True`, and raise `ValueError` if zero ticks are detected (`930d9e1`).
- Pillow `<= 13.0.0` advisory `GHSA-rr9w-vmjp-9cg9` is documented in `requirements.txt` (`PIL.ImageMath` is never imported or called).
- `HTMLMediaElement.playbackRate` changes recorded audio clip speed only — never TalkBack speech rate.
