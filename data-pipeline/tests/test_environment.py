import math
import pandas as pd
from tianma_pipeline.environment import summarize_environment, summarize_weekly, environment_chunks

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
