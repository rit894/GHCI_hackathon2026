# Audio Asset Deployment & Known Limitations

The **130 approved AI-generated text-to-speech (TTS) MP3 narration clips** *(not human speaker recordings)* — 65 English + 65 Tamil, `27.09 MB` uncompressed — are kept **outside Git** (`/lessons/audio/` is listed in `.gitignore`) so the repository stays lean. Every clip's relative path, byte size, SHA-256 digest, source folder, and original Tamil filename are indexed in [`lessons/audio_manifest.json`](../lessons/audio_manifest.json).

## Delivery Archive for GitHub Actions

- **GitHub Release Tag:** `audio-assets-v1` on `rit894/GHCI_hackathon2026`
- **Archive file:** `audio_assets_130.tar.gz` (`26.17 MB`, SHA-256: `4822f2bdcdb21f6037c94a96efd06b099fb69fececb15cd8006ada6c557aefc9`)
- **Archive layout:** `en/<module>/*.mp3` and `ta/<module>/*.mp3` at archive root (extracts directly into `lessons/audio/` via `tar -xzf audio_assets_130.tar.gz -C lessons/audio`).
- **GitHub Actions Secret:** `AUDIO_ARCHIVE_URL` points to the release asset download URL (`https://github.com/rit894/GHCI_hackathon2026/releases/download/audio-assets-v1/audio_assets_130.tar.gz`). Optional `AUDIO_ARCHIVE_TOKEN` is supported if you ever move the archive to authenticated private storage.
- **Original Drive backup:** <https://drive.google.com/drive/folders/1ipqWyMUib1JUdPb301fnb-XQOk52T6GH> (`English_75/` + `tamil_audio/`). **Security note (1 Jan 2027 audit):** keep this backup folder restricted to **Viewer / Restricted** rather than Anyone-with-link Editor. Automated deployment pulls strictly from the verified GitHub Release `audio-assets-v1` archive (`sha256: 4822f2bd...`) and verifies all 130 clip digests against `lessons/audio_manifest.json`.

## Automated GitHub Pages Deployment

The workflow [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) runs on every push to `main` (or manual `workflow_dispatch`):

1. Runs `pytest -q` and all TypeScript checks (`test:hash`, `test:phase4`, `test:boundaries`, `test:phase5`, `test:auth`).
2. Downloads `audio_assets_130.tar.gz` from `secrets.AUDIO_ARCHIVE_URL` into `lessons/audio/`.
3. Verifies all **130/130** extracted files by byte size and SHA-256 via `python scripts/verify_audio_assets.py --audio-root lessons/audio`.
4. Builds with `VITE_BASE_PATH=/GHCI_hackathon2026/`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` via `npm run build:release` — must print:
   ```text
   { complete: true, packs: 6, expected: 130, found: 130 }
   ```
5. Runs `test:phase6`, `test:prod`, and `pipeline.run_phase3 --export-only --require-complete-assets --audio-root lessons/audio`.
6. Deploys `dist/` to **`https://rit894.github.io/GHCI_hackathon2026/`** via `actions/upload-pages-artifact@v3` + `actions/deploy-pages@v4`.

## Local Release Build

```bash
python scripts/verify_audio_assets.py --audio-root lessons/audio   # or --fetch-gdrive
VITE_BASE_PATH=/GHCI_hackathon2026/ npm run build:release
```

Do **not** commit `.mp3` binaries or put unapproved audio inside `public/clips/` (`scripts/offline.ts` intentionally rejects `public/clips/`).

## Review Record & Caveats

- **Audio provenance:** All 130 narration audio clips (65 EN + 65 TA) are AI-generated text-to-speech created with ElevenCreative Producer (labelled Alpha) by ElevenLabs (elevenlabs.io, Free tier — non-commercial, non-production prototype/demo use only; exact underlying TTS model ID not verified). *(Not human recordings; replace with human recordings or a licensed standard non-Alpha/non-Beta TTS engine before any production rollout to students.)*
- **Science/Maths & Tamil approval:** `Aruna P. (Teacher, Amrita Vidyalayam)`, signed `28 December 2026` via `r5.docx` (`93d0cfe` → aligned to `2664e19`), with coordinator confirmation on `30 December 2026` that Aruna P. reviewed the Tamil content as well (**Page 15 separate Tamil Reviewer signature box was left blank — no separate signature fabricated**).
- **Printed NCERT visual checks (team-verified locally on 31 Dec 2026; raw scans remain gitignored):**
  - `reflex_arc` (`R2`): Verified against NCERT Fig. 6.2 — `l7` (`spinal_cord -> message_to_brain`) rises from the top-right outer surface of the spinal cord; no line is drawn from `relay_neuron`.
  - `position_time_graph` (`M2`, `M3`, `M5`): Verified against NCERT Fig. 4.11(c) — the extra grid square beyond `6 s` (`7 s`) and `120 m` (`140 m`) is non-data border; all 7 dashed intersections `(0,0)–(6,120)` match with no 8th point.
- **Minor notes:** `human_blood_circulation` `C4` keeps accurate oxygenation-colour wording (correcting `"Both are red"`); `q3_reverse` retains `"Which side of the heart…"` / `"இதயப் பகுதி…"` matching recorded audio.

## Known Limitations — Minor Tamil Pronunciation (3 Clips)

Abbreviated **`வி`** is read as **`"vi"`** instead of **`"வினாடி"`** in three `position_time_graph` (`ta`) clips (full `வினாடி` elsewhere reads cleanly):

1. `ta/position_time_graph/overview.mp3` (source `p-1.mp3`) — opening summary; ending count reads `"வினாடி"` cleanly.
2. `ta/position_time_graph/part_x_axis.mp3` (source `p-2.mp3`) — label/note say `"வி"` as `"vi"`.
3. `ta/position_time_graph/link_s6.mp3` (source `p-16.mp3`) — label says `"5 vi முதல் 6 vi வரை"`; explanation reads `"5 வினாடி முதல் 6 வினாடி வரை"` cleanly.
