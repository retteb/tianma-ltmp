from __future__ import annotations
import argparse
import json
from pathlib import Path
import pandas as pd
from jsonschema import validate
from .models import load_plots, aliases_by_source
from .inventory import build_inventory
from .environment import read_air_csv, read_soil_csv, environment_chunks
from .growth import normalize_growth, growth_chunks
from .species import read_species_documents
from .report import extract_report_findings
from .media import publish_media

PROJECT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = PROJECT.parent
PROFILES = {
    "TTZ-1": ("台湾松", "常绿针叶林"),
    "TTZ-2": ("台湾松", "常绿针叶林"),
    "TTZ-3": ("台湾松、锐齿槲栎、茅栗", "落叶阔叶与常绿针叶混交林"),
    "TTZ-4": ("枹栎、锐齿槲栎", "落叶阔叶林"),
    "TTZ-5": ("台湾松、枹栎", "落叶阔叶与常绿针叶混交林"),
    "TTZ-6": ("小叶青冈、茅栗、香槐", "常绿落叶阔叶混交林"),
    "TTZ-7": ("茅栗、化香树、小叶青冈", "常绿落叶阔叶混交林"),
    "TTZ-8": ("小叶青冈、化香树、台湾松、茅栗", "常绿落叶阔叶混交林"),
    "TTZ-9": ("枫杨、枫香树", "次生性落叶阔叶林"),
    "TTZ-10": ("枫香树、黄檀", "次生性落叶阔叶林"),
}

def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")

def community(source: Path) -> list[dict]:
    frame = pd.read_excel(source / "海拔梯度样地基础信息/plantComm_composition.xlsx")
    results = []
    for plot, group in frame.groupby("site"):
        woody = group[group["layer"] == "Woody"].sort_values("IV", ascending=False)
        results.append({
            "plot_id": plot, "richness": int(group["sp"].nunique()),
            "woody_individuals": int(woody["abund"].sum()),
            "dominant_species": woody.head(3)["sp"].tolist(),
            "layers": sorted(group["layer"].unique().tolist()), "source": "plantComm_composition.xlsx",
        })
    return results

def publish(source: Path, local_preview: bool) -> dict:
    output = PROJECT / "public/data"
    artifacts = PROJECT / "artifacts"
    output.mkdir(parents=True, exist_ok=True)
    artifacts.mkdir(parents=True, exist_ok=True)
    plots = load_plots(PROJECT / "config/plot_aliases.csv")
    lookup = aliases_by_source(plots)
    air = read_air_csv(source / "树木生长环监测数据/Air_climate_hourly_data_2023-2025.csv", lookup)
    soil = read_soil_csv(source / "树木生长环监测数据/soil_climate_hourly_data_ 2023-2025.csv", lookup)
    environment = pd.concat([air, soil], ignore_index=True)
    env_paths = environment_chunks(environment, output)
    growth = normalize_growth(pd.read_csv(source / "树木生长环监测数据/biweek-tree-dbh-2023-2025.csv"), lookup)
    growth_paths = growth_chunks(growth, output)
    catalog = read_species_documents(source / "红外相机物种名录(202406-202606)")
    media = publish_media(PROJECT / "config/media-rights.csv", source / "红外相机物种照片(202406-202606)", PROJECT / "public/media", public_release=not local_preview)
    plot_data = []
    for plot in plots:
        dominant, vegetation = PROFILES[plot.id]
        plot_data.append({**plot.public_dict(), "dominant_species_zh": dominant, "vegetation": vegetation})
    write_json(output / "plots.json", plot_data)
    write_json(output / "species.json", catalog.public_dict())
    write_json(output / "media.json", [record.public_dict() for record in media])
    write_json(output / "community.json", community(source))
    findings = extract_report_findings(source / "天马国家级自然保护区海拔梯度长期观测平台生物多样性与树木生长监测研究报报告-20231127.docx")
    write_json(output / "findings.json", findings)
    write_json(artifacts / "source-inventory.json", [record.as_dict() for record in build_inventory(source)])
    quality = {
        "version": "1.0.0", "daily_coverage_rule": "至少18条有效小时记录且覆盖率不低于75%", "monthly_coverage_rule": "有效日覆盖当月不少于75%",
        "elevation_differences": [{"plot_id": "TTZ-9", "standard_elevation_m": 676.74, "recorded_elevation_m": 692}, {"plot_id": "TTZ-10", "standard_elevation_m": 630.22, "recorded_elevation_m": 647}],
        "withheld": [{"plot_id": "TTZ-4", "metrics": ["soil_temperature", "surface_temperature", "near_surface_temperature", "soil_moisture"], "reason": "记录序列较多，设备与合并规则待科研审核"}],
        "growth_records": len(growth), "tree_ids": growth.tree_id.nunique(), "identified_species": catalog.identified_count,
        "media_in_this_build": len(media), "environment_files": len(env_paths), "growth_files": len(growth_paths),
    }
    write_json(artifacts / "data-quality.json", quality)
    return quality

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--local-preview", action="store_true")
    args = parser.parse_args()
    print(json.dumps(publish(args.source_root, args.local_preview), ensure_ascii=False, indent=2))
