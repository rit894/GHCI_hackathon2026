"""Image validation, optional cropping with transform offsets, and SHA-256 checks."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

from PIL import Image


ALLOWED_FORMATS = {
    "PNG": "image/png",
    "JPEG": "image/jpeg",
    "WEBP": "image/webp",
}
DEFAULT_MAX_MB = 10
MAX_IMAGE_PIXELS = 25_000_000


@dataclass(frozen=True)
class PreparedImage:
    """Validated cropped diagram image ready for extraction and calibration."""

    path: Path
    mime_type: str
    width: int
    height: int
    sha256: str
    original_width: int
    original_height: int
    crop_offset_x: int = 0
    crop_offset_y: int = 0


def compute_file_sha256(path: Path) -> str:
    """Compute lowercase hex SHA-256 digest of a file."""
    return hashlib.sha256(path.read_bytes()).hexdigest()


def prepare_image(
    image_path: Path,
    output_path: Path | None = None,
    crop_box: tuple[int, int, int, int] | None = None,
    max_mb: int = DEFAULT_MAX_MB,
) -> PreparedImage:
    """Validate format/size/integrity, optionally crop without altering original, and hash."""
    if not image_path.is_file():
        raise FileNotFoundError(f"Image file not found: {image_path}")

    max_bytes = max_mb * 1024 * 1024
    file_size = image_path.stat().st_size
    if file_size == 0:
        raise ValueError(f"Image file is empty: {image_path}")
    if file_size > max_bytes:
        raise ValueError(
            f"Image file exceeds {max_mb} MB limit ({file_size} bytes)."
        )

    raw_bytes = image_path.read_bytes()
    if not raw_bytes:
        raise ValueError(f"Image file is empty: {image_path}")
    if len(raw_bytes) > max_bytes:
        raise ValueError(
            f"Image file exceeds {max_mb} MB limit ({len(raw_bytes)} bytes)."
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as probe:
            img_format = (probe.format or "").upper()
            orig_w, orig_h = probe.size
            if orig_w <= 0 or orig_h <= 0 or (orig_w * orig_h) > MAX_IMAGE_PIXELS:
                raise ValueError(
                    f"Image dimensions ({orig_w}x{orig_h}) exceed safe {MAX_IMAGE_PIXELS} pixel limit."
                )
            probe.verify()
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"File is not a valid image: {image_path.name}") from exc

    if img_format not in ALLOWED_FORMATS:
        raise ValueError(
            f"Unsupported image format '{img_format}'. Allowed: {sorted(ALLOWED_FORMATS)}."
        )
    mime_type = ALLOWED_FORMATS[img_format]

    if crop_box is None:
        if output_path is not None and output_path.resolve() != image_path.resolve():
            output_path.parent.mkdir(parents=True, exist_ok=True)
            output_path.write_bytes(raw_bytes)
            final_path = output_path
        else:
            final_path = image_path
        return PreparedImage(
            path=final_path,
            mime_type=mime_type,
            width=orig_w,
            height=orig_h,
            sha256=hashlib.sha256(raw_bytes).hexdigest(),
            original_width=orig_w,
            original_height=orig_h,
            crop_offset_x=0,
            crop_offset_y=0,
        )

    if len(crop_box) != 4 or any(isinstance(v, bool) or not isinstance(v, int) for v in crop_box):
        raise ValueError(f"crop_box must contain exactly 4 integer coordinates (got {crop_box}).")
    left, top, right, bottom = crop_box
    if left < 0 or top < 0 or right > orig_w or bottom > orig_h or right <= left or bottom <= top:
        raise ValueError(
            f"Invalid crop_box {crop_box} for image size ({orig_w}, {orig_h})."
        )
    if output_path is None:
        raise ValueError("output_path is required when crop_box is specified so the original scan stays untouched.")
    if output_path.resolve() == image_path.resolve():
        raise ValueError("output_path must differ from image_path to avoid overwriting the original scan.")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(BytesIO(raw_bytes)) as img:
        cropped = img.crop(crop_box)
        out_format = "PNG" if output_path.suffix.lower() == ".png" else img_format
        if out_format == "JPEG" and cropped.mode not in ("RGB", "L"):
            cropped = cropped.convert("RGB")
        cropped.save(output_path, format=out_format)
        crop_w, crop_h = cropped.size

    return PreparedImage(
        path=output_path,
        mime_type=ALLOWED_FORMATS[out_format],
        width=crop_w,
        height=crop_h,
        sha256=compute_file_sha256(output_path),
        original_width=orig_w,
        original_height=orig_h,
        crop_offset_x=left,
        crop_offset_y=top,
    )
