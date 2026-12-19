from __future__ import annotations
import json
import shutil
import sqlite3
from contextlib import closing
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

def normalize_early_environment(air: pd.DataFrame, soil: pd.DataFrame, plots: dict) -> pd.DataFrame:
    """Read the 2021–22 logger layouts in Beijing time and align their units with 2023–25."""
    air = air.rename(columns={"mday": "day"}).dropna(subset=["Tem", "RH"], how="all").copy()
    soil = soil.rename(columns={"mday": "day"}).copy()
    by_elevation = {}
    for plot in plots.values():
        elevation = round(plot.standard_elevation_m)
        if by_elevation.setdefault(elevation, plot.id) != plot.id:
            raise ValueError(f"Ambiguous elevation: {elevation}")
    soil["样地"] = soil["海拔"].map(by_elevation)
    air_time = pd.to_datetime(
        air["Time_Beijing"].str.replace("上午", "AM").str.replace("下午", "PM"),
        format="%m/%d/%y %p%I:%M:%S",
    )
    for table, times in ((air, air_time), (soil, pd.to_datetime(soil["time"]))):
        if table["样地"].isna().any() or not table["海拔"].map(by_elevation).eq(table["样地"]).all():
            raise ValueError("Unmatched 2021–22 plot/elevation")
        stamp = pd.to_datetime(table[["year", "month", "day", "hour"]])
        if not stamp.eq(times).all() or not table["year"].isin([2021, 2022]).all():
            raise ValueError("Check Beijing timestamps in 2021–22 workbooks")
        if table.duplicated(["样地", "year", "month", "day", "hour"]).any():
            raise ValueError("Duplicate nonempty plot-hour in 2021–22 workbooks")
    air["RH"] = air["RH"].where(air["RH"].between(0, 100))
    # The older workbook expresses water content as a percentage, the CSV as a fraction.
    moisture = soil["soil_Moisure"]
    soil["soil_Moisure"] = moisture.where(moisture.between(0, 100)) / 100
    return pd.concat([
        _normalized_source(air, {"Tem": "air_temperature", "RH": "relative_humidity"}, plots),
        _normalized_source(soil, SOIL_METRICS, plots),
    ], ignore_index=True)


def read_environment_history(directory: Path, plots: dict) -> pd.DataFrame:
    early = normalize_early_environment(
        pd.read_excel(directory / "Air_climate_hourly_data_2021-2022.xlsx", sheet_name="data"),
        pd.read_excel(directory / "soil_climate_hourly_data_ 2021-2022.xlsx", sheet_name="data"),
        plots,
    )
    return pd.concat([
        early,
        read_air_csv(directory / "Air_climate_hourly_data_2023-2025.csv", plots),
        read_soil_csv(directory / "soil_climate_hourly_data_ 2023-2025.csv", plots),
    ], ignore_index=True)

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
    # Withhold only the multi-device export. Filter by observation date before
    # grouping so 2023-01-01 cannot leak into the final ISO week of 2022.
    withheld = (frame["plot_id"].eq("TTZ-4") & frame["metric"].isin(SOIL_METRICS.values())
                & pd.to_datetime(frame["timestamp"]).ge("2023-01-01"))
    daily = summarize_environment(frame.loc[~withheld])
    return _write_weekly(summarize_weekly(daily), output)


# Each metric uses its own available hours, not the six-variable intersection.
MICROCLIMATE = {
    "air_temp_C": "air_temperature",
    "rh_screened_pct": "relative_humidity",
    "soil_temp_6cm_C": "soil_temperature",
    "surface_temp_C": "surface_temperature",
    "air_temp_12cm_C": "near_surface_temperature",
    "soil_moisture_screened": "soil_moisture",
    "vpd_kPa": "vpd",
    "air_minus_soil_C": "air_soil_difference",
    "surface_minus_soil_C": "surface_soil_difference",
}
SOIL_DEPENDENT = {*SOIL_METRICS.values(), "air_soil_difference", "surface_soil_difference"}


def microclimate_weekly(hours: pd.DataFrame, local_preview: bool = False) -> pd.DataFrame:
    hours = hours[["plot_id", "Time_Beijing", *MICROCLIMATE]].rename(columns=MICROCLIMATE).copy()
    stamp = pd.to_datetime(hours["Time_Beijing"], errors="raise")
    if stamp.isna().any() or not stamp.eq(stamp.dt.floor("h")).all():
        raise ValueError("Expected Beijing hour boundaries")
    hours["date"] = stamp.dt.normalize()
    if hours.assign(timestamp=stamp).duplicated(["plot_id", "timestamp"]).any():
        raise ValueError("Duplicate plot-hour")
    if not local_preview:
        restricted = hours.plot_id.eq("TTZ-4") & stamp.ge("2023-01-01")
        hours.loc[restricted, sorted(SOIL_DEPENDENT)] = float("nan")
    metrics = list(MICROCLIMATE.values())
    days = hours.groupby(["plot_id", "date"])[metrics]
    daily = days.mean().where(days.count() >= 18).reset_index()
    daily["week_start"] = daily.date - pd.to_timedelta(daily.date.dt.weekday, unit="D")
    weeks = daily.groupby(["plot_id", "week_start"])[metrics]
    weekly = weeks.mean().where(weeks.count() >= 6).round(4).reset_index()
    iso = weekly.week_start.dt.isocalendar()
    weekly["iso_year"] = iso.year.astype(int)
    weekly["iso_week"] = iso.week.astype(int)
    weekly["week_start"] = weekly.week_start.dt.strftime("%Y-%m-%d")
    return weekly.melt(id_vars=["plot_id", "iso_year", "iso_week", "week_start"],
                       value_vars=metrics, var_name="metric", value_name="mean")


def microclimate_chunks(source: Path, output: Path, plots: list, local_preview: bool = False) -> list[Path]:
    database = source / "大别山森林微气候综合监测数据库_2021-2025" / "大别山森林微气候.sqlite"
    fields = ", ".join(["plot_id", "elevation_m", "Time_Beijing", *MICROCLIMATE])
    with closing(sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        hours = pd.read_sql_query(f"SELECT {fields} FROM hourly", db)
    elevations = {p.id: round(p.standard_elevation_m) for p in plots}
    if set(hours.plot_id) != set(elevations) or not hours.plot_id.map(elevations).eq(hours.elevation_m).all():
        raise ValueError("Check plot IDs and elevations")
    expected = pd.date_range("2021-01-01", "2025-12-31 23:00", freq="h")
    for plot, data in hours.groupby("plot_id"):
        if not pd.DatetimeIndex(data.Time_Beijing).sort_values().equals(expected):
            raise ValueError(f"Unexpected time axis for {plot}")
    return _write_weekly(microclimate_weekly(hours, local_preview), output)


def _write_weekly(weekly: pd.DataFrame, output: Path) -> list[Path]:
    paths = []
    shutil.rmtree(output / "env-daily", ignore_errors=True)
    shutil.rmtree(output / "env-weekly", ignore_errors=True)
    (output / "env-monthly.json").unlink(missing_ok=True)
    manifest = {}
    public_fields = ["plot_id", "iso_year", "iso_week", "week_start", "metric", "mean"]
    for (plot, year), group in weekly.groupby(["plot_id", "iso_year"]):
        if not group["mean"].notna().any():
            continue
        path = output / "env-weekly" / plot / f"{year}.json"
        _write_json(path, _records(group[public_fields]))
        paths.append(path)
        manifest.setdefault(plot, {}).setdefault(str(year), []).append(path.relative_to(output).as_posix())
    _write_json(output / "env-manifest.json", manifest)
    paths.append(output / "env-manifest.json")
    return paths
