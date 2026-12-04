from pathlib import Path
from .media import assert_no_location_metadata

def verify_media(directory: Path) -> int:
    images = list(directory.glob("*.webp"))
    for path in images:
        assert_no_location_metadata(path)
    return len(images)

if __name__ == "__main__":
    print(f"Metadata verification passed: {verify_media(Path('public/media'))} images")
