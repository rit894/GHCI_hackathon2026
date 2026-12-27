# Diagram Walkthrough • Phase 6 handoff

This independent implementation starts from rit894/GHCI_hackathon2026 main at 8e20dfdd05ef44df20f2ceba58c786d2665bed50. It does not include the unpublished Antigravity workspace. Keep that copy separate. The project README describes earlier milestones.

## Run the development preview

Use Node 24 and npm in this directory. Run each command separately.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173 in a browser. Tamil is the default. Try the English switch, choose the position–time graph, select point p3, then use the coordinate and zoom buttons. Expect 3 seconds and 60 metres. Try the quiz and revisit a missed answer. The development server allows labelled drafts. It does not install the offline worker.

## Verify

```sh
npm run build
npm run test:hash
npm run test:phase4
npm run test:boundaries
npm run test:phase5
npm run test:phase6
npm run test:prod
npm run preview -- --host 127.0.0.1
```

Open http://127.0.0.1:4173. Production hides draft content. The current preview caches the shell and reports incomplete lessons. Chromium verified offline reload and missing cached asset detection. The service worker expects HTTPS or localhost at the origin root. Use a dedicated origin.

For the optional automated browser check on this draft snapshot, start the dev server with VITE_HAPTICS=true (PowerShell command below). Run the normal production preview on 4173 simultaneously. In a third terminal, use Python with Playwright and Chromium.

```powershell
$env:VITE_HAPTICS="true"
npm run dev -- --host 127.0.0.1
```

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/phase6_browser.py
```

This test uses synthetic silent WAV files and a simulated vibration API. It checks all four rates and persistence, play/pause/replay, single-clip playback, zoom, spoken English units in the live region, gated vibration, offline shell reload and cache loss. The optional CHROME_BIN environment variable selects an installed Chromium executable.

## Before student release

1. Obtain human-reviewed, approved graph and language files via the Phase 3 workflow for all three modules. Place the validated triples in lessons/reference. Keep the loader and approval checks intact.
2. Supply the recorded audio under lessons/audio or set AUDIO_ROOT. A relative audio_file of ta/example.wav resolves to lessons/audio/ta/example.wav. Follow the existing schema. Never put private recordings or scans in public. Only approved references are copied by scripts/offline.ts to dist/clips. Missing paths leave controls unavailable. The current snapshot has no approved packs. The Phase 3 guide estimates 130 recordings.
3. Run npm run build:release and deploy dist only on success. The check fails for missing approvals or recordings. It checks file presence and nonzero size, not speech quality. Re-run the test suites after a release build. Verify the manifest and wait for the all-lessons-saved status. A plain build is for integration previews.
4. On Android with TalkBack, test both languages, focus order, spoken units, all four rates, all three modules, quizzes, table navigation, zoom and offline restart in airplane mode. Check real recordings for accuracy, seeking and pronunciation. Keep VITE_HAPTICS unset for release unless device and learner testing supports enabling it. Vibration starts off and requires explicit opt-in. Physical-device testing remains pending.

## Merge safely

The standalone patch targets the baseline above. Use either the full ZIP or the patch. From a clean checkout of that baseline on a new branch, run git apply --check with the patch path, then git apply with the same path. Compare unpublished work separately before merging. No GitHub branch was changed.
