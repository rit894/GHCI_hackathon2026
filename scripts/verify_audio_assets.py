"""Verify (and optionally stage from a local directory) the 130 release audio clips.

Checks every entry in ``lessons/audio_manifest.json`` for:
- Exact relative path under ``--audio-root`` (default: ``lessons/audio`` or ``$AUDIO_ROOT``).
- Exact byte size and SHA-256 digest.
- No path traversal outside the audio root.

If ``--fetch-gdrive`` is passed, missing clips are downloaded directly using the
Google Drive CLI (``gdrive readonly download``) if available on PATH, keeping the
binary MP3 assets outside Git while remaining fully reproducible during deployment.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MANIFEST = REPO_ROOT / "lessons" / "audio_manifest.json"
DEFAULT_AUDIO_ROOT = REPO_ROOT / "lessons" / "audio"


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _download_from_gdrive(gdrive_bin: str, file_id: str, dest: Path, expected_bytes: int) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(7):
        res = subprocess.run(
            [gdrive_bin, "readonly", "download", file_id, "--out", str(dest)],
            capture_output=True,
            text=True,
        )
        if res.returncode == 0 and dest.is_file() and dest.stat().st_size == expected_bytes:
            return
        err = (res.stderr or res.stdout or "")
        if any(tok in err for tok in ("RATE_LIMIT", "403", "429", "quota", "timeout", "503", "500")):
            time.sleep(2 + attempt * 2)
            continue
        raise RuntimeError(f"Failed downloading {file_id} -> {dest}: {err.strip()[:200]}")
    raise RuntimeError(f"Exhausted retries downloading {file_id} -> {dest}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify or fetch the 130 audio assets listed in audio_manifest.json.")
    parser.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    parser.add_argument(
        "--audio-root",
        type=Path,
        default=Path(os.environ.get("AUDIO_ROOT") or DEFAULT_AUDIO_ROOT),
    )
    parser.add_argument(
        "--fetch-gdrive",
        action="store_true",
        help="Download missing clips from Google Drive via `gdrive readonly download`.",
    )
    args = parser.parse_args()

    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    clips = manifest["clips"]
    root_resolved = args.audio_root.resolve()
    gdrive_bin = shutil.which("gdrive") if args.fetch_gdrive else None
    if args.fetch_gdrive and not gdrive_bin:
        print("[ERROR] --fetch-gdrive requested, but `gdrive` CLI was not found on PATH.")
        return 2

    verified = 0
    fetched = 0
    errors: list[str] = []

    for clip in clips:
        rel = clip["path"]
        target = (root_resolved / rel).resolve()
        if not target.is_relative_to(root_resolved):
            errors.append(f"Unsafe path outside audio root: {rel}")
            continue
        if not target.is_file():
            if gdrive_bin:
                try:
                    _download_from_gdrive(gdrive_bin, clip["drive_file_id"], target, int(clip["bytes"]))
                    fetched += 1
                except Exception as exc:  # noqa: BLE001
                    errors.append(f"{rel}: {exc}")
                    continue
            else:
                errors.append(f"Missing: {rel}")
                continue
        actual_bytes = target.stat().st_size
        if actual_bytes != int(clip["bytes"]):
            errors.append(f"Size mismatch for {rel}: got {actual_bytes}, expected {clip['bytes']}")
            continue
        actual_sha = _sha256_file(target)
        if actual_sha != clip["sha256"]:
            errors.append(f"SHA-256 mismatch for {rel}: got {actual_sha}, expected {clip['sha256']}")
            continue
        verified += 1

    print(
        f"[AUDIO] verified={verified}/{len(clips)} fetched={fetched} errors={len(errors)} root={root_resolved}"
    )
    for err in errors[:20]:
        print(f"  - {err}")
    return 0 if verified == len(clips) and not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
