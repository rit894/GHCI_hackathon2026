# Audio Asset Deployment & Known Limitations

The **130 approved MP3 narration clips** (65 English + 65 Tamil, `~27.1 MB` total) are kept **outside Git** (`/lessons/audio/` is listed in `.gitignore`) so the repository remains lightweight. All 130 clips — including exact relative paths, byte sizes, SHA-256 digests, and Google Drive file IDs — are indexed in [`lessons/audio_manifest.json`](../lessons/audio_manifest.json).

## Source Folder

- Google Drive: <https://drive.google.com/drive/folders/1ipqWyMUib1JUdPb301fnb-XQOk52T6GH>
  - `English_75/` — 65 English clips (original schema filenames: `overview.mp3`, `part_*.mp3`, `link_*.mp3`, `quiz_*.mp3`).
  - `tamil_audio/` — 65 Tamil clips (renamed deterministically from `r-1..r-20`, `h-1..h-25`, `p-1..p-20` into schema filenames; exact mapping recorded in `lessons/audio_manifest.json`).

## Local Release Build

1. Stage the 130 MP3 files into `lessons/audio/` (or any directory pointed to by `AUDIO_ROOT`):
   - Using an authenticated `gdrive` CLI:
     ```bash
     python scripts/verify_audio_assets.py --fetch-gdrive
     ```
   - Or verify already-staged files:
     ```bash
     python scripts/verify_audio_assets.py
     ```
2. Run the strict student release build:
   ```bash
   npm run build:release
   ```
   Expected output from `scripts/offline.ts --release`:
   ```text
   { complete: true, packs: 6, expected: 130, found: 130 }
   ```
   `scripts/offline.ts` copies all 130 verified recordings into `dist/clips/` and records SHA-256 hashes for every asset (HTML, JS, CSS, bundled offline fonts, and all 130 MP3s) in `dist/offline-manifest.json`.

## Vercel / CI Deployment (Outside Git)

Because Vercel builds from Git and `/lessons/audio/` is gitignored, supply the 130 verified MP3 files during deployment using **either**:

1. **Recommended (CLI / prebuilt deploy):** Build locally (where `lessons/audio/` is verified with `scripts/verify_audio_assets.py`) using `npm run build:release`, then deploy the resulting `dist/` output directly (for example `vercel deploy --prebuilt` or uploading `dist/` to static hosting) so `dist/clips/` and `dist/offline-manifest.json` ship together with matching Service Worker digests.
2. **CI / external object storage:** Sync the 130 MP3 files from your private release bucket/archive into `$AUDIO_ROOT` before building, verify with `python scripts/verify_audio_assets.py --audio-root "$AUDIO_ROOT"`, and run `AUDIO_ROOT="$AUDIO_ROOT" npm run build:release`.

Do **not** place unapproved audio inside `public/clips/` — `scripts/offline.ts` intentionally rejects `public/clips/`.

## Review Record

- **Science/Maths & Tamil approval:** `Aruna P. (Teacher, Amrita Vidyalayam)`, signed `28 December 2026` via `r5.docx` (annotated against v1 PDF `93d0cfe`; wording edits aligned to `2664e19`), with project coordinator Rithwik's explicit confirmation on `30 December 2026` that Aruna P. reviewed the Tamil content as well (the separate Tamil Reviewer box on Page 15 of `r5.docx` was left blank).
- **Retained external verification notes from `r5.docx`:**
  - `reflex_arc` (`R2`): Branch arrow `l7` starts at `spinal_cord`; verify the printed Fig. 6.2 junction before attributing it to a specific neuron.
  - `position_time_graph` (`M2`, `M3`, `M5`): Keep `0–6 s` and `0–120 m` for measured data; verify the outer grid edge (`~7 s`, `~140 m`) and printed marks against Fig. 4.11(c).
  - `human_blood_circulation` (`C4`): Red/blue colours denote oxygenation level, not actual blood colour (correcting the reviewer's `"Both are red"` typo).
  - `human_blood_circulation` (`q3_reverse`): Retains `"Which side of the heart…"` / `"இதயப் பகுதி…"` so text stays synchronized with recorded audio.

## Known Limitations — Minor Tamil Pronunciation (3 Clips)

The following three clips in `position_time_graph` (`ta`) read the abbreviated unit **`வி`** as **`"vi"`** instead of **`"வினாடி"`** (seconds). Full `வினாடி` occurrences elsewhere in all modules read clearly:

1. `ta/position_time_graph/overview.mp3` (source `p-1.mp3`) — opening summary says `"0 vi முதல் 6 vi வரை"`; ending count reads `"வினாடி"` cleanly.
2. `ta/position_time_graph/part_x_axis.mp3` (source `p-2.mp3`) — label/note say `"வி"` as `"vi"`.
3. `ta/position_time_graph/link_s6.mp3` (source `p-16.mp3`) — short label says `"5 vi முதல் 6 vi வரை"`; explanation reads `"5 வினாடி முதல் 6 வினாடி வரை"` cleanly.
