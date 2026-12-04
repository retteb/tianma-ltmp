from __future__ import annotations
import csv
from dataclasses import dataclass
from pathlib import Path

@dataclass(frozen=True)
class Plot:
    id: str
    standard_elevation_m: float
    growth_alias: str
    recorded_elevations_m: tuple[float, ...]
    area_m2: int = 400
    census_year: int = 2019

    def public_dict(self) -> dict:
        return {
            "id": self.id,
            "standard_elevation_m": self.standard_elevation_m,
            "area_m2": self.area_m2,
            "census_year": self.census_year,
            "recorded_elevations_m": list(self.recorded_elevations_m),
        }

def load_plots(path: Path) -> list[Plot]:
    with path.open(encoding="utf-8-sig", newline="") as handle:
        plots = [Plot(
            id=row["id"].strip(),
            standard_elevation_m=float(row["standard_elevation_m"]),
            growth_alias=row["growth_alias"].strip(),
            recorded_elevations_m=tuple(float(v) for v in row["recorded_elevations_m"].split("|")),
        ) for row in csv.DictReader(handle)]
    ids = [plot.id for plot in plots]
    elevations = [plot.standard_elevation_m for plot in plots]
    aliases = [plot.growth_alias for plot in plots]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate plot id")
    if len(set(elevations)) != len(elevations):
        raise ValueError("Duplicate standard elevation")
    if len(set(aliases)) != len(aliases):
        raise ValueError("Duplicate growth alias")
    return plots

def aliases_by_source(plots: list[Plot]) -> dict[str, Plot]:
    return {alias: plot for plot in plots for alias in (plot.id, plot.growth_alias)}
