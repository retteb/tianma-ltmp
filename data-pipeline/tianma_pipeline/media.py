from __future__ import annotations
import csv
import hashlib
import re
from dataclasses import dataclass, asdict
from pathlib import Path
from PIL import Image, ImageOps

@dataclass(frozen=True)
class MediaRecord:
    species_name: str
    src: str
    thumbnail_src: str
    width: int
    height: int
    alt_text: str
    attribution: str
    review_state: str
    def public_dict(self) -> dict:
        return asdict(self)

def assert_no_location_metadata(path: Path) -> None:
    with Image.open(path) as image:
        exif = image.getexif()
        if 34853 in exif or any(key in image.info for key in ("XML:com.adobe.xmp", "xmp", "iptc", "photoshop")):
            raise ValueError(f"GPS or embedded descriptive metadata remains in {path.name}")

def sanitize_image(source: Path, destination: Path, max_width: int = 1600) -> MediaRecord:
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original)
        if image.mode in ("RGBA", "LA") or "transparency" in image.info:
            rgba = image.convert("RGBA")
            background = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
            image = Image.alpha_composite(background, rgba).convert("RGB")
        else:
            image = image.convert("RGB")
        if image.width > max_width:
            height = round(image.height * max_width / image.width)
            image = image.resize((max_width, height), Image.Resampling.LANCZOS)
        destination.parent.mkdir(parents=True, exist_ok=True)
        image.save(destination, "WEBP", quality=82, method=6, exif=b"", xmp=b"")
        width, height = image.size
    assert_no_location_metadata(destination)
    return MediaRecord("", destination.as_posix(), "", width, height, "", "", "")

def publish_media(manifest: Path, source_root: Path, output: Path, public_release: bool = True) -> list[MediaRecord]:
    if output.exists():
        for old in output.iterdir():
            if old.is_file() and re.fullmatch(r"[0-9a-f]{16}(?:-640)?\.webp", old.name):
                old.unlink()
    with manifest.open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    required = {"source_key", "species_name", "creator", "rights_holder", "scope", "evidence", "attribution", "watermark", "alt_text", "review_state"}
    if not rows or required - set(rows[0]):
        raise ValueError(f"Media manifest missing fields: {sorted(required - set(rows[0] if rows else []))}")
    records = []
    for row in rows:
        allowed = row["review_state"] == "approved" if public_release else row["review_state"] in {"approved", "local_preview"}
        if not allowed:
            continue
        source = source_root / row["source_key"]
        if not source.is_file():
            raise ValueError(f"Approved media source missing: {row['source_key']}")
        stem = hashlib.sha256(row["source_key"].encode("utf-8")).hexdigest()[:16]
        detail = output / f"{stem}.webp"
        thumb = output / f"{stem}-640.webp"
        sized = sanitize_image(source, detail)
        sanitize_image(source, thumb, max_width=640)
        records.append(MediaRecord(
            row["species_name"], f"media/{detail.name}", f"media/{thumb.name}", sized.width, sized.height,
            row["alt_text"], row["attribution"], row["review_state"],
        ))
    return records
