from __future__ import annotations

from datetime import datetime, timedelta
from io import BytesIO

import numpy as np
import pandas as pd
from PIL import Image
from scipy.optimize import least_squares


def project_plot_locations(frame: pd.DataFrame) -> list[dict]:
    required = {"site", "long", "lat", "elev"}
    if required - set(frame.columns):
        raise ValueError(f"Missing plot location fields: {sorted(required - set(frame.columns))}")
    data = frame[list(required)].dropna().copy()
    if data.empty:
        raise ValueError("No plot locations")
    return [
        {
            "plot_id": row.site,
            "elevation": round(float(row.elev), 2),
            "coordinates": [round(float(row.long), 3), round(float(row.lat), 3)],
        }
        for row in data.itertuples(index=False)
    ]


def publish_map_image(image_bytes: bytes, output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(BytesIO(image_bytes)) as source:
        source.convert("RGB").save(output, format="WEBP", quality=88, method=6)


def environment_gradient(frame: pd.DataFrame) -> list[dict]:
    columns = ["海拔", "hobo_air_Temperaure_mean_yearly", "hobo_air_Moisure_mean_yearly"]
    data = frame[columns].dropna().sort_values("海拔")
    return [
        {
            "elevation": float(row[0]),
            "air_temperature": round(float(row[1]), 2),
            "relative_humidity": round(float(row[2]), 2),
        }
        for row in data.itertuples(index=False, name=None)
    ]


def soil_gradient(frame: pd.DataFrame) -> list[dict]:
    columns = ["海拔", "pH_mean", "TN_mean", "TP_mean", "OC_mean", "TK_mean", "NH4_N_mean", "NO3_N_mean"]
    data = frame[columns].dropna().sort_values("海拔")
    results = []
    for row in data.itertuples(index=False, name=None):
        results.append({
            "elevation": round(float(row[0]), 2),
            "ph": float(row[1]),
            "total_nitrogen": float(row[2]),
            "total_phosphorus": float(row[3]),
            "organic_carbon": float(row[4]),
            "total_potassium": float(row[5]),
            "ammonium_nitrogen": float(row[6]),
            "nitrate_nitrogen": float(row[7]),
        })
    return results


def _ground_activity_bird(taxon: dict) -> bool:
    return taxon.get("group") in {"鸟类", "地栖鸟类"}


def animal_gradient(taxa: list[dict]) -> list[dict]:
    elevations = sorted({
        int(elevation)
        for taxon in taxa
        if taxon.get("identified") and taxon.get("group") == "兽类" or _ground_activity_bird(taxon)
        for elevation in taxon.get("recorded_elevations_m", [])
    })
    results = []
    for elevation in elevations:
        selected = [taxon for taxon in taxa if taxon.get("identified") and elevation in taxon.get("recorded_elevations_m", [])]
        results.append({
            "elevation": elevation,
            "mammals": sum(taxon.get("group") == "兽类" for taxon in selected),
            "terrestrial_birds": sum(_ground_activity_bird(taxon) for taxon in selected),
        })
    return results


def woody_diversity_from_rows(rows: list[list[str]]) -> list[dict]:
    results = []
    for row in rows[1:]:
        if len(row) < 5 or not row[0].strip().isdigit():
            continue
        results.append({
            "elevation": float(row[0]),
            "richness": int(row[1]),
            "shannon": float(row[2]),
            "simpson": float(row[3]),
            "evenness": float(row[4]),
        })
    return sorted(results, key=lambda item: item["elevation"])


def richards(t: np.ndarray, A: float, K: float, B: float, M: float, v: float) -> np.ndarray:
    safe = np.clip(-B * (t - M), -100, 100)
    log_denominator = np.logaddexp(0, safe) / v
    return A + (K - A) * np.exp(-np.clip(log_denominator, -700, 700))


def fit_richards(x: np.ndarray, y: np.ndarray) -> dict | None:
    def residual(params: np.ndarray) -> np.ndarray:
        A, delta, B, M, v = params
        return richards(x, A, A + delta, B, M, v) - y

    tss = float(np.sum((y - y.mean()) ** 2))
    if tss <= 0:
        return None
    initial = np.array([float(y.min()), float(y.max() - y.min()), 0.05, 180.0, 1.0])
    try:
        fit = least_squares(residual, initial, bounds=([-np.inf, 0.0, 0.0, -np.inf, 1e-6], [np.inf, np.inf, 1.0, np.inf, np.inf]), max_nfev=1500)
        if not fit.success:
            return None
        A, delta, B, M, v = fit.x
        predicted = richards(x, A, A + delta, B, M, v)
        rss = float(np.sum((y - predicted) ** 2))
        r2 = 1 - rss / tss
        if not np.isfinite(r2) or r2 < 0 or delta <= 0:
            return None
        days = np.arange(1, 366)
        curve = richards(days, A, A + delta, B, M, v)
        start_candidates = days[curve >= A + 0.05 * delta]
        end_candidates = days[curve >= A + 0.95 * delta]
        if not len(start_candidates) or not len(end_candidates):
            return None
        start_day = int(start_candidates[0])
        end_day = int(end_candidates[0])
        if end_day <= start_day:
            return None
        return {"start_day": start_day, "end_day": end_day, "r2": r2}
    except (ValueError, FloatingPointError):
        return None


def _tree_growth(group: pd.DataFrame) -> dict | None:
    group = group.sort_values("date").copy()
    group["date"] = pd.to_datetime(group["date"])
    if len(group) < 2:
        return None
    first = group.iloc[0]
    last = group.iloc[-1]
    elapsed_days = (last["date"] - first["date"]).days
    if elapsed_days <= 0:
        return None
    total_change = float(last["dbh_cm"] - first["dbh_cm"])
    result = {
        "agr": total_change * 365.25 / elapsed_days,
        "start_day": None,
        "end_day": None,
    }
    if total_change <= 0.05:
        return result
    observed_x = group["date"].dt.dayofyear.to_numpy(dtype=float)
    observed_y = group["dbh_cm"].to_numpy(dtype=float)
    padded_x = list(observed_x)
    padded_y = list(observed_y)
    for day in range(1, int(observed_x[0]), 14):
        padded_x.append(float(day))
        padded_y.append(float(observed_y[0]))
    for day in range(int(observed_x[-1]) + 14, 366, 14):
        padded_x.append(float(day))
        padded_y.append(float(observed_y[-1]))
    order = np.argsort(padded_x)
    fitted = fit_richards(np.asarray(padded_x)[order], np.asarray(padded_y)[order])
    if fitted:
        result["start_day"] = fitted["start_day"]
        result["end_day"] = fitted["end_day"]
    return result


def summarize_growth(frame: pd.DataFrame) -> list[dict]:
    data = frame.copy()
    data["year"] = pd.to_datetime(data["date"]).dt.year
    tree_results = []
    keys = ["plot_id", "standard_elevation_m", "year", "tree_key"]
    for (plot_id, elevation, year, tree_key), group in data.groupby(keys, sort=False):
        result = _tree_growth(group)
        if result:
            tree_results.append({"plot_id": plot_id, "elevation": elevation, "year": int(year), "tree_key": tree_key, **result})
    if not tree_results:
        return []
    summaries = []
    for (plot_id, elevation, year), group in pd.DataFrame(tree_results).groupby(["plot_id", "elevation", "year"]):
        phenology = group.dropna(subset=["start_day", "end_day"])
        start_day = end_day = None
        start_date = end_date = None
        if not phenology.empty:
            start_day = int(round(phenology["start_day"].median()))
            end_day = int(round(phenology["end_day"].median()))
            start_date = (datetime(int(year), 1, 1) + timedelta(days=start_day - 1)).strftime("%Y-%m-%d")
            end_date = (datetime(int(year), 1, 1) + timedelta(days=end_day - 1)).strftime("%Y-%m-%d")
        summaries.append({
            "plot_id": plot_id,
            "elevation": round(float(elevation), 2),
            "year": int(year),
            "tree_count": int(group["tree_key"].nunique()),
            "phenology_tree_count": int(phenology["tree_key"].nunique()),
            "agr_cm_year": round(float(group["agr"].median()), 2),
            "start_day": start_day,
            "end_day": end_day,
            "start_date": start_date,
            "end_date": end_date,
        })
    return sorted(summaries, key=lambda item: (item["elevation"], item["year"]))
