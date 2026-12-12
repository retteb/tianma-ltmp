from __future__ import annotations

from .bryophyte_taxonomy import canonical_scientific_name
from .models import Plot

GROUPS = {
    "woody": ("木本植物", "2019年固定样地清查"),
    "bryophytes": ("苔藓植物", "固定样地海拔梯度0/1分布矩阵"),
    "birds": ("鸟类", "2024年6月—2026年6月红外相机记录"),
    "mammals": ("兽类", "2024年6月—2026年6月红外相机记录"),
}


def species_id(group: str, name: str) -> str:
    return f"{group}:{canonical_scientific_name(name)}"


def _empty_groups() -> dict:
    return {
        group: {"label": label, "period": period, "species": []}
        for group, (label, period) in GROUPS.items()
    }


def _require_plot(plot_by_id: dict[str, Plot], plot_id: str) -> Plot:
    try:
        return plot_by_id[plot_id]
    except KeyError as error:
        raise ValueError(f"Unknown plot: {plot_id}") from error


def _record(plot: Plot) -> dict:
    return {"plot_id": plot.id, "elevation": plot.standard_elevation_m}


def _sorted_records(records: list[dict]) -> list[dict]:
    return sorted(records, key=lambda item: item["elevation"])


def build_species_elevations(community, plots, bryophytes, taxa, plant_catalogs) -> dict:
    plot_by_id = {plot.id: plot for plot in plots}
    plot_by_rounded_elevation = {}
    for plot in plots:
        rounded_elevation = round(plot.standard_elevation_m)
        conflicting_plot = plot_by_rounded_elevation.get(rounded_elevation)
        if conflicting_plot is not None:
            raise ValueError(
                f"Rounded plot elevation conflict at {rounded_elevation} m: "
                f"{conflicting_plot.id}, {plot.id}"
            )
        plot_by_rounded_elevation[rounded_elevation] = plot

    elevations = bryophytes.get("elevations", [])
    bryophyte_species = bryophytes.get("species", [])
    for observed in bryophyte_species:
        presence_length = len(observed.get("presence", []))
        if presence_length != len(elevations):
            raise ValueError(
                f"Bryophyte presence length {presence_length} does not match "
                f"elevations length {len(elevations)} for {observed['latin_name']}"
            )

    groups = _empty_groups()
    woody_catalog = {
        canonical_scientific_name(item["latin_name"]): item
        for item in plant_catalogs.get("woody", [])
    }

    woody = {}
    for stand in community:
        plot = _require_plot(plot_by_id, stand["plot_id"])
        for observed in stand["species"]:
            latin_name = observed["name"]
            canonical = canonical_scientific_name(latin_name)
            item = woody.get(canonical)
            if item is None:
                catalog = woody_catalog.get(canonical, {})
                item = {
                    "id": species_id("woody", latin_name),
                    "name": catalog.get("name") or canonical,
                    "latin_name": latin_name,
                    "records": [],
                }
                woody[canonical] = item
            item["records"].append(_record(plot))
    groups["woody"]["species"] = [
        {**item, "records": _sorted_records(item["records"])}
        for item in woody.values()
        if item["records"]
    ]

    for observed in bryophyte_species:
        latin_name = observed["latin_name"]
        records = [
            _record(_require_plot(plot_by_id, elevations[position]["plot_id"]))
            for position, present in enumerate(observed.get("presence", []))
            if present == 1
        ]
        if records:
            groups["bryophytes"]["species"].append({
                "id": species_id("bryophytes", latin_name),
                "name": observed["name"],
                "latin_name": latin_name,
                "records": _sorted_records(records),
            })

    for taxon in taxa:
        if not taxon.get("identified"):
            continue
        if taxon.get("group") == "兽类":
            group = "mammals"
        elif taxon.get("group") in {"鸟类", "地栖鸟类"}:
            group = "birds"
        else:
            continue
        records = []
        for elevation in taxon.get("recorded_elevations_m", []):
            plot = plot_by_rounded_elevation.get(elevation)
            if plot is None:
                raise ValueError(
                    f"Unmatched recorded elevation for {taxon['name']} "
                    f"({group}:{taxon['id']}): {elevation} m"
                )
            records.append(_record(plot))
        if records:
            groups[group]["species"].append({
                "id": f"{group}:{taxon['id']}",
                "name": taxon["name"],
                "latin_name": taxon["latin_name"],
                "records": _sorted_records(records),
            })

    for group in groups.values():
        species_ids = set()
        for item in group["species"]:
            if item["id"] in species_ids:
                raise ValueError(f"Duplicate species id: {item['id']}")
            species_ids.add(item["id"])
            plot_ids = [record["plot_id"] for record in item["records"]]
            if len(plot_ids) != len(set(plot_ids)):
                raise ValueError(f"Duplicate record: {item['id']}")

    return {"groups": groups}
