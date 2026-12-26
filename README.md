# Diagram Walkthrough

Explore the relationships in **science diagrams and a linear mathematical graph** independently—**offline**, built on a shared **structured JSON knowledge representation** with **Tamil as the primary demonstration language**, **English scientific/mathematical terminology support**, future extensibility to other Indian languages, and **Android TalkBack-first** design.

> Built for **GHCI 2026 (GHCI 27 Hackathon)** · Internal freeze target: **1 January 2027** *(proposed)* · Official submission deadline: **3 January 2027** *(exact time per official rules)*. See the full technical plan in [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) and the consolidated Word document in [`docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`](docs/GHCI_Diagram_Walkthrough_Master_Plan.docx).
>
> **Status (26 December 2026):** On **`main`**, this repository contains documentation and GitHub workflow only. On **`yashika/phases-1-3` (open [PR #3](https://github.com/rit894/GHCI_hackathon2026/pull/3), not yet merged)**, **Phase 1 and Phase 2 are implemented and tested (unapproved drafts)**: backwards-compatible `v1.0`/`v1.1` schemas (`content_kind`, `MathSpec`, optional `spatial_description`, `image.sha256`), structural & mathematical validation (`AUDIT-01`–`AUDIT-12`, `NEW-01`–`NEW-10`), cross-language hashing (`shared/canonicalHash.ts`, **10/10** TS interop groups), Phase 2 extraction/calibration/evaluation/review pipeline (`image_prep.py`, `prompts.py` v2.3, `extractor.py`, `math_extractor.py`, `evaluator.py`, `review_app.py`, `run_phase2_eval.py`), **live Gemini evaluation reports for all 3 required modules** (`data/sample_eval/`), live browser review testing (`AUDIT-16`), and **`83/83` Python tests** (`82 passed, 1 deselected` clean-clone). **Optional P2 DBpedia enrichment, teacher/reviewer sign-off, tester outreach, audio recording, Divendraa schema freeze, and Phases 3–9 are not started yet.**

## Three Required Hackathon Modules

| # | Module | Relationship Focus | Source | Current State (PR #3) |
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
| Phases 1–3 | Yashika (`@Yashika016`) | Select linear math graph; extend JSON/math validation & OCR/CV calibration; `reflex_arc` + `human_blood_circulation` + `position_time_graph`; optional P2 DBpedia; teacher review & TA/EN packs | Phases 1–2 implemented & live-evaluated (`83/83` pytest, `82` clean-clone, `10/10` TS interop) on `yashika/phases-1-3`; approvals, optional DBpedia & Phase 3 pending |
| Phases 4–6 | Divendraa (`@divyendrhaa`) | React/TS/Vite HTTPS PWA for all 3 modules; responsive scaling; axes/points/tables/quiz/revision; P1 speeds; Focus Mode; offline SW; P2 haptics | Not started (`divendraa/phases-4-6` behind `main`) |
| Phases 7–9 | Vishanth (`@vishanth14`) | QA across all 3 modules (math accuracy, TalkBack, airplane mode, resize); counterbalanced learner evaluation vs. fair text/table baseline; demo, slides & submission | Not started (`vishanth/phases-7-9` behind `main`) |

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

## Known Limitations & Future Scope

**Current limitations & Phase 2 evaluation disclosures:**
- Phase 1 reference JSONs and Phase 2 pipeline/live evaluations sit on `yashika/phases-1-3` (open PR #3), awaiting review, Divendraa's `v1.1` schema confirmation, and human sign-off. Student PWA (Phases 4–6), QA/learner evaluation (Phases 7–9), recorded audio clips, and optional P2 DBpedia lookup are not built yet.
- **Human blood circulation AI draft** (`human_blood_circulation.gemini-3.5-flash-lite.p2.2.raw_ai.graph.json`) has an **empty `guided_route` requiring human correction** (Gemini returned 8 links for 7 parts; the pipeline refused to save a broken route and approval stays blocked until a valid route is set).
- **Structural validation success (`valid=True`) does not guarantee scientific accuracy** — e.g., `reflex_arc` (`gemini-3.8-flash`) passed with 0 errors but skipped `spinal_cord` links (`ISOLATED_PART` warning), and `human_blood_circulation` (`gemini-3.5-flash-lite`) collapsed heart halves into one node and omitted two outer vessels.
- **Self-reported Gemini confidence scores cannot replace human verification** — e.g., `gemini-3.5-flash-lite` reported `confidence: 0.99` on blood-circulation parts whose bounding boxes had `IoU = 0.0`.
- **All extracted drafts and reference JSONs remain strictly unapproved (`status: "draft"`)**. Teacher/human approval of the reference graphs remains a mandatory **Phase 3 prerequisite**.
- **Math graph CV error reporting:** For `position_time_graph` (`gemini-3.5-flash-lite`, p2.2), **raw unsnapped CV error** is `mean=1.2937 m`, `max=1.7028 m` (within `tolerance=2.0 m`), distinct from **snapped error** `mean=0.0 m`, `max=0.0 m` (saved separately in `data/sample_eval/position_time_graph.gemini-3.5-flash-lite.p2.2.raw_vs_snapped_metrics.json`). Snapping is derived dynamically from uniform `y_tick_spacing` and tolerance-gated so valid intermediate points between ticks are never blindly distorted.
- VLMs alone cannot guarantee exact numerical measurements (requires CV + deterministic calibration + human review). DBpedia coverage/licenses vary. Vibration API varies by device; `HTMLMediaElement.playbackRate` does not affect TalkBack speech rate; raw NCERT scans remain gitignored locally (integrity checked via `image.sha256` when present locally).

**Future scope (outside current hackathon):**
- Complex polynomial curves, logarithmic graphs, exponential graphs, and 3D mathematical graphs.
- Advanced pitch-based sonification and automatic function reconstruction.
- Additional graph and chart types (bar, pie, histogram, scatter with trendlines).
- Additional Indian languages (Hindi, Telugu, Kannada, Malayalam; 3-letter ISO-639-2 codes where needed), advanced AI segmentation masks, and additional subjects/diagrams.

## Repository Structure

```text
.
├── README.md
└── docs/
    ├── design-and-build-plan.md
    └── GHCI_Diagram_Walkthrough_Master_Plan.docx
```

*Phase 1 code and `reflex_arc` drafts (`pipeline/`, `shared/`, `lessons/`, `tests/`, `docs/content-scope.md`, `docs/format-notes.md`) currently sit in open [PR #3](https://github.com/rit894/GHCI_hackathon2026/pull/3) on `yashika/phases-1-3`.*
