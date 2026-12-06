from __future__ import annotations
import json
import shutil
from pathlib import Path
import pandas as pd

AIR_METRICS = {"Air_Temperaure": "air_temperature", "Air_Relative_Humidity": "relative_humidity"}
SOIL_METRICS = {"soil_Temperaure": "soil_temperature", "surface_Temperaure": "surface_temperature", "air_Temperaure": "near_surface_temperature", "soil_Moisure": "soil_moisture"}

def _normalized_source(frame: pd.DataFrame, metrics: dict[str, str], plots: dict) -> pd.DataFrame:
    frame = frame.rename(columns={c: c.strip() for c in frame.columns})
    required = {"样地", "海拔", "year", "month", "day", "hour", *metrics}
    missing = required - set(frame.columns)
    if missing:
        raise ValueError(f"Missing environment fields: {sorted(missing)}")
    unknown = sorted(set(frame["样地"]) - set(plots))
    if unknown:
        raise ValueError(f"Unmapped plot IDs: {unknown}")
    timestamp = pd.to_datetime(frame[["year", "month", "day", "hour"]], errors="raise")
    pieces = []
    for source, metric in metrics.items():
        part = pd.DataFrame({
            "plot_id": frame["样地"].map(lambda value: plots[value].id),
            "timestamp": timestamp,
            "metric": metric,
            "value": pd.to_numeric(frame[source], errors="coerce"),
            "recorded_elevation_m": pd.to_numeric(frame["海拔"], errors="raise"),
            "standard_elevation_m": frame["样地"].map(lambda value: plots[value].standard_elevation_m),
        })
        pieces.append(part)
    return pd.concat(pieces, ignore_index=True)

def read_air_csv(path: Path, plots: dict) -> pd.DataFrame:
    return _normalized_source(pd.read_csv(path), AIR_METRICS, plots)

def read_soil_csv(path: Path, plots: dict) -> pd.DataFrame:
    return _normalized_source(pd.read_csv(path), SOIL_METRICS, plots)

def _elevation_flags(group: pd.DataFrame) -> tuple[list[float], list[str]]:
    recorded = sorted(float(value) for value in group["recorded_elevation_m"].unique())
    standard = round(float(group["standard_elevation_m"].iloc[0]))
    flags = ["recorded_elevation_mismatch"] if any(round(value) != standard for value in recorded) else []
    return recorded, flags

def summarize_environment(frame: pd.DataFrame, expected_hours: int = 24) -> pd.DataFrame:
    required = {"plot_id", "timestamp", "metric", "value", "recorded_elevation_m", "standard_elevation_m"}
    if required - set(frame.columns):
        raise ValueError(f"Missing normalized environment fields: {sorted(required - set(frame.columns))}")
    work = frame.copy()
    work["date"] = pd.to_datetime(work["timestamp"], errors="raise").dt.strftime("%Y-%m-%d")
    rows = []
    for (plot, date, metric), group in work.groupby(["plot_id", "date", "metric"], sort=True):
        values = pd.to_numeric(group["value"], errors="coerce").dropna()
        valid = len(values)
        coverage = valid / expected_hours
        sufficient = valid >= 18 and coverage >= 0.75
        recorded, flags = _elevation_flags(group)
        if not sufficient:
            flags.append("low_coverage")
        rows.append({
            "plot_id": plot, "date": date, "metric": metric,
            "mean": float(values.mean()) if sufficient else float("nan"),
            "min": float(values.min()) if sufficient else float("nan"),
            "max": float(values.max()) if sufficient else float("nan"),
            "valid_count": valid, "expected_count": expected_hours, "coverage": coverage,
            "standard_elevation_m": float(group["standard_elevation_m"].iloc[0]),
            "recorded_elevations_m": recorded, "quality_flags": flags,
        })
    return pd.DataFrame(rows)

def summarize_weekly(daily: pd.DataFrame) -> pd.DataFrame:
    """Aggregate valid daily means into ISO weeks; six valid days are required."""
    work = daily.copy()
    dates = pd.to_datetime(work["date"], errors="raise")
    iso = dates.dt.isocalendar()
    work["iso_year"] = iso["year"].astype(int)
    work["iso_week"] = iso["week"].astype(int)
    work["week_start"] = (dates - pd.to_timedelta(dates.dt.weekday, unit="D")).dt.strftime("%Y-%m-%d")
    rows = []
    for (plot, iso_year, iso_week, week_start, metric), group in work.groupby(
        ["plot_id", "iso_year", "iso_week", "week_start", "metric"], sort=True
    ):
        valid = group[group["mean"].notna()]
        valid_days = len(valid)
        sufficient = valid_days >= 6
        rows.append({
            "plot_id": plot,
            "iso_year": int(iso_year),
            "iso_week": int(iso_week),
            "week_start": week_start,
            "metric": metric,
            "mean": round(float(valid["mean"].mean()), 4) if sufficient else float("nan"),
            "valid_days": valid_days,
            "expected_days": 7,
            "coverage": valid_days / 7,
        })
    return pd.DataFrame(rows)

def _records(frame: pd.DataFrame) -> list[dict]:
    return json.loads(frame.to_json(orient="records", force_ascii=False))

def _write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")

def environment_chunks(frame: pd.DataFrame, output: Path) -> list[Path]:
    daily = summarize_environment(frame)
    weekly = summarize_weekly(daily)
    paths = []
    shutil.rmtree(output / "env-daily", ignore_errors=True)
    shutil.rmtree(output / "env-weekly", ignore_errors=True)
    (output / "env-monthly.json").unlink(missing_ok=True)
    manifest = {}
    eligible = weekly[~((weekly["plot_id"] == "TTZ-4") & (weekly["metric"].isin(list(SOIL_METRICS.values()))))]
    public_fields = ["plot_id", "iso_year", "iso_week", "week_start", "metric", "mean"]
    for (plot, year), group in eligible.groupby([eligible["plot_id"], eligible["iso_year"]]):
        if not group["mean"].notna().any():
            continue
        path = output / "env-weekly" / plot / f"{year}.json"
        _write_json(path, _records(group[public_fields]))
        paths.append(path)
        manifest.setdefault(plot, {}).setdefault(str(year), []).append(path.relative_to(output).as_posix())
    _write_json(output / "env-manifest.json", manifest)
    paths.append(output / "env-manifest.json")
    return paths
