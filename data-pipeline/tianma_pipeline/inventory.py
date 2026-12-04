from __future__ import annotations
import hashlib
from dataclasses import asdict, dataclass
from pathlib import Path

@dataclass(frozen=True)
class SourceRecord:
    path: str
    bytes: int
    sha256: str
    def as_dict(self) -> dict:
        return asdict(self)

def hash_source(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()

def build_inventory(root: Path) -> list[SourceRecord]:
    records = []
    for path in sorted(item for item in root.rglob("*") if item.is_file()):
        if any(part in {"website", "docs", ".git"} for part in path.relative_to(root).parts):
            continue
        records.append(SourceRecord(path.relative_to(root).as_posix(), path.stat().st_size, hash_source(path)))
    return records
