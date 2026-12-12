from __future__ import annotations

import json
import re

import pandas as pd

from .bryophyte_taxonomy import canonical_scientific_name
from .models import Plot

TAXONOMY_FIELDS = [
    "family", "family_latin", "genus", "genus_latin", "taxonomy_source",
    "taxonomy_source_url", "taxonomy_secondary_source_url", "taxonomy_match_status", "taxonomy_query_date",
]


def _lookup(records: list[dict]) -> dict[str, dict]:
    result = {}
    for fields in [["latin_name", "original_latin_name"], ["accepted_latin_name"]]:
        for record in records:
            for field in fields:
                if record.get(field):
                    result.setdefault(canonical_scientific_name(record[field]), record)
    return result


def gbif_name_aliases(source_path, report_catalog: list[dict]) -> dict[str, str]:
    matches = json.loads(source_path.read_text(encoding="utf-8"))
    report_lookup = _lookup(report_catalog)
    aliases = {}
    for item in matches:
        candidates = {
            candidate["canonical"]
            for candidate in item.get("matched_report_candidates", [])
            if candidate.get("canonical") in report_lookup
        }
        if len(candidates) == 1:
            aliases[item["xlsx_name"]] = next(iter(candidates))
    return aliases


def build_bryophyte_dataset(
    frame: pd.DataFrame,
    plots: list[Plot],
    report_catalog: list[dict],
    taxonomy_records: list[dict],
    name_aliases: dict[str, str] | None = None,
) -> dict:
    aliases = name_aliases or {}
    report_lookup = _lookup(report_catalog)
    taxonomy_lookup = _lookup(taxonomy_records)
    elevation_columns = list(frame.columns[1:])
    mapped = []
    used_plots = set()
    for column in elevation_columns:
        match = re.search(r"\d+(?:\.\d+)?", str(column))
        if not match:
            raise ValueError(f"Missing elevation in column: {column}")
        recorded = float(match.group(0))
        recorded_value = int(recorded) if recorded.is_integer() else recorded
        plot = min(plots, key=lambda item: abs(item.standard_elevation_m - recorded))
        if plot.id in used_plots:
            raise ValueError(f"Multiple bryophyte columns map to {plot.id}")
        used_plots.add(plot.id)
        mapped.append((column, plot, recorded_value))
    mapped.sort(key=lambda item: item[1].standard_elevation_m)

    catalog = []
    distribution = []
    for values in frame.to_dict("records"):
        latin_name = str(values["Species name"]).strip()
        canonical = canonical_scientific_name(latin_name)
        report = report_lookup.get(aliases.get(canonical, canonical))
        taxonomy = taxonomy_lookup.get(canonical) or taxonomy_lookup.get(aliases.get(canonical, canonical)) or report
        item = {
            "name": (report or {}).get("name") or (taxonomy or {}).get("chinese_name") or canonical,
            "latin_name": latin_name,
            "original_latin_name": (report or {}).get("latin_name") or latin_name,
            "accepted_latin_name": canonical,
        }
        for field in TAXONOMY_FIELDS:
            item[field] = (taxonomy or {}).get(field, "")
        item["taxonomy_match_status"] = (taxonomy or {}).get("taxonomy_match_status", "unmatched")
        catalog.append(item)
        distribution.append({"name": item["name"], "latin_name": latin_name, "presence": []})

    elevations = []
    for column, plot, recorded in mapped:
        presence = []
        for index, value in enumerate(frame[column].tolist()):
            if value not in {0, 1}:
                raise ValueError(f"Bryophyte presence must be 0 or 1 in {column}: {value}")
            distribution[index]["presence"].append(int(value))
            presence.append(int(value))
        elevations.append({
            "plot_id": plot.id,
            "elevation": round(plot.standard_elevation_m, 2),
            "recorded_elevation_m": recorded,
            "richness": sum(presence),
        })
    return {
        "catalog": catalog,
        "gradient": {"elevations": elevations, "species": distribution},
    }


def _append_source(existing: str, source: str) -> str:
    return "；".join(dict.fromkeys([*(existing.split("；") if existing else []), source]))


def reconcile_bryophyte_taxonomy(catalog: list[dict], gbif_source_path, iplant_source_path) -> list[dict]:
    gbif_matches = json.loads(gbif_source_path.read_text(encoding="utf-8"))
    iplant_records = json.loads(iplant_source_path.read_text(encoding="utf-8"))
    current_by_name = {
        item["xlsx_name"]: item.get("match", {})
        for item in gbif_matches
        if item.get("match", {}).get("status") == "ACCEPTED" and item.get("match", {}).get("rank") == "SPECIES"
    }
    genus_by_name = {item["genus_latin"]: item for item in iplant_records}
    reconciled = []
    for record in catalog:
        item = record.copy()
        canonical = item.get("accepted_latin_name") or canonical_scientific_name(item["latin_name"])
        current = current_by_name.get(canonical, {})
        genus = current.get("genus") or canonical.split()[0]
        genus_source = genus_by_name.get(genus, {})
        changed = False
        if genus != item.get("genus_latin"):
            item["genus_latin"] = genus
            chinese_genus = genus_source.get("chinese_name", "")
            item["genus"] = chinese_genus if chinese_genus and chinese_genus != genus else ""
            changed = True
        elif not item.get("genus"):
            chinese_genus = genus_source.get("chinese_name", "")
            if chinese_genus and chinese_genus != genus:
                item["genus"] = chinese_genus
        family = current.get("family")
        classification = genus_source.get("classification", {})
        if family and family != item.get("family_latin"):
            item["family_latin"] = family
            item["family"] = classification.get("famctxt", "") if classification.get("faml") == family else ""
            changed = True
        elif not item.get("family") and classification.get("faml") == item.get("family_latin"):
            item["family"] = classification.get("famctxt", "")
        if changed:
            if current.get("usageKey"):
                item["taxonomy_source"] = _append_source(item.get("taxonomy_source", ""), "GBIF")
                item["taxonomy_source_url"] = f"https://www.gbif.org/species/{current['usageKey']}"
            if genus_source.get("url") and (item.get("genus") or item.get("family")):
                item["taxonomy_secondary_source_url"] = genus_source["url"]
        if any(not item.get(field) for field in ["family", "family_latin", "genus", "genus_latin"]):
            if item.get("taxonomy_match_status") != "unmatched":
                item["taxonomy_match_status"] = "partial"
        elif changed:
            item["taxonomy_match_status"] = "updated-name+crosscheck"
        reconciled.append(item)
    return reconciled
