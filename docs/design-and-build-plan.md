# Diagram Walkthrough: design and build plan

Three-person team plan · written 25 December 2026 · updated 26 December 2026

**Hackathon:** GHCI 2026 (GHCI 27 Hackathon) · **Domain:** Accessible Learning · **Internal freeze target:** 1 January 2027 *(proposed)* · **Official submission deadline:** 3 January 2027 *(exact submission time to be confirmed against official rules)*

Diagram Walkthrough enables blind and low-vision Tamil-speaking Class 9–10 students to independently explore, navigate, and understand **three representative educational modules** — sequential biological diagrams, cyclic biological diagrams, and a linear Cartesian mathematical graph — offline, using a shared structured JSON representation with Tamil as the primary demonstration language, English scientific/mathematical terminology support, and future extensibility to other Indian languages. AI drafts each lesson, qualified human reviewers verify every relationship and numerical value, and the student’s phone runs only approved offline content.

> **Repository implementation status (`main` — Phases 1–6 integrated):**
> - **Content & Audio (Phases 1–3 complete):** All **3 graphs + 6 lesson packs (3 EN + 3 TA)** in `lessons/reference/` are approved under `Aruna P. (Teacher, Amrita Vidyalayam), 28 Dec 2026` (`r5.docx` + coordinator confirmation on 30 Dec 2026 for Tamil review; **no separate Tamil reviewer signature fabricated**). All **`130/130` AI-generated text-to-speech (TTS) MP3 clips** — *not human recordings* — (`65` EN + `65` TA, `27.09 MB`) are SHA-256 verified (`lessons/audio_manifest.json`) and packaged outside Git as `audio_assets_130.tar.gz` (`audio-assets-v1` GitHub Release, `secrets.AUDIO_ARCHIVE_URL`). Pristine pre-approval draft fixtures are preserved in `tests/fixtures/draft_reference/`.
> - **Frontend, Auth, Guest & Offline PWA (Phases 4–6 implemented on `main`):** Public bilingual introductory landing page (`src/components/LandingPage.tsx`), hash routing (`#/` landing → `#/login`, `#/signup`, `#/forgot`, `#/reset`, `#/verify` → `#/dashboard` & `#/lessons`) with both **Supabase Auth/RLS (`supabase/schema.sql`)** and **Guest Mode (`#btn-auth-guest`, *"Continue without signing in"*)**, offline cached auth session (`dw:offline:user:v1`), in-lesson **`history.pushState`/`popstate` Back navigation**, guided/free exploration, Focus Mode, `2×` region zoom, accessible HTML math data table, quizzes & targeted revision, `0.75×/1.0×/1.25×/1.5×` audio speed control, bundled offline fonts (`Mukta Malar`, `Atkinson Hyperlegible`, `JetBrains Mono`), and subpath-aware Service Worker deployed via **GitHub Pages** (`.github/workflows/deploy-pages.yml` → `https://rit894.github.io/GHCI_hackathon2026/`).
> - **Coordinate calibration docs:** See [`docs/format-notes.md`](format-notes.md) for the `v1.0`/`v1.1` schema, `[0, 1]` normalised vs. calibrated `math_x`/`math_y` separation, and linear validation guards.
> - **Still pending:** Custom SMTP configuration + real external email confirmation test, live Supabase two-account RLS verification, written Tamil teacher sign-off for the withheld Tamil intercept note (`mathInterceptOrigin`; verbal cross-check by Aruna P. on 31 Dec 2026 noted below), **physical Android TalkBack + Airplane Mode phone QA**, consented learner pilot evaluation (`scripts/analyze_eval_results.py` reports `Evaluation not yet conducted`, with 3 preliminary `DRY-1` low-vision team-member self-test rows excluded), `.ppt`/`.pptx` deck, and Round 2 `.mp4` demo video.
>
> *Historical 27 December 2026 baseline note (superseded above):* PR #3 merged Phases 1–2 (`3e665502`), `60d5ff1e`/`930d9e1` hardened evaluation & `review_app.py`, and Phase 3 tooling (`approval.py`, `lesson_generator.py`, `export_handover.py`, `run_phase3.py`) generated 6 dev-draft packs (`lessons/generated/`).

## Design principles

- Teach relationships, sequence, and numerical variation — not just isolated part names or raw pixels.
- Nothing reaches a student without human verification and approval.
- The student can always find out where they are (current node/point, axis context, incoming/outgoing links, and optional on-demand spatial description).
- TalkBack users come first; visuals support low-vision users.
- Keep scientific relationships, mathematical coordinates, and screen/image layout positions strictly separate.

## Revised project scope (three required modules)

| Module | Type | Source & Status | Focus |
| --- | --- | --- | --- |
| **1. Reflex arc** (`reflex_arc`) | Science diagram (`chain`) | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 6, Fig. 6.2, p. 103 · *Approved JSON + EN/TA packs on `main` (printed `R2` verified locally, 31 Dec 2026)* | Sequential biological relationships (+ branch arrow to brain) |
| **2. Human blood circulation** (`human_blood_circulation`) | Science diagram (`loop`) | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 5, Fig. 5.11, p. 92 · *Approved JSON + EN/TA packs on `main`* | Cyclic and interconnected double-circulation biological relationships |
| **3. Position–Time graph** (`position_time_graph`) | Mathematical graph (`linear_cartesian`) | NCERT – *Exploration: Textbook of Science for Grade 9* (English medium, First Edition, April 2026), Ch. 4, Fig. 4.11(c), p. 58 · *Approved JSON + EN/TA packs on `main` (printed `M2`/`M3`/`M5` verified locally, 31 Dec 2026)* | Numerical & spatial relationships (constant positive velocity `20 m/s`, axes, scale, coordinates, slope, origin) |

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
4. Extract numerical and spatial information (Gemini VLM extracts printed axis labels/units/ticks only, supplemented with **pure-Pillow pixel-scanning CV and deterministic linear calibration — no OCR library, no OpenCV/NumPy** — never assume a VLM alone extracts exact numbers reliably).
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

### Backwards-compatible extension (`schema_version: "1.1"` — implemented on `main`)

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

## What the student can do *(implemented vs. optional status)*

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
| Component / region zoom | P2 | All 3 | **Implemented (`2×`):** Zoom toggle around selected item (`overflow: hidden`, no pan, resets on item change) |
| Haptic feedback | P2 (exp.) | All 3 | **Gated (`VITE_HAPTICS=true` only, stripped in default release):** Single `35 ms` pulse on 3 forward buttons (`Preview vibration` available) |
| Quiz & Revision | P0 | All 3 | Direct/two-step/reverse/ordering (science) & axis/point/trend/relationship questions (math); wrong answers jump straight to the missed link/point and return |

*Illustrative mathematical narration only (actual narration must use teacher-verified values):* “The selected point has an X value of two and a Y value of four. The next point shows a higher Y value.”

## Accessibility requirements

- **Completely blind learners:** TalkBack-compatible semantic HTML buttons; nonvisual part/link and point-by-point navigation; spoken axis information and verified numerical coordinates; on-demand trend & spatial descriptions; *Where am I?* orientation; accessible numerical data tables; accessible assessments; complete operation without visual interaction or vibration.
- **Low-vision learners:** Large touch targets, high contrast, resizable text, selected component/point/connected-segment highlighting, Focus Mode (**Off / Low / Medium / High** — exact percentages tuned through usability testing), non-colour outlines, readable axis labels & numerical values during resize/zoom, and optional region zoom.
- **Audio behaviour:** On-demand only (`play`, `pause`, `replay`), one clip at a time, no autoplay; P1 playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`) via `HTMLMediaElement.playbackRate` independent of TalkBack’s speech rate.
- **Language tags:** Accurate `lang="ta"` and `lang="en"` markup throughout.

### TalkBack-aware haptic feedback (P2 — experimental & optional)

Disabled by default; explicit opt-in with **"Preview vibration"** before enabling; experimental short double-pulse pattern (not assumed universally distinguishable from TalkBack); triggered **only** on explicit component/point activation (never on focus changes, swipe navigation, scrolling, or passive touch exploration); cooldown against rapid taps; browser Vibration API with graceful fallback (no native dependencies, unchanged PWA); never overrides TalkBack settings or relies on automatic TalkBack detection; coordinates are not mandatory for triggering vibration. Exclude from student-facing release if testing reveals confusion, discomfort, sensory overload, or insufficient benefit.

### Focus Mode (P1 — implemented) & spatial orientation (P1 — implemented for circulation & math)

- **Focus Mode (Divendraa, supporting Yashika, testing Vishanth):** Lightweight responsive SVG/CSS bounding-box overlay with non-colour outline and **Off / Low / Medium / High** dimming; preserves surrounding context and immediate reset; renders smaller nested boxes above larger ones (e.g., `relay_neuron` inside `spinal_cord` and `motor_neuron` inside `sensory_neuron` in `reflex_arc`); falls back gracefully when only `(x, y)` or no spatial data exists; **no new AI segmentation model**. For mathematical graphs, highlights selected point and connected segment while keeping axis labels/numbers readable.
- **Spatial orientation (Yashika & Divendraa, testing Vishanth):** Human-verified, offline, on-demand diagram-relative descriptions inside *Where am I?* (never confuses position with scientific relationship, proximity with connection, or screen-left/right with anatomical left/right; refers to physical component regions, never labels/pointers; zero live AI on device).

## Optional multilingual knowledge enrichment: DBpedia (P2 — optional, not implemented)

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
| Lesson pipeline | Python 3.11+, Gemini VLM API (`google-genai`), pure-Pillow pixel-scanning CV + deterministic numerical calibration (for math graphs; no OCR library, no OpenCV/NumPy), `Pillow`, `Pydantic >=2.10`, SHA-256 hashing (`shared/canonicalHash.ts`), `pytest` |
| Multilingual enrichment (P2, opt.) | DBpedia (or Wikidata alternative) during authoring only — cached into language packs; no graph DB, no mandatory SPARQL server, no runtime dependency |
| Lesson data | Two-file JSON (`*.graph.json` with `content_kind: "science_diagram" | "math_graph"` + `*.<lang>.json` packs) |
| Student app | React 19, TypeScript 5.8, and Vite 8 (`base: '/GHCI_hackathon2026/'` installable offline PWA) |
| Hosting & CI/CD | GitHub Pages (`build_type: workflow`) + GitHub Actions (`.github/workflows/deploy-pages.yml`) + Release tag `audio-assets-v1` (`secrets.AUDIO_ARCHIVE_URL`) |
| Auth, Guest Mode & offline session | Supabase Auth + PostgreSQL RLS + explicit least-privilege grants (`supabase/schema.sql`; accepts `sb_publishable_...` / `anon` JWT, rejects `sb_secret_...` / `service_role` JWT) + **Guest Mode (`#btn-auth-guest`)** + cached offline profile `dw:offline:user:v1` (`src/lib/authService.ts`) preserving offline restarts/expired tokens + `history.pushState`/`popstate` Back history. *(Initial login requires internet; GitHub Pages serves public static assets.)* |
| Offline fonts | Bundled OFL-1.1 `@fontsource/mukta-malar` (`400/600/700`), `@fontsource/atkinson-hyperlegible`, `@fontsource/jetbrains-mono` |
| Audio playback speed (P1) | `HTMLMediaElement.playbackRate` (`0.75x`, `1.0x`, `1.25x`, `1.5x`) for recorded clips only |
| Overlays / Focus Mode (P1) | Responsive SVG or CSS bounding-box/point/segment overlay with non-colour outline |
| Haptics (P2, exp.) | Browser Vibration API where supported (stripped from default production build unless `VITE_HAPTICS=true`) |
| Offline | Subpath-aware Service Worker (`scripts/worker.js`) caching app shell, all 3 approved lessons, fonts, tables, spatial text, and 130 MP3s |
| Review | Simple local page (`pipeline/review_app.py`) to inspect, edit, and approve parts, links, axes, scales, points, coordinates, and text |
| Out of scope | Graph database, mandatory SPARQL server, runtime AI server, model fine-tuning, live chatbot, live AI translation, AI segmentation model |

## Proposed internal development schedule (26 December 2026 – 3 January 2027)

> *All intermediate dates below are **proposed internal milestones** based on actual implementation status (PR #3 Phases 1–2 merged into `main`; Phases 3–9 remaining). Only **1 January 2027 (internal freeze)** and **3 January 2027 (official submission deadline)** are confirmed targets. No exact submission time is assumed.*

| Date (proposed) | Milestone / Handover | Owner |
| --- | --- | --- |
| **26 Dec 2026** | PR #3 merged into `main` (`3e665502`, Phases 1–2 baseline); Divendraa & Vishanth sync branches and start immediately | All / Rithwik |
| **27 Dec 2026** | Phase 4: React/TS/Vite HTTPS PWA loading all 3 dev drafts (`shared/canonicalHash.ts`, TalkBack nav); Vishanth prepares baselines & consent | Divendraa / Vishanth |
| **28 Dec 2026** | Teacher/math/Tamil verification sessions via `review_app.py`; resolve flags; begin recording `130` audio clips (`65` EN + `65` TA) | Yashika / Rithwik |
| **29 Dec 2026** | Phase 5: Guided/free nav, *Where am I?*, math axes/table, quiz & revision across all 3 modules | Divendraa |
| **30 Dec 2026** | Phase 6: P1 audio speeds, TalkBack tuning, Focus Mode (z-order), Service Worker offline caching; **handover to Vishanth** | Divendraa |
| **31 Dec 2026** | Phase 7: Full QA on physical Android TalkBack + airplane mode across all 3 modules (math accuracy, resize calibration, audio speeds, haptics matrix) | Vishanth |
| **1 Jan 2027** | **Internal freeze target** · Phase 8: Learner evaluation (or clearly labelled preliminary dry run), critical fixes only | Vishanth / All |
| **2 Jan 2027** | Phase 9: Final README/docs sync, demo video covering all 3 modules, slides, link checks, backup copy | Vishanth / All |
| **3 Jan 2027** | **Official GHCI 2026 submission deadline** — submit & confirm receipt *(exact time per official rules)* | All |

## Build order: nine sequential phases

Yashika completes Phases 1–3, then Divendraa completes Phases 4–6, then Vishanth completes Phases 7–9.

### Yashika: AI, mathematical extraction & lesson content (Phases 1–3)

#### Phase 1: Scope and data format *(4/5 = 80% — merged on `main`; teacher/tester confirmation & schema freeze pending)*
1. Confirm primary science diagrams (`reflex_arc` Fig. 6.2 p. 103, `human_blood_circulation` Fig. 5.11 p. 92) and select **one clearly labelled NCERT Class 9–10 linear Cartesian mathematical graph** (record exact source, edition, figure no., and page no.).
2. Request science/math teacher, Tamil/English reviewer, fluent speakers, and blind & low-vision Tamil-speaking testers early.
3. List all parts/links (science) and axes/units/ticks/scale/points/segments/trends/intercepts (math) in English and Tamil.
4. Freeze backwards-compatible JSON schema (`content_kind: "science_diagram" | "math_graph"`, separate image vs. mathematical coordinates, top-left normalisation, optional `bbox`, optional spatial descriptions, per-language packs).
5. Encode manually verified reference JSONs for `reflex_arc` *(done in PR #3)*, `human_blood_circulation`, and the linear mathematical graph.

**Finished when:** Schema is frozen and all three reference lessons pass format validation.

#### Phase 2: AI extraction, calibration & checks *(5/5 = 100% draft — merged on `main` & hardened in `60d5ff1e`)*
1. Preprocess images (crop, exact pixel `W × H`, transform offsets).
2. Run VLM extraction for science diagrams (physical regions, IDs, `(x, y)`, optional `bbox`, links) and extend extraction for mathematical graphs (Gemini VLM axis labels/units/ticks + pure-Pillow pixel-scanning CV + deterministic axis calibration and plotted point mapping; no OCR library).
3. Run `Pydantic`/graph/math validation: reject duplicates, invalid refs, bad coordinates/bboxes, invalid axis ranges, non-positive calibration distances, mismatched ticks, duplicate points, invalid segment refs, stale hashes; flag isolated nodes, self-loops, uncertain arrows/regions, and unreadable scales.
4. Evaluate accuracy vs. reference data: science mandatory + supplementary metrics; math axis-label accuracy, scale/unit correctness, point precision/recall, numeric error (resolution/tick tolerance), trend accuracy, human correction count.
5. Build local review page covering parts, links, axes, scales, points, segments, and regions.
6. *(Optional P2)* Retrieve candidate multilingual terminology/URIs from DBpedia (or Wikidata) without altering textbook relationships.

**Finished when:** All three modules extract, calibrate, validate, measure, and edit cleanly.

#### Phase 3: Verification and Tamil & English content *(complete on `main`: 6 approved packs + `130/130` AI-TTS MP3s; minor follow-ups noted below)*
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

## Implemented Pipeline, App & Evaluation Status (`main`)

1. **`pipeline/schemas.py` & `pipeline/validator.py` *(on `main`)*:** Backwards-compatible `v1.0`/`v1.1` `content_kind`, `MathSpec`, `image.sha256`, optional `spatial_description`, `AUDIT-01`–`12`, and `NEW-01`–`10` guards (see [`docs/format-notes.md`](format-notes.md)).
2. **`lessons/reference/` *(approved on `main`)*:** `reflex_arc`, `human_blood_circulation`, and `position_time_graph` `{graph,en,ta}.json` (`status: "approved"`, `is_dev_draft_only: false`, `Aruna P.`), with pre-approval draft fixtures preserved in `tests/fixtures/draft_reference/`.
3. **`shared/canonicalHash.ts` & test suites *(on `main`)*:** Exact `v1.0`/`v1.1` Py↔TS parity (`test:hash`, `test:phase4`, `test:boundaries`, `test:phase5`, `test:auth`, `test:phase6`, `test:prod`, plus `python -m pytest -q`).
4. **Phase 2 pipeline (`pipeline/{image_prep,prompts,extractor,math_extractor,evaluator,review_app,run_phase2_eval}.py` — *on `main`*):** Pre-read/25 MP image prep, prompt-injection-guarded `PROMPT_VERSION = "2.3"`, Gemini VLM caller, first-quadrant Pillow CV + deterministic calibration with tolerance-gated dynamic snapping, CSRF-hardened localhost review UI (`review_app.py`), and evaluator metrics.
5. **Frontend PWA (`src/` — *Phases 4–6 merged on `main`*) & QA/Eval (`docs/qa/`):** Public landing page, auth + guest + offline session cache (`dw:offline:user:v1`), `pushState`/`popstate` Back support, Focus Mode, `2×` zoom, accessible math `<table>`, P1 audio speeds with 130 external AI-TTS MP3s (`audio-assets-v1`), and subpath-aware Service Worker; Phase 7–9 QA/eval documentation drafted while **physical Android TalkBack QA, consented learner pilot evaluation, PPT deck, and demo video remain pending**.

### Live Gemini extraction accuracy *(raw AI / unsnapped vs. tick-snapped)*

| Module · Model / Prompt | Stage | Raw AI / Unsnapped Accuracy | Tick-Snapped Accuracy | Key Caveats |
| --- | --- | --- | --- | --- |
| `reflex_arc` · `gemini-3.5-flash-lite` (`p2.1`) | `initial_ai_raw` | Node F1 `0.8571` · Link F1 `0.8333` (`valid=True`) | N/A | Missed `stimulus` & `message_to_brain`; `16` full-dict diffs |
| `reflex_arc` · `gemini-3.8-flash` (`p2.1`) | `initial_ai_raw` | Node F1 `0.5333` · Link F1 `0.1667` (`valid=True`) | N/A | `spinal_cord` isolated (`2` warnings); `19` full-dict diffs |
| `human_blood_circulation` · `gemini-3.5-flash-lite` (`p2.2`) | `initial_ai_raw` | Node F1 `0.7059` · Link F1 `0.2222` (`valid=True`) | N/A | Collapsed heart halves; **empty `guided_route` warning**; `22` full-dict diffs |
| `position_time_graph` · `gemini-3.5-flash-lite` (`p2.0`) | `initial_ai_raw` | **`valid=False`** (`6` `CALIBRATION_POINT_MISMATCH`, `x_scale_correct=False`) | Stored `MAE=0.0 m` *(distorted by `x_max=6.5`)* | Baseline failure caught by validator |
| `position_time_graph` · `gemini-3.5-flash-lite` (`p2.2`) | `initial_ai_raw` | **Raw unsnapped CV:** `MAE=1.2937 m`, `max=1.7028 m` (`valid=True`) | **Snapped:** `MAE=0.0 m`, `max=0.0 m` *(tolerance-gated)* | Stored separately in `raw_vs_snapped_metrics.json` |

## Known limitations & risk mitigation

- **Remaining pending external work:** Custom SMTP configuration + real external email confirmation test, physical Android phone + TalkBack + Airplane Mode verification, consented blind/low-vision learner pilot evaluation (`scripts/analyze_eval_results.py` currently prints `Evaluation not yet conducted`, excluding 3 `DRY-1` preliminary low-vision team-member self-test rows), live two-account Supabase RLS verification, written Tamil teacher sign-off for withheld `mathInterceptOrigin` (verbally checked 31 Dec 2026), optional P2 DBpedia enrichment (**not implemented**), PPT deck, and demo video. Audio attribution: *All 130 narration audio clips (65 EN + 65 TA) are AI-generated text-to-speech created with ElevenCreative Producer (labelled Alpha) by ElevenLabs (elevenlabs.io, Free tier — non-commercial, non-production prototype/demo use only; exact underlying TTS model ID not verified).* Replace with human recordings or a licensed standard non-Alpha/non-Beta TTS engine before any real-world production rollout.
- **Current UI, AI provenance & audit-remediation status (1 Jan 2027):** All 6 shipped `lessons/reference/*.{en,ta}.json` packs record `provenance.drafted_by: "manual"`, `model_name: null` (raw Gemini extraction drafts remain preserved in `lessons/drafts/` & `data/sample_eval/`, and Gemini-drafted unapproved lesson packs remain in `lessons/generated/`). Remediation on `main` fixed `DW-01` (local-scope fallback logout), `AUTH-01` (fragment-free password-reset redirect), `DW-02` (route-preserving skip link), `DW-03` (bounded digest-verified offline cache repair), `DW-04/DW-05` (serialized coalescing progress sync, reconnect retry, 6 honest EN/TA storage states), `DW-06` (Back/Forward resume position), `DW-07`/`A11Y-03` (`.table-scroll` `position: relative` + `overflow-wrap: anywhere`), `A11Y-01/02` (numbered bilingual science legend), `CLAIM-04` (honest schematic caption), and `DW-08` (updated `tests/phase6_browser.py`). Remaining gaps: `reflex_arc` sets `spatial_description: null` on all 8 parts (only the fallback message displays); `position_time_graph` `intercept_note` is shown in **English only** (verbal Aruna P. Tamil check, 31 Dec 2026, remains withheld pending written sign-off); `math_spec.variable_relationship` is not rendered in the UI; `DiagramCanvas.tsx` `2×` zoom uses `overflow: hidden` without pan; `VITE_HAPTICS=true` sends a single `35 ms` pulse on 3 buttons; 3 Tamil `position_time_graph` AI-TTS clips read abbreviated `வி` as `"vi"`; and `'ta'|'en'` / 3 module IDs remain hardcoded.
- **Skipped physical-image test:** `test_math_extractor_recovers_real_fig_4_11c_points` (`@pytest.mark.local_scan`) is skipped on clean clones because raw NCERT scans in `data/raw_scans/` stay local and gitignored.
- **Evaluator & pipeline limits (`930d9e1`):** `evaluate_science_extraction()` now adds relation-type-aware `typed_link_*` metrics alongside `(from, to)` topology; `metadata_change_count` is separated from semantic `human_correction_count`; undetected math strokes no longer fall back to `y_min` (ticks omitted, spanning segments flagged `needs_attention=True`, zero detections raise `ValueError`). Pillow CV grid detection supports clean straight-on **first-quadrant** (`x_min >= 0, y_min >= 0`) blue-stroke graph-paper plots only (4-quadrant negative-axis plots raise `ValueError`); self-reported Gemini confidence (`0.99` on `IoU = 0.0` boxes) cannot replace human review. `Pillow 13.0.0` (latest on PyPI as of 1 Jan 2027) is affected by `CVE-2026-137940` / `GHSA-rr9w-vmjp-9cg9` (fixed upstream in `13.1.0` once published; `PIL.ImageMath` unused).
- **Integrity vs. identity:** SHA-256 digests prove **tamper detection**, not cryptographic teacher identity (no authentication/signing system exists).
- **Platform & accessibility limits:** Browser Vibration API varies across devices; automatic TalkBack detection is unreliable; double-pulse haptic distinguishability is unproven; `HTMLMediaElement.playbackRate` does not adjust TalkBack’s speech rate; bounding boxes may be absent or nested/overlapping (`reflex_arc` 3 pairs, `human_blood_circulation` 13 pairs); DBpedia lacks guaranteed Tamil labels and carries dataset-specific licenses.

| Risk | Mitigation |
| --- | --- |
| VLM fabricates/misreads numeric graph values | Combine VLM axis metadata + pure-Pillow pixel-scanning CV + deterministic linear calibration (no OCR library); validate trends vs. points; flag uncertainty; mandatory human verification |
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
