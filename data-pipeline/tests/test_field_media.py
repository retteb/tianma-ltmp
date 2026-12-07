from pathlib import Path
from PIL import Image
import piexif
from tianma_pipeline.field_media import publish_field_images
from tianma_pipeline.media import assert_no_location_metadata

SOURCES = [
    "封面.png", "马氏网昆虫调查.jpg", "木质部解剖图.png",
    "1084m样地外貌.png", "1587样地外貌.jpg", "海拔样地复查-登山.jpg",
    "野外取样1.png", "野外取样2.png", "雨中上山.jpg",
]
OUTPUTS = {
    "home-cover.webp", "method-malaise-trap.webp", "method-xylem-anatomy.webp",
    "field-plot-1084.webp", "field-plot-1587.webp", "field-winter-climb.webp",
    "field-sampling-1.webp", "field-sampling-2.webp", "field-rain-climb.webp",
}

def test_field_images_publish_cover_method_and_gallery_assets_without_metadata(tmp_path):
    source = tmp_path / "picture"
    source.mkdir()
    for index, name in enumerate(SOURCES):
        image = Image.new("RGB", (320 + index, 240 + index), (20 + index, 80, 50))
        path = source / name
        if name == "海拔样地复查-登山.jpg":
            exif = {"GPS": {piexif.GPSIFD.GPSLatitude: ((31, 1), (0, 1), (0, 1)), piexif.GPSIFD.GPSLatitudeRef: b"N"}}
            image.save(path, exif=piexif.dump(exif))
        else:
            image.save(path)
    output = tmp_path / "public" / "media"
    paths = publish_field_images(source, output)
    assert {path.name for path in paths} == OUTPUTS
    assert len(paths) == 9
    for path in paths:
        assert_no_location_metadata(path)
        with Image.open(path) as image:
            assert image.format == "WEBP"
            assert not image.getexif()
