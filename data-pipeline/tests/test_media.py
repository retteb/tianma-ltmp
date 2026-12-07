import csv
import hashlib
from pathlib import Path
from PIL import Image
import piexif
import pytest
from tianma_pipeline.media import sanitize_image, assert_no_location_metadata, publish_media

def gps_jpeg(path):
    image = Image.new("RGB", (1800, 1200), (30, 90, 50))
    exif = {"GPS": {piexif.GPSIFD.GPSLatitude: ((31, 1), (6, 1), (0, 1)), piexif.GPSIFD.GPSLatitudeRef: b"N"}}
    image.save(path, exif=piexif.dump(exif))

def test_sanitize_removes_gps_without_changing_original(tmp_path):
    source = tmp_path / "source.jpg"
    target = tmp_path / "public.webp"
    gps_jpeg(source)
    before = hashlib.sha256(source.read_bytes()).hexdigest()
    record = sanitize_image(source, target, max_width=900)
    assert hashlib.sha256(source.read_bytes()).hexdigest() == before
    assert record.width == 900
    assert_no_location_metadata(target)
    with Image.open(target) as image:
        assert image.format == "WEBP"
        assert not image.getexif()


def test_sanitize_composites_transparent_pixels_on_white(tmp_path):
    source = tmp_path / "transparent.png"
    target = tmp_path / "public.webp"
    image = Image.new("RGBA", (2, 1))
    image.putdata([(0, 0, 0, 0), (20, 30, 40, 255)])
    image.save(source)
    sanitize_image(source, target)
    with Image.open(target) as published:
        background = published.getpixel((0, 0))
        foreground = published.getpixel((1, 0))
        assert all(channel >= 240 for channel in background)
        assert all(channel <= 60 for channel in foreground)

def test_residual_gps_blocks_publication(tmp_path):
    source = tmp_path / "unsafe.jpg"
    gps_jpeg(source)
    with pytest.raises(ValueError, match="GPS"):
        assert_no_location_metadata(source)

def test_public_release_excludes_unapproved_media(tmp_path):
    source = tmp_path / "animal.jpg"
    Image.new("RGB", (100, 80), "green").save(source)
    manifest = tmp_path / "rights.csv"
    with manifest.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["source_key", "species_name", "creator", "rights_holder", "scope", "evidence", "attribution", "watermark", "alt_text", "review_state"])
        writer.writeheader()
        for state in ["local_preview", "approved"]:
            writer.writerow({"source_key": "animal.jpg", "species_name": "安徽麝", "creator": "项目资料", "rights_holder": "项目方", "scope": "网站展示", "evidence": state, "attribution": "项目资料", "watermark": "否", "alt_text": "红外相机记录的安徽麝", "review_state": state})
    local = publish_media(manifest, source_root=tmp_path, output=tmp_path / "local", public_release=False)
    public = publish_media(manifest, source_root=tmp_path, output=tmp_path / "public", public_release=True)
    assert len(local) == 2
    assert len(public) == 1


def test_public_release_removes_stale_local_only_outputs(tmp_path):
    source=tmp_path/"animal.jpg"
    Image.new("RGB",(100,80),"green").save(source)
    manifest=tmp_path/"rights.csv"
    manifest.write_text("source_key,species_name,creator,rights_holder,scope,evidence,attribution,watermark,alt_text,review_state\nanimal.jpg,安徽麝,项目资料,项目方,网站展示,待审,项目资料,否,安徽麝,local_preview\n",encoding="utf-8")
    output=tmp_path/"media"
    publish_media(manifest,tmp_path,output,public_release=False)
    assert list(output.glob("*.webp"))
    publish_media(manifest,tmp_path,output,public_release=True)
    assert list(output.glob("*.webp")) == []
