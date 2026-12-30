# Diagram Walkthrough • Phase 6 handoff

Phase 6 is integrated on `main`. Run every command from the repository root (`README.md` covers the full clean-clone release setup).

## Run the development preview

Use Node 24 and npm in this directory.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173 in a browser. `#/` displays the public bilingual landing page. Activate **Sign In** (`#/login`), then choose **Continue without signing in** (`#btn-auth-guest`) for offline Guest Mode without Supabase credentials (or sign in when configured; `dw:offline:user:v1` caches the profile for offline restarts). In the lesson catalog, switch between Tamil and English, open **Position–Time Graph**, select point `p3`, and test the coordinate, `Where am I?`, Focus Mode, and `2×` zoom controls (expect `3 s` and `60 m`). Browser/Android Back traverses `LessonHistoryState` entries pushed via `history.pushState`/`popstate`. The development server allows labelled drafts and does not install the Service Worker.

## Verify on a clean clone

```sh
pip install -r requirements.txt
python -m pytest -q
npm run test:hash
npm run test:phase4
npm run test:boundaries
npm run test:phase5
npm run test:auth
npm run build
npm run test:phase6
npm run test:prod
npm run preview -- --host 127.0.0.1
```

Open http://127.0.0.1:4173. Production hides draft content and uses `base: '/GHCI_hackathon2026/'` unless `VITE_BASE_PATH=/` is set. Because `src/App.tsx` mounts `<Access />` only when `activeView !== 'home'`, visit `#/login` or `#/lessons` before verifying Service Worker caching. Without `lessons/audio/`, `npm run build` caches the app shell, bundled fonts, and 6 approved JSON packs (`{ complete: false, packs: 6, expected: 130, found: 0 }`).

## Coordinate calibration & known implementation limits

- Mathematical coordinate calibration decouples `[0, 1]` normalised image positions (`image_x`, `image_y`, `bbox`) from calibrated real-unit `math_x`/`math_y` values so resizing or `2×` zoom never alters spoken coordinates or the HTML data table (see [`docs/format-notes.md`](docs/format-notes.md)).
- `reflex_arc` stores `spatial_description: null` on all 8 parts (only the fallback note is shown).
- `position_time_graph` `intercept_note` is gated on `lang === 'en'` (`src/components/LessonWorkspace.tsx`), and `math_spec.variable_relationship` is not rendered in the UI.
- `DiagramCanvas.tsx` applies `2×` zoom inside `overflow: hidden` with no pan controls and resets zoom on module/item change.
- `VITE_HAPTICS=true` sends a single `35 ms` `navigator.vibrate(35)` pulse on 3 forward-step `[data-feedback]` buttons (`#btn-start-guided-route`, `#btn-next-math-point`, `#btn-guided-next`), and haptics are stripped from the default production build.
- `tests/phase6_browser.py` still targets pre-landing selectors (`#btn-open-module-position_time_graph` at `/`) and synthetic silent `.wav` fixtures.

## Student release & remaining phone QA

1. All 3 graphs + 6 EN/TA packs in `lessons/reference/` are teacher-approved (`Aruna P., Amrita Vidyalayam`, 28 Dec 2026). External `130/130` AI-TTS MP3s are indexed in `lessons/audio_manifest.json` and hosted in Release `audio-assets-v1` (kept outside `public/clips/` and Git).
2. Before `npm run build:release`, stage `audio_assets_130.tar.gz` into `lessons/audio/` and run `python scripts/verify_audio_assets.py` (see `README.md`), then run `VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release`, `npm run test:phase6`, and `npm run test:prod`.
3. On a physical Android phone with TalkBack enabled, test both languages, guest/offline restart in Airplane Mode (entering `#/lessons` first so SW shows ready), Back gesture inside lessons, focus order, spoken units, all 4 rates, Focus Mode dimming, `2×` zoom, and all 3 modules. Keep `VITE_HAPTICS` unset for release unless device and learner testing supports enabling it. Physical-device and learner testing remain pending.
