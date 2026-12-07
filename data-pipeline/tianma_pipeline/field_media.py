from __future__ import annotations
import subprocess
from pathlib import Path
from .media import sanitize_image

FIELD_IMAGES = {
    "封面.png": "home-cover.webp",
    "马氏网昆虫调查.jpg": "method-malaise-trap.webp",
    "木质部解剖图.png": "method-xylem-anatomy.webp",
    "1084m样地外貌.png": "field-plot-1084.webp",
    "1587样地外貌.jpg": "field-plot-1587.webp",
    "海拔样地复查-登山.jpg": "field-winter-climb.webp",
    "野外取样1.png": "field-sampling-1.webp",
    "野外取样2.png": "field-sampling-2.webp",
    "雨中上山.jpg": "field-rain-climb.webp",
}

def publish_field_images(source_root: Path, output: Path) -> list[Path]:
    paths = []
    for source_name, output_name in FIELD_IMAGES.items():
        source = source_root / source_name
        if not source.is_file():
            raise ValueError(f"Field media source missing: {source_name}")
        destination = output / output_name
        sanitize_image(source, destination, max_width=1600)
        paths.append(destination)
    return paths

def publish_field_video(source_root: Path, output: Path) -> list[Path]:
    source = source_root / "寒冬来临.mp4"
    if not source.is_file():
        raise ValueError("Field media source missing: 寒冬来临.mp4")
    output.mkdir(parents=True, exist_ok=True)
    destination = output / "winter-field.mp4"
    subprocess.run([
        "ffmpeg", "-nostdin", "-y", "-i", str(source), "-map_metadata", "-1",
        "-c", "copy", "-movflags", "+faststart", str(destination),
    ], check=True, capture_output=True)
    temporary_poster = output / ".winter-field-poster.jpg"
    subprocess.run([
        "ffmpeg", "-nostdin", "-y", "-ss", "2", "-i", str(source),
        "-frames:v", "1", "-q:v", "2", str(temporary_poster),
    ], check=True, capture_output=True)
    poster = output / "winter-field-poster.webp"
    try:
        sanitize_image(temporary_poster, poster, max_width=960)
    finally:
        temporary_poster.unlink(missing_ok=True)
    return [destination, poster]

def publish_field_media(source_root: Path, output: Path) -> list[Path]:
    return [*publish_field_images(source_root, output), *publish_field_video(source_root, output)]
