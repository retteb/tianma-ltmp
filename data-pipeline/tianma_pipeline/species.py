from __future__ import annotations
import re
from dataclasses import dataclass
from pathlib import Path
from docx import Document
from .models import Plot

MAMMAL_ORDERS = {"劳亚食虫目", "啮齿目", "兔形目", "食肉目", "鲸偶蹄目"}
@dataclass
class Taxon:
    id: str
    name: str
    latin_name: str
    order: str
    family: str
    group: str
    fauna: str
    red_list_status: str
    national_grade: str
    endemic: bool
    identified: bool
    recorded_elevations_m: list[int]
    family_latin: str = ""
    genus: str = ""
    genus_latin: str = ""
    accepted_latin_name: str = ""
    original_latin_name: str = ""
    taxonomy_source: str = ""
    taxonomy_source_url: str = ""
    taxonomy_secondary_source_url: str = ""
    taxonomy_match_status: str = ""
    taxonomy_query_date: str = ""
    def public_dict(self) -> dict:
        return self.__dict__.copy()
@dataclass
class SpeciesCatalog:
    taxa: list[Taxon]
    @property
    def identified_count(self) -> int:
        return sum(taxon.identified for taxon in self.taxa)
    @property
    def total_count(self) -> int:
        return len(self.taxa)
    def public_dict(self) -> dict:
        return {"identified_count": self.identified_count, "total_count": self.total_count, "source_version": "2021", "taxa": [taxon.public_dict() for taxon in self.taxa]}

def _rows(path: Path) -> list[dict[str, str]]:
    doc = Document(path)
    if not doc.tables:
        raise ValueError(f"No species table in {path.name}")
    headers = [cell.text.strip() for cell in doc.tables[0].rows[0].cells]
    return [dict(zip(headers, [cell.text.strip() for cell in row.cells])) for row in doc.tables[0].rows[1:]]

def read_species_documents(directory: Path) -> SpeciesCatalog:
    complete = directory / "完整物种名录.docx"
    if not complete.exists():
        raise ValueError("完整物种名录.docx is required")
    taxa = []
    for index, row in enumerate(_rows(complete), start=1):
        taxa.append(Taxon(
            id=f"sp-{index:03d}", name=row["种"], latin_name=row["拉丁名"], order=row["目"], family=row["科"],
            group="兽类" if row["目"] in MAMMAL_ORDERS else "鸟类", fauna=row["动物区系"],
            red_list_status=row["中国红色名录"], national_grade=row["国家保护等级"],
            endemic=row["中国特有种"] == "是", identified=bool(row["拉丁名"]), recorded_elevations_m=[],
        ))
    by_name = {taxon.name: taxon for taxon in taxa}
    for path in sorted(directory.glob("ttz-S*-物种名录.docx")):
        match = re.search(r"ttz-S(\d+)", path.name)
        if not match:
            continue
        elevation = int(match.group(1))
        for row in _rows(path):
            if row["种"] in by_name and elevation not in by_name[row["种"]].recorded_elevations_m:
                by_name[row["种"]].recorded_elevations_m.append(elevation)
    for taxon in taxa:
        taxon.recorded_elevations_m.sort()
    return SpeciesCatalog(taxa)

def align_recorded_elevations_to_plots(catalog: SpeciesCatalog, plots: list[Plot]) -> SpeciesCatalog:
    plot_elevations = sorted({round(plot.standard_elevation_m) for plot in plots})
    for taxon in catalog.taxa:
        taxon.recorded_elevations_m = sorted({
            min(plot_elevations, key=lambda plot_elevation: abs(plot_elevation - elevation))
            for elevation in taxon.recorded_elevations_m
        })
    return catalog
