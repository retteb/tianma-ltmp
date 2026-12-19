"""Summarize Tiantangzhai ground beetle occurrence from Tables S1 and S2."""
from pathlib import Path

from docx import Document


def beetle_dataset(path: Path, plots: list) -> tuple[dict, dict]:
    s1, s2 = Document(path).tables[:2]
    elevations = {}
    for row in s1.rows[1:]:
        cells = row.cells
        if cells[2].text.strip().startswith("TTZ"):
            elevations[cells[2].text.strip()[3:]] = int(cells[3].text)
    headers = s2.rows[1].cells
    columns = [i for i, c in enumerate(headers) if c.text.strip().replace(" ", "").lower() == "mt.tiantangzhai"]
    ids = [s2.rows[2].cells[i].text.strip() for i in columns]
    if len(ids) != 10 or set(ids) != {str(i) for i in range(1, 11)} or set(ids) != set(elevations):
        raise ValueError("Check Tiantangzhai columns in Tables S1 and S2")
    sites = []
    standard = {}
    for key in ids:
        matches = [p for p in plots if abs(p.standard_elevation_m - elevations[key]) <= 1]
        if len(matches) != 1:
            raise ValueError(f"Ambiguous S1 elevation for TTZ{key}")
        plot = matches[0]
        standard[plot.id] = plot.standard_elevation_m
        sites.append(dict(plot_id=plot.id, elevation=round(plot.standard_elevation_m), richness=0))
    if len({s["plot_id"] for s in sites}) != 10:
        raise ValueError("Non-unique site mapping")
    species = {}
    for row in s2.rows[3:]:
        cells = row.cells
        marks = [cells[i].text.strip() for i in columns]
        if set(marks) - {"", "√"}:
            raise ValueError("Unexpected S2 presence code")
        if "√" not in marks:
            continue
        name = " ".join(cells[0].text.split())
        if not name or name in species:
            raise ValueError("Missing or duplicated S2 species")
        records = []
        for site, mark in zip(sites, marks):
            if mark == "√":
                site["richness"] += 1
                records.append({"plot_id": site["plot_id"], "elevation": standard[site["plot_id"]]})
        species[name] = {
            "id": f"beetles:{name}", "name": name, "latin_name": name,
            "records": sorted(records, key=lambda r: r["elevation"]),
        }
    summary = {"total": len(species), "sites": sorted(sites, key=lambda s: s["elevation"])}
    group = {"label": "地表甲虫", "period": "2023年6月至10月 · 安徽大学万霞教授团队调查",
             "species": list(species.values())}
    return summary, group
