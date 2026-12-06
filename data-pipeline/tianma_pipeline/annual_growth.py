from __future__ import annotations

import pandas as pd


def annual_species_growth(frame: pd.DataFrame) -> list[dict]:
    rates = frame.copy()
    rates["year"] = pd.to_datetime(rates["date"]).dt.year
    tree_rates = []
    keys = ["plot_id", "standard_elevation_m", "year", "tree_key", "species"]
    for (plot_id, elevation, year, tree_key, species), group in rates.groupby(keys, sort=False):
        group = group.sort_values("date")
        if len(group) < 2:
            continue
        first = group.iloc[0]
        last = group.iloc[-1]
        elapsed_days = (pd.to_datetime(last["date"]) - pd.to_datetime(first["date"])).days
        if elapsed_days <= 0:
            continue
        tree_rates.append({
            "plot_id": plot_id,
            "year": int(year),
            "species": species,
            "tree_key": tree_key,
            "rate": float(last["dbh_cm"] - first["dbh_cm"]) * 365.25 / elapsed_days,
        })
    summaries = []
    for (plot_id, year, species), group in pd.DataFrame(tree_rates).groupby(["plot_id", "year", "species"]):
        values = sorted(group["rate"].tolist())
        middle = len(values) // 2
        lower = values[:middle]
        upper = values[middle + 1 if len(values) % 2 else middle:]
        summaries.append({
            "plot_id": plot_id,
            "year": int(year),
            "species": species,
            "min": round(values[0], 2),
            "q1": round(_median(lower) if lower else _median(values), 2),
            "median": round(_median(values), 2),
            "q3": round(_median(upper) if upper else _median(values), 2),
            "max": round(values[-1], 2),
            "tree_count": len(values),
        })
    return sorted(summaries, key=lambda item: (item["plot_id"], item["year"], item["species"]))


def _median(values: list[float]) -> float:
    if not values:
        raise ValueError("Cannot calculate median of empty values")
    middle = len(values) // 2
    if len(values) % 2:
        return values[middle]
    return (values[middle - 1] + values[middle]) / 2
