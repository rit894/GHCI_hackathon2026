# Phase 3 Handover Guide (Yashika → Divendraa)

> **Release status on `main`:** Handover manifests strictly distinguish **content approval** from **complete student release readiness** (see [`format-notes.md`](format-notes.md) for JSON schema, canonical SHA-256 rules, and coordinate calibration):
> - **`"dev_draft_only"`** — graph or any pack is unapproved (`content_approved: false`, `student_release_ready: false`, `is_dev_draft_only: true`). Student mode **must reject** these (`shared/canonicalHash.ts`).
> - **`"content_approved_missing_assets"`** — graph + packs are approved (`content_approved: true`, `is_dev_draft_only: false`), **but mandatory audio clips are still missing** (`student_release_ready: false`, `missing_assets: ["audio_clips"]`).
> - **`"approved_student_ready"`** — graph + packs are approved **AND** all 130 expected MP3 clips are staged in `lessons/audio/` (`student_release_ready: true`, `missing_assets: []`, `audio_status: "complete"`). On a clean clone, download `audio_assets_130.tar.gz` from Release `audio-assets-v1` into `lessons/audio/` and run `python scripts/verify_audio_assets.py` before running `--require-complete-assets` or `npm run build:release` (see [`AUDIO_DEPLOYMENT.md`](AUDIO_DEPLOYMENT.md)).

## 1. Exported Bundle Layout (`dist/handover/`)

Run the exporter locally without calling Gemini:

```bash
# Development preview ONLY (blocks student mode via is_dev_draft_only=true):
python -m pipeline.run_phase3 --module all --export-only --dev-draft

# Approved JSON handover (succeeds once content is approved; labels missing audio honestly):
python -m pipeline.run_phase3 --module all --export-only

# Final student-release build (hard-blocks if ANY of the 130 MP3 clips is missing):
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

## 2. Verification & Runtime Rules in Phases 4–6 (`src/` on `main`)

1. **Approval & SHA-256 locks (`shared/canonicalHash.ts`):** `verifyGraphApproval(graph)` and `verifyLanguagePackApproval(pack, graph)` verify `status === "approved"`, `is_dev_draft_only === false`, matching SHA-256 hashes, and zero unresolved review flags. Canonical digests prove **tamper detection only** — not cryptographic teacher identity.
2. **Coordinate calibration & invariance ([`docs/format-notes.md`](format-notes.md)):** `position_time_graph` calibrates two anchor pairs per linear axis (`axes` + `calibration`) and stores `[0, 1]` top-left normalized image coordinates (`image_x`, `image_y`, `bbox`) separately from real-unit `math_x`/`math_y` values so resizing or `2×` zoom never modifies plotted numbers or the accessible HTML `<table>`.
3. **Focus Mode z-order:** `manifest.json` reports `overlapping_bbox_pairs` (`reflex_arc` and `human_blood_circulation`). `DiagramCanvas.tsx` renders larger boxes underneath smaller nested boxes.
4. **Access, Guest Mode, Offline Session & Back Navigation:** `#/` opens the public Landing Page; `#/login` supports both Supabase Auth (caching `dw:offline:user:v1` for offline restart/token expiry) and Guest Mode (`#btn-auth-guest` *"Continue without signing in"*). `<Access />` registers `sw.js` when `activeView !== 'home'`, and `LessonWorkspace.tsx` manages `history.pushState`/`popstate` entries for Back navigation inside lessons.
5. **Tamil English-term button:** Uses each part's `english_term` field (kept in English inside `*.ta.json`).

## 3. Current Content, Integration & Pending External Verification

| Item | Current Status |
| --- | --- |
| Reference graph & pack approval (`reflex_arc`, `human_blood_circulation`, `position_time_graph`) | **Approved on `main`** (`Aruna P., Amrita Vidyalayam`, 28 Dec 2026 + coordinator Tamil confirmation 30 Dec 2026; printed `R2` & `M2`/`M3`/`M5` visual checks retained as caveats) |
| Bilingual EN/TA audio clips | **130 / 130 AI-generated TTS MP3 clips verified** (`65` EN + `65` TA in Release `audio-assets-v1` / `lessons/audio_manifest.json`; *not* human recordings; 3 Tamil `"வி"`/`"vi"` quirks noted) |
| Student PWA integration (Phases 4–6) | **Merged on `main`** (`src/`; includes guest mode, offline session cache, Back history, Focus Mode, `2×` zoom, audio speeds) |
| Optional P2 DBpedia lookup | **Not implemented** (optional, non-blocking) |
| Physical Android TalkBack QA & consented pilot | **Pending** (physical phone + learner testing not yet performed) |

## 4. Known Phase 2/3 & Runtime UI Limits

- Structural validation success (`valid=True`) does **not** guarantee scientific accuracy; self-reported AI confidence scores cannot replace human review.
- Pure-Pillow math CV extraction supports clean straight-on **first-quadrant** (`x_min >= 0, y_min >= 0`) blue-stroke graph-paper plots only.
- `evaluate_science_extraction()` reports both topology-only `(from, to)` metrics and relation-type-aware `typed_link_*` metrics (`930d9e1`), and `metadata_change_count` is separated from semantic `human_correction_count`.
- Undetected math graph strokes omit the tick instead of fabricating `y_min`, flag spanning segments `needs_attention=True`, and raise `ValueError` if zero ticks are detected (`930d9e1`).
- Pillow `<= 13.0.0` advisory `GHSA-rr9w-vmjp-9cg9` is documented in `requirements.txt` (`PIL.ImageMath` is never imported or called).
- `reflex_arc` sets `spatial_description: null` on all 8 parts (only the fallback note displays); `position_time_graph` `intercept_note` is hidden when `lang !== 'en'`; `math_spec.variable_relationship` is not rendered in the UI.
- `HTMLMediaElement.playbackRate` changes recorded audio clip speed only — never TalkBack speech rate.
