# QA Build Report — Diagram Walkthrough

**Branch:** `vishanth/phases-7-9` (base commit `8e20dfd`)  
**Audit Date:** 30 December 2026  
**Auditor:** Vishanth (QA) — read-only audit (no app code, lessons, or tests modified)

> **Evidence tags (per `docs/qa/ANTIGRAVITY_PROMPTS.md`):**
> Every claim is marked `VERIFIED (command or file:line)`, `NEEDS PHONE TEST`, or `UNKNOWN`. Anything not run on a physical device is marked `NOT TESTED`.

---

## 1. Plain Summary (10 Lines)

1. **Can we demo today?** Only in local developer preview (`npm run dev`), **not** in the production student build (`npm run build` / `npm run preview`).
2. In the production build (`http://localhost:4173/`), all 3 modules (`reflex_arc`, `human_blood_circulation`, `position_time_graph`) are blocked (`UNAPPROVED_FOR_STUDENTS`) because all reference JSONs in `lessons/reference/` remain `status: "draft"`.
3. In the dev server (`http://localhost:5173/`), all 3 modules open in Tamil and English with guided routes, *Where am I?*, English-term button, math data table, Focus Mode dimming, and 4-type quizzes with targeted revision.
4. **Can a blind student use it offline today?** **No.** There is no Service Worker anywhere in `src/`, `public/`, or `dist/`, so the app cannot restart offline or in airplane mode.
5. Even while online, there are `0/130` recorded audio clips (`audio_file: null` everywhere), no `<audio>` player, and no playback speed controls (`0.75x`–`1.5x`).
6. Typography (`Atkinson Hyperlegible`, `Noto Sans Tamil`, `JetBrains Mono`) loads from Google Fonts over the network (`index.html:13-18`), and no HTTPS static-hosting configuration exists.
7. Learning gaps remain: `reflex_arc` has no spatial descriptions, maths intercept notes are suppressed in Tamil mode (`LessonWorkspace.tsx:422,638`), and `math_spec.variable_relationship` is never shown.
8. Browser/system Back leaves the app instead of returning to the previous item or overview, and language, contrast, font size, and Focus Mode dimming reset on reload.
9. `public/diagrams/` does not exist, so only SVG schematic drawings are shown; P2 experimental haptics and region zoom are not implemented.
10. Automated suites pass (`103 passed, 1 skipped` via `py -m pytest -q`, all 5 Node/TS test scripts, and `npm run build`), while physical Android TalkBack testing is `NOT TESTED` (`NEEDS PHONE TEST`).

---

## 2. Exact Command Outputs & Browser Observations

### 2.1 Build & Test Suite Results

| Command | Exit Code | Summary | Status |
| --- | --- | --- | --- |
| `npm ci` | `0` | `added 26 packages, and audited 27 packages in 3s`, `found 0 vulnerabilities` | `VERIFIED (npm ci)` |
| `npm run build` | `0` | `✓ 38 modules transformed`, `dist/index.html 1.22 kB`, `dist/assets/index-HSaADcik.css 13.57 kB`, `dist/assets/index-DpZIySor.js 324.55 kB` | `VERIFIED (npm run build)` |
| `npm run test:hash` | `0` | `TS/JS hash interop checks passed: 10 group(s)` | `VERIFIED (npm run test:hash)` |
| `npm run test:phase4` | `0` | `Phase 4 loader & responsive coordinate checks passed: 11 group(s)` | `VERIFIED (npm run test:phase4)` |
| `npm run test:boundaries` | `0` | *(Empty stdout; `assert.deepEqual(failures, [])` passed)* | `VERIFIED (npm run test:boundaries)` |
| `npm run test:phase5` | `0` | `Phase 5 learning, quiz, ordering & targeted revision checks passed: 7 group(s)` | `VERIFIED (npm run test:phase5)` |
| `node tests/verify_production_catalog.ts` | `0` | *(Empty stdout; verified `dist/assets/*.js` excludes dev/test controls & unapproved draft hashes)* | `VERIFIED (node tests/verify_production_catalog.ts)` |
| `pytest -q` | `1` | `pytest : The term 'pytest' is not recognized...` (`pytest` & `python` absent from Windows shell `PATH`) | `VERIFIED (pytest -q)` |
| `py -m pytest -q` *(Windows Python 3.13)* | `0` | `103 passed, 1 skipped, 1 warning in 5.91s` (`SKIPPED [1] tests\test_phase2_pipeline.py:172: Local raw NCERT scan not present.`) | `VERIFIED (py -m pytest -q)` |

<details>
<summary>Exact verbatim command outputs</summary>

```text
$ npm ci

added 26 packages, and audited 27 packages in 3s

8 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
```

```text
$ npm run build

> diagram-walkthrough@0.5.0 build
> tsc -b && vite build

vite v8.4.6 building client environment for production...
transforming...
✓ 38 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   1.22 kB │ gzip:  0.66 kB
dist/assets/index-HSaADcik.css   13.57 kB │ gzip:  3.36 kB
dist/assets/index-DpZIySor.js   324.55 kB │ gzip: 95.45 kB

✓ built in 178ms
```

```text
$ npm run test:hash

> diagram-walkthrough@0.5.0 test:hash
> node tests/verify_hash_interop.ts

TS/JS hash interop checks passed: 10 group(s)
```

```text
$ npm run test:phase4

> diagram-walkthrough@0.5.0 test:phase4
> node tests/verify_phase4_loader.ts

Phase 4 loader & responsive coordinate checks passed: 11 group(s)
```

```text
$ npm run test:boundaries

> diagram-walkthrough@0.5.0 test:boundaries
> node tests/verify_lesson_boundaries.ts
(exit code 0, no stdout)
```

```text
$ npm run test:phase5

> diagram-walkthrough@0.5.0 test:phase5
> node tests/verify_phase5_learning.ts

Phase 5 learning, quiz, ordering & targeted revision checks passed: 7 group(s)
```

```text
$ node tests/verify_production_catalog.ts
(exit code 0, no stdout)
```

```text
$ pytest -q
pytest : The term 'pytest' is not recognized as the name of a cmdlet, function, script file, or operable program.
Check the spelling of the name, or if a path was included, verify that the path is correct and try again.
(exit code 1)
```

```text
$ py -m pytest -q
........................................................................ [ 69%]
...s............................                                         [100%]
============================== warnings summary ===============================
C:\Users\Vishanth K\AppData\Local\Programs\Python\Python313\Lib\site-packages\anyio\pytest_plugin.py:14: PytestRemovedIn10Warning: _pytest.python.CallSpec2 has been renamed to CallSpec.
103 passed, 1 skipped, 1 warning in 5.91s
```

</details>

### 2.2 Browser Inspection (`http://localhost:4173/` vs `http://localhost:5173/`)

*(Inspected via Playwright Chromium MCP on 30 Dec 2026; Chrome DevTools MCP failed to attach due to missing `DevToolsActivePort` on host Chrome.)*

- **Production Preview (`http://localhost:4173/`, `npm run preview`):**
  - `VERIFIED (Playwright http://localhost:4173/)`: Page title is `Diagram Walkthrough · வரைபட வழிகாட்டி`.
  - Top toolbar shows Language (`தமிழ்` pressed / `English`), Contrast (`பகல் தாள்` pressed / `இரவு உயர் வேறுபாடு`), Text Size (`100%` pressed / `115%` / `130%`), and a read-only status pill `மாணவர் பாதுகாப்பு நிலை` (`Strict Student Gate` in English). `btn-gate-dev` and `#json-integrity-tester` are absent (`hasDevGateBtn: false`, `hasJsonTester: false`).
  - Red/alert status banner: `கடுமையான மாணவர் பாதுகாப்பு நிலை இயக்கத்தில் உள்ளது` — `ஆசிரியர் ஒப்புதல் பெறாத வரைவு பாடங்கள் மாணவர்களுக்குத் திறக்கப்படாது (verifyLanguagePackApproval).`
  - All 3 module cards (`reflex_arc`, `human_blood_circulation`, `position_time_graph`) show badge `UNAPPROVED_FOR_STUDENTS`, title `ஒப்புதல் நிலுவையில் உள்ளது` (`Approval pending`), detail `இந்தப் பாடம் இன்னும் கிடைக்கவில்லை.` (`This lesson is unavailable.`), and a **disabled** button `மாணவர் நிலையில் தடுக்கப்பட்டது` (`Blocked in Student Mode`). A student cannot open any lesson.
  - `navigator.serviceWorker.getRegistrations()` returned `swCount: 0`. Network log showed live external requests to `https://fonts.googleapis.com/css2?...` and `https://fonts.gstatic.com/s/...` `.woff2` files. Switching to English + Night + `130%` and reloading reset `lang="ta"`, `data-contrast="day"`, `data-font-scale="100"` (`localStorage` keys: `[]`).

- **Dev Server (`http://localhost:5173/`, `npm run dev`):**
  - `VERIFIED (Playwright http://localhost:5173/)`: Top toolbar adds the `Verification Gate` toggle (`உருவாக்க வரைவு முன்னோட்டம்` / `Dev Draft Preview` active by default, alongside `மாணவர் பாதுகாப்பு நிலை` / `Strict Student Gate`). The `#json-integrity-tester` drawer is present at the bottom.
  - All 3 modules render localized titles (`அனிச்சை வில்`, `மனித இரத்த ஓட்டம் (இரட்டை இரத்த ஓட்டம்)`, `நிலை–நேர வரைபடம் (சீரான இயக்கம்)`), badges (`SHA-256 சரிபார்க்கப்பட்டது`, `வரைவு · ஆசிரியர் ஒப்புதல் நிலுவை`), textbook source citations, and enabled `பாடத்தைத் திற` buttons.
  - Opening `reflex_arc` shows the Tamil overview, `வழிகாட்டப்பட்ட பாதையைத் தொடங்கு`, `வினாடி வினாவைத் தொடங்கு (Quiz) (4)`, 8 direct-jump part buttons, and the right-hand `குறைந்த பார்வை உதவி வரைபடம் & Focus Mode` panel with `Off/Low/Medium/High` dimming, SVG schematic (with English node labels), and the `schematicNotice` stating the NCERT scan is gitignored. Clicking `Start Guided Route` -> `Where am I?` -> `Show spatial` displays the fallback `இப்பகுதிக்குச் சரிபார்க்கப்பட்ட இட அமைப்புக் குறிப்பு சேமிக்கப்படவில்லை...`. Triggering browser Back (`page.goBack()`) exited `http://localhost:5173/` back to `http://localhost:4173/`.
  - Opening `position_time_graph` in English shows the Overview, X/Y axis buttons, 7 plotted point buttons, accessible HTML data table (`<caption>`, `<thead>`, `<th scope="col|row">`), and proportional SVG Cartesian grid. Clicking `p0` shows `Verified intercept note: Starts at origin (0 s, 0 m), so both X-intercept and Y-intercept are 0.`. Switching to Tamil on `p0` immediately removes the intercept note (`hasInterceptText: false`). `linear_position_equals_20_times_time` / `variable_relationship` does not appear anywhere in the DOM.
  - Switching the dev toolbar gate to `Strict Student Gate` blocks all 3 modules with `UNAPPROVED_FOR_STUDENTS` and detailed pending reasons (graph `"draft"`, unresolved flags, pack `"draft"` with `is_dev_draft_only=true`).

---

## 3. Suspected Gaps Verification (`a` – `l`)

| # | Suspected Gap | Verdict | Verification & Evidence |
| --- | --- | --- | --- |
| **a** | All reference lessons are `"draft"`, so production build shows no lesson content | **CONFIRMED** | `VERIFIED (lessons/reference/*.json; vite.config.ts:18-35; src/lib/lessonCatalog.ts:62-76; Playwright http://localhost:4173/)`: All 9 files in `lessons/reference/` have `status: "draft"` and `is_dev_draft_only: true`. `vite.config.ts` strips unapproved imports to `null`, so `http://localhost:4173/` shows 3 blocked `UNAPPROVED_FOR_STUDENTS` cards. |
| **b** | No service worker, so app cannot restart offline | **CONFIRMED** | `VERIFIED (public/; src/; dist/; Playwright http://localhost:4173/)`: Zero SW files in `public/`/`src/`/`dist/`, zero `serviceWorker.register` calls, `navigator.serviceWorker.getRegistrations()` returned `0`. |
| **c** | No audio files, no audio player, no playback speed control | **CONFIRMED** | `VERIFIED (lessons/reference/*.{en,ta}.json; src/; file scan)`: Every `audio_file` is `null` (`0/130` clips); zero audio files in repo; zero `<audio>`, `HTMLMediaElement`, or `playbackRate` code in `src/`. |
| **d** | Haptics and zoom are not implemented | **CONFIRMED** | `VERIFIED (src/ search)`: Zero `navigator.vibrate`/`vibrate` calls or haptic UI; zero zoom controls or zoom transforms in `src/` (only prose text in `uiStrings.ts:419`). |
| **e** | `public/diagrams/` is absent, so only schematic drawing is shown | **CONFIRMED** | `VERIFIED (public/; src/components/DiagramCanvas.tsx:22-30,414-650; Playwright http://localhost:5173/)`: `public/diagrams/` does not exist (`public/` has only `icon.svg`, `manifest.webmanifest`); `DiagramCanvas` falls back to SVG schematic + `schematicNotice`. |
| **f** | Fonts load from Google Fonts over the network | **CONFIRMED** | `VERIFIED (index.html:13-18; Playwright network log)`: `index.html` links `https://fonts.googleapis.com/css2?...` and loads `.woff2` files from `https://fonts.gstatic.com` on both `4173` and `5173`. |
| **g** | No HTTPS hosting configuration | **CONFIRMED** | `VERIFIED (repo root; vite.config.ts:38-46)`: No `vercel.json`, `netlify.toml`, `firebase.json`, `_headers`, `.github/workflows/`, or HTTPS server config exists. |
| **h** | `reflex_arc` has no spatial descriptions | **CONFIRMED** | `VERIFIED (lessons/reference/reflex_arc.{graph,en,ta}.json; Playwright http://localhost:5173/)`: `reflex_arc` (`v1.0`) has zero `spatial_description` fields; UI displays `ui.noSpatialFallbackText` when requested. |
| **i** | Maths intercept notes appear only in English mode | **CONFIRMED** | `VERIFIED (src/components/LessonWorkspace.tsx:422,638; lessons/reference/position_time_graph.graph.json:216; Playwright http://localhost:5173/)`: Both the revision banner (`:422`) and math coordinate card (`:638`) gate `intercept_note` behind `lang === 'en'`, and `intercept_note` is only stored in English inside `position_time_graph.graph.json` (even though `uiStrings.ts:239` defines Tamil `mathInterceptLabel`). |
| **j** | `math_spec.variable_relationship` is never shown to the student | **CONFIRMED** | `VERIFIED (src/ search; Playwright http://localhost:5173/)`: `variable_relationship` is typed in `src/types/lesson.ts:134-146` and validated in `shared/canonicalHash.ts:165-166`, but never rendered or mapped in any component, `uiStrings.ts`, or `quizEngine.ts`. |
| **k** | Android system Back leaves the app instead of going to the previous item | **CONFIRMED (desktop browser); NEEDS PHONE TEST (Android)** | `VERIFIED (src/ search; Playwright page.goBack() on http://localhost:5173/)`: Zero `popstate` or `history.pushState` listeners exist; `page.goBack()` inside `reflex_arc` left `http://localhost:5173/` for `http://localhost:4173/`. `NEEDS PHONE TEST` for Android TalkBack back-gesture behavior. |
| **l** | Language, contrast, font size and dimming reset after a restart | **CONFIRMED** | `VERIFIED (src/App.tsx:21-24; Playwright reload on http://localhost:4173/)`: All 4 states use bare `useState` with zero `localStorage`/storage persistence; reload reverted `en`/`night`/`130` to `ta`/`day`/`100`. |

---

## 4. Feature Coverage Matrix (README & Build Plan)

| Feature | Modules | Priority | Status | Evidence |
| --- | --- | --- | --- | --- |
| Dual-track Python pipeline, schemas (`v1.0`/`v1.1`), CV calibration, review UI, Phase 3 generator & exporter | All 3 | P0 | **Working** *(draft/dev-draft)* | `VERIFIED (py -m pytest -q`: 103 passed, 1 skipped; `pipeline/*.py`) |
| Cross-language SHA-256 integrity & student approval gate | All 3 | P0 | **Working** | `VERIFIED (npm run test:hash`, `test:phase4`, `test:boundaries`, `verify_production_catalog.ts`; `shared/canonicalHash.ts`) |
| Human/teacher approval of 3 reference graphs & EN/TA packs | All 3 | P0 | **Missing** | `VERIFIED (lessons/reference/*.json`: all 9 files `status: "draft"`; `http://localhost:4173/` blocks all 3) |
| Overview, Back button & Overview button | All 3 | P0 | **Partial** | `VERIFIED (LessonWorkspace.tsx:142-162,475-605; Playwright)`: In-app buttons work; hardware/system Back leaves app (`NEEDS PHONE TEST` on Android). |
| Guided & free exploration (chain, loop + cycle completion, ordered math points) | All 3 | P0 | **Working** *(code/desktop)* | `VERIFIED (npm run test:phase5`; `LessonWorkspace.tsx`; Playwright)`; `NEEDS PHONE TEST` for TalkBack focus/announcements. |
| Axes, verified `(X, Y)` coordinates, trends & intercepts | Math | P0 | **Partial** | `VERIFIED (LessonWorkspace.tsx:422,638,712-919; Playwright)`: Coordinates/axes/trends work; intercept notes hidden in Tamil; `variable_relationship` never shown. |
| Accessible numerical data table (`<caption>`, `<thead>`, `<th scope>`) | Math | P0 | **Working** *(code/desktop)* | `VERIFIED (src/components/MathDataTable.tsx:27-91; Playwright)`; `NEEDS PHONE TEST` for TalkBack row/column table navigation. |
| *Where am I?* (current, previous, connections/axis context) | All 3 | P0 | **Working** *(code/desktop)* | `VERIFIED (src/lib/quizEngine.ts:330-448; Playwright)`; `NEEDS PHONE TEST` for TalkBack live-region announcements. |
| *Where am I?* on-demand verified spatial description | All 3 | P1 | **Partial** | `VERIFIED (lessons/reference/reflex_arc.*.json; Playwright)`: Works on `human_blood_circulation` & `position_time_graph`; **missing** on `reflex_arc` (shows honest fallback). |
| Pre-lesson Tamil/English selector, `lang` tags & English-term button | All 3 | P0 | **Partial** | `VERIFIED (LessonListScreen.tsx:92-132; LessonWorkspace.tsx:927-958; test:phase5)`: Works in session with `lang="ta"`/`lang="en"`, but language resets on restart; units (`s`, `m`) & science SVG node labels remain English in Tamil mode. |
| Low-vision UI controls (Day/Night high contrast, 100%/115%/130% text size, touch targets) | All 3 | P0 / P1 | **Partial** | `VERIFIED (AccessibilityToolbar.tsx; src/index.css:46-95,231)`: Contrast and font scales work in session, but reset on reload (`App.tsx:22-24`); `NEEDS PHONE TEST` for Android readability. |
| Quiz (4 types) & targeted revision + return to quiz | All 3 | P0 | **Working** *(code/desktop)* | `VERIFIED (npm run test:phase5`: 24/24 questions; `QuizPanel.tsx`)`; `NEEDS PHONE TEST` for TalkBack ordering flow. |
| Responsive image-coordinate scaling & nested-box z-order | All 3 | P0 / P1 | **Partial** | `VERIFIED (src/lib/coordinateScaling.ts; test:phase4; DiagramCanvas.tsx)`: Math/overlay scaling works on SVG schematics; `public/diagrams/` absent so real NCERT crops are untested (`NEEDS PHONE TEST`). |
| Audio playback (play/pause/replay, `0/130` clips) | All 3 | P0 | **Missing** | `VERIFIED (lessons/reference/*.json`: all `audio_file: null`; `src/` has no audio player). |
| Audio playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`) | All 3 | P1 | **Missing** | `VERIFIED (src/` search: zero `playbackRate` or `<audio>` code). |
| Focus Mode (highlight, non-colour outline, Off/Low/Medium/High dimming, axis readability) | All 3 | P1 | **Partial** | `VERIFIED (DiagramCanvas.tsx:32-37,307-326,652-808; Playwright)`: Implemented and dims with axis numbers rendered above dimming; dimming resets on reload; `NEEDS PHONE TEST` & low-vision contrast check. |
| Offline PWA & Service Worker restart | All 3 | P0 | **Missing** | `VERIFIED (public/; dist/; Playwright)`: `manifest.webmanifest` exists, zero SW, fonts load from Google Fonts, no offline restart. |
| HTTPS static hosting configuration | All 3 | P0 | **Missing** | `VERIFIED (repo root; vite.config.ts)`: No hosting/HTTPS config exists. |
| DBpedia / Wikidata authoring enrichment | All 3 | P2 | **Missing** | `VERIFIED (pipeline/ search; README.md:103)`: Optional authoring step not implemented. |
| Component / region zoom | All 3 | P2 | **Missing** | `VERIFIED (src/` search: zero zoom implementation). |
| TalkBack-aware haptic feedback (`Preview vibration`) | All 3 | P2 (exp.) | **Missing** | `VERIFIED (src/` search: zero `navigator.vibrate` or haptic UI). |
| Physical Android TalkBack QA & learner evaluation | All 3 | P0 | **Not verified** | `NOT TESTED` (`NEEDS PHONE TEST`; no `docs/qa/results.csv` exists). |

---

## 5. Ranked Bugs & Defects

### Blocker

1. **Production build shows zero openable lessons (all reference content is unapproved `draft`)**
   - **Steps to reproduce:** Run `npm run build && npm run preview` and open `http://localhost:4173/`.
   - **Expected:** All 3 approved modules open for students in Tamil and English.
   - **Actual:** All 3 cards show `UNAPPROVED_FOR_STUDENTS` with disabled `மாணவர் நிலையில் தடுக்கப்பட்டது` / `Blocked in Student Mode` buttons (`vite.config.ts:18-35`, `lessons/reference/*.json`).
   - **Owner:** Yashika (human/teacher review & approval via `pipeline/review_app.py` / `pipeline/approval.py`).

2. **No Service Worker — app cannot restart or run offline**
   - **Steps to reproduce:** Load `http://localhost:4173/`, enable airplane mode / stop server, close and reopen the tab.
   - **Expected:** App shell, 3 lesson bundles, fonts, and assets load offline from Service Worker cache.
   - **Actual:** No Service Worker is registered (`swCount: 0`); browser fails with network error offline.
   - **Owner:** Divendraa.

3. **Zero recorded audio clips (`0/130`) and no audio player**
   - **Steps to reproduce:** Open any module in `http://localhost:5173/` and inspect overview, parts, links, and quiz screens.
   - **Expected:** P0 on-demand play/pause/replay controls for fluent Tamil and English audio clips.
   - **Actual:** Every `audio_file` in `lessons/reference/*.json` is `null` and `src/` has no `<audio>` player.
   - **Owner:** Yashika (recording `130` clips) & Divendraa (player UI).

4. **Fonts load from external Google Fonts CDN (breaks offline typography)**
   - **Steps to reproduce:** Open `http://localhost:4173/` or `http://localhost:5173/` and inspect Network requests (`index.html:13-18`).
   - **Expected:** Self-hosted `Atkinson Hyperlegible`, `Noto Sans Tamil`, and `JetBrains Mono` cached offline.
   - **Actual:** Browser fetches CSS/WOFF2 from `https://fonts.googleapis.com` and `https://fonts.gstatic.com`.
   - **Owner:** Divendraa.

5. **No HTTPS hosting configuration for installable PWA / Android testing**
   - **Steps to reproduce:** Inspect repository root and `vite.config.ts`.
   - **Expected:** Static host deployment config serving over HTTPS at site root (required for Service Workers & PWA install on Android).
   - **Actual:** Only local HTTP `vite` (`5173`) / `vite preview` (`4173`) exists; no host config or deploy docs.
   - **Owner:** Divendraa (config) & Vishanth (deployment/device test verification).

### High

6. **Android/browser system Back exits the app instead of returning to the previous item or overview**
   - **Steps to reproduce:** Open `http://localhost:5173/`, open `reflex_arc`, click `Start Guided Route`, then press browser/system Back (`page.goBack()`).
   - **Expected:** Returns to lesson Overview (or previous visited item in `historyStack`).
   - **Actual:** Leaves `http://localhost:5173/` entirely because `src/` has no `popstate`/`history.pushState` handling.
   - **Owner:** Divendraa.

7. **Maths intercept notes suppressed in Tamil mode**
   - **Steps to reproduce:** Open `position_time_graph` in English on point `p0` (shows `Verified intercept note: Starts at origin (0 s, 0 m)...`), then switch language to Tamil (`#btn-lang-ta`).
   - **Expected:** Tamil equivalent of the verified intercept note is displayed and announced.
   - **Actual:** `LessonWorkspace.tsx:422,638` restricts intercept notes to `lang === 'en'`, and `position_time_graph.graph.json:216` stores `intercept_note` in English only (even though `uiStrings.ts:239` already has `mathInterceptLabel: 'வெட்டுப்புள்ளி குறிப்பு:'`).
   - **Owner:** Yashika (reviewed Tamil intercept text) & Divendraa (remove `lang === 'en'` gate and localize).

8. **`reflex_arc` has no spatial descriptions (`spatial_description` missing)**
   - **Steps to reproduce:** Open `reflex_arc` -> `Start Guided Route` -> `Where am I?` -> `Show spatial` (`#btn-toggle-spatial-note`).
   - **Expected:** Human-verified diagram-relative spatial description for each of the 8 parts (matching `human_blood_circulation` and `position_time_graph`).
   - **Actual:** `reflex_arc.{graph,en,ta}.json` (`v1.0`) have no `spatial_description`; app falls back to `noSpatialFallbackText`.
   - **Owner:** Yashika.

9. **`math_spec.variable_relationship` is never shown to the student**
   - **Steps to reproduce:** Open `position_time_graph` (Overview, axes, points, and *Where am I?*).
   - **Expected:** Student can access the verified variable relationship (`linear_position_equals_20_times_time`, once reviewed).
   - **Actual:** `variable_relationship` is never rendered or announced anywhere in `src/` (only prose in `overview.summary` mentions constant velocity `20 m/s`).
   - **Owner:** Yashika (reviewed EN/TA text) & Divendraa (UI rendering).

10. **User accessibility preferences reset on app restart**
    - **Steps to reproduce:** Select English, Night High-Contrast, `130%` text size, and `High` Focus dimming, then reload the page.
    - **Expected:** Language, contrast, font size, and Focus dimming persist across restarts (`localStorage`).
    - **Actual:** `src/App.tsx:21-24` uses non-persisted `useState`; reload resets everything to `ta`, `day`, `100%`, `off`.
    - **Owner:** Divendraa.

11. **P1 audio playback speed (`0.75x`, `1.0x`, `1.25x`, `1.5x`) not implemented**
    - **Steps to reproduce:** Inspect lesson workspace UI and `src/` source.
    - **Expected:** Speed selector persisting offline via `HTMLMediaElement.playbackRate`.
    - **Actual:** Absent alongside audio playback.
    - **Owner:** Divendraa.

### Low

12. **`public/diagrams/` absent — only SVG schematic is displayed (`hasRealImage: false`)**
    - **Steps to reproduce:** Open any module in `http://localhost:5173/` and inspect the visual companion panel.
    - **Expected:** Local cropped image (if authorized/placed in `public/diagrams/`) renders behind interactive overlays, or schematic fallback when omitted.
    - **Actual:** `public/diagrams/` does not exist; only the SVG schematic renders (`DiagramCanvas.tsx:22-30,870-874`). (Intentional while NCERT scans stay gitignored, but limits real-image overlay verification.)
    - **Owner:** Yashika / Divendraa (local QA check with authorized local copies; keep gitignored).

13. **Science schematic labels, math units (`s`, `m`), and mid-lesson language-switch live announcements stay in English in Tamil mode**
    - **Steps to reproduce:** Switch to Tamil inside `reflex_arc` or switch from English to Tamil while viewing `position_time_graph` point `p0`.
    - **Expected:** All student-facing units/announcements update to Tamil (`வி`, `மீ`, Tamil live announcement), and science visual labels localize or clearly reflect Tamil mode.
    - **Actual:** `DiagramCanvas.tsx:471-472` renders `english_term` on science SVG nodes; `quizEngine.ts:292-293` and `MathDataTable.tsx:62-67` print raw `'s'`/`'m'` units; `LessonWorkspace.tsx` keeps the prior English `liveAnnouncement` text after switching to Tamil on `p0`.
    - **Owner:** Divendraa.

14. **`pytest -q` fails on default Windows shell PATH without `py -m pytest`**
    - **Steps to reproduce:** Run `pytest -q` in PowerShell on this workstation.
    - **Expected:** Test runner executes per README/prompt.
    - **Actual:** `pytest` command not found (`py -m pytest -q` works and passes `103 passed, 1 skipped`).
    - **Owner:** Vishanth (document `py -m pytest -q` / venv setup in README QA step).

15. **P2 experimental haptics and region zoom not implemented**
    - **Steps to reproduce:** Inspect `src/` for Vibration API or zoom controls.
    - **Expected:** P2 optional controls if built.
    - **Actual:** Neither exists in `src/`.
    - **Owner:** Divendraa (cut/defer unless P0/P1 are finished first).

---

## 6. Where README or Docs Disagree with the Code

1. **Frontend status in `README.md:72-73,103` and `docs/design-and-build-plan.md:299,313`:** Docs claim Phases 4–6 (`src/`) are *"Not started (`divendraa/phases-4-6` 11+ commits behind `main`)"*. In reality, PR #7 (`8e20dfd`) merged Phases 4–5 (plus partial Phase 6: Focus Mode dimming and P1 spatial UI) into `main` under `src/`, `index.html`, `public/`, `vite.config.ts`, and `tests/verify_{phase4_loader,lesson_boundaries,phase5_learning,production_catalog}.ts`.
2. **Repository structure (`README.md:118-144`):** Omits `src/`, `public/`, `index.html`, `package.json`, `vite.config.ts`, `tsconfig*.json`, and the 4 frontend verification scripts (`verify_phase4_loader.ts`, `verify_lesson_boundaries.ts`, `verify_phase5_learning.ts`, `verify_production_catalog.ts`).
3. **Test counts (`README.md:7,71,143` & `docs/design-and-build-plan.md:15`):** Docs state `100 passed, 1 skipped` pytest tests (`101` total). Actual `py -m pytest -q` run on this commit executes `104` tests (`103 passed, 1 skipped`), plus `4` additional TS test suites (`test:phase4`, `test:boundaries`, `test:phase5`, `verify_production_catalog.ts`).
4. **Handover bundle consumption (`docs/design-and-build-plan.md:238`, `docs/handover-phase3.md:8-44` vs `src/lib/lessonCatalog.ts:1-9`):** Phase 3 docs describe `dist/handover/<module>/manifest.json` as the handover bundle for the PWA, whereas `src/lib/lessonCatalog.ts` directly imports raw files from `lessons/reference/` and never reads `dist/handover/` or `manifest.json` (and `dist/` is shared with Vite's build output directory!).
5. **Preference & playback-speed persistence (`docs/design-and-build-plan.md:133`):** Docs say playback speed persists offline; neither playback speed nor any preference persistence exists in `src/`.
6. **Student Experience table (`README.md:34-48`) vs actual app:** Table mixes implemented dev-draft features (Guided/free exploration, data table, *Where am I?*, Focus Mode dimming, Quiz) under *"Planned Features"* alongside unimplemented features (Audio & playback speed, Haptics, Zoom, Offline SW) without distinguishing what works today in `src/`.

---

## 7. Cut or Label "Planned" if Not Fixed by 1 January 2027

Per the 1 January 2027 internal freeze target (`docs/design-and-build-plan.md:204`):

- **Must be cut or explicitly labelled "Planned / Future Scope" (do NOT stage in demo or claim as working):**
  1. **P2 TalkBack-aware haptic feedback** (not implemented; remove from Phase 7B test matrix per `ANTIGRAVITY_PROMPTS.md` Prompt 3).
  2. **P2 component / region zoom** (not implemented; rely on native browser/Android magnification).
  3. **P2 DBpedia / Wikidata authoring enrichment** (not implemented; optional and non-blocking).
  4. **Recorded audio clips (`0/130`), `<audio>` player, and P1 playback speed (`0.75x`–`1.5x`)** — *unless* real fluent-speaker Tamil and English recordings are completed before freeze. If unrecorded by 1 Jan 2027, cut audio playback/speeds and label as **"Planned (requires fluent-speaker recordings); app operates via Android TalkBack speech synthesis today."**
  5. **Real NCERT textbook image overlays (`public/diagrams/`)** — if copyrighted scans cannot be bundled or placed locally on the test device, explicitly label the visual companion as **"Proportional calibrated SVG schematic (raw NCERT scans gitignored)."**
- **Cannot be cut (must be fixed before student offline demo/submission):**
  - Human/teacher sign-off on the 3 reference modules (otherwise production build stays empty).
  - Service Worker offline caching + self-hosted fonts + HTTPS static hosting (required for offline PWA claim).
  - Android system Back handling & Tamil intercept parity.

---

## Top 5 Actions in Order

1. **Human/Teacher Content & Tamil Review + Approvals (Owner: Yashika):** Resolve all `needs_attention` / `uncertainty_note` / `needs_human_review` flags across `reflex_arc`, `human_blood_circulation`, and `position_time_graph` (including adding reviewed `spatial_description` to `reflex_arc`, reviewed Tamil `intercept_note`, and reviewed EN/TA `variable_relationship` text) and sign off via `pipeline/review_app.py` / `pipeline/approval.py` so `npm run build` ships real lessons instead of `UNAPPROVED_FOR_STUDENTS`.
2. **Offline PWA, Self-Hosted Fonts & HTTPS Hosting (Owner: Divendraa):** Add a Service Worker precaching the app shell, bundled lessons, icon, and self-hosted `Noto Sans Tamil` + `Atkinson Hyperlegible` + `JetBrains Mono` fonts (removing Google Fonts CDN links in `index.html`), and add HTTPS static-host configuration so airplane-mode restarts work on Android.
3. **Critical UX & Tamil Parity Fixes (Owner: Divendraa, with Yashika's Tamil text):** Intercept `popstate` / manage `history.pushState` so Android system Back returns to the previous item or overview; render `intercept_note` and `variable_relationship` in both Tamil and English; persist language, contrast, text size, and Focus dimming in `localStorage`.
4. **Decide & Execute Audio Scope Before 1 Jan 2027 Freeze (Owners: Yashika & Divendraa):** Either record and wire real EN/TA audio clips + `<audio>` player + P1 speeds (`0.75x`–`1.5x`), OR formally lock audio/speeds as *"Planned"* and rely strictly on TalkBack speech synthesis for the hackathon submission.
5. **Run Phase 7A/7B Checks & Physical Android TalkBack + Airplane-Mode QA (Owner: Vishanth):** Execute math calibration/invariance checks, prepare `docs/qa/TALKBACK_CHECKLIST.md`, `docs/qa/baselines/`, `docs/qa/EVAL_QUESTIONS.md`, and `docs/qa/CONSENT_NOTE.md`, and run end-to-end TalkBack + offline tests on a physical Android phone before any learner evaluation.
