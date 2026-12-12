from __future__ import annotations
import argparse
import json
from pathlib import Path
import pandas as pd
from docx import Document
from docx.oxml.ns import qn
from jsonschema import validate
from .models import load_plots, aliases_by_source
from .inventory import build_inventory
from .environment import read_air_csv, read_soil_csv, environment_chunks
from .growth import normalize_growth
from .annual_growth import annual_species_growth
from .species import align_recorded_elevations_to_plots, read_species_documents
from .animal_taxonomy import enrich_animal_taxonomy, load_taxonomy_records
from .bryophyte_taxonomy import enrich_bryophyte_taxonomy
from .bryophyte_gradient import build_bryophyte_dataset, gbif_name_aliases, reconcile_bryophyte_taxonomy
from .report_appendices import build_appendix_output, extract_appendices
from .report import extract_report_findings
from .species_elevations import build_species_elevations
from .media import publish_media
from .field_media import publish_field_media
from .gradient import publish_map_image, project_plot_locations, environment_gradient, soil_gradient, animal_gradient, woody_diversity_from_rows, summarize_growth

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


def validate_species_elevations(data: dict, schema: dict) -> None:
    validate(data, schema)
    expected_counts = {"woody": 110, "bryophytes": 171, "birds": 23, "mammals": 13}
    for group, expected in expected_counts.items():
        actual = len(data["groups"][group]["species"])
        if actual != expected:
            raise ValueError(
                f"Species elevation count mismatch for {group}: expected {expected}, got {actual}"
            )


def community(source: Path) -> list[dict]:
    frame = pd.read_excel(source / "海拔梯度样地基础信息/plantComm_composition.xlsx")
    results = []
    for plot, group in frame.groupby("site"):
        woody = group[group["layer"] == "Woody"].sort_values("IV", ascending=False)
        results.append({
            "plot_id": plot, "richness": int(woody["sp"].nunique()),
            "woody_individuals": int(woody["abund"].sum()),
            "dominant_species": woody.head(3)["sp"].tolist(),
            "layers": sorted(group["layer"].unique().tolist()), "source": "plantComm_composition.xlsx", "census_year": 2019,
            "species": [{"name": row.sp, "individuals": int(row.abund), "basal_area_m2": round(float(row.BA), 6)} for row in woody.itertuples(index=False)],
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
    write_json(output / "growth-annual.json", annual_species_growth(growth))
    catalog = align_recorded_elevations_to_plots(read_species_documents(source / "红外相机物种名录(202406-202606)"), plots)
    taxonomy_records = load_taxonomy_records(
        PROJECT / "sources/animal-taxonomy-sp2000.json",
        PROJECT / "config/animal-taxonomy-overrides.csv",
    )
    catalog = enrich_animal_taxonomy(catalog, taxonomy_records)
    media = publish_media(PROJECT / "config/media-rights.csv", source / "红外相机物种照片(202406-202606)", PROJECT / "public/media", public_release=not local_preview)
    publish_field_media(source / "picture", PROJECT / "public/media")
    plot_data = []
    for plot in plots:
        dominant, vegetation = PROFILES[plot.id]
        plot_data.append({**plot.public_dict(), "dominant_species_zh": dominant, "vegetation": vegetation})
    write_json(output / "plots.json", plot_data)
    write_json(output / "species.json", catalog.public_dict())
    write_json(output / "media.json", [record.public_dict() for record in media])
    community_data = community(source)
    write_json(output / "community.json", community_data)
    report_path = source / "天马国家级自然保护区海拔梯度长期观测平台生物多样性与树木生长监测研究报报告-20231127.docx"
    report_document = Document(report_path)
    appendix_output = build_appendix_output(extract_appendices(report_document))
    bryophyte_records = load_taxonomy_records(
        PROJECT / "sources/bryophyte-taxonomy-sp2000.json",
        PROJECT / "config/bryophyte-taxonomy-overrides.csv",
    )
    appendix_output["catalogs"]["bryophytes"] = enrich_bryophyte_taxonomy(
        appendix_output["catalogs"]["bryophytes"], bryophyte_records,
    )
    bryophyte_records += json.loads((PROJECT / "sources/bryophyte-xlsx-taxonomy-sp2000.json").read_text(encoding="utf-8"))
    bryophyte_aliases = gbif_name_aliases(
        PROJECT / "sources/bryophyte-xlsx-gbif-matches.json",
        appendix_output["catalogs"]["bryophytes"],
    )
    manual_aliases = pd.read_csv(PROJECT / "config/bryophyte-name-aliases.csv")
    bryophyte_aliases.update(dict(zip(manual_aliases["xlsx_name"], manual_aliases["report_latin_name"])))
    bryophyte_dataset = build_bryophyte_dataset(
        pd.read_excel(source / "海拔梯度样地基础信息/bryophytes.xlsx", sheet_name="Mt. Dabie"),
        plots,
        appendix_output["catalogs"]["bryophytes"],
        bryophyte_records,
        bryophyte_aliases,
    )
    appendix_output["catalogs"]["bryophytes"] = bryophyte_dataset["catalog"]
    appendix_output["catalogs"]["bryophytes"] = reconcile_bryophyte_taxonomy(
        appendix_output["catalogs"]["bryophytes"],
        PROJECT / "sources/bryophyte-xlsx-gbif-matches.json",
        PROJECT / "sources/bryophyte-xlsx-iplant-genera.json",
    )
    write_json(output / "plant-catalogs.json", appendix_output["catalogs"])
    write_json(output / "functional-traits.json", appendix_output["functional_traits"])
    extraction_report = {
        **appendix_output["report"],
        "animal_taxonomy_review": [
            {"id": taxon.id, "name": taxon.name, "status": taxon.taxonomy_match_status}
            for taxon in catalog.taxa
            if taxon.taxonomy_match_status not in {"exact", "exact+genus-crosscheck"}
        ],
        "bryophyte_taxonomy_review": [
            {"name": record["name"], "latin_name": record["latin_name"], "status": record["taxonomy_match_status"]}
            for record in appendix_output["catalogs"]["bryophytes"]
            if record["taxonomy_match_status"] in {"partial", "unmatched"}
        ],
    }
    write_json(artifacts / "appendix-extraction-report.json", extraction_report)
    woody_rows = [[cell.text.strip() for cell in row.cells] for row in report_document.tables[1].rows]
    map_blip = report_document.paragraphs[46]._p.xpath(".//a:blip")[0]
    map_part = report_document.part.related_parts[map_blip.get(qn("r:embed"))]
    publish_map_image(map_part.blob, PROJECT / "public/media/plot-distribution.webp")
    method_paragraph_images = [
        ("method-soil-survey", 147, 0),
        ("method-lidar-flight", 219, 0),
        ("method-growth-band", 250, 0),
    ]
    for filename, paragraph_index, image_index in method_paragraph_images:
        blip = report_document.paragraphs[paragraph_index]._p.xpath(".//a:blip")[image_index]
        part = report_document.part.related_parts[blip.get(qn("r:embed"))]
        publish_map_image(part.blob, PROJECT / f"public/media/{filename}.webp")
    for filename, column in [("method-air-monitor", 0), ("method-soil-monitor", 1)]:
        blip = report_document.tables[3].cell(0, column)._tc.xpath(".//a:blip")[0]
        part = report_document.part.related_parts[blip.get(qn("r:embed"))]
        publish_map_image(part.blob, PROJECT / f"public/media/{filename}.webp")
    stand_frame = pd.read_excel(source / "海拔梯度样地基础信息/Stand_info.xlsx", sheet_name="Sheet1")
    environment_frame = pd.read_excel(source / "海拔梯度样地基础信息/ENV_info.xlsx", sheet_name="数据汇总")
    gradient_data = {
        "vegetation": [{"plot_id": item["id"], "elevation": item["standard_elevation_m"], "vegetation": item["vegetation"], "dominant_species": item["dominant_species_zh"]} for item in plot_data],
        "map_points": project_plot_locations(stand_frame),
        "woody_diversity": woody_diversity_from_rows(woody_rows),
        "animals": animal_gradient(catalog.public_dict()["taxa"]),
        "environment": environment_gradient(environment_frame),
        "soil": soil_gradient(environment_frame),
        "bryophytes": bryophyte_dataset["gradient"],
        "growth": summarize_growth(growth),
        "sources": {"vegetation": "2019年固定样地档案及2023年研究报告", "woody": "2023年研究报告表2", "animals": "按资料目录标注：2024年6月—2026年6月；地面活动鸟类按地面红外相机拍摄记录统计", "environment": "ENV_info.xlsx与2023年研究报告附录5（报告汇总期）", "soil": "ENV_info.xlsx与2023年研究报告土壤理化指标汇总", "bryophytes": "bryophytes.xlsx物种名及10个海拔梯度的0/1分布矩阵", "growth": "2023—2025年双周胸径实测记录；速率纳入所有至少两次测量个体；物候仅对年增量>0.05cm的个体采用Richards Logistic拟合并提取5%和95%日期"}
    }
    write_json(output / "gradient.json", gradient_data)
    elevation_data = build_species_elevations(
        community_data, plots, gradient_data["bryophytes"],
        catalog.public_dict()["taxa"], appendix_output["catalogs"],
    )
    elevation_schema = json.loads(
        (PROJECT / "schemas/species-elevations.schema.json").read_text(encoding="utf-8")
    )
    validate_species_elevations(elevation_data, elevation_schema)
    write_json(output / "species-elevations.json", elevation_data)
    findings = extract_report_findings(report_path)
    write_json(output / "findings.json", findings)
    write_json(artifacts / "source-inventory.json", [record.as_dict() for record in build_inventory(source)])
    quality = {
        "version": "1.0.0", "daily_coverage_rule": "至少18条有效小时记录且覆盖率不低于75%", "weekly_coverage_rule": "各ISO周至少6个有效日",
        "elevation_differences": [{"plot_id": "TTZ-9", "standard_elevation_m": 676.74, "recorded_elevation_m": 692}, {"plot_id": "TTZ-10", "standard_elevation_m": 630.22, "recorded_elevation_m": 647}],
        "withheld": [{"plot_id": "TTZ-4", "metrics": ["soil_temperature", "surface_temperature", "near_surface_temperature", "soil_moisture"], "reason": "记录序列较多，设备与合并规则待科研审核"}],
        "growth_records": len(growth), "tree_ids": growth.tree_key.nunique(), "identified_species": catalog.identified_count,
        "media_in_this_build": len(media), "environment_files": len(env_paths),
    }
    write_json(artifacts / "data-quality.json", quality)
    return quality

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--local-preview", action="store_true")
    args = parser.parse_args()
    print(json.dumps(publish(args.source_root, args.local_preview), ensure_ascii=False, indent=2))
