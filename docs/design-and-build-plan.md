# Diagram Walkthrough: design and build plan

Three-person team plan · written 25 December 2026 · updated 26 December 2026

**Hackathon:** GHCI 2026 (GHCI 27 Hackathon) · **Domain:** Accessible Learning · **Submission deadline:** 26 December 2026, 8:00 PM IST

Diagram Walkthrough enables blind and low-vision Tamil-speaking Class 9–10 students to independently explore, navigate, and understand the connections in a science textbook diagram, offline, using a language-independent knowledge graph—with Tamil as the primary demonstration language, English scientific terminology support, and future extensibility to other Indian languages. AI drafts each lesson, qualified human reviewers verify it, and the student’s phone runs only approved offline content.

> **Repository implementation status (audited 26 December 2026):**
> - **`main` (`d734e074` → updated by this commit):** Documentation and GitHub workflow only (`README.md`, `docs/design-and-build-plan.md`, `docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`).
> - **Open PR #3 (`yashika/phases-1-3`, `032b9126` — not yet merged):** Phase 1 artifacts implemented with `AUDIT-01`–`05` hardening applied (`32/32` pytest + `7/7` Node TypeScript hash interop groups passed): `pipeline/{__init__,hashing,schemas,validator}.py`, `shared/canonicalHash.ts`, `lessons/glossary/ta_terms.json`, `lessons/reference/reflex_arc.{graph,en,ta}.json`, `docs/{content-scope,format-notes}.md`, `tests/{test_phase1_schema.py,test_phase1_audit_regressions.py,verify_hash_interop.ts,fixtures/hash_interop_fixtures.json}`. Raw NCERT scans remain local and gitignored.
> - **Phases 2–9:** Not started. No VLM extraction runner, DBpedia lookup script, review UI, React/TypeScript/Vite student app, recorded audio, teacher sign-off, or learner test results exist yet.

## Design principles

- Teach relationships and sequence, not just part names.
- Nothing reaches a student without human approval.
- The student can always find out where they are.
- TalkBack users come first; visuals support low-vision users.
- Keep scientific relationships separate from diagram layout positions.

## Priority classification and scope control

| Priority | Scope |
| --- | --- |
| **P0 — Core requirements** | Accurate scientific relationships; human verification & approval invalidation; accessible semantic navigation; TalkBack compatibility; offline lesson access; reliable coordinate transformation wherever spatial functionality is implemented |
| **P1 — High-value planned enhancements** | Adjustable recorded-audio playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`); Focus Mode (highlight + surrounding dimming) for low-vision students; human-verified spatial descriptions & improved *Where am I?* orientation |
| **P2 — Optional or experimental** | TalkBack-aware haptic feedback; optional component zoom; discretionary visual controls; DBpedia optional multilingual terminology enrichment (Wikidata alternative) |
| **Future scope** | Mathematical graph interpretation; additional Indian languages; advanced image segmentation; sonification; additional subjects and diagrams |

Mandatory scope must remain achievable before **26 December 2026, 8:00 PM IST**. New P1 and P2 proposals must not invalidate completed work or become mandatory submission blockers.

## Core architecture (13 stages)

1. Textbook diagram input (NCERT Class 10 English-medium scans kept local/gitignored).
2. Image preprocessing (cropping, resolution checks, transformation tracking).
3. Vision-language model (VLM) extraction.
4. Component and directed relationship identification.
5. Coordinate and optional bounding-box extraction (normalised, top-left origin).
6. Structured JSON knowledge graph (language-independent).
7. Automated structural validation (`Pydantic` + graph/hash checks).
8. Human scientific verification of every part, link, and spatial description.
9. AI-drafted English explanations/assessments and AI-powered English-to-Tamil translation from approved links only *(optionally enriched with DBpedia/Wikidata multilingual terminology references during authoring — P2, never altering graph relationships)*.
10. Qualified Tamil/English language verification and fluent-speaker audio recording.
11. Approved offline lesson package (canonical hashes locked).
12. Accessible student application (React, TypeScript, Vite, installable offline PWA).
13. Relationship-based assessment and targeted revision.

Automatic checks detect structural errors, not scientific ones. Human verification is compulsory before anything reaches a student.

## What the student can do *(planned features)*

| Feature | Priority | Behaviour |
| --- | --- | --- |
| Overview | P0 | Explains what the diagram shows and how many parts it has |
| Guided route | P0 | Walks one approved path through the diagram (announcing cycle completion) |
| Free exploration | P0 | Follows any incoming or outgoing link via clearly named semantic HTML buttons |
| Where am I? | P0 / P1 | Announces current part, previous part, incoming/outgoing links, and (P1) an optional on-demand, human-verified spatial description |
| Back and Overview | P0 | Return to the previous part or to the start |
| Language choice | P0 | Choose approved Tamil or English before a lesson (no live AI translation) |
| English term | P0 | Reads the scientific exam term in English when studying in Tamil |
| Audio | P0 | Plays only when requested, with play, pause, and replay (one clip at a time, no autoplay) |
| Audio playback speed | P1 | Adjustable recorded-audio speed: `0.75x`, `1.0x` (default), `1.25x`, `1.5x` via `HTMLMediaElement.playbackRate`; persists across clips without affecting TalkBack speech rate |
| Focus Mode | P1 | User-controlled dimming of surrounding diagram regions while highlighting the selected component with a non-colour outline; Off / Low / Medium / High options |
| Component zoom | P2 | Optional zoom into a selected component with reset zoom control and aligned coordinates |
| Haptic feedback | P2 (exp.) | Optional and off by default; short double-pulse pattern on explicit diagram component activation only, with Preview vibration and device fallback |
| Quiz | P0 | Asks direct, two-step, reverse, and ordering questions |
| Revision | P0 | After a wrong answer, jumps directly to the missed connection and returns to the question |

## Accessibility requirements

- **Primary interaction:** Preserve audio and semantic HTML navigation as the primary interaction methods. Every part, relationship, quiz question, and feedback item must remain completely accessible without visual interaction or vibration.
- **Controls and presentation:** Use real HTML buttons, logical focus order, correct Tamil (`lang="ta"`) and English (`lang="en"`) language tags, large touch targets, high contrast, and resizable text.
- **Audio behaviour:** Play audio only when requested, with play, pause, and replay controls; play only one clip at a time with no automatic playback.
- **Audio playback speed (P1 — planned):** Support `0.75x`, `1.0x` (default), `1.25x`, and `1.5x` using `HTMLMediaElement.playbackRate`, with accessible clearly labelled controls, persistence across clips, offline compatibility, accessible speed-change announcements, and zero interference with TalkBack’s independent speech rate.

### TalkBack-aware haptic feedback (P2 — experimental and optional)

Android TalkBack already uses vibration patterns to communicate navigation and interaction events. Additional application-level vibrations may cause confusion, sensory overload, or difficulty distinguishing system feedback from educational interactions.

- **Disabled by default:** Keep application-level haptic feedback off by default and let users explicitly enable or disable it.
- **Preview before enabling:** Provide a **"Preview vibration"** option before the user turns haptic feedback on.
- **Pattern:** Experiment with a short double-pulse vibration pattern. Do not assume this pattern is universally distinguishable from TalkBack feedback.
- **Strict trigger scope:** Trigger vibration **only** on explicit diagram component activation. Do **not** trigger vibration during ordinary focus changes, swipe navigation, scrolling, or passive touch exploration.
- **Cooldown:** Prevent repeated vibrations during rapid interactions.
- **Respect system settings:** Never override or modify TalkBack’s native vibration settings, and do not rely on automatic TalkBack detection.
- **Non-essential & coordinate-independent:** Coordinates are not mandatory for triggering component-selection vibration. All educational information remains fully accessible with vibration disabled.
- **Release gate:** Exclude application-level vibration from the student-facing release if testing shows confusion, discomfort, sensory overload, or insufficient evidence of benefit.

### Focus Mode for low-vision students (P1 — planned enhancement)

**Owner:** Divendraa · **Supporting:** Yashika · **Testing:** Vishanth

- **Proposed functionality:** User-controlled Focus Mode that highlights the selected scientific component, dims surrounding diagram regions, preserves the selected region’s original visibility, retains a visible outline (non-colour-only cue), preserves access to surrounding context, and lets the user return immediately to the original diagram. Must maintain accessible controls, logical focus order, offline support, and compatibility with text resizing and zoom.
- **Dimming options:** **Off**, **Low**, **Medium**, **High**. Exact opacity/dimming percentages are adjustable design parameters requiring usability testing; no single percentage is claimed universally accessible.
- **Technical evaluation (prefer simplest PWA-compatible approach):**

| Technique | Assessment |
| --- | --- |
| Bounding-box SVG overlay + outline | **Recommended for hackathon:** lightweight, responsive, crisp non-colour outline, easy keyboard/focus sync, zero new AI models, works offline inside existing React/TS/Vite PWA |
| CSS masking (`clip-path` / inverted overlay) | Viable alternative for cutting out a clear window over the selected box; test contrast and Android WebView/Chrome compatibility |
| Component outlines only | Useful fallback when dimming hurts context or for overlapping/nested boxes |
| Optional segmentation masks | **Future scope only:** do not introduce a new AI segmentation model during the current hackathon cycle |

- **Spatial fallbacks:** A single `(x, y)` coordinate does not define a component’s full boundary; when only a centre point exists, render an approximate marker/region rather than claiming precise segmentation. If reliable spatial data is unavailable, disable inaccurate highlighting for that component while preserving semantic navigation.
- **Overlapping/nested boxes:** When one part lies inside another (e.g., `relay_neuron` inside `spinal_cord` and `motor_neuron` inside `sensory_neuron` in the Phase 1 `reflex_arc` reference), render smaller boxes above larger ones for hit-testing and keep semantic button lists primary.
- **Optional component zoom (P2):** Zoom into a selected component while preserving surrounding orientation, aligned coordinates, and an explicit **Reset zoom** control.

### Spatial orientation for completely blind students (P1 — planned enhancement)

**Owners:** Yashika & Divendraa · **Testing:** Vishanth

Coordinate extraction can support optional, human-verified spatial descriptions prepared during lesson creation and bundled offline (no live AI inference on the student’s device):

- **Allowed description types:** above/below/to the left of/to the right of another component; near the centre, upper, or lower portion of the diagram; relative position to the previously visited component.
  - *Illustrative example only (use only if consistent with the chosen textbook figure):* “The lungs are shown above the heart in this diagram.”
- **On-demand *Where am I?* integration:** Learners can request current component, previous component, current position in the diagram, incoming relationships, outgoing relationships, and a short verified spatial description. Keep spatial descriptions **on demand** to avoid screen-reader verbosity and cognitive overload.
- **Mandatory safeguards:**
  1. Diagram position and scientific relationships are separate.
  2. Visual proximity does not prove a scientific connection.
  3. Screen-left and screen-right must **never** be confused with anatomical left and right.
  4. Coordinates used to derive descriptions must refer to actual physical component regions—not printed text labels or annotation pointers.
  5. Uncertain spatial descriptions must be flagged for teacher review.
  6. All spatial descriptions require human verification before student release.
  7. The scientific knowledge graph remains the primary representation of educational relationships.
  8. No live AI inference runs on the student’s device.

## Optional multilingual knowledge enrichment: DBpedia (P2 — optional, planned)

**Owner:** Yashika · **Alternative source:** Wikidata (if required) · **Status:** Planned optional enhancement (not yet implemented; not a mandatory submission blocker)

DBpedia extracts structured information from Wikipedia across multiple language editions and can act as a **supplementary terminology and concept-enrichment source** alongside NCERT diagrams and Tamil-medium textbook references.

- **Potential benefits:** Access to existing multilingual scientific terminology; reduced dependence on AI-generated translations alone; cross-language entity identification; consistent terminology across future language packs; additional contextual concept references.
- **Proposed authoring workflow:**
  1. Extract components and scientific relationships from the source NCERT diagram using the vision-language model.
  2. Generate the language-independent directed JSON knowledge graph.
  3. Identify relevant scientific entities in the graph.
  4. Optionally retrieve multilingual terminology and relevant entity references from DBpedia (or Wikidata).
  5. Cross-check terminology against the Tamil-medium science textbook.
  6. Generate explanations using verified scientific content.
  7. Obtain mandatory teacher approval.
  8. Export the approved offline lesson package with approved terminology cached in existing language packs.
- **Mandatory constraints & safeguards:**
  - DBpedia is **supplementary only** — NCERT remains the primary source for diagram relationships, and Tamil-medium textbooks remain terminology references.
  - DBpedia cannot guarantee correct or complete translations, and **not every scientific entity has a Tamil label**.
  - Flag missing, ambiguous, or conflicting terminology for human review; preserve all human verification and approval gates.
  - **Never** automatically insert external scientific relationships into the textbook-derived graph.
  - Record source URIs and attribution where applicable, and verify dataset-specific licensing requirements before reusing content.
  - **Zero runtime dependency:** DBpedia connectivity is never required during student learning; if DBpedia is unavailable during authoring, the original lesson-generation pipeline must continue functioning unchanged.
  - **No extra infrastructure:** Do not introduce a graph database, mandatory SPARQL server, or runtime server. The directed JSON knowledge graph remains the primary internal representation.

## Responsive diagram scaling and shared coordinate convention (P0 for spatial features)

**Owners:** Yashika & Divendraa · **Testing:** Vishanth

Use **one shared coordinate convention** across the AI pipeline, JSON files, and frontend:

- **Coordinate origin & axis convention:** Top-left corner of the image is `(0, 0)`, `+x` points right, `+y` points down. Valid in-image normalised values lie in `[0.0, 1.0]`.
- **Target semantic meaning:** Coordinates identify the **actual physical component region**, not merely a printed text label or pointer line. Record `source_region` notes when a component has no printed label (e.g., `stimulus` in NCERT Fig. 6.2).
- **Normalisation** (original image width `W`, height `H`):
  - `normalised_x = original_x / W`
  - `normalised_y = original_y / H`
  - `normalised_width = box_width / W`
  - `normalised_height = box_height / H`
  - *(Note: Phase 1’s `schemas.py` stores `bbox` as `[x1, y1, x2, y2]` in `[0, 1]`, which converts cleanly via `normalised_width = x2 - x1` and `normalised_height = y2 - y1`.)*
- **Responsive rendering** (frontend MUST use actual rendered image dimensions and offsets, **not** surrounding container dimensions):
  - `rendered_x = image_offset_x + normalised_x * rendered_image_width`
  - `rendered_y = image_offset_y + normalised_y * rendered_image_height`
  - `rendered_box_width = normalised_width * rendered_image_width`
  - `rendered_box_height = normalised_height * rendered_image_height`
- **Layout cases to handle:** Aspect-ratio preservation, image padding, letterboxing, responsive layouts, portrait/landscape rotation, varying Android screen sizes, browser zoom, optional component zoom, cropping/preprocessing transformation offsets, touch-target positioning, and viewport resizing.
- **Non-blocking rule:** Spatial coordinates are **not** a prerequisite for semantic graph navigation, audio playback, quizzes, or optional component-selection vibration.

## Technology

| Part | Choice |
| --- | --- |
| Lesson pipeline | Python, a vision-language model API (Gemini), `Pydantic` validation, SHA-256 content hashing |
| Multilingual enrichment (P2, opt.) | DBpedia (or Wikidata alternative) during authoring only — cached in language packs; no graph DB, no mandatory SPARQL server, no runtime dependency |
| Lesson data | Two-file JSON model: language-neutral `*.graph.json` (parts, component IDs, X/Y coordinates, original image dimensions or normalised coordinates, optional bounding boxes, optional spatial verification fields, directed links, guided route, `structure_review`) + one `*.<lang>.json` pack per language (labels, English term bridge, explanations, audio paths, quiz, provenance, `review`) |
| Student app | React, TypeScript, and Vite as an installable web app (PWA) |
| Audio playback speed (P1) | `HTMLMediaElement.playbackRate` (`0.75x`, `1.0x`, `1.25x`, `1.5x`) for recorded audio only |
| Focus Mode / overlays (P1) | Responsive SVG or CSS bounding-box overlay with non-colour outline (no new segmentation model) |
| Haptics (P2, exp.) | Browser Vibration API where supported (no native dependencies; PWA architecture unchanged) |
| Offline | Service worker caching app shell, lessons, approved spatial descriptions, and audio |
| Review | Simple local page to inspect, edit, and approve extracted parts, links, coordinates, and text |
| Not needed | Accounts, database, runtime server, model fine-tuning, live chatbot, live AI translation |

## Content and testing

Start with two primary diagrams from the **NCERT Class 10 English-medium Science textbook (Reprint 2026–2027 edition)**:

- **Reflex arc** (Chapter 6, Figure 6.2, p. 103) — demonstrates sequential connections (`chain`) plus a branch signal to the brain.
- **Human blood circulation** (Chapter 5, Figure 5.11, p. 92) — demonstrates circular double-circulation connections (`loop`).
- *Supplementary reference noted in Phase 1 PR #3:* **Human heart** (Chapter 5, Figure 5.10, p. 92, `structure`) — useful structural cross-reference for heart chambers; keep optional so the 2-diagram core scope stays protected.

Confirm figures, edition, and page numbers before extraction. Raw textbook scans stay local/gitignored (`data/raw_scans/`).

Use Tamil-medium science textbooks as optional terminology references to verify AI-generated Tamil translations, rather than as primary diagram inputs. The underlying knowledge graph stays language-independent, with Tamil as the primary demonstration language, English scientific terminology support, and future extensibility to other Indian languages.

Test with **blind and low-vision Tamil-speaking students**, with permission from their school or guardians. Compare the walkthrough with a good accessible text description, swapping diagrams and order between students. Record correct answers, help requests, completion, time, and confidence. Report only collected results and label sighted-only testing as preliminary.

## Build order: nine phases, one after another

Yashika does phases 1–3, then Divendraa does 4–6, then Vishanth does 7–9. There is no parallel work: each phase starts only when the one before it is finished.

## Yashika: AI and lesson content

### Phase 1: Scope and data format *(implemented in open PR #3 — pending review & merge)*

1. **Choose the diagrams.** Download the NCERT Class 10 English-medium Science textbook. Select the reflex arc and human blood circulation diagrams and record their edition, chapter, figure numbers, and page numbers.
2. **Ask for people early.** Request a science teacher, qualified Tamil/English reviewer, fluent speakers, and blind and low-vision Tamil-speaking testers now, since permission can take weeks.
3. **List the content.** For each diagram, write down every part, every directed link, and Tamil and English terms.
4. **Define the lesson format.** Keep parts, links, and the guided route language-neutral. Define shared coordinate conventions (top-left origin, `+x` right, `+y` down), original image dimensions (`width`, `height`), normalised component coordinates (`0..1`), optional bounding boxes (`[x1, y1, x2, y2]`), optional spatial descriptions, spatial verification status, and clear separation between scientific and spatial information. Put labels, text, audio, quiz, and review status in a separate pack per language.
5. **Hand-write a sample.** Encode the reflex arc by hand as the reference answer for AI evaluation.

**Finished when:** the format is frozen and the sample lesson passes format checks. *(Note: Phase 1 PR #3 at `032b9126` includes `reflex_arc`, hardened schemas/validator/cross-language hashing, `shared/canonicalHash.ts`, glossary, and 32 passing tests + 7 TS interop groups; `human_blood_circulation` JSON encoding and teacher approval remain open.)*

### Phase 2: AI extraction and checks

1. **Prepare images.** Crop each figure, record exact pixel dimensions and any cropping/preprocessing offsets, and keep text/arrows legible.
2. **Write the extraction prompt.** Request parts, directed links, directions, and spatial metadata:
   - Component ID.
   - X and Y coordinates identifying the **physical component region** (not just text labels or annotation pointers).
   - Original image dimensions or normalised coordinates (`[0, 1]`, top-left origin).
   - Component bounding boxes where available.
   - Source-region notes when a component lacks a printed text label.

   Coordinates support responsive spatial mapping, interactive regions, Focus Mode, and optional spatial descriptions, and are **not** mandatory for semantic navigation or component-selection vibration.
3. **Run automatic checks.** Use `Pydantic` and graph validation to reject missing fields, duplicate IDs, duplicate semantic edges (`from`, `to`, `relation_type`), invalid part references, invalid coordinates/bboxes, and mismatched approval hashes; flag isolated parts, unreachable nodes, unclear arrows, uncertain spatial data, and unverified labels-vs-components.
4. **Measure accuracy.** Compare AI output against independently checked reference graphs and record:
   - **Core mandatory metrics:** node precision and recall; directed edge precision, recall, and F1-score; missed, invented, and reversed components/links; human correction count.
   - **Supplementary spatial metrics (not mandatory release blockers):** normalised centre-point distance error for component positions, and Intersection over Union (IoU) for bounding boxes where available, compared against manually annotated reference positions.
5. **Build the review page.** Show the diagram beside extracted links and regions, with edit, delete, add, and approve controls.
6. **Optional DBpedia entity lookup (P2, non-blocking).** Identify relevant scientific entities and optionally retrieve candidate multilingual labels/entity URIs from DBpedia (or Wikidata) without inserting any external relationships into the graph. If DBpedia is unavailable or lacks a label, continue using the existing pipeline unchanged.

**Finished when:** both primary diagrams can be extracted, checked, measured, and corrected.

### Phase 3: Verification and Tamil and English content

1. **Approve the structure.** The science teacher checks every part and link (including containment vs. flow links such as `l4` and branch link `l7` in `reflex_arc`) before explanations are written.
2. **Write explanations.** Draft an overview, short part text, and one sentence per link using approved links only, in English and via AI-powered English-to-Tamil translation. Also draft optional, diagram-relative spatial descriptions separately from scientific relationships, flagging uncertain directions for review.
3. **Write the quizzes.** Prepare direct, two-step, reverse, and ordering questions, each with feedback and revisit link/part IDs.
4. **Set the guided route.** Choose the first-time learner path for each diagram.
5. **Approve wording, terminology, and spatial descriptions.** Qualified reviewers check Tamil and English terms against textbooks (cross-checking any optional DBpedia-retrieved labels, flagging missing/ambiguous/conflicting terms, recording source URIs, attribution, and licensing checks), verify Tamil spatial terminology, and confirm diagram-relative directions (never confusing screen-left/right with anatomical left/right). Cache only approved terminology inside language packs. Any later content or spatial edit cancels approval (via SHA-256 hash invalidation) until re-approved. Package approved spatial descriptions for offline use.

**Finished when:** both primary lesson files are approved. If the teacher is delayed, hand over clearly marked dev-only drafts (`is_dev_draft_only: true`). **Hand over to Divendraa:** lesson files, diagram images (local/authorised transfer only), format notes, and approval record.

## Divendraa: student app

### Phase 4: App foundation and navigation

1. **Set up the project.** Create a React, TypeScript, and Vite app with HTTPS hosting.
2. **Load lessons safely.** Read JSON files, validate structure, and show clear errors for invalid files. Only development builds may open marked drafts; student builds enforce `structure_review.status === "approved"`, `review.status === "approved"`, `review.is_dev_draft_only === false`, and matching `linked_graph_hash` / `content_hash` values. *(Compare stored hashes directly in the browser rather than re-serialising floats via JS `JSON.stringify`.)*
3. **Build the screens.** Create a lesson list, overview screen, and per-part screen.
4. **Follow links.** Show one clearly named button per incoming and outgoing connection.
5. **Return safely.** Add Back and Overview buttons to every part.
6. **Responsive coordinate transformation.** Implement the shared top-left normalisation-to-rendered mapping using actual rendered image dimensions/offsets; keep overlays aligned across resizing, and preserve full semantic navigation when spatial metadata is unavailable.

**Finished when:** every part and link in both lessons can be reached on an Android phone with TalkBack on. Keep testing with TalkBack from this phase onwards.

### Phase 5: Learning features

1. **Guided route.** Add Previous and Next steps along the approved route; announce cycle completion when a loop returns to its start.
2. **Where am I? + on-demand spatial orientation (P1).** State current part, previous part, incoming/outgoing connections, and allow an optional on-demand request for the verified spatial description and component position announcement without visual interaction or verbosity.
3. **Language & English terms.** Let the student choose approved Tamil or English before a lesson; in Tamil mode, add a button that reads the English scientific term.
4. **Quiz.** Ask questions one at a time with spoken, readable feedback.
5. **Revision.** After a wrong answer, open the missed connection, then return to the question.

**Finished when:** a learner can explore, request spatial orientation, take the quiz, and revise independently without help.

### Phase 6: Audio, TalkBack and offline accessibility

1. **Record audio.** Fluent speakers record approved Tamil and English text, one short clip per item.
2. **Add controls.** Provide play, pause, and replay, with no automatic playback and only one clip at a time.
3. **Add audio playback speed control (P1 — planned).** Support `0.75x`, `1.0x` (default), `1.25x`, and `1.5x` via `HTMLMediaElement.playbackRate`, with accessible clearly labelled controls, speed persistence across clips, offline compatibility, accessible speed-change announcements, zero interference with TalkBack’s independent speech rate, and preserved play/pause/replay.
4. **Tune TalkBack.** Fix focus order, button names, language tags (`ta`/`en`), and live-region announcements after each move.
5. **Low-vision support & Focus Mode (P1 — planned).** Add high contrast, large targets, resizable text, and user-controlled Focus Mode (selected component highlight, non-colour outline, surrounding dimming **Off / Low / Medium / High**, preserved context, immediate reset, responsive overlay handling for nested/overlapping boxes). Optionally add **P2 component zoom** with reset control and aligned coordinates.
6. **Work offline.** Cache the app shell, lessons, approved spatial descriptions, and audio with a service worker; report offline readiness only after verifying every lesson asset is cached.
7. **Optional TalkBack-aware haptics (P2 — experimental, planned).** Using the browser Vibration API where supported (no native dependencies, unchanged PWA architecture): enable/disable toggle (off by default; never modify TalkBack settings or auto-detect TalkBack), **"Preview vibration"** before enabling, short double-pulse triggered only on explicit component activation (coordinates not mandatory), compatibility fallback, and cooldown.

**Finished when:** both lessons work offline (airplane mode) with TalkBack compatibility, all four playback speeds (`0.75x`, `1.0x`, `1.25x`, and `1.5x`) are verified, approved spatial descriptions work offline, and optional Focus Mode/haptic controls remain non-blocking (P1/P2 optional enhancements do not block core submission). **Hand over to Vishanth:** app link, setup steps, and known problems.

## Vishanth: testing and submission

### Phase 7: Quality check

1. **Test every path.** Open each part, link, quiz answer, and audio clip with TalkBack on (including non-visual navigation without sight or vibration).
2. **Test offline.** Install the app, switch on airplane mode, restart it, and repeat main tasks including offline spatial descriptions.
3. **Check content & approvals.** Match screen text and audio against approved lessons; confirm unapproved drafts are blocked in student mode and teacher review records exist.
4. **Test P1 audio playback speed.** Verify all four speeds (`0.75x`, `1.0x`, `1.25x`, `1.5x`), persistence across clips, offline cached clips, TalkBack compatibility/announcements, and unaffected TalkBack speech rate.
5. **Test spatial rendering & Focus Mode (P1/P2).** Check coordinate accuracy, overlay alignment across multiple screen resolutions, portrait/landscape orientation, browser zoom, optional component zoom, Focus Mode enabled/disabled, dimming intensity options, contrast/visibility, missing bounding boxes, missing coordinates, spatial description accuracy, and nested/overlapping boxes.
6. **Test haptic edge cases (P2 — experimental).** Test: TalkBack on + app vibration off; TalkBack on + app vibration on; TalkBack off + app vibration on; unsupported vibration devices; rapid component selection (cooldown); independent navigation with haptics disabled; untouched TalkBack native settings.
7. **Fix and record.** Freeze features from Phase 7 onwards. Log defects and fix blockers (pausing if Yashika or Divendraa must fix).
8. **Prepare evaluation materials.** Write a fair accessible text baseline, assessment questions distinct from training quizzes, and the consent note.

**Finished when:** no problem blocking a learner remains.

### Phase 8: Learner testing

1. **Arrange sessions.** Confirm blind and low-vision Tamil-speaking testers, teacher/guardian presence, and signed permission.
2. **Run counterbalanced comparison.** Each student uses one diagram as text and the other in the app, swapping diagram assignment and presentation order between students.
3. **Record core measures.** Correct answers (on distinct test questions), help requests, task completion, completion time, confidence ratings, and points of confusion.
4. **Track-specific evaluation (where participant availability permits):**
   - **Completely blind learners:** understanding of spatial descriptions, independent navigation, relationship comprehension, orientation recovery, and cognitive load from added announcements.
   - **Low-vision learners:** identifying highlighted components, usefulness of surrounding dimming, preferred dimming intensity, retaining surrounding context, readability under resize/zoom, and visual comfort.
   - **Audio playback speed (P1):** narration speed preference, comprehension, and ease of adjustment.
   - **Optional haptic feedback (P2):** ability to distinguish app-generated vibration from TalkBack feedback (record per participant), user-reported confusion, discomfort, and sensory overload, plus independent navigation with haptics disabled.
5. **Collect comments and improve.** Ask what was hard, what helped, and what to change; fix top issues and retest.

**Finished when:** collected results are recorded verbatim with zero fabrication. Sighted-only testing is explicitly labelled **preliminary**. Do not claim effectiveness without collected evidence.

### Release acceptance criteria (experimental haptics)

- Application-level haptic feedback remains **experimental (P2)** until usability testing establishes that it is both beneficial and distinguishable from TalkBack feedback.
- If testing reveals confusion, discomfort, sensory overload, or insufficient evidence of benefit, exclude haptic feedback from the student-facing release without affecting remaining functionality.

### Phase 9: Final version and submission

1. **Lock the release.** Maintain the Phase 7 feature freeze; accept only critical fixes.
2. **Finalise README and docs.** Clearly distinguish implemented vs. proposed features, explain coordinate normalisation, report honest accessibility limitations, document future mathematical graph support, and provide reproducible testing instructions.
3. **Record the demo.** Show lesson creation, teacher approval, and a student using implemented accessibility features offline with TalkBack.
4. **Make the slides.** Cover barrier, solution, demo, collected results (only if collected), limitations, and next steps.
5. **Submit.** Check official GHCI 2026 rules, test every link, and keep a backup copy before **26 December 2026, 8:00 PM IST**.

**Finished when:** submission is received and confirmed.

## Known limitations

- **Browser Vibration API support:** Varies across Android browsers/devices; unsupported devices receive a graceful fallback.
- **No reliable automatic TalkBack detection:** Web apps cannot reliably detect TalkBack state automatically.
- **Unproven haptic distinguishability & sensory risk:** A double-pulse pattern cannot be assumed universally distinguishable from TalkBack’s native vibrations until tested with real learners.
- **Recorded audio speed scope:** `HTMLMediaElement.playbackRate` adjusts recorded lesson narration clips only, never TalkBack’s independent speech rate.
- **Spatial metadata & overlapping regions:** VLM bounding boxes may be absent, approximate, or nested/overlapping (`relay_neuron` inside `spinal_cord`; `motor_neuron` inside `sensory_neuron`); single `(x, y)` points do not define physical boundaries.
- **Hash portability:** Naive `JS JSON.stringify` differs from Python `json.dumps` on key order, float formatting (`1.0`/`0.0`/`-0.0`/`1.5e-5`), and Unicode normalization; use `shared/canonicalHash.ts` (pushed in PR #3 at `032b9126`) matching `pipeline/hashing.py` to recompute real SHA-256 digests cleanly.
- **Raw scan verification:** Copyrighted NCERT raw scans stay gitignored locally and cannot be visually cross-checked inside GitHub alone.
- **DBpedia coverage & licensing (P2, optional):** External Wikipedia-derived datasets may have missing Tamil labels, incomplete/incorrect translations, or dataset-specific licensing terms; DBpedia never replaces teacher or Tamil-medium textbook verification and is never used offline at runtime.
- **No live evidence yet:** As of 26 December 2026, no teacher approvals, audio recordings, student app, or learner-study results exist in the repository.

## Risk mitigation

| Risk | Mitigation |
| --- | --- |
| App vibration confused with TalkBack feedback | P2 experimental, disabled by default, Preview vibration before opt-in, explicit distinguishability testing in Phase 8 |
| Sensory overload or discomfort | Trigger haptics only on explicit component activation (never focus/swipe/scroll/passive exploration); on-demand spatial descriptions |
| Repeated pulses during rapid taps | Enforce vibration cooldown |
| Unsupported vibration hardware/browsers | Graceful compatibility fallback; audio + semantic navigation remain primary |
| Unproven feature shipping | Gate haptics behind usability evidence; exclude cleanly if confusing or unproven |
| Playback speed interferes with TalkBack | Use `HTMLMediaElement.playbackRate` on recorded clips only; verify all four speeds and TalkBack rate in Phase 7 |
| Misaligned overlays on resize/rotation/zoom | Single top-left normalised coordinate convention using actual rendered image dimensions and offsets; test across resolutions/orientations/zoom |
| Label mistaken for physical component or screen vs. anatomical left/right | Require physical component region extraction, flag uncertain spatial descriptions, and require human verification before offline export |
| Nested/overlapping boxes break Focus Mode | Render smaller boxes on top for hit-testing, keep non-colour outlines, offer Off/Low/Medium/High dimming, and keep semantic buttons primary |
| Approval bypass or stale content hash | Reject unapproved packs in student mode; validate SHA-256 hashes in Python & `shared/canonicalHash.ts` (`AUDIT-02`/`03` hardening pushed to PR #3 at `032b9126`) |
| DBpedia inaccuracy, missing Tamil label, downtime, or relationship drift | Treat DBpedia as P2 optional authoring enrichment only; cross-check against Tamil-medium textbooks; flag missing/ambiguous/conflicting labels; never auto-insert external relationships; record URI/attribution & license; keep pipeline working when offline |
| Submission deadline risk (~10.5 h remaining) | Protect P0 core (2 diagrams, verified graph, semantic TalkBack app, offline cache); treat P1/P2 enhancements (incl. DBpedia) as non-blocking |

## Future scope: mathematical graph interpretation *(not implemented in current hackathon)*

Extending Diagram Walkthrough to mathematical graphs is **technically feasible**, though it requires additional extraction and numerical validation beyond science textbook diagrams. **Do not implement during the current hackathon or treat it as a submission requirement.**

**Proposed future workflow (9 steps):**
1. Upload a mathematical graph.
2. Detect horizontal and vertical axes.
3. Identify the origin, tick marks, units, and axis labels.
4. Determine numerical scale and axis calibration.
5. Extract plotted points, lines, curves, and intersections.
6. Convert image positions into mathematical coordinates.
7. Validate extracted values and mathematical relationships.
8. Generate accessible graph descriptions.
9. Prepare verified offline exploration and assessments.

**Potential learning capabilities:**
- Explore individual plotted points, increasing/decreasing trends, intercepts, intersections, approximate maxima/minima, and relationships between variables.
- Navigate graph segments via accessible buttons and inspect structured numerical data tables.
- Listen to verified explanations in preferred languages, plus optional pitch-based sonification to communicate values.

**Technical considerations:**
- **Image coordinates and mathematical coordinates are distinct** — image resizing must always preserve underlying mathematical values.
- Linear and logarithmic scales require different coordinate mappings; extracted values may be approximate and unreadable scales must be flagged as uncertain.
- Vision-language models alone should not be assumed to provide exact numerical measurements; future implementations may combine computer vision, OCR, numerical calibration, and VLMs.
- Human verification remains compulsory before student release.

**Architectural compatibility:** Reuses the existing structured knowledge representation, multilingual language packs, human approval gates, accessible student navigation, and offline lesson delivery.

**Additional future extensions:** Additional Indian languages (e.g., Hindi, Telugu, Kannada, Malayalam — note ISO-639-2 3-letter codes for languages such as Maithili, Santali, and Konkani), advanced image segmentation masks, sonification, and additional subjects/diagrams.
