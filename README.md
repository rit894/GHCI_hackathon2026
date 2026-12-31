# Diagram Walkthrough

Explore the relationships in **science diagrams and a linear mathematical graph** independently—**offline**, built on a shared **structured JSON knowledge representation** with **Tamil as the primary demonstration language**, **English scientific/mathematical terminology support**, future extensibility to other Indian languages, and **Android TalkBack-first** design.

> Built for **GHCI 2026 (GHCI 27 Hackathon)** · Internal freeze target: **1 January 2027** *(proposed)* · Official submission deadline: **3 January 2027** *(exact time per official rules)*. See the full technical plan in [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) and the consolidated Word document in [`docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`](docs/GHCI_Diagram_Walkthrough_Master_Plan.docx).
>
> **Status (27 December 2026):** **[PR #3](https://github.com/rit894/GHCI_hackathon2026/pull/3) is merged into `main` (`3e665502`) as an internal development baseline.** On **`yashika/phases-1-3`**, **Phases 1–2 are hardened (`60d5ff1e`, `930d9e1` — typed link eval, separated `metadata_change_count`, removed `y_min` fallback, Pillow advisory note), and Phase 3 tooling (`approval.py`, `lesson_generator.py`, `export_handover.py`, `run_phase3.py`, `docs/handover-phase3.md`, `test_phase3_pipeline.py`) is implemented and live-tested in `--dev-draft` mode across all 3 modules (`lessons/generated/`).** **ALL reference triples, raw AI drafts, and generated EN/TA packs remain strictly unapproved (`status: "draft"`, `is_dev_draft_only: true`).** Verified: **`100 passed, 1 skipped` Python tests** (`99 passed, 1 skipped, 1 deselected` clean-clone) and **`10/10` TS interop groups**. **Pending:** human/teacher sign-off on reference graphs, bilingual EN/TA wording review, audio recording (`0/130` clips), optional P2 DBpedia lookup, Divendraa `v1.1` schema confirmation & PWA completion (Phases 4–6), and Vishanth's QA/learner testing & submission (Phases 7–9).

## Three Required Hackathon Modules

| # | Module | Relationship Focus | Source | Current State (`main` — dev draft) |
| --- | --- | --- | --- | --- |
| 1 | **Reflex arc** (`reflex_arc`) | Sequential biological chain (+ branch to brain) | NCERT Class 10 Science (Reprint 2026–2027), Ch. 6, Fig. 6.2, p. 103 | Draft JSON (`v1.0`), `image.sha256`, tests passing *(awaiting human review)* |
| 2 | **Human blood circulation** (`human_blood_circulation`) | Cyclic / interconnected biological loop | NCERT Class 10 Science (Reprint 2026–2027), Ch. 5, Fig. 5.11, p. 92 | Draft JSON (`v1.1`), `image.sha256`, tests passing *(awaiting human review)* |
| 3 | **Position–Time graph** (`position_time_graph`) | Constant positive velocity (`20 m/s`), linear axes, ticks, coordinates & slope | NCERT – *Exploration: Textbook of Science for Grade 9* (English medium, First Edition, April 2026), Ch. 4, Fig. 4.11(c), p. 58 | Draft JSON (`v1.1` `linear_cartesian`), `image.sha256`, tests passing *(awaiting human review)* |

*Tamil-medium science/math textbooks serve as optional terminology references to verify AI-drafted Tamil terms. Raw textbook scans stay local and gitignored.*

## Problem & Target Audience

Textbooks convey core ideas through **arrows, cycles, plotted points, axes, and trends**—not isolated names. Standard alt-text and captions often miss connections and numerical relationships, forcing blind and low-vision learners to rely on sighted help.

- **Target audience:** Blind and low-vision Tamil-speaking students (ages 14–16, Classes 9–10) using Android TalkBack, extensible to other Indian languages.
- **Core barrier:** Inaccessible directional, cyclic, and numerical relationships—compounded by scarce Tamil accessible resources and intermittent connectivity.

## Dual-Track Architecture

- **Biological science diagrams:** Upload → preprocess → Gemini VLM extracts parts/links/regions → `Pydantic`/hash checks → **mandatory human scientific verification** → EN & AI-translated TA content *(optional P2 DBpedia terminology cross-check)* → language check & audio → approved offline package.
- **Linear Cartesian mathematical graphs:** Upload → preprocess → identify axes, ticks, origin, units, labels → VLM + **lightweight OCR/CV/deterministic numerical calibration** → plotted points, segments, trends, intercepts → JSON separating **image coordinates** vs. **mathematical coordinates** → automated numerical & structural validation → **mandatory human mathematical verification** → EN/TA explanations, accessible data table, quiz & audio → approved offline package.
- **Unified student app:** React, TypeScript, and Vite installable offline PWA delivering TalkBack-first semantic navigation, spoken coordinates, accessible data tables, quizzes, and revision with **zero live AI on the student’s phone**.

> **Key rule:** Image coordinates (normalised `[0, 1]`, top-left origin) drive rendering and Focus Mode; **mathematical coordinates** store real numerical values (including negatives). Resizing an image **never** changes mathematical values.

## Student Experience *(Planned Features)*

| Feature | Priority | Modules | Behaviour |
| --- | --- | --- | --- |
| Overview, Back & Overview | P0 | All 3 | Introduces diagram/graph structure and supports safe return |
| Guided & free exploration | P0 | All 3 | Approved route (cycle completion for blood circulation; point order for math) + semantic buttons |
| Axes, coordinates & trends | P0 | Math | Explore X/Y axes, units, plotted points, verified `(X, Y)` coordinates, trends & intercepts |
| Numerical data table | P0 | Math | Screen-reader-compatible HTML data table matching verified plotted values |
| Where am I? | P0 / P1 | All 3 | Current item, previous item, connections/axis context + (P1) on-demand verified spatial description |
| Tamil / English & English term | P0 | All 3 | Choose approved TA or EN pack before a lesson; English term button in Tamil mode |
| Audio & playback speed | P0 / P1 | All 3 | On-demand play/pause/replay (no autoplay, 1 clip); P1 speed `0.75x`, `1.0x`, `1.25x`, `1.5x` via `HTMLMediaElement.playbackRate` (TalkBack rate independent) |
| Focus Mode & optional zoom | P1 / P2 | All 3 | Highlight selected part/point/segment, non-colour outline, dimming **Off / Low / Medium / High** keeping axis labels/numbers readable; P2 region zoom |
| Haptic feedback | P2 (exp.) | All 3 | Off by default, opt-in + **Preview vibration**, explicit activation only, cooldown, fallback, release-gated |
| Quiz & Revision | P0 | All 3 | Relationship (science) & axis/point/trend/variable (math) questions; wrong answers revisit missed link/point |

## Key Enhancements & Constraints

- **Responsive coordinate scaling (P0 for spatial):** Shared top-left `(0, 0)` normalised coordinates mapped from actual rendered image dimensions/offsets; never blocks non-visual navigation or haptics.
- **DBpedia multilingual enrichment (P2 — optional, Owner: Yashika):** Authoring-time terminology lookup (Wikidata alternative), cross-checked against Tamil-medium textbooks and teacher-approved before caching in language packs. Never inserts external relationships into textbook graphs; pipeline continues if unavailable; **zero runtime calls, no graph DB, no mandatory SPARQL server**.
- **TalkBack-aware haptic feedback (P2 — experimental):** Disabled by default; never triggers on focus/swipe/scroll/passive exploration; never alters TalkBack settings; excluded if testing shows confusion, discomfort, or insufficient benefit.

## Planned Tech Stack

| Layer | Choice |
| --- | --- |
| Pipeline & math calibration | Python 3.11+, Gemini VLM API, lightweight OCR/CV + deterministic linear calibration, `Pillow`, `Pydantic >=2.10`, SHA-256 (`shared/canonicalHash.ts`), `pytest` |
| Multilingual enrichment (P2, opt.) | DBpedia (or Wikidata) at authoring time only — cached into language packs; no graph DB, no mandatory SPARQL server |
| Data format | Two-file JSON (`*.graph.json` with backwards-compatible `content_kind: "science_diagram" | "math_graph"` + `*.<lang>.json` packs) |
| Student app & offline | React, TypeScript, Vite (HTTPS PWA) + Service Worker caching all 3 lessons, tables, spatial text & audio |
| Out of scope | Accounts, database, graph DB, runtime server, fine-tuning, live chatbot, live AI translation, AI segmentation model |

## Team Ownership & Proposed Schedule

Work runs sequentially across 9 phases (**proposed internal milestones** between 26 Dec 2026 and **1 Jan 2027 internal freeze**; **official submission deadline: 3 January 2027** — exact time per official rules).

| Phases | Owner | Responsibilities | Current State |
| --- | --- | --- | --- |
| Phases 1–3 | Yashika (`@Yashika016`) | Select linear math graph; extend JSON/math validation & OCR/CV calibration; `reflex_arc` + `human_blood_circulation` + `position_time_graph`; optional P2 DBpedia; teacher review & TA/EN packs | Phases 1–2 merged (`3e665502`) & hardened (`60d5ff1e`, `930d9e1`); Phase 3 code + live `--dev-draft` EN/TA generation verified (`100 passed / 1 skipped` pytest, `10/10` TS interop) on `yashika/phases-1-3`; human approvals, `0/130` audio & optional DBpedia pending |
| Phases 4–6 | Divendraa (`@divyendrhaa`) | React/TS/Vite HTTPS PWA for all 3 modules; responsive scaling; axes/points/tables/quiz/revision; P1 speeds; Focus Mode; offline SW; P2 haptics | Not started (`divendraa/phases-4-6` 11+ commits behind `main` — pull `main` and start now in dev-draft mode) |
| Phases 7–9 | Vishanth (`@vishanth14`) | QA across all 3 modules (math accuracy, TalkBack, airplane mode, resize); counterbalanced learner evaluation vs. fair text/table baseline; demo, slides & submission | Not started (`vishanth/phases-7-9` 11+ commits behind `main` — pull `main` and prep baselines/consent now) |

## How We Collaborate (Branches & PRs)

`main` is kept clean and reviewed — please don't push directly to `main`.

1. Pull the latest `main`.
2. Work and commit on your branch:
   - Yashika (`@Yashika016`): `yashika/phases-1-3`
   - Divendraa (`@divyendrhaa`): `divendraa/phases-4-6`
   - Vishanth (`@vishanth14`): `vishanth/phases-7-9`
3. Push your branch to GitHub.
4. Open a **Pull Request** into `main` when a change or phase is ready (if editing on GitHub's web UI, choose *"Create a new branch for this commit and start a pull request"*).
5. Get **1 review approval**, merge into `main`, and let the next teammate pull `main` before starting.

## Live AI Extraction Accuracy *(Raw vs. Snapped)*

| Module · Model / Prompt | Raw AI / Unsnapped Accuracy | Tick-Snapped Accuracy | Notes |
| --- | --- | --- | --- |
| `reflex_arc` · `gemini-3.5-flash-lite` (`p2.1`) | Node F1 `0.8571`, Link F1 `0.8333` (`valid=True`) | N/A | Missed `stimulus` & `message_to_brain`; `16` full-dict diffs |
| `reflex_arc` · `gemini-3.8-flash` (`p2.1`) | Node F1 `0.5333`, Link F1 `0.1667` (`valid=True`) | N/A | `spinal_cord` isolated (`2` warnings); `19` full-dict diffs |
| `human_blood_circulation` · `gemini-3.5-flash-lite` (`p2.2`) | Node F1 `0.7059`, Link F1 `0.2222` (`valid=True`) | N/A | Collapsed heart halves; **empty `guided_route` warning**; `22` full-dict diffs |
| `position_time_graph` · `gemini-3.5-flash-lite` (`p2.0`) | **`valid=False`** (`6` `CALIBRATION_POINT_MISMATCH`, `x_scale_correct=False`) | Stored `MAE=0.0 m` *(distorted by `x_max=6.5`)* | Baseline failure caught by validator |
| `position_time_graph` · `gemini-3.5-flash-lite` (`p2.2`) | **Raw unsnapped CV:** `MAE=1.2937 m`, `max=1.7028 m` (`valid=True`) | **Snapped:** `MAE=0.0 m`, `max=0.0 m` *(tolerance-gated)* | Saved separately in `raw_vs_snapped_metrics.json` |

*All 5 raw AI drafts live in `lessons/drafts/` (`status: "draft"`); zero teacher approvals exist yet.*

## Known Limitations & Future Scope

**Current limitations & evaluator disclosures:**
- **Audio provenance & attribution:** All 130 narration audio clips (65 EN + 65 TA) are AI-generated text-to-speech created with ElevenCreative by ElevenLabs (elevenlabs.io, Free tier — non-commercial use only; exact internal speech model ID not recorded). *(Note: audio files are staged outside Git on `main` via release `audio-assets-v1`, not stored on this branch.)*
- **Not yet built:** Phase 3 teacher approvals & `130` recorded audio clips (`65` EN + `65` TA), student PWA (Phases 4–6), QA/learner evaluation (Phases 7–9), and optional P2 DBpedia lookup.
- **Skipped physical-image test:** `test_math_extractor_recovers_real_fig_4_11c_points` (`@pytest.mark.local_scan`) is skipped on clean clones because raw NCERT scans (`data/raw_scans/`) remain local and gitignored (integrity checked via `image.sha256` when present locally).
- **Structural validity ≠ scientific accuracy:** `valid=True` can still miss nodes/links (`gemini-3.8-flash` skipped `spinal_cord`), and self-reported Gemini confidence (e.g., `0.99` on `IoU = 0.0` boxes) cannot replace human review.
- **Evaluator & CV updates (`930d9e1`):** `evaluate_science_extraction()` now reports both topology-only and relation-type-aware (`typed_link_*`) metrics; `metadata_change_count` is separated from semantic `human_correction_count`; undetected math graph strokes no longer fall back to `y_min` (ticks are omitted, spanning segments flagged `needs_attention=True`, and zero detections raise `ValueError`). Pillow `<= 13.0.0` advisory `GHSA-rr9w-vmjp-9cg9` is documented in `requirements.txt` (mitigated: `PIL.ImageMath` is never imported).
- **Release-readiness separation (`export_handover.py`):** Handover manifests separate **content approval** from **complete student release readiness** (`dev_draft_only` → `content_approved_missing_assets` when approved content still lacks audio → `approved_student_ready` only when content is approved **and** all expected audio clips are recorded). Use `--require-complete-assets` to hard-block incomplete student-release builds; `raw_image_included: false` keeps copyrighted NCERT scans local (`image_asset_status: "external_local_required"`).
- **CV math extractor scope:** Pure-Pillow grid detection supports clean straight-on **first-quadrant** (`x_min >= 0, y_min >= 0`) blue-stroke graph-paper plots only; negative-axis 4-quadrant plots raise `ValueError` and require manual annotation.
- **Integrity vs. identity:** Canonical SHA-256 hashes prove **tamper detection**, not cryptographic teacher identity (no authentication/signing system exists). `review_app.py` binds strictly to `127.0.0.1` with CSRF/Host/Origin/CSP/atomic-write hardening (`60d5ff1e`).
- **Platform limits:** DBpedia coverage/licenses vary; Vibration API varies by device; `HTMLMediaElement.playbackRate` does not affect TalkBack speech rate; `human_blood_circulation` AI draft has an empty `guided_route` requiring human correction.

**Future scope (outside current hackathon):**
- Complex polynomial curves, logarithmic graphs, exponential graphs, and 3D mathematical graphs.
- Advanced pitch-based sonification and automatic function reconstruction.
- Additional graph and chart types (bar, pie, histogram, scatter with trendlines).
- Additional Indian languages (Hindi, Telugu, Kannada, Malayalam; 3-letter ISO-639-2 codes where needed), advanced AI segmentation masks, and additional subjects/diagrams.

## Repository Structure

```text
.
├── README.md
├── .env.example                 # Empty local Gemini template (never commit .env)
├── .gitignore                   # Blocks .env, data/raw_scans/, venvs & caches
├── pytest.ini
├── requirements.txt
├── docs/
│   ├── content-scope.md
│   ├── design-and-build-plan.md
│   ├── format-notes.md
│   ├── handover-phase3.md       # Phase 3 -> Divendraa offline bundle guide
│   └── GHCI_Diagram_Walkthrough_Master_Plan.docx
├── pipeline/                    # Phase 1–3 Python pipeline, CV, evaluator, review UI, generator & export
├── shared/
│   └── canonicalHash.ts         # Browser/Node canonical SHA-256 + approval/flag enforcement
├── lessons/
│   ├── glossary/ta_terms.json
│   ├── reference/               # 3 draft module triples ({graph,en,ta}.json — unapproved)
│   ├── drafts/                  # 5 preserved raw AI draft graphs (unapproved)
│   └── generated/               # 6 live Phase 3 --dev-draft EN/TA packs (unapproved)
├── data/
│   └── sample_eval/             # 5 live initial_ai_raw evals + 1 raw-vs-snapped metrics file
└── tests/                       # 101 pytest tests (100 passed, 1 skipped) + 10 TS interop groups
```
