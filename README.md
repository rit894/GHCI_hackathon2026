# Diagram Walkthrough

Explore the relationships in a science textbook diagram independently—**offline**, built on a **language-independent knowledge graph** with **Tamil as the primary demonstration language**, **English scientific terminology support**, future extensibility to other Indian languages, and **Android TalkBack-first** design.

> Built for **GHCI 2026 (GHCI 27 Hackathon)** · Submission deadline: **26 December 2026, 8:00 PM IST**. See the full technical plan in [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) and the consolidated Word document in [`docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`](docs/GHCI_Diagram_Walkthrough_Master_Plan.docx).
>
> **Status (26 December 2026):** On **`main`**, this repository contains documentation and GitHub workflow only. **Phase 1 implementation** (schemas, validator, cross-language hashing in `shared/canonicalHash.ts`, Tamil glossary, reflex arc reference JSONs, and 32 passing tests + 7 TS interop groups after `AUDIT-01`–`05` hardening at `032b9126`) exists in **open [PR #3](https://github.com/rit894/GHCI_hackathon2026/pull/3)** on `yashika/phases-1-3` (not yet merged). **Phases 2–9 are not started** — all student-app, audio, Focus Mode, spatial-orientation, DBpedia enrichment, and haptic features described below are **planned / optional**.

## Problem & Target Audience

Science textbook diagrams carry meaning through **arrows, direction, sequences, and loops**—not just part names. Standard alt-text and captions often list individual components while leaving their connections inaccessible, forcing blind and low-vision learners to rely on teachers, parents, or sighted classmates.

- **Target audience:** Blind and low-vision Tamil-speaking students (ages 14–16, Classes 9–10) using Android TalkBack, with future extensibility to other Indian languages.
- **Core barrier:** Individual parts may be named, while spatial relationships, directional flow, and causal dependencies remain inaccessible—compounded by limited accessible Tamil resources and unreliable connectivity.

## Design Principles

- Teach relationships and sequence, not just part names.
- Nothing reaches a student without human approval.
- The student can always find out where they are.
- TalkBack users come first; visuals support low-vision users.
- Keep scientific relationships separate from diagram layout positions.

## Core Architecture (13 Stages)

1. Textbook diagram input (NCERT Class 10 English-medium scans kept local/gitignored)
2. Image preprocessing (crop, dimensions, transform offsets)
3. Vision-language model (VLM) extraction
4. Component and directed relationship identification
5. Coordinate and optional bounding-box extraction (normalised, top-left origin)
6. Structured JSON knowledge graph (language-independent)
7. Automated structural validation (`Pydantic` + graph/hash checks)
8. Human scientific verification of every part, link, and spatial description
9. AI-drafted English explanations/assessments and AI-powered English-to-Tamil translation from approved links only *(optionally enriched with DBpedia/Wikidata multilingual terminology references during authoring — P2)*
10. Qualified Tamil/English language verification and fluent-speaker audio recording
11. Approved offline lesson package (canonical SHA-256 hashes locked)
12. Accessible student application (React, TypeScript, Vite, installable offline PWA)
13. Relationship-based assessment and targeted revision

> Automatic checks catch structural errors, not scientific ones—human verification is compulsory.

## Student Experience *(Planned Features)*

| Feature | Priority | Behaviour |
| --- | --- | --- |
| Overview | P0 | Explains what the diagram shows and how many parts it has |
| Guided route | P0 | Steps along one approved path (announcing when a cycle completes) |
| Free exploration | P0 | Follows any incoming or outgoing link with clearly named semantic HTML buttons |
| Where am I? | P0 / P1 | Announces current part, previous part, connections, and (P1) on-demand verified spatial description |
| Back & Overview | P0 | Return to the previous part or back to the start |
| Language & English term | P0 | Choose approved Tamil or English before a lesson (no live AI translation); in Tamil, a button reads the English exam term |
| Audio | P0 | On-demand only (play, pause, replay)—one clip at a time, no autoplay |
| Audio playback speed | P1 | Adjustable recorded-audio speed (`0.75x`, `1.0x` default, `1.25x`, `1.5x`) via `HTMLMediaElement.playbackRate`; persists across clips, works offline, announces changes accessibly, never alters TalkBack speech rate |
| Focus Mode | P1 | User-controlled highlight + surrounding dimming (**Off / Low / Medium / High**) with non-colour outline and immediate return to full diagram |
| Component zoom | P2 | Optional zoom into selected component with reset zoom control and aligned coordinates |
| Haptic feedback | P2 (exp.) | Optional and off by default; short double-pulse on explicit component activation only, with **Preview vibration** and device fallback (never required) |
| Quiz & Revision | P0 | Direct, two-step, reverse, and ordering questions; wrong answers link straight to the missed connection |

Audio and semantic HTML navigation remain primary; all educational content works without visual interaction or vibration.

### Key Accessibility & Spatial Highlights

- **TalkBack-aware haptic feedback (P2 — experimental & optional):** Disabled by default, explicit opt-in with **Preview vibration**, never triggered on focus/swipe/scroll/passive exploration, cooldown for rapid taps, never modifies TalkBack settings or relies on auto-detection, browser Vibration API only (no native deps / unchanged PWA), coordinates not mandatory. Excluded from release if testing shows confusion, discomfort, sensory overload, or insufficient benefit.
- **Focus Mode for low-vision students (P1 — planned):** Highlights the selected component with a non-colour outline and dims surroundings (**Off / Low / Medium / High** — exact percentages tuned through usability testing, not claimed universal). Prefers lightweight SVG/CSS bounding-box overlays; no new AI segmentation model in hackathon scope. Falls back cleanly when only `(x, y)` or no spatial data exists.
- **Spatial orientation for blind students (P1 — planned):** Optional, human-verified, on-demand diagram-relative descriptions inside *Where am I?* (bundled offline, zero live AI inference). Keeps visual position separate from scientific relationships and never confuses screen-left/right with anatomical left/right.
- **Responsive coordinate scaling (P0 for spatial features):** Shared **top-left origin** `(0, 0)`, `+x` right, `+y` down, normalised to `[0, 1]` (`normalised_x = original_x / W`, `normalised_y = original_y / H`). Frontend maps using **actual rendered image dimensions and offsets** (`rendered_x = image_offset_x + normalised_x * rendered_image_width`), accounting for aspect ratio, padding, letterboxing, rotation, zoom, and crops. Coordinates refer to physical component regions, not just text labels.
- **DBpedia multilingual enrichment (P2 — optional, Owner: Yashika):** Optional authoring-time lookup (Wikidata alternative) to retrieve candidate multilingual scientific terminology and entity references, cross-checked against Tamil-medium textbooks and teacher-approved before caching into existing language packs. Never injects external relationships into the NCERT-derived graph; never assumed complete for Tamil; records source URI/attribution and checks licensing; pipeline continues cleanly if unavailable; **zero runtime DBpedia calls, no graph DB, no mandatory SPARQL server.**

## Planned Tech Stack

| Layer | Choice |
| --- | --- |
| Lesson pipeline | Python, Gemini VLM API, `Pydantic` validation, SHA-256 content hashing |
| Multilingual enrichment (P2, opt.) | DBpedia (or Wikidata alternative) during authoring only — cached into language packs; no graph DB, no mandatory SPARQL server, no runtime dependency |
| Lesson data | Language-neutral `*.graph.json` + one `*.<lang>.json` pack per language (labels, text, audio, quiz, provenance, review status) |
| Student app | React, TypeScript, and Vite (installable offline PWA) |
| Audio playback speed (P1) | `HTMLMediaElement.playbackRate` (`0.75x`, `1.0x`, `1.25x`, `1.5x`) for recorded audio clips only |
| Focus Mode / overlays (P1) | Responsive SVG or CSS bounding-box overlay with non-colour outline |
| Haptics (P2, exp.) | Browser Vibration API where supported (no native dependencies; PWA architecture unchanged) |
| Offline | Service worker caching app shell, lesson data, spatial descriptions, and audio |
| Review | Simple local page to inspect, edit, and approve extracted parts, links, coordinates, and text |
| Out of scope | Accounts, database, runtime server, model fine-tuning, live chatbot, live AI translation, AI segmentation model |

## Content & Evaluation Plan

- **Primary diagrams — NCERT Class 10 English-medium Science textbook (Reprint 2026–2027 edition):**
  1. **Reflex arc** (Ch. 6, Fig. 6.2, p. 103 — sequential `chain` + brain branch)
  2. **Human blood circulation** (Ch. 5, Fig. 5.11, p. 92 — double-circulation `loop`)
  - *Supplementary optional reference:* **Human heart** (Ch. 5, Fig. 5.10, p. 92 — `structure`)
- **Terminology reference & language approach:** Tamil-medium science textbooks serve as optional terminology references to verify AI-generated Tamil translations, not primary diagram inputs. Knowledge graphs stay language-independent, with Tamil as primary demo language, English scientific terminology support, and extensibility to other Indian languages.
- **AI extraction metrics:** Core mandatory — node/edge precision & recall, directed edge F1, missed/invented/reversed items, human correction count. Supplementary (non-blocking) — normalised centre-point distance error and bounding-box IoU where available.
- **Learner evaluation:** Counterbalanced comparison (walkthrough vs. accessible text description, swapping diagrams and order) with **blind and low-vision Tamil-speaking students** (school/guardian permission required). Separate tracks evaluate blind learners (spatial descriptions, orientation recovery, cognitive load), low-vision learners (Focus Mode, dimming intensity, context, zoom comfort), P1 playback speed, and P2 haptic distinguishability. Report only collected results; label sighted-only testing **preliminary**.

## Build Plan & Team Ownership

Work proceeds **sequentially across nine phases**—each phase starts after the previous one finishes. Full task checklists live in [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md).

| Phases | Owner | Focus | Current State |
| --- | --- | --- | --- |
| Phases 1–3 | Yashika (`@Yashika016`) | Scope, JSON schemas & coordinates, VLM extraction & checks, optional DBpedia terminology lookup (P2), verification, Tamil & English content + spatial descriptions | Phase 1 hardened in open PR #3 (`032b9126`, 32/32 tests); `human_blood_circulation` & Phases 2–3 not started |
| Phases 4–6 | Divendraa (`@divyendrhaa`) | React/TS/Vite student app, responsive scaling, learning & *Where am I?*, Focus Mode (P1), audio speed (P1), haptics (P2), offline PWA | Not started (`divendraa/phases-4-6` behind `main`) |
| Phases 7–9 | Vishanth (`@vishanth14`) | QA, offline/TalkBack/spatial/speed/haptics tests, learner testing, final release & submission | Not started (`vishanth/phases-7-9` behind `main`) |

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

**Key limitations:** Browser Vibration API varies by device; automatic TalkBack detection is unreliable; double-pulse haptic distinguishability is unproven; `HTMLMediaElement.playbackRate` does not adjust TalkBack’s speech rate; bounding boxes may be absent or nested/overlapping; DBpedia may lack Tamil labels, contain inaccurate translations, or carry dataset-specific license terms (never used at runtime); raw NCERT scans stay gitignored locally; no teacher approvals, recorded audio, or learner-study results exist yet.

**Future scope (outside current hackathon cycle):**
- **Mathematical graph interpretation (technically feasible future extension):** Follows a 9-step workflow (upload → detect axes → origin/ticks/units/labels → scale & calibration → extract points/lines/curves/intersections → image-to-math conversion → validate values → accessible descriptions → verified offline exploration & assessments). Supports exploring points, trends, intercepts/intersections, approx. maxima/minima, segment buttons, numerical tables, multilingual explanations, and optional pitch-based sonification. Image coordinates ≠ mathematical coordinates (resizing preserves math values; linear vs. log scales differ; VLMs alone are insufficient — combine CV, OCR, numerical calibration & VLMs with human verification). Reuses existing graph, language-pack, approval, accessibility, and offline architecture.
- **Additional Indian languages** (e.g., Hindi, Telugu, Kannada, Malayalam, plus 3-letter ISO codes where needed).
- **Advanced segmentation masks**, **sonification**, and **additional subjects/diagrams**.

## Repository Structure

```text
.
├── README.md
└── docs/
    ├── design-and-build-plan.md
    └── GHCI_Diagram_Walkthrough_Master_Plan.docx
```

*Phase 1 code and reference assets (`pipeline/`, `lessons/`, `tests/`, `docs/content-scope.md`, `docs/format-notes.md`) currently sit in open [PR #3](https://github.com/rit894/GHCI_hackathon2026/pull/3) on `yashika/phases-1-3` and are not yet on `main`.*
