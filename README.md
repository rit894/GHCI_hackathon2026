# Diagram Walkthrough

Explore the relationships in **science diagrams and a linear mathematical graph** independently—**offline**, built on a shared **structured JSON knowledge representation** with **Tamil as the primary demonstration language**, **English scientific/mathematical terminology support**, future extensibility to other Indian languages, and **Android TalkBack-first** design.

> **GHCI 2026 (GHCI 27 Hackathon)** · Internal freeze target: **1 January 2027** *(proposed)* · Official submission deadline: **3 January 2027** *(exact time per official rules)*.
>
> - **Target live URL:** `https://rit894.github.io/GHCI_hackathon2026/` *(GitHub Pages configured with `build_type: workflow`; deploys automatically once PR from `divendraa/phases-4-6` is merged into `main`)*
> - **Documentation:** [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) · [`docs/AUDIO_DEPLOYMENT.md`](docs/AUDIO_DEPLOYMENT.md) · [`docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`](docs/GHCI_Diagram_Walkthrough_Master_Plan.docx)
>
> **Current status (30 December 2026 — `divendraa/phases-4-6`):**
> - **Content & Audio:** All **3 graphs + 6 lesson packs (3 EN + 3 TA)** are approved under **`Aruna P. (Teacher, Amrita Vidyalayam), 28 Dec 2026`** (`r5.docx` + coordinator confirmation on 30 Dec 2026 for Tamil review; **no separate Tamil reviewer signature fabricated**) with **`130/130` AI-generated text-to-speech (TTS) MP3 clips** — *not human recordings* — (`65` EN + `65` TA, `27.09 MB`) SHA-256 verified and staged outside Git via GitHub Release **`audio-assets-v1`** (`secrets.AUDIO_ARCHIVE_URL`).
> - **Application:** Implemented React/TypeScript/Vite PWA featuring a **public bilingual introductory landing page** (Sections A–F, scroll-triggered reveals, `prefers-reduced-motion`, Light / Dark / High-Contrast AAA), **authentication-first hash routing** (`#/` public → `#/login`, `#/signup`, `#/forgot`, `#/reset` → protected `#/dashboard` and `#/lessons`), **Supabase Auth & RLS schema** (`supabase/schema.sql`), guided/free navigation, Focus Mode, accessible numerical table, quizzes with targeted revision, `0.75×/1.0×/1.25×/1.5×` audio speed control, bundled offline fonts (`Mukta Malar` + `Atkinson Hyperlegible` + `JetBrains Mono`), and subpath-aware Service Worker (`/GHCI_hackathon2026/`).
> - **Build & Tests:** `VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release` → **`{ complete: true, packs: 6, expected: 130, found: 130 }`** · `pytest` **`105 passed, 1 skipped`** · all 7 TypeScript suites passing · Playwright verified **`130/130` MP3 decodes**, offline `Mukta Malar` `400/600/700`, offline HTTP `206` Range fetches, auth-first redirects, SW tamper detection, and `0` console/font errors.
> - **Pending before public release:** Supabase project variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) + dedicated demo learner account & live two-account RLS test, visual printed-figure confirmation (`R2`, `M2`/`M3`/`M5`), PR merge to `main`, **physical Android TalkBack QA**, and consented learner pilot evaluation.

## Three Required Hackathon Modules

| # | Module | Relationship Focus | Source | Status (`divendraa/phases-4-6`) |
| --- | --- | --- | --- | --- |
| 1 | **Reflex arc** (`reflex_arc`) | Sequential biological chain (+ branch to brain) | NCERT Class 10 Science (Reprint 2026–2027), Ch. 6, Fig. 6.2, p. 103 | **Approved (`EN` + `TA`)**, `40/40` MP3s verified *(printed `R2` junction check noted)* |
| 2 | **Human blood circulation** (`human_blood_circulation`) | Cyclic / interconnected biological loop | NCERT Class 10 Science (Reprint 2026–2027), Ch. 5, Fig. 5.11, p. 92 | **Approved (`EN` + `TA`)**, `50/50` MP3s verified |
| 3 | **Position–Time graph** (`position_time_graph`) | Constant positive velocity (`20 m/s`), linear axes, ticks, coordinates & slope | NCERT – *Exploration: Textbook of Science for Grade 9* (First Edition, April 2026), Ch. 4, Fig. 4.11(c), p. 58 | **Approved (`EN` + `TA`)**, `40/40` MP3s verified *(printed `M2`/`M3`/`M5` check & 3 minor Tamil `"வி"` notes)* |

*Raw textbook scans stay local and gitignored (`data/raw_scans/`).*

## Architecture & Navigation

### Public vs. Authenticated Flow

- **Public pages:**
  - `#/` — **Introductory Landing Page** (`src/components/LandingPage.tsx`): Hero with original scientific SVG illustration, Problem comparison (caption-only vs. relationship-first), 5-step pipeline, interactive schematic module preview switcher & 9-card feature grid, Technology & Integrity summary (no fabricated metrics), and Get Started CTA.
  - `#/login`, `#/signup`, `#/forgot`, `#/reset` — **Supabase Auth UI** (`src/components/AuthViews.tsx`) with accessible validation, bilingual error messages, password show/hide, and password-recovery redirect handling (`#type=recovery`).
- **Protected pages (redirect to `#/login` when unauthenticated):**
  - `#/dashboard` — **Student Dashboard** (`src/components/StudentDashboard.tsx`): per-user progress, quiz scores, resume learning, saved preferences, and shared-device cache wipe on sign-out.
  - `#/lessons` & `#/lessons/<id>` — **Lesson Catalog & Interactive Workspace**: guided route, free exploration, *Where am I?*, Focus Mode, accessible HTML math data table, quiz & targeted revision, audio playback (`0.75×`, `1.0×`, `1.25×`, `1.5×`).

> **Static-hosting transparency:** GitHub Pages serves public static files. Client-side login protects the application navigation experience and per-user Supabase data (`auth.uid() = user_id` RLS); true cryptographic confidentiality of lesson/audio binaries would require authenticated Storage with signed URLs.

### Dual-Track Authoring → GitHub Pages Deployment

- **Authoring pipeline (`pipeline/`):** Textbook diagram → Gemini VLM extraction (plus Pillow CV & deterministic linear calibration for math graphs) → `Pydantic`/TS canonical SHA-256 validation → mandatory human teacher approval → bilingual EN/TA packs & recorded audio → strict export (`--require-complete-assets`).
- **Deployment (`.github/workflows/deploy-pages.yml`):** Push to `main` runs `pytest` + TS test suites → downloads `audio_assets_130.tar.gz` from `secrets.AUDIO_ARCHIVE_URL` (GitHub Release **`audio-assets-v1`**, never committed to Git) → verifies `130/130` SHA-256 digests (`scripts/verify_audio_assets.py`) → builds `VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release` → runs `test:phase6` & `test:prod` & strict Phase 3 export → deploys `dist/` to GitHub Pages (`https://rit894.github.io/GHCI_hackathon2026/`).

## Implemented Features

| Feature | Priority | Status |
| --- | --- | --- |
| Public introductory landing page (Sections A–F, scroll reveals, reduced motion) | P0 | Implemented & Playwright-verified |
| Auth-first routing + Supabase Auth/RLS schema (`supabase/schema.sql`) | P0 | Implemented & unit-tested *(live Supabase project setup pending)* |
| All 3 modules (`reflex_arc`, `human_blood_circulation`, `position_time_graph`) | P0 | Approved (`EN` + `TA`) & verified in strict student mode |
| Guided & free exploration, *Where am I?*, cycle handling, English-term bridge | P0 | Implemented & verified |
| Accessible numerical data table + separate image vs. math coordinates | P0 | Implemented & verified |
| Relationship & math quizzes with targeted revision jump | P0 | Implemented & verified |
| `130` bilingual AI-generated TTS MP3 clips + `0.75×/1.0×/1.25×/1.5×` speed | P0 / P1 | Verified (`130/130` decoded, HTTP `206` Range offline; TTS, not human recordings) |
| Focus Mode (**Off / Low / Medium / High**), Light / Dark / High-Contrast AAA, `100/115/130%` text | P1 | Implemented & verified |
| Subpath-aware offline PWA (`Service Worker` + SHA-256 manifest + bundled fonts) | P0 | Verified under `/GHCI_hackathon2026/` |
| TalkBack-aware haptic feedback | P2 (exp.) | Stripped from default production build (`VITE_HAPTICS=true` only) |
| DBpedia multilingual enrichment | P2 (opt.) | Optional authoring enhancement (not implemented) |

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
| Phases 4–6 | Divendraa (`@divyendrhaa`) | Public landing page, auth-first UI, PWA, offline & GitHub Pages integration | Complete on `divendraa/phases-4-6`; live Supabase vars & PR review pending |
| Phases 7–9 | Vishanth (`@vishanth14`) | Physical Android TalkBack QA, learner evaluation, demo video & submission | Pending live URL + demo account login QA, TalkBack run & pilot before `3 Jan 2027` |

## Known Limitations & Honest Disclosures

- **Review caveats retained from `r5.docx`:** Printed Fig. 6.2 junction (`R2`) and printed Fig. 4.11(c) outer grid edges/marks (`M2`/`M3`/`M5`) require visual confirmation against local scans; `human_blood_circulation` `q3_reverse` keeps `"Which side of the heart…"` / `"இதயப் பகுதி…"` to match recorded audio; `C4` keeps accurate oxygenation-colour wording; Page 15 separate Tamil-reviewer box was left blank (covered by coordinator confirmation on 30 Dec 2026).
- **Audio provenance:** All 130 narration clips (65 EN + 65 TA) are **AI-generated text-to-speech (TTS)**, not human speaker recordings.
- **3 minor Tamil pronunciation quirks** in `position_time_graph` (`ta`): abbreviated `வி` reads as `"vi"` instead of `"வினாடி"` in `overview.mp3` (`p-1.mp3`), `part_x_axis.mp3` (`p-2.mp3`), and `link_s6.mp3` label (`p-16.mp3`); full `வினாடி` reads cleanly elsewhere.
- **Not yet executed externally:** Live Supabase multi-user signup/login/RLS test, live deployed GitHub Pages smoke test, physical Android TalkBack testing, and consented learner pilot evaluation.
- **Skipped local-scan test:** `test_math_extractor_recovers_real_fig_4_11c_points` skips on clean clones (`data/raw_scans/` is gitignored).
- **Security/dependency notes:** Canonical SHA-256 hashes prove tamper detection, not cryptographic teacher identity; Pillow `<= 13.0.0` advisory `GHSA-rr9w-vmjp-9cg9` has no upstream patch (`PIL.ImageMath` unused); `HTMLMediaElement.playbackRate` does not change TalkBack's speech rate.

## Local Release Build

```bash
python scripts/verify_audio_assets.py             # verifies 130/130 MP3s by SHA-256
pytest -q                                         # 105 passed, 1 skipped
npm run test:hash && npm run test:phase4 && npm run test:boundaries && npm run test:phase5 && npm run test:auth
VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release
npm run test:phase6 && npm run test:prod
```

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
