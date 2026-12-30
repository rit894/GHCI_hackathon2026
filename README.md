# Diagram Walkthrough

Explore the relationships in **science diagrams and a linear mathematical graph** independently—**offline**, built on a shared **structured JSON knowledge representation** with **Tamil as the primary demonstration language**, **English scientific/mathematical terminology support**, future extensibility to other Indian languages, and **Android TalkBack-first** design.

> **GHCI 2026 (GHCI 27 Hackathon)** · Internal freeze target: **1 January 2027** *(proposed)* · Official submission deadline: **3 January 2027** *(exact time per official rules)*.
>
> - **Live URL:** `https://rit894.github.io/GHCI_hackathon2026/` *(GitHub Pages configured with `build_type: workflow`; deploys from `main` via `.github/workflows/deploy-pages.yml`)*
> - **Documentation:** [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) · [`docs/format-notes.md`](docs/format-notes.md) · [`docs/AUDIO_DEPLOYMENT.md`](docs/AUDIO_DEPLOYMENT.md) · [`docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`](docs/GHCI_Diagram_Walkthrough_Master_Plan.docx)
>
> **Current status (`main`):**
> - **Content & Audio:** All **3 graphs + 6 lesson packs (3 EN + 3 TA)** in `lessons/reference/` are approved under **`Aruna P. (Teacher, Amrita Vidyalayam), 28 Dec 2026`** (`r5.docx` + coordinator confirmation on 30 Dec 2026 for Tamil review; **no separate Tamil reviewer signature fabricated**) with **`130/130` AI-generated text-to-speech (TTS) MP3 clips** — *not human recordings* — (`65` EN + `65` TA, `27.09 MB`) SHA-256 verified (`lessons/audio_manifest.json`) and staged outside Git via GitHub Release **`audio-assets-v1`** (`secrets.AUDIO_ARCHIVE_URL`).
> - **Application:** Implemented React/TypeScript/Vite PWA featuring a **public bilingual introductory landing page** (`#/`), **auth + guest hash routing** (`#/login`, `#/signup`, `#/forgot`, `#/reset`, `#/verify` with `#btn-auth-guest` *"Continue without signing in"* and offline cached session `dw:offline:user:v1` → `#/dashboard` and `#/lessons`), **Supabase Auth & RLS schema** (`supabase/schema.sql`), `history.pushState`/`popstate` Back navigation inside lessons, guided/free exploration, Focus Mode, `2×` region zoom, accessible numerical table, quizzes with targeted revision, `0.75×/1.0×/1.25×/1.5×` audio speed control, bundled offline fonts (`Mukta Malar` + `Atkinson Hyperlegible` + `JetBrains Mono`), and subpath-aware Service Worker (`/GHCI_hackathon2026/`).
> - **Pending before final submission:** Live Supabase two-account RLS verification, visual printed-figure confirmation (`R2`, `M2`/`M3`/`M5`), **physical Android TalkBack + Airplane Mode phone QA**, consented learner pilot evaluation, `.ppt`/`.pptx` deck, and Round 2 `.mp4` demo video.

## Three Required Hackathon Modules

| # | Module | Relationship Focus | Source | Status (`main`) |
| --- | --- | --- | --- | --- |
| 1 | **Reflex arc** (`reflex_arc`) | Sequential biological chain (+ branch to brain) | NCERT Class 10 Science (Reprint 2026–2027), Ch. 6, Fig. 6.2, p. 103 | **Approved (`EN` + `TA`)**, `40/40` MP3s verified *(printed `R2` junction check noted)* |
| 2 | **Human blood circulation** (`human_blood_circulation`) | Cyclic / interconnected biological loop | NCERT Class 10 Science (Reprint 2026–2027), Ch. 5, Fig. 5.11, p. 92 | **Approved (`EN` + `TA`)**, `50/50` MP3s verified |
| 3 | **Position–Time graph** (`position_time_graph`) | Constant positive velocity (`20 m/s`), linear axes, ticks, coordinates & slope | NCERT – *Exploration: Textbook of Science for Grade 9* (First Edition, April 2026), Ch. 4, Fig. 4.11(c), p. 58 | **Approved (`EN` + `TA`)**, `40/40` MP3s verified *(printed `M2`/`M3`/`M5` check & 3 minor Tamil `"வி"` notes)* |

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

- **Authoring pipeline (`pipeline/`):** Textbook diagram → Gemini VLM extraction (plus Pillow CV & deterministic linear calibration for math graphs) → `Pydantic`/TS canonical SHA-256 validation → mandatory human teacher approval → bilingual EN/TA packs & recorded audio → strict export (`--require-complete-assets`).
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
| Subpath-aware offline PWA (`Service Worker` + SHA-256 manifest + bundled fonts) | P0 | Implemented & desktop-verified (`#/login` or `#/lessons` registers SW) |
| TalkBack-aware haptic feedback | P2 (exp.) | Stripped from default production build (`VITE_HAPTICS=true` only; `35 ms` single pulse on 3 buttons) |
| DBpedia multilingual enrichment | P2 (opt.) | **Not implemented** (optional authoring enhancement) |

## Tech Stack

| Layer | Choice |
| --- | --- |
| Pipeline & calibration | Python 3.11+, Gemini VLM API, Pillow CV + deterministic linear calibration, `Pydantic >=2.10`, SHA-256 (`shared/canonicalHash.ts`), `pytest` |
| Student app & offline PWA | React 19, TypeScript 5.8, Vite 8 (`base: '/GHCI_hackathon2026/'`), bundled OFL-1.1 fonts (`Mukta Malar`, `Atkinson Hyperlegible`, `JetBrains Mono`), Service Worker |
| Auth & per-user sync | Supabase Auth + PostgreSQL RLS + explicit least-privilege grants (`supabase/schema.sql`; accepts `sb_publishable_...` / `anon` JWT, rejects `sb_secret_...` / `service_role` JWT) |
| Hosting & CI/CD | GitHub Pages (`build_type: workflow`) + GitHub Actions (`.github/workflows/deploy-pages.yml`) + Release tag `audio-assets-v1` |

## Team Ownership

| Phases | Owner | Responsibilities | Current State |
| --- | --- | --- | --- |
| Phases 1–3 | Yashika (`@Yashika016`) | Science/math extraction, validation, content review | Code & 6 approved packs integrated; visually confirm printed `R2` & `M2`/`M3`/`M5` against local NCERT scans |
| Phases 4–6 | Divendraa (`@divyendrhaa`) | Public landing page, auth/guest/offline session UI, Back history, PWA, offline & GitHub Pages integration | Merged to `main`; live two-account Supabase check pending |
| Phases 7–9 | Vishanth (`@vishanth14`) | Physical Android TalkBack QA, learner evaluation, demo video, slides & submission | Phase 7–9 desktop/eval audits complete; phone QA, pilot, video & slides pending before `3 Jan 2027` |

## Known Limitations & Honest Disclosures

- **Review caveats retained from `r5.docx`:** Printed Fig. 6.2 junction (`R2`) and printed Fig. 4.11(c) outer grid edges/marks (`M2`/`M3`/`M5`) require visual confirmation against local scans; `human_blood_circulation` `q3_reverse` keeps `"Which side of the heart…"` / `"இதயப் பகுதி…"` to match recorded audio; `C4` keeps accurate oxygenation-colour wording; Page 15 separate Tamil-reviewer box was left blank (covered by coordinator confirmation on 30 Dec 2026).
- **Audio provenance & Tamil pronunciation quirks:** All 130 narration clips (65 EN + 65 TA) are **AI-generated text-to-speech (TTS)**, not human speaker recordings. In 3 `position_time_graph` (`ta`) clips, abbreviated `வி` reads as `"vi"` instead of `"வினாடி"` (`overview.mp3` / `p-1.mp3`, `part_x_axis.mp3` / `p-2.mp3`, and `link_s6.mp3` label / `p-16.mp3`); full `வினாடி` reads cleanly elsewhere.
- **Unrendered / missing lesson metadata in the UI:**
  - `reflex_arc` sets `spatial_description: null` on all 8 parts (`lessons/reference/reflex_arc.{en,ta}.json`), so the app displays only the honest fallback message.
  - `position_time_graph` `intercept_note` is gated on `lang === 'en'` in `src/components/LessonWorkspace.tsx`, so Tamil mode hides the X/Y-intercept note.
  - `math_spec.variable_relationship` (`linear_position_equals_20_times_time`, `src/types/lesson.ts`) is stored in JSON but never rendered to students in the UI.
- **App & verification limits observed in code:**
  - **Service Worker registration scope:** `src/App.tsx` mounts `<Access />` only when `activeView !== 'home'`, so visiting the landing page (`#/`) alone does not register `sw.js` (visit `#/login` or `#/lessons` first so the offline-saved confirmation appears before turning off connectivity).
  - **`2×` zoom limits:** `src/components/DiagramCanvas.tsx` applies `transform: scale(2)` inside `overflow: hidden` with no pan controls and resets zoom when changing module or active item.
  - **Haptics implementation vs. plan:** Opt-in haptics (`VITE_HAPTICS=true`, stripped from default production builds) call `navigator.vibrate(35)` (a single `35 ms` pulse, not a double-pulse pattern) on only 3 forward-step `[data-feedback]` buttons (`#btn-start-guided-route`, `#btn-next-math-point`, `#btn-guided-next`).
  - **Stale browser test script:** `tests/phase6_browser.py` still targets pre-landing selectors (`#btn-open-module-position_time_graph` directly at `/`) and synthetic silent `.wav` fixtures.
  - **Not yet executed:** Physical Android phone testing with TalkBack and Airplane Mode, live two-account Supabase signup/RLS verification, and consented learner pilot evaluation.
- **Skipped local-scan test:** `test_math_extractor_recovers_real_fig_4_11c_points` skips on clean clones (`data/raw_scans/` is gitignored).
- **Security/dependency notes:** Canonical SHA-256 hashes prove tamper detection, not cryptographic teacher identity; Pillow `<= 13.0.0` advisory `GHSA-rr9w-vmjp-9cg9` has no upstream patch (`PIL.ImageMath` unused); `HTMLMediaElement.playbackRate` does not change TalkBack's speech rate.

## Clean-Clone Build & Test Steps

Run from a fresh clone of the repository root (Python 3.11+ and Node.js 24):

```bash
# 1. Install dependencies
npm ci
pip install -r requirements.txt

# 2. Run Python & TypeScript unit/boundary checks (on Windows use `py -m pytest -q`)
python -m pytest -q                               # 105 passed, 1 skipped (raw scan gitignored)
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
├── supabase/schema.sql                 # Minor-safe profiles & progress RLS schema
└── tests/                              # 105 pytest tests + 7 TS/Node suites + draft_reference/ fixtures
```
