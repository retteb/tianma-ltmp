import math
import pandas as pd
from tianma_pipeline.environment import summarize_environment, summarize_weekly, environment_chunks, normalize_early_environment
from tianma_pipeline.models import Plot
import pytest


def test_early_workbooks_resolve_elevation_and_units_without_filling_humidity():
    plots = {"TTZ-9": Plot("TTZ-9", 676.74, "T9", (677, 692))}
    fields = {"海拔": 677, "year": 2021, "month": 1, "mday": 4, "hour": 0}
    air = pd.DataFrame([{**fields, "样地": "TTZ-9", "Time_Beijing": "01/04/21 上午12:00:00",
                         "Tem": 0, "RH": None}])
    soil = pd.DataFrame([{**fields, "time": "2021-01-04 00:00:00", "soil_Temperaure": 1,
                          "surface_Temperaure": -2, "air_Temperaure": -3, "soil_Moisure": 24.5}])
    result = normalize_early_environment(air, soil, plots).set_index("metric")
    assert set(result.plot_id) == {"TTZ-9"}
    assert result.loc["soil_moisture", "value"] == pytest.approx(.245)
    assert result.loc["air_temperature", "value"] == 0
    assert pd.isna(result.loc["relative_humidity", "value"])
    invalid = normalize_early_environment(air, soil.assign(soil_Moisure=-5), plots)
    assert invalid.loc[invalid.metric.eq("soil_moisture"), "value"].isna().all()
    with pytest.raises(ValueError, match="Duplicate"):
        normalize_early_environment(pd.concat([air, air], ignore_index=True), soil, plots)


def test_early_ttz4_single_series_excludes_later_devices_at_iso_boundary(tmp_path):
    import json
    frame = frame_for(168).assign(plot_id="TTZ-4", metric="soil_temperature",
                                  timestamp=pd.date_range("2022-12-26", periods=168, freq="h"))
    environment_chunks(frame, tmp_path)
    week = json.loads((tmp_path / "env-weekly/TTZ-4/2022.json").read_text())
    assert len(week) == 1 and week[0]["iso_week"] == 52
    assert week[0]["mean"] == 71.5

def frame_for(hours, month=1):
    times = pd.date_range(f"2024-{month:02d}-01", periods=hours, freq="h")
    return pd.DataFrame({
        "plot_id": "TTZ-1", "timestamp": times, "metric": "air_temperature",
        "value": range(hours), "recorded_elevation_m": 1587,
        "standard_elevation_m": 1586.55,
    })

def daily_for_days(start, days):
    return summarize_environment(pd.concat([
        frame_for(24).assign(timestamp=lambda x: x.timestamp + pd.Timedelta(days=(pd.Timestamp(start) - pd.Timestamp("2024-01-01")).days + offset))
        for offset in range(days)
    ], ignore_index=True))

def test_complete_day_has_mean_min_max():
    daily = summarize_environment(frame_for(24))
    row = daily.iloc[0]
    assert row["mean"] == 11.5 and row["min"] == 0 and row["max"] == 23
    assert row["coverage"] == 1 and row["valid_count"] == 24

def test_17_valid_hours_are_missing_but_18_are_valid():
    low = summarize_environment(frame_for(17)).iloc[0]
    accepted = summarize_environment(frame_for(18)).iloc[0]
    assert math.isnan(low["mean"]) and low["coverage"] < 0.75
    assert accepted["mean"] == 8.5 and accepted["coverage"] == 0.75

def test_nulls_do_not_become_zero():
    frame = frame_for(24)
    frame.loc[0:5, "value"] = None
    daily = summarize_environment(frame).iloc[0]
    assert daily["valid_count"] == 18
    assert daily["min"] == 6

def test_week_uses_iso_calendar_and_requires_six_valid_days():
    five = summarize_weekly(daily_for_days("2024-01-01", 5)).iloc[0]
    six = summarize_weekly(daily_for_days("2024-01-01", 6)).iloc[0]
    assert math.isnan(five["mean"]) and five["valid_days"] == 5
    assert six["mean"] == 11.5 and six["valid_days"] == 6
    assert six["iso_year"] == 2024 and six["iso_week"] == 1
    assert six["week_start"] == "2024-01-01"

def test_cross_year_week_belongs_to_iso_week_year():
    row = summarize_weekly(daily_for_days("2020-12-28", 7)).iloc[0]
    assert row["iso_year"] == 2020 and row["iso_week"] == 53
    assert row["week_start"] == "2020-12-28"

def test_chunk_writer_publishes_only_weekly_means_and_withholds_unverified_ttz4_soil(tmp_path):
    frame = pd.concat([frame_for(24).assign(timestamp=lambda x: x.timestamp + pd.Timedelta(days=offset)) for offset in range(7)])
    other = frame.assign(plot_id="TTZ-4", metric="soil_temperature")
    legacy = tmp_path / "env-daily" / "TTZ-1"
    legacy.mkdir(parents=True)
    (legacy / "2024.json").write_text("[]", encoding="utf-8")
    (tmp_path / "env-monthly.json").write_text("[]", encoding="utf-8")
    paths = environment_chunks(pd.concat([frame, other]), tmp_path)
    weekly_path = tmp_path / "env-weekly" / "TTZ-1" / "2024.json"
    assert weekly_path in paths
    assert not (tmp_path / "env-weekly" / "TTZ-4" / "2024.json").exists()
    assert not (tmp_path / "env-daily").exists()
    assert not (tmp_path / "env-monthly.json").exists()
    import json
    records = json.loads(weekly_path.read_text(encoding="utf-8"))
    assert set(records[0]) == {"plot_id", "iso_year", "iso_week", "week_start", "metric", "mean"}

def test_chunk_writer_omits_iso_year_without_valid_weekly_mean(tmp_path):
    frame = frame_for(24).assign(timestamp=lambda x: x.timestamp + pd.Timedelta(days=-366))
    environment_chunks(frame, tmp_path)
    assert not (tmp_path / "env-weekly" / "TTZ-1" / "2022.json").exists()
    import json
    assert json.loads((tmp_path / "env-manifest.json").read_text(encoding="utf-8")) == {}


def test_microclimate_weekly_uses_screened_independent_hours_and_preview_scope():
    from tianma_pipeline.environment import microclimate_weekly, MICROCLIMATE
    frame = pd.DataFrame({
        "Time_Beijing": pd.date_range("2024-01-01", periods=168, freq="h"),
        "plot_id": "TTZ-4", **{field: 2.0 for field in MICROCLIMATE},
        "relative_humidity_pct": 1, "soil_moisture": 0,
    })
    frame.loc[:47, ["rh_screened_pct", "vpd_kPa"]] = float("nan")
    frame.loc[:23, "soil_moisture_screened"] = float("nan")
    local = microclimate_weekly(frame, local_preview=True).set_index("metric")["mean"]
    assert len(local) == 9
    assert local[["relative_humidity", "vpd"]].isna().all()
    assert local["soil_moisture"] == local["air_soil_difference"] == 2
    public = microclimate_weekly(frame).set_index("metric")["mean"]
    assert public.dropna().to_dict() == {"air_temperature": 2}
    with pytest.raises(ValueError, match="Duplicate"):
        microclimate_weekly(pd.concat([frame, frame.iloc[:1]]))
