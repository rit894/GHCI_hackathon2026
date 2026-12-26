# Diagram Walkthrough: design and build plan

Three-person team plan · written 25 December 2026 · updated 26 December 2026

**Hackathon:** GHCI 2026 (GHCI 27 Hackathon) · **Domain:** Accessible Learning · **Internal freeze target:** 1 January 2027 *(proposed)* · **Official submission deadline:** 3 January 2027 *(exact submission time to be confirmed against official rules)*

Diagram Walkthrough enables blind and low-vision Tamil-speaking Class 9–10 students to independently explore, navigate, and understand **three representative educational modules** — sequential biological diagrams, cyclic biological diagrams, and a linear Cartesian mathematical graph — offline, using a shared structured JSON representation with Tamil as the primary demonstration language, English scientific/mathematical terminology support, and future extensibility to other Indian languages. AI drafts each lesson, qualified human reviewers verify every relationship and numerical value, and the student’s phone runs only approved offline content.

> **Repository implementation status (audited 26 December 2026):**
> - **`main` (`6ba503c1` → updated by this commit):** Documentation and GitHub workflow only (`README.md`, `docs/design-and-build-plan.md`, `docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`).
> - **Branch `yashika/phases-1-3` (open PR #3 — not yet merged):**
>   - **Phase 1 complete in draft form** (`AUDIT-01`–`12`, `NEW-01`–`10`): `pipeline/{__init__,hashing,schemas,validator}.py` (`v1.0`/`v1.1` `content_kind`, `MathSpec`, `image.sha256`), `shared/canonicalHash.ts`, `lessons/glossary/ta_terms.json`, unapproved draft reference packs for all 3 modules (`reflex_arc`, `human_blood_circulation`, `position_time_graph`), `docs/{content-scope,format-notes}.md`.
>   - **Phase 2 implemented & live-evaluated** (`AUDIT-13`–`20`, `83/83` pytest, `82 passed, 1 deselected` clean-clone, `10/10` Node TS hash interop groups): `pipeline/{image_prep,prompts,extractor,math_extractor,evaluator,review_app,run_phase2_eval}.py`, `pytest.ini`, `tests/test_phase2_pipeline.py`, live Gemini `initial_ai_raw` reports in `data/sample_eval/` (5 original reports + separate raw-vs-snapped metrics report), raw AI draft graphs in `lessons/drafts/`, and live browser review testing (`AUDIT-16`). Schemas (`pipeline/schemas.py`), validators (`pipeline/validator.py`), and `shared/canonicalHash.ts` are **unchanged** in Phase 2.
>   - **Key Phase 2 honest disclosures:** `human_blood_circulation` AI draft has an **empty `guided_route` requiring human correction**; structural validation success (`valid=True`) does **not** guarantee scientific accuracy; Gemini self-reported confidence scores cannot replace human verification; **all extracted drafts and reference JSONs remain unapproved (`status: "draft"`)**; teacher approval of the reference graphs remains a mandatory **Phase 3 prerequisite**.
>   - **Not yet implemented:** Optional P2 DBpedia lookup script, Phase 3 teacher-verified EN/TA generation & handover, React/TypeScript/Vite student app (Phases 4–6), QA/learner tests (Phases 7–9), recorded audio, Divendraa schema freeze, and human approvals. Raw NCERT scans remain local and gitignored.

## Design principles

- Teach relationships, sequence, and numerical variation — not just isolated part names or raw pixels.
- Nothing reaches a student without human verification and approval.
- The student can always find out where they are (current node/point, axis context, incoming/outgoing links, and optional on-demand spatial description).
- TalkBack users come first; visuals support low-vision users.
- Keep scientific relationships, mathematical coordinates, and screen/image layout positions strictly separate.

## Revised project scope (three required modules)

| Module | Type | Source & Status | Focus |
| --- | --- | --- | --- |
| **1. Reflex arc** (`reflex_arc`) | Science diagram (`chain`) | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 6, Fig. 6.2, p. 103 · *Draft JSON in open PR #3* | Sequential biological relationships (+ branch arrow to brain) |
| **2. Human blood circulation** (`human_blood_circulation`) | Science diagram (`loop`) | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 5, Fig. 5.11, p. 92 · *Draft JSON in PR #3* | Cyclic and interconnected double-circulation biological relationships |
| **3. Position–Time graph** (`position_time_graph`) | Mathematical graph (`linear_cartesian`) | NCERT – *Exploration: Textbook of Science for Grade 9* (English medium, First Edition, April 2026), Ch. 4, Fig. 4.11(c), p. 58 · *Draft JSON in PR #3* | Numerical & spatial relationships (constant positive velocity `20 m/s`, axes, scale, coordinates, slope, origin) |

*Supplementary optional reference noted in PR #3:* **Human heart** (Ch. 5, Fig. 5.10, p. 92, `structure`) — cross-reference only, outside the three required modules.

## Priority classification and scope control

| Priority | Scope |
| --- | --- |
| **P0 — Core required scope** | All three modules (`reflex_arc`, `human_blood_circulation`, 1 verified linear Cartesian mathematical graph); accurate scientific relationships & calibrated mathematical values; human verification & SHA-256 approval invalidation; Tamil & English language packs; accessible TalkBack semantic navigation; accessible numerical data table for the math graph; core offline PWA access; relationship & mathematical comprehension assessments; reliable image-coordinate scaling wherever spatial overlays are rendered |
| **P1 — Previously agreed enhancements** | Adjustable recorded-audio playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`); Focus Mode (highlight + surrounding dimming) for low-vision students; human-verified on-demand spatial descriptions & improved *Where am I?* orientation |
| **P2 — Optional or experimental** | DBpedia optional multilingual terminology enrichment (Wikidata alternative); TalkBack-aware experimental haptic feedback; optional component/region zoom; discretionary visual controls |
| **Future scope** | Complex polynomial curves; logarithmic graphs; exponential graphs; three-dimensional mathematical graphs; advanced sonification; automatic function reconstruction; additional graph/chart types; additional Indian languages; advanced AI image segmentation masks; additional subjects and diagrams |

Mathematical graph interpretation for **one calibrated linear Cartesian graph** is now part of the **current required submission scope**, not future scope.

## Core architecture (dual-track authoring → unified offline student app)

Both **biological science diagrams** and **linear Cartesian mathematical graphs** share the same approval gates, language-pack model, SHA-256 integrity contract, and offline student PWA:

**Track A — Biological science diagrams (Stages 1–8):**
1. Upload cropped NCERT textbook diagram (kept local/gitignored).
2. Preprocess image (crop, pixel `W × H`, transform offsets).
3. Vision-language model (Gemini) extraction of parts, directed links, and physical-region positions.
4. Automated structural validation (`Pydantic`, duplicate-edge/self-loop checks, coordinate/bbox checks, SHA-256 hash).
5. **Mandatory human scientific verification** of every part, link, direction, and containment/branch arrow.

**Track B — Linear Cartesian mathematical graphs (Stages 1–11):**
1. Upload mathematical graph image (kept local/gitignored).
2. Preprocess image (deskew/crop, pixel `W × H`, transform offsets).
3. Identify axes (`X`, `Y`), tick marks, origin (when visible), units, and axis labels.
4. Extract numerical and spatial information (VLM supplemented with **lightweight OCR, computer vision, or deterministic calculations** — never assume a VLM alone extracts exact numbers reliably).
5. Calibrate image positions against verified numerical axis values (linear Cartesian axes only; positive calibration distances).
6. Identify plotted points, line segments, increasing/decreasing trends, intercepts (where present and verifiable), variable relationships, and uncertain/unreadable regions.
7. Generate structured backwards-compatible JSON separating image coordinates from mathematical coordinates.
8. Perform automatic mathematical and structural validation (ranges, directions, ticks, calibration, points, segments, trends, negatives, uncertainty flags, SHA-256 hash).
9. **Mandatory human mathematical verification** of every axis, unit, scale, plotted value, trend, and intercept before drafting prose.

**Shared delivery pipeline (both tracks):**
10. AI drafts English explanations/assessments and AI-powered English-to-Tamil translation from verified structure/values only *(optionally enriched with P2 DBpedia/Wikidata terminology references during authoring — never modifying textbook relationships or numerical values)*.
11. Qualified Tamil/English language & terminology check, spatial description check, and fluent-speaker audio recording.
12. Export approved offline lesson package (JSON + verified assets + locked canonical SHA-256 hashes).
13. Accessible React/TypeScript/Vite offline PWA delivering TalkBack-first exploration, numerical tables (for math), assessments, and targeted revision.

## Knowledge graph & backwards-compatible JSON data format

No graph database is introduced; the JSON-based design remains the primary internal representation, preserving full compatibility with Python/`Pydantic`, SHA-256 approval integrity, and `shared/canonicalHash.ts`.

### Simplest backwards-compatible extension (`schema_version: "1.1"` proposed — code not yet modified)

- Keep existing `*.graph.json` + `*.<lang>.json` two-file layout.
- Add a top-level discriminator **`content_kind: "science_diagram" | "math_graph"`** (defaulting to **`"science_diagram"`** so existing `reflex_arc.graph.json` v1.0 remains 100% valid unchanged).
- For **`science_diagram`:** Preserve existing `parts`, `links`, `guided_route`, `image`, `source`, and `structure_review`.
- For **`math_graph`:** Keep `diagram_id`, `source`, `image`, `guided_route`, `structure_review`, and `*.<lang>.json` language packs (labels, explanations, audio, quiz, review status), and add a structured **`math_spec`** object supporting:
  - `graph_type`: `"linear_cartesian"` (extensible later to polynomial/log/exp/3D)
  - `graph_title` (language-neutral key or localised inside `overview.title`)
  - `axes`: `x` and `y` definitions (`label_key`, `min`, `max`, `unit`, `direction`, `origin_visible`, `tick_values`, `scale_type: "linear"`, `tick_spacing`, `uncertainty_note`)
  - `calibration`: verified anchor pairs mapping image positions `(image_x, image_y)` to numeric axis values (`math_value`) with positive calibration pixel/normalised distances and tolerance derived from readable resolution & tick spacing
  - `points`: unique point IDs, **image coordinates** (`image_x`, `image_y`, optional `bbox`), **mathematical coordinates** (`math_x`, `math_y`, negative values supported), `confidence`, `needs_attention`, `uncertainty_note`
  - `segments`: unique segment IDs, `from_point_id`, `to_point_id`, `trend` (`"increasing" | "decreasing" | "constant"`), `intercept_note` (where present & verifiable)
  - `variable_relationship`: short structured description key + human-review flag
  - `guided_route`: ordered sequence of point/segment/axis IDs for first-time learners

### Two strictly separate coordinate systems

| System | Purpose | Effect of Resizing Image |
| --- | --- | --- |
| **A. Image coordinates** (`normalised_x`, `normalised_y` in `[0, 1]`, top-left origin `(0, 0)`, `+x` right, `+y` down; optional `bbox`) | Responsive rendering, visual highlighting, interactive regions, Focus Mode | Scaled dynamically using actual rendered image dimensions and offsets |
| **B. Mathematical coordinates** (`math_x`, `math_y` in real axis units, including negative values) | Actual plotted numerical values, trends, intercepts, numerical data table, narration, quizzes | **Never changes** when the image is resized, rotated, padded, or zoomed |

## Mathematical graph validation & extraction evaluation (Yashika)

### Required validation checks (implemented in `pipeline/schemas.py` & `pipeline/validator.py`, `AUDIT-06`–`10`)

- Valid axis ranges (`min < max`, finite numbers) and consistent axis directions.
- Readable, verified scale information and positive calibration distances (reject zero/negative span).
- Consistency between tick marks, pixel spacing, and numerical values (within tolerance derived from source graph resolution & tick spacing).
- Valid plotted point coordinates (finite, within calibrated axis range or explicitly flagged), duplicate/invalid point rejection, and valid `from_point_id` / `to_point_id` segment references.
- Consistency between consecutive points’ `math_y` values and reported segment trends (`increasing` / `decreasing` / `constant`).
- Correct handling of negative mathematical coordinates and origin visibility.
- Flagging unreadable/uncertain numerical extraction for mandatory human review — **never fabricate missing values**.
- Mandatory human approval status and SHA-256 invalidation: any edit to approved mathematical values, scales, units, points, or segments cancels approval until re-reviewed.

### Extraction evaluation metrics (vs. manually verified reference data)

- **Science diagrams — mandatory:** Node precision/recall; directed edge precision/recall/F1; missed, invented, and reversed items; human correction count.
- **Science diagrams — supplementary (non-blocking):** Normalised centre-point distance error; bounding-box IoU where available.
- **Mathematical graphs:** Axis label accuracy; scale and unit correctness; point detection precision & recall; numerical coordinate error (checked against resolution/tick-based tolerance); trend classification accuracy; human correction count.

## What the student can do *(planned features)*

| Feature | Priority | Modules | Behaviour |
| --- | --- | --- | --- |
| Overview | P0 | All 3 | Explains what the diagram/graph shows (part/point count, variables/axes) |
| Guided route | P0 | All 3 | Walks approved path (announces cycle completion for blood circulation; meaningful point order for math graph) |
| Free exploration | P0 | All 3 | Semantic HTML buttons for incoming/outgoing links (science) or axes/points/segments (math) |
| Axis & coordinate exploration | P0 | Math | Explore X-axis and Y-axis, meanings/units, plotted points independently, spoken verified `(X, Y)` coordinates, trends, and verified intercepts/relationships |
| Accessible numerical data table | P0 | Math | Readable, screen-reader-compatible HTML data table (`<caption>`, `<thead>`, `<th scope="col|row">`) matching verified points |
| Where am I? | P0 / P1 | All 3 | Current part/point, previous item, connections or axis context, and (P1) optional on-demand verified spatial description |
| Back and Overview | P0 | All 3 | Return to previous item or overview |
| Language choice & English term | P0 | All 3 | Choose approved Tamil or English before a lesson (no live AI translation); English term button in Tamil mode |
| Audio | P0 | All 3 | On-demand play, pause, replay (one clip at a time, no autoplay) |
| Audio playback speed | P1 | All 3 | `0.75x`, `1.0x` (default), `1.25x`, `1.5x` via `HTMLMediaElement.playbackRate`; persists offline without altering TalkBack speech rate |
| Focus Mode | P1 | All 3 | User-controlled highlight + surrounding dimming (**Off / Low / Medium / High**) + non-colour outline; highlights selected component/point/segment while keeping axis labels & numbers readable |
| Component / region zoom | P2 | All 3 | Optional zoom with reset control and aligned coordinates |
| Haptic feedback | P2 (exp.) | All 3 | Disabled by default, opt-in with **Preview vibration**, short double-pulse on explicit activation only, cooldown, device fallback |
| Quiz & Revision | P0 | All 3 | Direct/two-step/reverse/ordering (science) & axis/point/trend/relationship questions (math); wrong answers jump straight to the missed link/point and return |

*Illustrative mathematical narration only (actual narration must use teacher-verified values):* “The selected point has an X value of two and a Y value of four. The next point shows a higher Y value.”

## Accessibility requirements

- **Completely blind learners:** TalkBack-compatible semantic HTML buttons; nonvisual part/link and point-by-point navigation; spoken axis information and verified numerical coordinates; on-demand trend & spatial descriptions; *Where am I?* orientation; accessible numerical data tables; accessible assessments; complete operation without visual interaction or vibration.
- **Low-vision learners:** Large touch targets, high contrast, resizable text, selected component/point/connected-segment highlighting, Focus Mode (**Off / Low / Medium / High** — exact percentages tuned through usability testing), non-colour outlines, readable axis labels & numerical values during resize/zoom, and optional region zoom.
- **Audio behaviour:** On-demand only (`play`, `pause`, `replay`), one clip at a time, no autoplay; P1 playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`) via `HTMLMediaElement.playbackRate` independent of TalkBack’s speech rate.
- **Language tags:** Accurate `lang="ta"` and `lang="en"` markup throughout.

### TalkBack-aware haptic feedback (P2 — experimental & optional)

Disabled by default; explicit opt-in with **"Preview vibration"** before enabling; experimental short double-pulse pattern (not assumed universally distinguishable from TalkBack); triggered **only** on explicit component/point activation (never on focus changes, swipe navigation, scrolling, or passive touch exploration); cooldown against rapid taps; browser Vibration API with graceful fallback (no native dependencies, unchanged PWA); never overrides TalkBack settings or relies on automatic TalkBack detection; coordinates are not mandatory for triggering vibration. Exclude from student-facing release if testing reveals confusion, discomfort, sensory overload, or insufficient benefit.

### Focus Mode (P1 — planned) & spatial orientation (P1 — planned)

- **Focus Mode (Divendraa, supporting Yashika, testing Vishanth):** Lightweight responsive SVG/CSS bounding-box overlay with non-colour outline and **Off / Low / Medium / High** dimming; preserves surrounding context and immediate reset; renders smaller nested boxes above larger ones (e.g., `relay_neuron` inside `spinal_cord` and `motor_neuron` inside `sensory_neuron` in `reflex_arc`); falls back gracefully when only `(x, y)` or no spatial data exists; **no new AI segmentation model**. For mathematical graphs, highlights selected point and connected segment while keeping axis labels/numbers readable.
- **Spatial orientation (Yashika & Divendraa, testing Vishanth):** Human-verified, offline, on-demand diagram-relative descriptions inside *Where am I?* (never confuses position with scientific relationship, proximity with connection, or screen-left/right with anatomical left/right; refers to physical component regions, never labels/pointers; zero live AI on device).

## Optional multilingual knowledge enrichment: DBpedia (P2 — optional, planned)

**Owner:** Yashika · **Alternative:** Wikidata · **Status:** Optional authoring enhancement (not implemented, not a mandatory submission blocker).

- **Workflow:** Extract from NCERT → generate language-independent JSON → identify entities → optionally retrieve candidate multilingual labels/entity URIs from DBpedia (or Wikidata) → cross-check against Tamil-medium textbook → draft explanations from verified content → mandatory teacher approval → cache approved terms in language packs.
- **Constraints:** Supplementary only (NCERT primary for diagram relationships/math values; Tamil-medium textbooks for terminology checks); cannot guarantee complete or correct Tamil labels; flag missing/ambiguous/conflicting terms; **never** auto-insert external relationships into the textbook graph; record source URI/attribution and verify dataset licensing; zero runtime connectivity required (pipeline runs unchanged if DBpedia is unavailable); **no graph database, mandatory SPARQL server, or runtime infrastructure**.

## Responsive image-coordinate scaling (P0 for spatial features)

Top-left origin `(0, 0)`, `+x` right, `+y` down, valid normalised range `[0.0, 1.0]`:

- `normalised_x = original_x / W`, `normalised_y = original_y / H`
- `normalised_width = box_width / W` (`x2 - x1`), `normalised_height = box_height / H` (`y2 - y1`)
- `rendered_x = image_offset_x + normalised_x * rendered_image_width`
- `rendered_y = image_offset_y + normalised_y * rendered_image_height`
- `rendered_box_width = normalised_width * rendered_image_width`
- `rendered_box_height = normalised_height * rendered_image_height`

Frontend must use actual rendered image dimensions and offsets (not container dimensions), handling aspect ratio, padding, letterboxing, rotation, varied Android screens, browser/region zoom, crop/preprocessing offsets, touch targets, and viewport resize. Resizing **never** modifies mathematical coordinates.

## Technology stack

| Part | Choice |
| --- | --- |
| Lesson pipeline | Python 3.11+, Gemini VLM API (`google-genai`), lightweight OCR/CV + deterministic numerical calibration (for math graphs), `Pillow`, `Pydantic >=2.10`, SHA-256 hashing (`shared/canonicalHash.ts`), `pytest` |
| Multilingual enrichment (P2, opt.) | DBpedia (or Wikidata alternative) during authoring only — cached into language packs; no graph DB, no mandatory SPARQL server, no runtime dependency |
| Lesson data | Two-file JSON (`*.graph.json` with `content_kind: "science_diagram" | "math_graph"` + `*.<lang>.json` packs) |
| Student app | React, TypeScript, and Vite (installable offline PWA over HTTPS) |
| Audio playback speed (P1) | `HTMLMediaElement.playbackRate` (`0.75x`, `1.0x`, `1.25x`, `1.5x`) for recorded clips only |
| Overlays / Focus Mode (P1) | Responsive SVG or CSS bounding-box/point/segment overlay with non-colour outline |
| Haptics (P2, exp.) | Browser Vibration API where supported (no native dependencies; PWA unchanged) |
| Offline | Service Worker caching app shell, all 3 approved lesson JSONs, spatial descriptions, numerical tables, and audio |
| Review | Simple local page to inspect, edit, and approve parts, links, axes, scales, points, coordinates, and text |
| Out of scope | Accounts, database, graph database, mandatory SPARQL server, runtime server, model fine-tuning, live chatbot, live AI translation, AI segmentation model |

## Proposed internal development schedule (26 December 2026 – 3 January 2027)

> *All intermediate dates below are **proposed internal milestones** based on actual implementation status (Phase 1 `reflex_arc` hardened in PR #3; Phases 2–9 not started). Only **1 January 2027 (internal freeze)** and **3 January 2027 (official submission deadline)** are confirmed targets. No exact submission time is assumed.*

| Date (proposed) | Milestone / Handover | Owner |
| --- | --- | --- |
| **26 Dec 2026** | Review/merge PR #3; select exact NCERT Class 9–10 linear graph (record edition/figure/page); encode `human_blood_circulation` (Fig. 5.11) & math reference drafts; sync teammate branches | All / Yashika |
| **27 Dec 2026** | Phase 2: VLM + OCR/CV/calibration extraction, math validator, accuracy evaluation reports, minimal local review page | Yashika |
| **28 Dec 2026** | Phase 3: Human teacher/reviewer verification of all 3 modules (structure, numeric values, TA/EN terms, spatial text), audio recording & export; **handover to Divendraa** | Yashika |
| **29 Dec 2026** | Phase 4: React/TS/Vite HTTPS PWA loading science + math schemas, strict approval verification (`shared/canonicalHash.ts`), responsive rendering & TalkBack navigation | Divendraa |
| **30 Dec 2026** | Phases 5–6: Guided/free nav, axis/point/trend/table/quiz/revision, *Where am I?*, P1 audio speeds, Focus Mode, Service Worker offline caching; **handover to Vishanth** | Divendraa |
| **31 Dec 2026** | Phase 7: Full QA on physical Android TalkBack + airplane mode across all 3 modules (math accuracy, resize calibration, audio speeds, haptics matrix) | Vishanth |
| **1 Jan 2027** | **Internal freeze target** · Phase 8: Learner evaluation (or clearly labelled preliminary dry run), critical fixes only | Vishanth / All |
| **2 Jan 2027** | Phase 9: Final README/docs sync, demo video covering all 3 modules, slides, link checks, backup copy | Vishanth / All |
| **3 Jan 2027** | **Official GHCI 2026 submission deadline** — submit & confirm receipt *(exact time per official rules)* | All |

## Build order: nine sequential phases

Yashika completes Phases 1–3, then Divendraa completes Phases 4–6, then Vishanth completes Phases 7–9.

### Yashika: AI, mathematical extraction & lesson content (Phases 1–3)

#### Phase 1: Scope and data format *(science base hardened in open PR #3; math extension pending)*
1. Confirm primary science diagrams (`reflex_arc` Fig. 6.2 p. 103, `human_blood_circulation` Fig. 5.11 p. 92) and select **one clearly labelled NCERT Class 9–10 linear Cartesian mathematical graph** (record exact source, edition, figure no., and page no.).
2. Request science/math teacher, Tamil/English reviewer, fluent speakers, and blind & low-vision Tamil-speaking testers early.
3. List all parts/links (science) and axes/units/ticks/scale/points/segments/trends/intercepts (math) in English and Tamil.
4. Freeze backwards-compatible JSON schema (`content_kind: "science_diagram" | "math_graph"`, separate image vs. mathematical coordinates, top-left normalisation, optional `bbox`, optional spatial descriptions, per-language packs).
5. Encode manually verified reference JSONs for `reflex_arc` *(done in PR #3)*, `human_blood_circulation`, and the linear mathematical graph.

**Finished when:** Schema is frozen and all three reference lessons pass format validation.

#### Phase 2: AI extraction, calibration & checks
1. Preprocess images (crop, exact pixel `W × H`, transform offsets).
2. Run VLM extraction for science diagrams (physical regions, IDs, `(x, y)`, optional `bbox`, links) and extend extraction for mathematical graphs (VLM + lightweight OCR/CV + deterministic axis calibration and plotted point mapping).
3. Run `Pydantic`/graph/math validation: reject duplicates, invalid refs, bad coordinates/bboxes, invalid axis ranges, non-positive calibration distances, mismatched ticks, duplicate points, invalid segment refs, stale hashes; flag isolated nodes, self-loops, uncertain arrows/regions, and unreadable scales.
4. Evaluate accuracy vs. reference data: science mandatory + supplementary metrics; math axis-label accuracy, scale/unit correctness, point precision/recall, numeric error (resolution/tick tolerance), trend accuracy, human correction count.
5. Build local review page covering parts, links, axes, scales, points, segments, and regions.
6. *(Optional P2)* Retrieve candidate multilingual terminology/URIs from DBpedia (or Wikidata) without altering textbook relationships.

**Finished when:** All three modules extract, calibrate, validate, measure, and edit cleanly.

#### Phase 3: Verification and Tamil & English content
1. Teacher verifies every biological part/link (incl. `l4` containment & `l7` branch in `reflex_arc`) and every mathematical axis, unit, scale, plotted value, trend, and intercept before prose drafting.
2. Draft EN & AI-translated TA overviews, explanations, quizzes, and optional diagram-relative spatial descriptions strictly from verified data.
3. Prepare guided routes (chain, loop, and meaningful point order) and 4-type / math-comprehension quizzes with revisit targets.
4. Qualified reviewers verify TA/EN terminology against textbooks (plus cross-check any optional DBpedia terms, recording URI/attribution/license, caching approved terms in packs) and confirm screen vs. anatomical directions.
5. Hash-lock approvals (`SHA-256` invalidates approval on any edit) and export offline packages (`is_dev_draft_only: true` if teacher sign-off is pending). **Hand over to Divendraa.**

### Divendraa: student app, accessibility & offline PWA (Phases 4–6)

#### Phase 4: App foundation and navigation
1. Set up React, TypeScript, and Vite app with HTTPS hosting.
2. Load both `"science_diagram"` and `"math_graph"` packages safely using `shared/canonicalHash.ts`; reject unapproved packs in student mode.
3. Build lesson list (all 3 modules), overview, per-part, and axis/point screens.
4. Render incoming/outgoing link buttons (science), point/segment/axis controls (math), and Back/Overview buttons.
5. Implement shared top-left responsive coordinate scaling using actual rendered image dimensions/offsets while preserving non-visual navigation and fixed mathematical values across resize.

**Finished when:** All three modules are reachable on Android with TalkBack on.

#### Phase 5: Learning features
1. Guided route with Previous/Next and cycle-completion announcement (blood circulation) / ordered point traversal (math).
2. *Where am I?* with on-demand P1 spatial descriptions and axis/point context.
3. TA/EN selector before a lesson + English scientific/mathematical term button in Tamil mode.
4. Accessible numerical data table for the mathematical graph.
5. Quizzes one at a time (relationship + math comprehension) with spoken feedback and targeted revision jump back to missed link/point.

**Finished when:** Learners can explore, inspect tables/coordinates, take quizzes, and revise independently across all 3 modules.

#### Phase 6: Audio, TalkBack & offline accessibility
1. Integrate fluent-speaker TA/EN clips (play, pause, replay; one clip at a time; no autoplay).
2. P1 audio playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`) via `HTMLMediaElement.playbackRate`, persisting offline with accessible announcements and zero TalkBack speech-rate interference.
3. Tune TalkBack focus order, labels, `lang="ta"`/`lang="en"`, and numerical coordinate announcements.
4. Low-vision support & P1 Focus Mode (**Off / Low / Medium / High**, non-colour outline, selected point + connected segment highlighting keeping axis labels/numbers readable, nested-box z-order) + optional P2 zoom.
5. Service Worker offline caching of all 3 lessons, audio, tables, and spatial text (announce ready only after verifying every file is saved).
6. Optional P2 TalkBack-aware haptics (disabled by default, **Preview vibration**, explicit activation only, cooldown, fallback).

**Finished when:** All three modules work offline (airplane mode) with TalkBack, all 4 speeds verified, numerical tables accessible, and optional P1/P2 controls non-blocking. **Hand over to Vishanth.**

### Vishanth: QA, evaluation & submission (Phases 7–9)

#### Phase 7: Quality check *(feature freeze begins)*
1. Functional & TalkBack walkthrough of all 3 modules without visual interaction or vibration.
2. Offline / airplane-mode restart test across all 3 modules (incl. tables, spatial descriptions, and audio speeds).
3. Mathematical accuracy tests: axis labels, scales, units, directions, plotted point coords, trends, intercepts, and calibration invariance after image resizing.
4. Approval/content check, P1 Focus Mode & dimming tests, missing bbox/coord fallbacks, nested boxes, and P2 haptic matrix.
5. Prepare fair accessible text / numerical-table baselines, distinct evaluation questions (different from in-app quizzes), and consent note.

#### Phase 8: Learner testing
1. Confirm blind and low-vision Tamil-speaking testers, teacher/guardian presence, and permission.
2. Counterbalanced evaluation (walkthrough vs. fair text/numerical-table baseline, swapping order/assignment) across biological and mathematical modules.
   - Sample math questions: *What does the horizontal axis represent? What is the value of a specified plotted point? Does the represented quantity increase or decrease? What relationship is shown between the variables?*
3. Record real measures only: accuracy, help requests, completion, time, confidence, plus blind (spatial/orientation/cognitive load), low-vision (Focus Mode/dimming/context/readability/comfort), P1 speed, and P2 haptic distinguishability tracks.
4. Label sighted-only dry runs explicitly as **preliminary**; fix top blockers and retest.

#### Phase 9: Final version and submission
1. Critical fixes only (internal freeze target: **1 January 2027**).
2. Finalise README/docs distinguishing implemented vs. planned/future features, coordinate calibration, limitations, and reproducible test steps.
3. Record demo covering all 3 modules (authoring/verification + student offline TalkBack use).
4. Prepare slides covering barrier, solution, demo, collected results only, limitations, and future scope.
5. Verify official GHCI 2026 rules, test every link, keep backup copy, and submit before **3 January 2027** *(exact time per official rules)*.

## Phase 1 & Phase 2 implemented vs. remaining Phase 3–6 source-code changes

1. **`pipeline/schemas.py` *(Phase 1 — unchanged in Phase 2)*:** Backwards-compatible `v1.0`/`v1.1` `content_kind`, `MathSpec`, `image.sha256`, optional `spatial_description`, `AUDIT-06`/`08`/`09` guards.
2. **`pipeline/validator.py` *(Phase 1 — unchanged in Phase 2)*:** Tick-spacing, calibration, slope consistency (`AUDIT-07`), trend-vs-point, unresolved-review approval blocking (`AUDIT-10`, `NEW-03`), and local `image.sha256` verification.
3. **`lessons/reference/` *(drafts done in Phase 1)*:** `reflex_arc`, `human_blood_circulation`, and `position_time_graph` `{graph,en,ta}.json` (all unapproved `status: "draft"`; teacher approval required before Phase 3 final lesson generation).
4. **`tests/verify_hash_interop.ts` & `hash_interop_fixtures.json` *(Phase 1 + `AUDIT-17`)*:** Verified all 3 modules + `math_graph_negative_decimal_tamil` + `"needs_review"` invalidation (**10/10** TS interop groups).
5. **Phase 2 pipeline (`pipeline/{image_prep,prompts,extractor,math_extractor,evaluator,review_app,run_phase2_eval}.py` — *implemented on `yashika/phases-1-3`*):** Image preprocessing/SHA-256, neutral prompt templates (`PROMPT_VERSION = "2.3"`), live Gemini VLM caller with retry & structured error classification, pure-Pillow CV + deterministic calibration with tolerance-gated dynamic tick snapping, separate raw-unsnapped vs. snapped MAE reporting, localhost teacher review web UI (tested live in browser), and 5 preserved `initial_ai_raw` live evaluation reports plus supplemental raw-vs-snapped metrics (`data/sample_eval/`). Note: `human_blood_circulation` AI draft has an empty `guided_route` requiring human correction; `valid=True` does not guarantee scientific accuracy; AI confidence scores cannot replace human verification.
6. **Frontend app (`src/`, Phases 4–6 — *not started*):** React/TS/Vite HTTPS PWA supporting both `science_diagram` and `math_graph` (axis/point/segment buttons, accessible `<table>`, Focus Mode, P1 speeds, Service Worker, optional P2 haptics).

## Known limitations & risk mitigation

- **Current repo gaps:** Phase 1 draft JSONs for all 3 modules sit in open PR #3 (`yashika/phases-1-3`); VLM/OCR runner, frontend PWA, audio clips, teacher approvals, Divendraa schema freeze, and learner evaluations are not yet built.
- **Mathematical extraction precision:** VLMs alone cannot guarantee exact numerical values; OCR/CV + deterministic calibration + human verification are mandatory, and unreadable scales must be flagged uncertain (never fabricated).
- **Platform & accessibility limits:** Browser Vibration API varies across devices; automatic TalkBack detection is unreliable; double-pulse haptic distinguishability is unproven; `HTMLMediaElement.playbackRate` does not adjust TalkBack’s speech rate; bounding boxes may be absent or nested/overlapping (`reflex_arc`); DBpedia lacks guaranteed Tamil labels and carries dataset-specific licenses.
- **Hash portability:** Use `shared/canonicalHash.ts` (matching `pipeline/hashing.py` in PR #3) so Python and TypeScript compute identical SHA-256 digests without naive `JSON.stringify` mismatches.

| Risk | Mitigation |
| --- | --- |
| VLM fabricates/misreads numeric graph values | Combine VLM + OCR/CV + deterministic linear calibration; validate trends vs. points; flag uncertainty; mandatory human verification |
| Resizing alters mathematical values | Separate normalised image coordinates from mathematical coordinates permanently |
| Unapproved or stale content reaches students | Enforce `structure_review`/`review` approved flags + SHA-256 recomputation (`AUDIT-02`/`03` hardened in PR #3) |
| App vibration confused with TalkBack / sensory overload | P2 opt-in, off by default, Preview vibration, explicit activation only, cooldown, exclude if confusing or unproven |
| DBpedia errors, missing Tamil, downtime, or link drift | P2 optional authoring source only; cross-check vs. textbooks; never auto-insert external links; record URI/license; pipeline works offline |
| Schedule risk before 3 Jan 2027 | Target 1 Jan 2027 internal freeze; lock P0 across the 3 modules before spending time on P1/P2 polish |

## Future scope *(outside current hackathon)*

- Complex polynomial curves, logarithmic graphs, exponential graphs, and three-dimensional mathematical graphs.
- Advanced pitch-based sonification and automatic function reconstruction.
- Additional graph and chart types (bar, pie, histogram, scatter with trendlines).
- Additional Indian languages (e.g., Hindi, Telugu, Kannada, Malayalam; extend `LanguagePack.language` regex for 3-letter ISO-639-2 codes such as `mai`, `sat`, `kok`).
- Advanced AI image segmentation masks and additional subjects/diagrams.
