# Phase 9 Audit — Docs, Clean-Clone Tests, Links, Demo Script & GHCI 27 Rules

> **Update (31 December 2026 — Phase 7–9 freeze sync):** `README.md`, `docs/design-and-build-plan.md`, `docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`, `CHECK_PHASE7.md`, `CHECK_PHASE8.md`, `TALKBACK_CHECKLIST.md`, `EVAL_PROTOCOL.md`, `CONSENT_NOTE.md`, `AUDIO_DEPLOYMENT.md`, and `DEMO_SCRIPT.md` have been synchronized to `main`. Printed NCERT checks `R2` and `M2`/`M3`/`M5` were team-verified locally (31 Dec 2026; scans gitignored). PR #10 Tamil `mathInterceptOrigin` wording (no `(0 வி, 0 மீ)` units; verbal cross-check by Aruna P., 31 Dec 2026, no written sign-off) remains **withheld** pending written confirmation. `scripts/analyze_eval_results.py` excludes 3 `DRY-1` low-vision team-member self-test rows (`Evaluation not yet conducted`). Known model identifiers recorded in the repo: `gemini-3.5-flash-lite` and `gemini-3.8-flash` (via `google-genai`). Audio attribution: **All 130 narration audio clips (65 EN + 65 TA) are AI-generated text-to-speech created with ElevenCreative Producer (labelled Alpha) by ElevenLabs (elevenlabs.io, Free tier — non-commercial, non-production prototype/demo use only; exact underlying TTS model ID not verified).** *(Replace with human recordings or a licensed standard non-Alpha/non-Beta TTS engine before any production rollout to students.)* Excluded manual Round 2 deliverables still pending: **`.pptx` deck**, **`3–5 min` `.mp4` (`<= 100 MB`) demo video**, MyCareernet team/cutoff check, physical Android TalkBack + airplane-mode test, Custom SMTP external email test, and live two-account RLS verification.

**Targets audited:**
- App repository on `origin/main`: `..\GHCI_div` at commit `6af5b903a51872c3f2042dbf8c2b8487749b8966` (`6af5b90` — *fix(nav): push lesson URL synchronously before mount to preserve Back history and direct links*).
- Submission/QA docs: `docs/qa/DEMO_SCRIPT.md` and `docs/qa/CHECK_PHASE7.md`.
- External lookup date: `2026-12-30`.

**Rule check:** Read-only audit; only `docs/qa/CHECK_PHASE9.md` was created.

---

## 1. `origin/main` Documentation Audit (`README.md`, `docs/`, `PHASE6.md`)

### 1A. Implemented vs. Planned / Future Separation — **FAIL (Conflicting Docs)**
- **`README.md` (lines 7–96):** Mostly separates implemented features from optional/unbuilt items (`DBpedia` noted as *not implemented*; `Haptics` noted as *stripped from default production build*), **but is stale against `6af5b90` in three places**:
  1. Still claims deployment waits on merging PR from `divendraa/phases-4-6` into `main` (lines 7, 11, 17, 23, 74), even though `8ecc806` already merged it to `main` and `https://rit894.github.io/GHCI_hackathon2026/` is live.
  2. Describes `#/dashboard` and `#/lessons` as login-only (`redirect to #/login when unauthenticated`, lines 29–35) without documenting the `f28126d`/`6af5b90` **guest flow** (`Continue without signing in` / `#btn-auth-guest`), offline session cache, and `pushState`/`popstate` Back support.
  3. Omits implemented `2×` region zoom (`DiagramCanvas.tsx`) from the Implemented Features table.
- **`docs/design-and-build-plan.md` — SEVERE INTERNAL CONTRADICTION:**
  - Lines 9–14 describe Phases 1–6 as implemented (`6` approved packs, `130/130` MP3s, live Pages PWA).
  - Yet lines 26–28 still mark all 3 modules as **`Draft JSON on main (unapproved)`**; line 107 heads all student features as **`What the student can do (planned features)`**; line 192 heads **`Focus Mode (P1 — planned)`**; and lines 254–258 still state **`lessons/reference/ (3 unapproved draft triples on main)`** and **`Frontend app (src/, Phases 4–6 — not started)`**.
- **`docs/handover-phase3.md` (lines 55–57):** Still states reference approvals are `Pending — all 3 stay status: "draft"` and `0 / 130 recorded`, contradicting the approved packs on `origin/main`.
- **`PHASE6.md` (lines 3, 12, 47–51):** Still describes opening `http://127.0.0.1:5173` directly onto the lesson list (`Tamil is the default. Try the English switch, choose the position-time graph...` — now `#/` opens the Landing Page first) and says `The current snapshot has no approved packs`.
- **`docs/qa/BUILD_REPORT_V2.md`:** Captures pre-merge `divendraa/phases-4-6` (`f156f03`) before `f28126d`/`6af5b90` fixed guest access, offline session persistence, and Android Back history.

### 1B. Coordinate Calibration Explanation — **PARTIAL**
- **`docs/design-and-build-plan.md` (lines 70, 91–97, 134–143, 173–183)** and **`docs/format-notes.md` (lines 28–39)** thoroughly explain top-left origin `[0, 1]` normalised image coordinates vs. real-unit `math_x`/`math_y`, two-anchor axis calibration (`axes` + `calibration`), orthogonality, `<= 0.5 × tick_spacing` tolerance, and resize invariance (`rendered_x = image_offset_x + normalised_x * rendered_image_width`).
- **Gap in `README.md`:** `README.md` mentions calibration only in passing (`deterministic linear calibration for math graphs` and `separate image vs. math coordinates`, lines 40, 52, 65) without explaining *how* the two coordinate systems stay decoupled across screen resizing or pointing directly to `docs/format-notes.md`.

### 1C. Honest Limitations Disclosure — **PARTIAL**
- **Disclosed well in `README.md` (lines 78–85) & `docs/AUDIO_DEPLOYMENT.md`:**
  - `130/130` audio clips are **AI-generated TTS** (not human recordings); 3 Tamil `position_time_graph` clips mispronounce abbreviated `வி` as `"vi"`.
  - Visual checks against printed NCERT figures (`R2`, `M2`/`M3`/`M5`) and physical Android TalkBack + consented pilot evaluation remain pending.
  - `test_math_extractor_recovers_real_fig_4_11c_points` skips on clean clones (`data/raw_scans/` gitignored).
  - SHA-256 proves tamper detection (not teacher identity), `playbackRate` does not change TalkBack speed, and Pillow `<= 13.0.0` advisory is noted.
- **Actual `origin/main` app limitations missing from `README.md`:**
  1. `reflex_arc` still has `spatial_description: null` on all 8 parts (only fallback text is shown).
  2. `position_time_graph` `intercept_note` is hidden in Tamil mode (`LessonWorkspace.tsx:793` gates on `lang === 'en'`).
  3. `position_time_graph` `math_spec.variable_relationship` (`linear_position_equals_20_times_time`) is never rendered to the student.
  4. `LandingPage.tsx` (`#/`) does not register the Service Worker (`App.tsx:621` mounts `<Access />` only when `activeView !== 'home'`).
  5. `2×` zoom (`DiagramCanvas.tsx`) uses `overflow: hidden` with no pan controls and resets on part change.
  6. `Haptics` (when built with `VITE_HAPTICS=true`) sends a single `35 ms` pulse on only 3 forward buttons rather than the double-pulse design in `design-and-build-plan.md`.
  7. `README.md` states Playwright verified `130/130` MP3 decodes, whereas `tests/phase6_browser.py` in the repo still tests old unauthenticated `/` selectors (`#btn-open-module-position_time_graph`) and uses generated silent `.wav` fixtures.

### 1D. Clean-Clone Test & Build Steps (`README.md` lines 97–105) — **FAIL**
Tested on clean `..\GHCI_div` (`6af5b90`, where `lessons/audio/` does not exist):
1. `npm ci` and `pip install -r requirements.txt` are **omitted** from `README.md` `Local Release Build`.
2. `python scripts/verify_audio_assets.py` **fails on a clean clone** (verified with `py scripts/verify_audio_assets.py`: exit `1`, `verified=0/130 errors=130`), because `README.md` never tells a contributor to download/extract `audio_assets_130.tar.gz` (from `audio-assets-v1`) or pass `--fetch-gdrive`.
3. `pytest -q` failed here (`pytest` not on PATH; on CI commit `a0b3c48` switched `.github/workflows/deploy-pages.yml` to `python -m pytest -q` so `pipeline` is on `sys.path`). Using **`py -m pytest -q`** passed (`105 passed, 1 skipped, exit 0`).
4. `VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release` **fails on a clean clone** (exit `1`: `Error: Student release requires six approved packs and every recording`) when `lessons/audio/` is absent. By contrast, `npm run build` (`exit 0`, `{ complete: false, packs: 6, expected: 130, found: 0 }`) and all 7 TS suites (`test:hash`, `test:phase4`, `test:boundaries`, `test:phase5`, `test:auth`, `test:phase6`, `test:prod`) passed (`exit 0`).

---

## 2. Link Verification (`origin/main` + `DEMO_SCRIPT.md`)

All clickable relative links and external URLs in `README.md`, `PHASE6.md`, `docs/*.md`, `docs/GHCI_Diagram_Walkthrough_Master_Plan.docx`, and `docs/qa/DEMO_SCRIPT.md` were checked:

| File | Target / URL | Result |
|---|---|---|
| `README.md` | `https://rit894.github.io/GHCI_hackathon2026/` | **PASS** (HTTP `200`) |
| `README.md` | `docs/design-and-build-plan.md` | **PASS** (`exists=True`) |
| `README.md` | `docs/AUDIO_DEPLOYMENT.md` | **PASS** (`exists=True`) |
| `README.md` | `docs/GHCI_Diagram_Walkthrough_Master_Plan.docx` | **PASS** (`exists=True`) |
| `README.md` | Repo paths (`supabase/schema.sql`, `src/components/{LandingPage,AuthViews,StudentDashboard}.tsx`, `scripts/{verify_audio_assets.py,offline.ts,worker.js}`, `shared/canonicalHash.ts`, `lessons/{audio_manifest.json,drafts,generated}`, `public/{404.html,icon.svg,manifest.webmanifest,Mukta-Malar-OFL.txt}`) | **PASS** (`exists=True`; `data/raw_scans/` absent by design, documented gitignored) |
| `docs/AUDIO_DEPLOYMENT.md` | `../lessons/audio_manifest.json` | **PASS** (`exists=True`) |
| `docs/AUDIO_DEPLOYMENT.md` | `../.github/workflows/deploy-pages.yml` | **PASS** (`exists=True`) |
| `docs/AUDIO_DEPLOYMENT.md` | `https://github.com/rit894/GHCI_hackathon2026/releases/download/audio-assets-v1/audio_assets_130.tar.gz` | **PASS** (HTTP `200`) |
| `docs/AUDIO_DEPLOYMENT.md` | `https://drive.google.com/drive/folders/1ipqWyMUib1JUdPb301fnb-XQOk52T6GH` | **PASS** (HTTP `200`) |
| `docs/design-and-build-plan.md` | `pipeline/{schemas,validator,review_app,run_phase2_eval,run_phase3}.py`, `tests/fixtures/draft_reference/` | **PASS** (`exists=True`) |
| `docs/handover-phase3.md` | `lessons/glossary/ta_terms.json` | **PASS** (`exists=True`) |
| `docs/format-notes.md` | `pipeline/hashing.py` | **PASS** (`exists=True`) |
| `GHCI_Diagram_Walkthrough_Master_Plan.docx` | `https://github.com/rit894/GHCI_hackathon2026` | **PASS** (HTTP `200`) |
| `PHASE6.md` | `http://127.0.0.1:5173`, `http://127.0.0.1:4173`, `tests/phase6_browser.py` | Local URLs (require running servers); `tests/phase6_browser.py` `exists=True` (selector-stale) |
| `docs/qa/DEMO_SCRIPT.md` | *(No URLs present)* | N/A |

---

## 3. `docs/qa/DEMO_SCRIPT.md` Review

- **All 3 modules covered:** **PASS** — `1:30–2:15` (`Reflex arc`), `2:15–2:45` (`Blood circulation`), `2:45–3:30` (`Position–Time graph`).
- **Authoring & review covered:** **PARTIAL** — `0:45–1:30` explains AI drafting, code validation, and human review on a laptop, **but** misses naming the concrete authoring safeguards judges look for: deterministic CV + linear calibration (`math_extractor.py`) for exact graph values, `pipeline/review_app.py`, and the SHA-256 Student Safety Gate rejecting unapproved drafts.
- **Offline TalkBack use covered:** **PARTIAL** — Covers TalkBack on (`1:30–2:15`) and Airplane Mode close/reopen (`2:45–3:30`), plus line 19's guard (`Drop the airplane-mode segment if offline restart has not passed`), **but has 3 operational gaps against `origin/main` (`6af5b90`)**:
  1. **Account/navigation flow (`line 3`, `0:25–0:45`):** `line 3` assumes `demo account` credentials, whereas `origin/main` also supports `#btn-auth-guest` (`Continue without signing in`) directly from `#/login` (and `#/` is the public Landing Page, not the lesson list).
  2. **Service Worker warm-up warning missing before Airplane Mode:** Because `#/` does not register the Service Worker (`App.tsx:621`), the presenter **must** enter `#/lessons` and verify the offline-saved pill shows ready **before** turning on Airplane Mode, or offline restart will fail.
  3. **Hardware status:** Physical Android TalkBack + Airplane Mode has not yet passed (`CHECK_PHASE7.md`); recording must wait until that test succeeds.

---

## 4. Official GHCI 27 Round 2 Rules Readiness

Sources consulted via web search (`2026-12-30`): MyCareernet GHCI 27 Hackathon portal summaries (`mycareernet.co`), Internshala contest listing (`internshala.com`), and HireToday contest overview (`hiretoday.in`). Items locked behind the logged-in team portal dashboard are marked `UNKNOWN` rather than guessed.

| Official GHCI 27 Round 2 Requirement | Status | Evidence / Source |
|---|---|---|
| **Working prototype & accessible code repo** (prototype build Dec 17 – Jan 3; public/shared GitHub repo) | **PARTIAL / READY (code)** | `https://github.com/rit894/GHCI_hackathon2026` (`200 OK`) and `https://rit894.github.io/GHCI_hackathon2026/` (`200 OK`) are live (`origin/main` `6af5b90`). Still pending before final lock: physical Android TalkBack + Airplane Mode pass (`CHECK_PHASE7.md`), fixing clean-clone/README contradictions, and Supabase demo/auth live verification. *(Source: `mycareernet.co`, `internshala.com`)* |
| **Generative AI as core component** | **READY** | Gemini VLM extraction & drafting (`pipeline/extractor.py`, `math_extractor.py`, `prompts.py`) + 130 AI-TTS clips disclosed with teacher verification and deterministic validation. *(Source: `mycareernet.co`, `hiretoday.in`)* |
| **Explicit list of third-party tools, models & datasets with legal rights** | **READY (with non-production caveat)** | `README.md`, `src/App.tsx` footer, and `AUDIO_DEPLOYMENT.md` list stack (`React`, `Vite`, `Python`, `Pillow`, `Pydantic`, `Supabase`, `@fontsource` OFL-1.1 fonts, `Gemini VLM API`), Gemini IDs (`gemini-3.5-flash-lite` / `gemini-3.8-flash`), ElevenCreative Producer (labelled **Alpha**) by ElevenLabs (`elevenlabs.io`, Free tier — non-commercial, non-production prototype/demo use only; exact underlying TTS model ID not verified), and NCERT Class 9–10 figures. Include the same `elevenlabs.io` Alpha attribution in the `.pptx` deck and Round 2 demo video description. *(Source: `mycareernet.co`)* |
| **Presentation Deck in PPT format** *(PDF not accepted; covers overview, architecture/stack, GenAI models, data sources/processing, security/privacy/responsible AI, scalability)* | **MISSING** | No `.ppt` or `.pptx` deck exists in the repository (`GHCI_Diagram_Walkthrough_Master_Plan.docx` is Word `.docx` only). *(Source: `mycareernet.co`)* |
| **Prototype Demonstration Video** (`3–5 min`, `.mp4`, `<= 100 MB`, clear audio/visuals) | **MISSING** | Only `docs/qa/DEMO_SCRIPT.md` exists; no `.mp4` recording exists yet. *(Source: `mycareernet.co`)* |
| **Documented README (setup, tech stack, GenAI, accessibility/human-centered design)** | **PARTIAL** | `README.md` covers architecture & accessibility, **but** fails clean-clone build/test reproduction (omits `npm ci`, `pip install`, audio staging, and uses bare `pytest -q`) and holds stale `divendraa/phases-4-6` PR status. *(Source: `internshala.com`, `mycareernet.co`)* |
| **Responsible AI, security & user privacy documentation** | **READY** | Covered in `README.md`, `docs/format-notes.md`, `supabase/schema.sql` (RLS, `SECURITY INVOKER` trigger, `sb_secret_` rejection), gitignored scans, and `docs/qa/CONSENT_NOTE.md` (needs contact/Tamil table completion before live learner pilot). *(Source: `mycareernet.co`)* |
| **Team eligibility (`1–4` members, `>= 1` woman, single team, Team Lead submits on MyCareernet)** | **UNKNOWN** | Repo `README.md` names 4 contributors (`@Yashika016`, `@divyendrhaa`, `@vishanth14`, `Rithwik`), **but** MyCareernet `"My Team"` profile gender verification (`>= 1` woman) and Team Lead account role cannot be verified from Git and must be checked in the portal. *(Source: `mycareernet.co`, `hiretoday.in`)* |
| **Exact Jan 3, 2027 cutoff hour/timezone, PPT slide cap/template, and whether live URL field is mandatory** | **UNKNOWN** | Portal-specific submission form fields and exact cutoff timestamp on `3 January 2027` are not published on public search pages (`README.md` notes exact time pending official rules). *(Source: `mycareernet.co`)* |

---

## 5. Critical Fixes Only (Priority Order)

1. **Create the missing Round 2 deliverables:** Build the **`.pptx` / `.ppt` Presentation Deck** (PDF is rejected) covering architecture, GenAI models/TTS attribution, data processing, security/privacy, honest limitations/evaluation status, and scalability; and record the **`3–5 min` `.mp4` (`<= 100 MB`) Demo Video** after physical phone verification.
2. **Run physical Android TalkBack + Airplane Mode verification:** Complete the `NEEDS PHONE TEST` items from [CHECK_PHASE7.md](file:///v:/GHCI_hackathon2026/docs/qa/CHECK_PHASE7.md) on a real Android phone (Service Worker warm-up from `#/lessons` before Airplane Mode, all 3 modules, all 4 audio speeds, Focus Mode dimming, `2×` zoom, and TalkBack Back navigation) before recording the offline claim in `DEMO_SCRIPT.md`.
3. **Fix `README.md` clean-clone steps and remove stale doc contradictions on `origin/main`:**
   - Update `README.md` `Local Release Build` to include `pip install -r requirements.txt`, `npm ci`, `python -m pytest -q`, staging `audio_assets_130.tar.gz` before `verify_audio_assets.py` + `npm run build:release` (or using `npm run build` when audio is omitted), and explicit third-party AI/TTS model + dataset attribution.
   - Update `README.md`, `docs/design-and-build-plan.md`, `docs/handover-phase3.md`, and `PHASE6.md` so `origin/main` is no longer described as unmerged drafts/0-audio, `#btn-auth-guest` guest access is documented, coordinate calibration is explained/linked in `README.md`, and actual `origin/main` limitations (`reflex_arc` null spatial notes, English-only `intercept_note`, hidden `variable_relationship`, `#/` not registering SW) are listed accurately.
4. **Verify portal-only GHCI 27 rules in MyCareernet:** Confirm `"My Team"` compliance (`>= 1` woman verified), designated **Team Lead** submitter access, exact **3 January 2027** cutoff time/timezone, PPT template/limits, and submission form fields well before freeze/deadline.
