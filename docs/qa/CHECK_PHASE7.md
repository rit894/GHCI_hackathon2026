# Phase 7 QA Check — `origin/main` & Live GitHub Pages

**Repository (`..\GHCI_div`) Detached Commit:** `6af5b903a51872c3f2042dbf8c2b8487749b8966` (`6af5b90` — *fix(nav): push lesson URL synchronously before mount to preserve Back history and direct links*)  
**Live URL Tested:** `https://rit894.github.io/GHCI_hackathon2026/`  
**Audit Date:** 30 December 2026  
**Scope:** Read-only QA verification (no app code changed, nothing committed or pushed). Authentication/password login was `NOT TESTED` (entered app via explicit guest flow `#btn-auth-guest`).

---

## 1. Local Verification on `..\GHCI_div` (`origin/main` @ `6af5b90`)

| Check | Result | Exact Output Summary |
| --- | --- | --- |
| `npm ci` | **PASS** | `added 38 packages, and audited 39 packages in 3s` / `found 0 vulnerabilities` (exit `0`) |
| `npm run build` | **PASS** | `✓ 98 modules transformed`, `dist/index.html 0.88 kB`, `dist/assets/index-Cy5M--qg.css 37.70 kB`, `dist/assets/index-BK9G8vR1.js 725.08 kB`, bundled `.woff2` fonts (`atkinson-hyperlegible`, `jetbrains-mono`, `mukta-malar`), `scripts/offline.ts` -> `{ complete: false, packs: 6, expected: 130, found: 0 }` *(local clone omits external audio archive staged by CI)* (exit `0`) |
| `npm run test:hash` | **PASS** | `TS/JS hash interop checks passed: 10 group(s)` (exit `0`) |
| `npm run test:phase4` | **PASS** | `Phase 4 loader & responsive coordinate checks passed: 11 group(s)` (exit `0`) |
| `npm run test:boundaries` | **PASS** | Empty stdout, exit `0` |
| `npm run test:phase5` | **PASS** | `Phase 5 learning, quiz, ordering & targeted revision checks passed: 7 group(s)` (exit `0`) |
| `npm run test:prod` | **PASS** | Empty stdout, exit `0` |
| `npm run test:phase6` | **PASS** | `Phase 6 checks passed` (exit `0`) |
| `npm run test:auth` | **PASS** | `Auth, isolation, progress & offline sync checks passed: 7 group(s)` (exit `0`) |
| `py -m pytest -q` | **PASS** | `105 passed, 1 skipped, 1 warning in 5.09s` (`SKIPPED [1] tests\test_phase2_pipeline.py:172: Local raw NCERT scan not present.`) (exit `0`) |

---

## 2. Live Browser & Code Checks (`https://rit894.github.io/GHCI_hackathon2026/`, All 3 Modules)

### Area 1 — Keyboard & Screen-Reader-Only Usability

| Check Item | Status | Evidence |
| --- | --- | --- |
| Every visible control is labelled (landing, workspace, quiz) | **PASS** | Playwright DOM audit on `#/` (`landingUnlabelled: 0`) and `human_blood_circulation` workspace (`unlabelled: []`); `Clip` controls use `<span className="sr-only"> {label}</span>` (`Access.tsx:96,100`), math table uses `<span className="sr-only">` spoken units (`MathDataTable.tsx:64,69`), and `DiagramCanvas` overlays live inside `<div aria-hidden="true">` (`hiddenFocusable: 0`). |
| Logical focus order & heading structure | **PASS** | Heading audit returned sequential `H1` -> `H2` hierarchy (`h1Count: 1`); `LessonWorkspace.tsx:148-152` and `QuizPanel.tsx:93-97` focus headings on screen/stop change; Playwright `Tab` trace on quiz moved logically through `Play` -> `Replay` -> radio choice -> `Check Answer` -> `Next Question` -> `Off` dimming chip. |
| Touch targets >= 44×44 px | **FAIL** *(minor)* / **NEEDS PHONE TEST** | Desktop Playwright found `#btn-dim-off` rendered at `43×44 px` (`w: 43 < 44`); all other inspected buttons were >= 44 px. Physical Android tap target usability: `NEEDS PHONE TEST`. |
| Nothing requires sight or vibration | **PASS** | `DiagramCanvas` is `aria-hidden="true"`; guided routes, incoming/outgoing link buttons, math data table, *Where am I?*, and non-drag ordering quiz operate entirely via semantic HTML; optional haptics are stripped from the live production bundle (`hasVibrate: false`). |
| `reflex_arc` spatial descriptions | **FAIL** | All 8 parts in `lessons/reference/reflex_arc.{en,ta}.json` still have `"spatial_description": null`; live site displays `No human-verified spatial description is stored for this item...`. (`human_blood_circulation` and `position_time_graph` have verified spatial descriptions.) |
| In-app Back & browser/system Back history | **PASS** *(desktop)* / **NEEDS PHONE TEST** | `LessonWorkspace.tsx:154-243` manages `history.pushState` + `popstate`; Playwright `page.goBack()` stepped `position_time_graph?stop=y_axis` -> `?stop=x_axis`, and `reflex_arc?stop=motor_neuron` -> `?stop=relay_neuron` -> `Reflex Arc` overview. Physical Android TalkBack Back gesture: `NEEDS PHONE TEST`. |
| TalkBack announcements, Tamil/English voice switch, and screen-dimmed phone run | **NEEDS PHONE TEST** | Requires physical Android phone with TalkBack enabled (not verifiable in desktop Chromium). |

---

### Area 2 — Offline Restart (Lessons, Data Table, Spatial Descriptions, Audio Speeds)

| Check Item | Status | Evidence |
| --- | --- | --- |
| Service Worker registration from Landing Page (`#/`) alone | **FAIL** | `App.tsx:621` only mounts `<Access />` when `activeView !== 'home'`. Visiting `https://rit894.github.io/GHCI_hackathon2026/#/` alone left `swCount: 0`. SW only registers after navigating to `#/login`, `#/lessons`, or `#/dashboard`. |
| First-time SW verification status feedback | **FAIL** *(timing UX)* | `Access.tsx:180-185` sets a 60 s timeout (`setState('failed')`) while `sw.js` downloads 146 files (~28 MB). On first install in Playwright (~60 s total), `.offline-pill` briefly showed `data-state="failed"` (`சேமித்த கோப்புகளைச் சரிபார்க்க முடியவில்லை`) before `MessageChannel` returned `ready` (`246 ms` verification after activation). |
| Offline restart (`setOffline(true)` + reload on `#/lessons` and `#/`) | **PASS** | Live `offline-manifest.json` reports `{ complete: true, packs: 6, expected: 130, found: 130, fileCount: 145 }` (`cachedCount: 146`). With `page.context().setOffline(true)`, reloading `#/lessons` showed `pillState: "ready"` (`அனைத்துப் பாடங்களும் ஒலிப்பதிவுகளும் சேமிக்கப்பட்டன`), all 3 modules opened, and self-hosted `.woff2` fonts (`Mukta Malar`, `Atkinson Hyperlegible`, `JetBrains Mono`) loaded with zero Google Fonts requests. |
| Offline data table & spatial descriptions (all 3 modules) | **PASS** | Tested offline in Playwright: `position_time_graph` data table rendered all 7 points with spoken `sr-only` units; `human_blood_circulation` and `position_time_graph` displayed verified spatial notes; `reflex_arc` displayed the honest no-spatial fallback. |
| Offline audio playback at all 4 speeds (`0.75×`, `1×`, `1.25×`, `1.5×`) | **PASS** *(functional)* | Tested offline across `position_time_graph/overview.mp3`, `reflex_arc/part_relay_neuron.mp3`, and `human_blood_circulation/quiz_q1_direct.mp3`: all played (`paused: false`, `readyState: 1–4`, `error: null`), and `HTMLMediaElement.playbackRate` updated to `0.75`, `1`, `1.25`, `1.5`. *Note:* `lessons/audio_manifest.json` records that all 130 clips are **AI-generated TTS** (not human recordings) and lists 3 Tamil `position_time_graph` clips where `'வி'` is pronounced `'vi'` instead of `'வினாடி'`. |
| Airplane-mode force-close & reopen on Android device | **NEEDS PHONE TEST** | Desktop Playwright `setOffline(true)` passed; physical Android airplane-mode test still required. |

---

### Area 3 — Mathematical Graph Accuracy (`position_time_graph`)

| Check Item | Status | Evidence |
| --- | --- | --- |
| Axis labels, ranges, units, directions, ticks & spacing | **PASS** | Verified on live site (`x_axis`, `y_axis`) against `position_time_graph.graph.json`: X = `Time (s)`, `0 → 7 s`, unit `s`, `Left to right`, ticks `0, 1, 2, 3, 4, 5, 6 (Δ = 1)`; Y = `Position (m)`, `0 → 140 m`, unit `m`, `Bottom to top`, ticks `0, 20, 40, 60, 80, 100, 120 (Δ = 20)`. |
| Points `p0`–`p6` coordinates, data table & segment trends | **PASS** | Verified all 7 points on live site (Tamil data table & English point screens) against JSON: `(0 s, 0 m)`, `(1 s, 20 m)`, `(2 s, 40 m)`, `(3 s, 60 m)`, `(4 s, 80 m)`, `(5 s, 100 m)`, `(6 s, 120 m)`, all segments `Increasing` (`அதிகரிக்கிறது`). |
| Coordinate & visual alignment invariance across image resize | **PASS** | Resized live `p3` view across `320×568`, `360×780`, and `1280×800`: displayed math values stayed `["3 s", "60 m"]`; SVG `p3Dot` scaled cleanly (`118.31, 95.31` -> `139.97, 112.76` -> `227.74, 183.47`); `maxDotToSegDiffPx` between all 7 SVG circles and 6 segment endpoints was `0 px` at both `320` and `1280` widths. |
| Intercept notes in both languages | **FAIL** | On `p0`, English mode showed `"Verified intercept note: Starts at origin (0 s, 0 m), so both X-intercept and Y-intercept are 0."`, while Tamil mode hid it completely (`hasIntercept: false`) due to `lang === 'en'` guard in `LessonWorkspace.tsx:480,793`. |
| `math_spec.variable_relationship` visibility | **FAIL** | `linear_position_equals_20_times_time` is not rendered directly anywhere in `src/` (`hasVarRel: false` in both EN and TA; only `overview.summary` mentions `+20 m/s`). |
| Comparison against printed NCERT Fig. 4.11(c) source figure | **NOT TESTED** | Raw textbook scans (`data/raw_scans/`) are gitignored and absent locally (`test_math_extractor_recovers_real_fig_4_11c_points` skipped). Cannot verify against printed book without physical scan/figure. |

---

### Area 4 — Approval & Hashes, Focus Mode, Fallbacks, Nested Boxes, Haptics (`VITE_HAPTICS=true`)

| Check Item | Status | Evidence |
| --- | --- | --- |
| Content approval & SHA-256 hashes | **PASS** | All 9 files in `lessons/reference/` have `status: "approved"`, `is_dev_draft_only: false`, `approved_by: "Aruna P. (Teacher, Amrita Vidyalayam)"`. `test:hash`, `test:prod`, `test:boundaries`, and `test:phase6` passed; live site renders `Verified` + `Teacher Approved` and excludes dev/draft flags. |
| Focus Mode & every dimming level (`Off`, `Low`, `Medium`, `High`) | **PASS** *(desktop)* / **NEEDS PHONE TEST** | Live `p3` verified mask cutout and dimming fills (`null`, `rgba(10, 16, 26, 0.28)`, `0.52`, `0.74`); all 16 SVG axis labels/ticks stayed rendered above the dimming layer (`DiagramCanvas.tsx:664-840`). Low-vision legibility on Android: `NEEDS PHONE TEST`. |
| Missing `bbox` or missing `(x, y)` coordinate fallbacks | **PASS** *(code & unit tests)* | `DiagramCanvas.tsx:144-210` falls back to `40×40` (`areaNormalized: 0.01`) science / `32×32` (`0.005`) math boxes when `bbox` is null, and omits overlays cleanly when `x`/`y` (`image_x`/`image_y`) are null without breaking navigation/table/audio. `test:phase4` group `6l` confirms paired null coordinates pass validation. *(No built-in lesson currently omits coords, so visual fallback was verified in code/tests rather than live DOM.)* |
| Nested boxes z-order & clickability | **PASS** | Live `reflex_arc`: `Spinal cord (CNS)` (`zIndex: 2`) < `Relay neuron` (`zIndex: 8`), `Sensory neuron` (`zIndex: 4`) < `Motor neuron` (`zIndex: 7`); mouse clicks at box centers opened `Relay neuron` and `Motor neuron`. Live `human_blood_circulation`: `Pulmonary vein` (`zIndex: 9`) < `Aorta` (`zIndex: 11`). |
| Haptic patterns in `VITE_HAPTICS=true` build | **PARTIAL** / **NEEDS PHONE TEST** | Verified in `..\GHCI_div` built with `VITE_HAPTICS=true` at `http://localhost:4174/GHCI_hackathon2026/`: checkbox defaults `false`, `Preview vibration` is enabled before opt-in and calls `navigator.vibrate(35)`, `1200 ms` cooldown blocks rapid clicks (`"Unavailable or cooling down"`), `[data-feedback]` buttons (`#btn-start-guided-route`, `#btn-guided-next`) trigger vibration on click and keyboard `Enter`, and non-feedback buttons (`#btn-where-am-i`) do not vibrate. **Discrepancies:** `Access.tsx`/`access.ts` send a single `35 ms` pulse (not the build plan's double-pulse pattern), and `[data-feedback]` is attached to only 3 forward-step buttons (`btn-start-guided-route`, `btn-next-math-point`, `btn-guided-next`), omitting `Previous` and connection buttons. TalkBack conflict/distinguishability on phone: `NEEDS PHONE TEST`. |
| Authenticated Supabase login & cloud progress sync | **NOT TESTED** | Excluded per instruction (*"Never ask for or save a password; let me sign in myself"*); guest flow `#btn-auth-guest` was verified. |

---

## 3. Automated Phase 7 Takeover Re-Verification (31 December 2026)

*Updated after PR #10 merge (`14db8ac`) and withholding of the unapproved Tamil intercept wording in `src/components/LessonWorkspace.tsx` and `src/i18n/uiStrings.ts`. Clearly distinguished from physical Android TalkBack testing.*

| Check | Status | Actual Result |
| --- | --- | --- |
| `scripts/verify_audio_assets.py` | **PASS** | `verified=130/130 fetched=0 errors=0` |
| `python -m pytest -q` *(incl. new `tests/test_eval_analysis.py`)* | **PASS** | `108 passed, 1 skipped` *(skipped: `test_phase2_pipeline.py:172`, gitignored raw NCERT scan)* |
| TS & integrity suites (`hash`, `phase4`, `boundaries`, `phase5`, `auth`, `phase6`, `prod`) + `tsc --noEmit` | **PASS** | `hash 10/10`, `phase4 11/11`, `phase5 7/7`, `auth 10/10`, `phase6` & `prod` & `boundaries` & `tsc` exit `0` |
| Release build (`npm run build:release`) | **PASS** | `{ complete: true, packs: 6, expected: 130, found: 130 }` |
| Landing page SW registration + first-install timeout fix (`src/main.tsx`, `Access.tsx`) | **PASS** *(browser)* | SW registers on `#/` (`scope=/GHCI_hackathon2026/`); offline verify completed cleanly |
| Dimming & chip touch targets (`>= 44×44 px`) | **PASS** *(browser)* | All 12 measured buttons `>= 44×44 px` (PR #10 fixed `#btn-dim-off`) |
| Responsive layout (`360×780`, `412×915`, `1280×800`), semantic DOM (`1 H1`, `0` unlabelled, `0` hidden focusables) | **PASS** *(browser)* | Passed across Landing, Login, Lesson List, and all 3 modules; zero overflow |
| Audio playback speeds (`0.75×`, `1×`, `1.25×`, `1.5×`) & persistence + real MP3 load | **PASS** *(browser)* | Speed persisted (`1.25×` across reload); real MP3 loaded with `error: false` |
| `position_time_graph` intercept parity (approved-content-only rule) | **PASS** *(browser)* | Approved EN `intercept_note` shown on `s1` (`p0`); unapproved Tamil `mathInterceptOrigin` **withheld** until teacher sign-off |
| `reflex_arc` spatial descriptions | **PENDING (teacher)** | Honest fallback shown (`8/8` parts remain `spatial_description: null`) |
| Navigation matrix (`A1–B2b`), email verification (`8/8`), SMTP/429 handling (`5/5`), extended-offline expiry | **PASS** *(mocked Supabase)* | Zero console errors; zero external font requests; offline `Mukta Malar` `400/600/700` loaded; HTTP `206` Range verified on all 3 modules |
| Physical Android TalkBack, airplane-mode cold restart, real Custom SMTP delivery, live two-account RLS | **PENDING (manual)** | Must be executed on a physical Android phone and real Supabase/Gmail accounts |
