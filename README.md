# Diagram Walkthrough

Explore the relationships in **science diagrams and a linear mathematical graph** independently—**offline**, built on a shared **structured JSON knowledge representation** with **Tamil as the primary demonstration language**, **English scientific/mathematical terminology support**, future extensibility to other Indian languages, and **Android TalkBack-first** design.

> **GHCI 2026 (GHCI 27 Hackathon)** · Internal freeze target: **1 January 2027** *(proposed)* · Official submission deadline: **3 January 2027** *(exact time per official rules)*.
>
> - **Live URL:** `https://rit894.github.io/GHCI_hackathon2026/` *(GitHub Pages configured with `build_type: workflow`; deploys from `main` via `.github/workflows/deploy-pages.yml`)*
> - **Documentation:** [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) · [`docs/format-notes.md`](docs/format-notes.md) · [`docs/AUDIO_DEPLOYMENT.md`](docs/AUDIO_DEPLOYMENT.md) · [`docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`](docs/GHCI_Diagram_Walkthrough_Master_Plan.docx)
>
> **Current status (`main`):**
> - **Content & Audio:** All **3 graphs + 6 lesson packs (3 EN + 3 TA)** in `lessons/reference/` are approved under **`Aruna P. (Teacher, Amrita Vidyalayam), 28 Dec 2026`** (`r5.docx` + coordinator confirmation on 30 Dec 2026 for Tamil review; **no separate Tamil reviewer signature fabricated**) with **`130/130` AI-generated text-to-speech (TTS) MP3 clips** — *not human recordings* — (`65` EN + `65` TA, `27.09 MB`) SHA-256 verified (`lessons/audio_manifest.json`) and staged outside Git via GitHub Release **`audio-assets-v1`** (`secrets.AUDIO_ARCHIVE_URL`).
> - **Application:** Implemented React/TypeScript/Vite PWA featuring a **public bilingual introductory landing page** (`#/`), **auth + guest hash routing** (`#/login`, `#/signup`, `#/forgot`, `#/reset`, `#/verify` with `#btn-auth-guest` *"Continue without signing in"*, fragment-free `buildAuthCallbackBaseUrl` password-reset & email-confirmation callbacks, distinct SMTP/429 error messages + double-submit guards + 60 s cooldowns, local-scope fallback device sign-out distinguishing local clearance vs. server revocation, and offline cached session `dw:offline:user:v1` with refresh-backoff timeout guard → `#/dashboard` and `#/lessons`), **serialized coalescing progress sync** with automatic reconnect retry and distinct storage/sync states (`memory-only`, `local-guest`, `syncing`, `synced`, `offline-queued`, `sync-failed`), **Supabase Auth & RLS schema** (`supabase/schema.sql`; optional unapplied migration proposal in `supabase/migrations/20270101_progress_concurrency_proposal.sql`), `history.pushState`/`popstate` Back navigation with restored Resume stop tracking, route-preserving Skip to Main Content link, numbered bilingual science diagram legend, contained math data table (`320 px` / `130%` overflow-free), Focus Mode, `2×` region zoom, `>= 44×44 px` touch targets, quizzes with targeted revision, `0.75×/1.0×/1.25×/1.5×` audio speed control, bundled offline fonts (`Mukta Malar` + `Atkinson Hyperlegible` + `JetBrains Mono`), and subpath-aware Service Worker (`/GHCI_hackathon2026/`, registered from `#/` on first load via `src/main.tsx`, with bounded digest-verified cache repair).
> - **Evaluation tooling:** `scripts/analyze_eval_results.py` (+ `tests/test_eval_analysis.py`) processes genuine `docs/qa/results_template.csv` rows while excluding preliminary dry-run / self-test entries (`DRY*` / `is_preliminary=yes`, including 3 low-vision team-member self-test rows `DRY-1` recorded 31 Dec 2026); currently prints **`Evaluation not yet conducted`** (`0` real learner rows).
> - **Pending manual tasks before final submission:** Custom SMTP setup + real external email confirmation test, live Supabase two-account RLS verification, written Tamil teacher approval for the withheld Tamil intercept note (`mathInterceptOrigin`; verbal cross-check by Aruna P. on 31 Dec 2026 noted below), **physical Android TalkBack + Airplane Mode phone QA**, consented learner pilot evaluation, `.ppt`/`.pptx` deck, and Round 2 `.mp4` demo video.

## Three Required Hackathon Modules

| # | Module | Relationship Focus | Source | Status (`main`) |
| --- | --- | --- | --- | --- |
| 1 | **Reflex arc** (`reflex_arc`) | Sequential biological chain (+ branch to brain) | NCERT Class 10 Science (Reprint 2026–2027), Ch. 6, Fig. 6.2, p. 103 | **Approved (`EN` + `TA`)**, `40/40` MP3s verified *(printed `R2` verified against local scan, 31 Dec 2026)* |
| 2 | **Human blood circulation** (`human_blood_circulation`) | Cyclic / interconnected biological loop | NCERT Class 10 Science (Reprint 2026–2027), Ch. 5, Fig. 5.11, p. 92 | **Approved (`EN` + `TA`)**, `50/50` MP3s verified |
| 3 | **Position–Time graph** (`position_time_graph`) | Constant positive velocity (`20 m/s`), linear axes, ticks, coordinates & slope | NCERT – *Exploration: Textbook of Science for Grade 9* (First Edition, April 2026), Ch. 4, Fig. 4.11(c), p. 58 | **Approved (`EN` + `TA`)**, `40/40` MP3s verified *(printed `M2`/`M3`/`M5` verified against local scan, 31 Dec 2026; 3 minor Tamil `"வி"` notes)* |

*Raw textbook scans stay local and gitignored (`data/raw_scans/`).*

## Architecture & Navigation

### Public, Guest, & Authenticated Flow

- **Public pages:**
  - `#/` — **Introductory Landing Page** (`src/components/LandingPage.tsx`): Hero with original scientific SVG illustration, Problem comparison (caption-only vs. relationship-first), 5-step pipeline, interactive schematic module preview switcher & 9-card feature grid, Technology & Integrity summary (no fabricated metrics), and Sign In / Create Account CTAs.
  - `#/login`, `#/signup`, `#/forgot`, `#/reset`, `#/verify` — **Supabase Auth UI & Email Verification Callback** (`src/components/AuthViews.tsx`, `src/components/EmailVerificationView.tsx`) with accessible validation, bilingual error messages, password show/hide, `emailRedirectTo` confirmation handling, and **Guest Mode (`#btn-auth-guest` — *"Continue without signing in"*)** so learners can enter lessons directly without configuring or signing in to Supabase.
- **Learning & Dashboard pages (require signed-in session or active Guest Mode `dw:guest_mode`):**
  - `#/dashboard` — **Student Dashboard** (`src/components/StudentDashboard.tsx`): per-user or local guest progress, quiz scores, resume learning, saved preferences, and shared-device cache wipe on sign-out.
  - `#/lessons` & `#/lessons/<id>` — **Lesson Catalog & Interactive Workspace**: guided route, free exploration, *Where am I?*, Focus Mode, `2×` region zoom, accessible HTML math data table, quiz & targeted revision, and audio playback (`0.75×`, `1.0×`, `1.25×`, `1.5×`).
- **Offline Session Persistence & Back Button Support:**
  - **Offline Session (`src/lib/authService.ts`):** Signed-in sessions cache a non-secret local profile under `dw:offline:user:v1`. Offline restarts (or expired access tokens while offline/timed out) preserve local access without forcing sign-out; real HTTP `400`/`401`/`403` rejections still clear the cached session, and remote Supabase sync resumes only when back online.
  - **In-Lesson Back Navigation (`src/App.tsx`, `src/components/LessonWorkspace.tsx`):** Every step change inside a lesson pushes a structured `LessonHistoryState` entry via `window.history.pushState` and listens to `popstate`, so browser/Android Back steps cleanly backward through parts, axes, points, quiz views, and overview instead of immediately leaving the lesson *(desktop browser verified; physical Android TalkBack gesture still pending phone test)*.

> **Static-hosting transparency:** GitHub Pages serves public static files. Client-side login protects the application navigation experience and per-user Supabase data (`auth.uid() = user_id` RLS); true cryptographic confidentiality of lesson/audio binaries would require authenticated Storage with signed URLs.

### Coordinate Calibration & Two Separate Coordinate Systems

For linear mathematical graphs (`content_kind: "math_graph"`), [`pipeline/math_extractor.py`](pipeline/math_extractor.py) and [`pipeline/validator.py`](pipeline/validator.py) keep visual layout strictly separate from mathematical values (full schema and checks documented in [`docs/format-notes.md`](docs/format-notes.md)):

1. **Image coordinates (`image_x`, `image_y`, optional `bbox`):** Normalized `[0.0, 1.0]` top-left origin coordinates used by `src/components/DiagramCanvas.tsx` to scale SVG highlights, Focus Mode cutouts, and `2×` zoom against the rendered image's actual dimensions and aspect ratio.
2. **Calibration & mathematical coordinates (`axes`, `calibration`, `math_x`, `math_y`):** Two anchor pairs per axis map normalized image positions to real axis units (`s`, `m`), checked for axis orthogonality, strictly increasing linear tick spacing, origin alignment, and tolerance (`<= 0.5 × tick_spacing`). Spoken coordinate announcements, trend labels, quizzes, and the accessible HTML data table read only `math_x`/`math_y` — resizing or zooming the diagram never alters plotted numbers.

### Dual-Track Authoring → GitHub Pages Deployment

- **Authoring pipeline (`pipeline/`):** Textbook diagram → **Gemini VLM** structure extraction (for science diagrams) or **Gemini axis-metadata extraction + pure-Pillow pixel-scanning CV + deterministic linear calibration** (for math graphs; **no OCR library, no OpenCV/NumPy**) → `Pydantic`/TS canonical SHA-256 validation → mandatory human teacher approval → bilingual EN/TA packs & AI-TTS audio → strict export (`--require-complete-assets`).
- **Accurate AI vs. manual authoring provenance:**
  - `lessons/drafts/*.raw_ai.graph.json` & `data/sample_eval/`: genuine raw Gemini VLM runs (`gemini-3.5-flash-lite` & `gemini-3.8-flash`) preserved separately from shipped reference graphs.
  - `lessons/generated/*.{en,ta}.json`: genuine unapproved dev-draft packs generated via `pipeline/lesson_generator.py` (`provenance.drafted_by`: `"gemini_en_draft"` / `"gemini_en_to_ta_translation"`, `model_name`: `"gemini-3.5-flash-lite"`).
  - **`lessons/reference/*.{en,ta}.json` (shipped approved student packs):** all **6** files explicitly record `provenance.drafted_by: "manual"`, `model_name: null` — curated and finalized manually for NCERT accuracy and teacher review (do **not** claim shipped prose was directly AI-authored without editing).
  - **`130/130` narration MP3s:** AI-generated text-to-speech via ElevenCreative Producer (labelled Alpha) by ElevenLabs (`elevenlabs.io`, Free tier — non-commercial, non-production prototype/demo use only).
- **Hardcoded prototype scope:** `'ta' | 'en'` and the 3 built-in module IDs are currently hardcoded across `src/lib/lessonCatalog.ts`, `src/lib/progressStore.ts`, `src/App.tsx`, `scripts/offline.ts`, and `supabase/schema.sql`. Adding a 4th module or 3rd language requires code & schema updates.
- **Deployment (`.github/workflows/deploy-pages.yml`):** Push to `main` runs `pytest` + TS test suites → downloads `audio_assets_130.tar.gz` from `secrets.AUDIO_ARCHIVE_URL` (GitHub Release **`audio-assets-v1`**, never committed to Git) → verifies `130/130` SHA-256 digests (`scripts/verify_audio_assets.py`) → builds `VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release` → runs `test:phase6` & `test:prod` & strict Phase 3 export → deploys `dist/` to GitHub Pages (`https://rit894.github.io/GHCI_hackathon2026/`).

## Implemented Features

| Feature | Priority | Status |
| --- | --- | --- |
| Public introductory landing page (Sections A–F, scroll reveals, reduced motion) | P0 | Implemented |
| Auth-first routing, Guest Mode (`#btn-auth-guest`), offline session (`dw:offline:user:v1`), Supabase Auth/RLS schema (`supabase/schema.sql`) | P0 | Implemented & unit-tested *(live two-account Supabase check pending)* |
| All 3 modules (`reflex_arc`, `human_blood_circulation`, `position_time_graph`) | P0 | Approved (`EN` + `TA`) & verified in strict student mode |
| Guided & free exploration, *Where am I?*, cycle handling, Back (`pushState`/`popstate`), English-term bridge | P0 | Implemented *(Android TalkBack phone verification pending)* |
| Accessible numerical data table + calibrated image vs. math coordinates | P0 | Implemented & verified |
| Relationship & math quizzes with targeted revision jump | P0 | Implemented & verified |
| `130` bilingual AI-generated TTS MP3 clips + `0.75×/1.0×/1.25×/1.5×` speed | P0 / P1 | Verified in desktop/SW (`130/130` staged via CI/archive; TTS, not human recordings) |
| Focus Mode (**Off / Low / Medium / High**), Light / Dark / High-Contrast AAA, `100/115/130%` text | P1 | Implemented *(low-vision Android readability check pending)* |
| Component / region zoom (`2×`) | P2 | Implemented with limits *(no pan; resets on stop change)* |
| Subpath-aware offline PWA (`Service Worker` + SHA-256 manifest + bundled fonts) | P0 | Implemented & desktop-verified (SW registers immediately on `#/` via `src/main.tsx`; timeout starts after `ready`) |
| Evaluation CSV analysis (`scripts/analyze_eval_results.py`) | P1 | Implemented & unit-tested (`Evaluation not yet conducted` on empty CSV) |
| TalkBack-aware haptic feedback | P2 (exp.) | Stripped from default production build (`VITE_HAPTICS=true` only; `35 ms` single pulse on 3 buttons) |
| DBpedia multilingual enrichment | P2 (opt.) | **Not implemented** (optional authoring enhancement) |

## Tech Stack

| Layer | Choice |
| --- | --- |
| Pipeline & calibration | Python 3.11+, Gemini VLM API (`google-genai`; logged runs used `gemini-3.5-flash-lite` & `gemini-3.8-flash`), Pillow CV + deterministic linear calibration, `Pydantic >=2.10`, SHA-256 (`shared/canonicalHash.ts`), `pytest` |
| Student app & offline PWA | React 19, TypeScript 5.8, Vite 8 (`base: '/GHCI_hackathon2026/'`), bundled OFL-1.1 fonts (`Mukta Malar`, `Atkinson Hyperlegible`, `JetBrains Mono`), Service Worker |
| Auth & per-user sync | Supabase Auth + PostgreSQL RLS + explicit least-privilege grants (`supabase/schema.sql`; accepts `sb_publishable_...` / `anon` JWT, rejects `sb_secret_...` / `service_role` JWT) |
| Hosting & CI/CD | GitHub Pages (`build_type: workflow`) + GitHub Actions (`.github/workflows/deploy-pages.yml`) + Release tag `audio-assets-v1` |

## Team Ownership

| Phases | Owner | Responsibilities | Current State |
| --- | --- | --- | --- |
| Phases 1–3 | Yashika (`@Yashika016`) | Science/math extraction, validation, content review | Code & 6 approved packs integrated; printed `R2` & `M2`/`M3`/`M5` verified locally (31 Dec 2026); `DRY-1` low-vision self-test logged |
| Phases 4–6 | Divendraa (`@divyendrhaa`) | Public landing page, auth/guest/offline session UI, Back history, PWA, offline & GitHub Pages integration | Merged to `main`; live two-account Supabase check pending |
| Phases 7–9 | Vishanth (`@vishanth14`; coordinator takeover on 31 Dec 2026 for automatable work) | Automated Phase 7 QA, Phase 8 kit & `scripts/analyze_eval_results.py`, doc sync; manual Android TalkBack, pilot, PPTX & video pending | Automated QA & docs complete; manual phone QA, pilot, `.pptx` & `.mp4` pending before `3 Jan 2027` |

## Known Limitations & Honest Disclosures

- **Review caveats & NCERT checks (`r5.docx` + 31 Dec 2026 verification):** Printed Fig. 6.2 junction (`R2`: `l7` `spinal_cord -> message_to_brain` rises from the top-right outer surface with no line from `relay_neuron`) and printed Fig. 4.11(c) outer grid edges/marks (`M2`/`M3`/`M5`: extra grid square beyond `6 s`/`120 m` is non-data border; all 7 dashed intersections `(0,0)–(6,120)` match with no 8th point) were team-verified against local gitignored NCERT scans on 31 Dec 2026. `human_blood_circulation` `q3_reverse` keeps `"Which side of the heart…"` / `"இதயப் பகுதி…"` to match recorded audio; `C4` keeps accurate oxygenation-colour wording; Page 15 separate Tamil-reviewer box was left blank (covered by coordinator confirmation on 30 Dec 2026).
- **Audio provenance & Tamil pronunciation quirks:** All 130 narration audio clips (65 EN + 65 TA) are AI-generated text-to-speech created with ElevenCreative Producer (labelled Alpha) by ElevenLabs (elevenlabs.io, Free tier — non-commercial, non-production prototype/demo use only; exact underlying TTS model ID not verified). *(Not human speaker recordings; for any future real-world/production rollout to students, replace these clips with human recordings or a licensed standard non-Alpha/non-Beta TTS engine.)* In 3 `position_time_graph` (`ta`) clips, abbreviated `வி` reads as `"vi"` instead of `"வினாடி"` (`overview.mp3` / `p-1.mp3`, `part_x_axis.mp3` / `p-2.mp3`, and `link_s6.mp3` label / `p-16.mp3`); full `வினாடி` reads cleanly elsewhere.
- **Unrendered / withheld / missing lesson metadata in the UI:**
  - `reflex_arc` sets `spatial_description: null` on all 8 parts (`lessons/reference/reflex_arc.{en,ta}.json`), so the app displays only the honest fallback message.
  - `position_time_graph` `intercept_note` is shown in **English only** (approved in `position_time_graph.graph.json`). The PR #10 Tamil sentence (`"கோடு தொடக்கப் புள்ளியில் (0, 0) தொடங்குகிறது; எனவே X-வெட்டுப்புள்ளியும் Y-வெட்டுப்புள்ளியும் 0."`, omitting `(0 வி, 0 மீ)` units) was **verbally** cross-verified by Aruna P. on 31 Dec 2026 (no written sign-off attached), so it remains **withheld** in the live Tamil app and `docs/qa/baselines/position_time_graph.ta.html` pending written confirmation.
  - `math_spec.variable_relationship` (`linear_position_equals_20_times_time`, `src/types/lesson.ts`) is stored in JSON but never rendered to students in the UI.
- **App & verification limits observed in code:**
  - **Custom SMTP & email delivery status:** Frontend distinguishes `over_email_send_rate_limit`, `over_request_rate_limit`, `email_address_not_authorized`, `5xx`/SMTP delivery failures, and obfuscated duplicate signups (`identities: []`) with double-submit guards and 60 s cooldowns, **but Custom SMTP configuration and real external email delivery must be completed and tested in Supabase Dashboard** (default free SMTP caps ~2 emails/hour project-wide and restricts external recipients).
  - **Service Worker first-load download:** `src/main.tsx` registers `sw.js` immediately on `#/` in production, initiating a ~28 MB background download on first visit.
  - **`2×` zoom limits:** `src/components/DiagramCanvas.tsx` applies `transform: scale(2)` inside `overflow: hidden` with no pan controls and resets zoom when changing module or active item.
  - **Haptics implementation vs. plan:** Opt-in haptics (`VITE_HAPTICS=true`, stripped from default production builds) call `navigator.vibrate(35)` (a single `35 ms` pulse, not a double-pulse pattern) on only 3 forward-step `[data-feedback]` buttons (`#btn-start-guided-route`, `#btn-next-math-point`, `#btn-guided-next`).
  - **Updated browser regression suite:** `tests/phase6_browser.py` now exercises the current landing page, guest entry, Reading Settings `<dialog>`, real MP3s, `/GHCI_hackathon2026/`, skip-link route preservation (`DW-02`), Back resume (`DW-06`), `320–1280 px` overflow (`DW-07`), bilingual diagram legend (`A11Y-01/02`), offline reload, and bounded cache recovery (`DW-03`).
  - **Evidence separation (automated vs. human):** Automated unit/build/browser suites ran cleanly. Signed review packet `r5.docx` (`Aruna P., 28 Dec 2026`) is kept privately outside public Git; coordinator confirmation of Tamil review (`30 Dec 2026`), verbal Tamil intercept cross-check (`31 Dec 2026`, kept withheld in app), printed NCERT checks (`R2`/`M2`/`M3`/`M5`, `31 Dec 2026`), and live 3-email/2-account verification are team-reported records. **Still pending independent evidence:** physical Android phone testing with TalkBack and Airplane Mode (`docs/qa/TALKBACK_CHECKLIST.md` has 0 completed runs) and consented independent learner evaluation (`scripts/analyze_eval_results.py` reports `Evaluation not yet conducted`, excluding 3 preliminary `DRY-1` team self-test rows).
- **Skipped local-scan test:** `test_math_extractor_recovers_real_fig_4_11c_points` skips on clean clones (`data/raw_scans/` is gitignored).
- **Security/dependency notes:** Canonical SHA-256 hashes prove tamper detection, not cryptographic teacher identity; `Pillow 13.0.0` (latest on PyPI as of 1 Jan 2027) is affected by `CVE-2026-137940` / `GHSA-rr9w-vmjp-9cg9` (fixed upstream in `13.1.0` once published; `PIL.ImageMath` unused); the GitHub Release `audio-assets-v1` archive is the canonical verified deployment source (the linked Google Drive backup folder should be restricted to Viewer/Restricted rather than Anyone-with-link Editor); `HTMLMediaElement.playbackRate` does not change TalkBack's speech rate.

## Clean-Clone Build & Test Steps

Run from a fresh clone of the repository root (Python 3.11+ and Node.js 24):

```bash
# 1. Install dependencies
npm ci
pip install -r requirements.txt

# 2. Run Python & TypeScript unit/boundary checks (on Windows use `py -m pytest -q`)
python -m pytest -q                               # 108 passed, 1 skipped (raw scan gitignored)
python scripts/analyze_eval_results.py            # prints "Evaluation not yet conducted" on empty CSV
npm run test:hash && npm run test:phase4 && npm run test:boundaries && npm run test:phase5 && npm run test:auth

# 3. Preview build (works without the external audio archive; omits MP3 clips)
npm run build

# 4. Stage the 130 external MP3 clips (kept outside Git) before building a complete release
mkdir -p lessons/audio
curl -fsSL https://github.com/rit894/GHCI_hackathon2026/releases/download/audio-assets-v1/audio_assets_130.tar.gz -o audio_assets_130.tar.gz
tar -xzf audio_assets_130.tar.gz -C lessons/audio
rm -f audio_assets_130.tar.gz
python scripts/verify_audio_assets.py             # must report verified=130/130

# 5. Strict student-release build & production checks (fails if any clip is missing)
VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release
npm run test:phase6 && npm run test:prod
```

*(On Windows PowerShell for step 5, use `$env:VITE_BASE_PATH="/GHCI_hackathon2026/"; npm run build:release`. Alternatively, `python scripts/verify_audio_assets.py --fetch-gdrive` can stage clips if `gdrive` CLI is installed.)*

## How We Collaborate

1. Work on your assigned branch (`yashika/phases-1-3`, `divendraa/phases-4-6`, `vishanth/phases-7-9`) — do not push directly to `main`.
2. Open a Pull Request into `main`, verify CI checks, review, and merge when approved.

## Repository Structure

```text
.
├── .github/workflows/deploy-pages.yml  # GitHub Actions CI + audio SHA-256 + GitHub Pages deploy
├── docs/                               # AUDIO_DEPLOYMENT.md, design-and-build-plan.md, Master DOCX
├── lessons/
│   ├── audio_manifest.json             # Checksums & Drive/rename index for 130 external MP3s
│   ├── reference/                      # 3 approved graphs + 6 approved EN/TA packs
│   └── drafts/ · generated/            # Preserved raw AI drafts & Phase 3 dev-draft packs
├── pipeline/                           # Python Phase 1–3 pipeline, CV calibration, export
├── public/                             # 404.html, icon.svg, manifest.webmanifest, Mukta-Malar-OFL.txt
├── scripts/                            # offline.ts, worker.js, verify_audio_assets.py
├── shared/canonicalHash.ts             # Shared Python/TS canonical SHA-256 integrity logic
├── src/                                # React/TS UI (LandingPage, AuthViews, StudentDashboard, Workspace)
├── supabase/                           # schema.sql + unapplied migrations/ proposal
└── tests/                              # 108 passed, 1 skipped pytest + 7 TS/Node suites + phase6_browser.py
```
