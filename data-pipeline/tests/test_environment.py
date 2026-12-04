import math
import pandas as pd
import pytest
from tianma_pipeline.environment import summarize_environment, summarize_monthly, environment_chunks

def frame_for(hours, month=1):
    times = pd.date_range(f"2024-{month:02d}-01", periods=hours, freq="h")
    return pd.DataFrame({
        "plot_id": "TTZ-1", "timestamp": times, "metric": "air_temperature",
        "value": range(hours), "recorded_elevation_m": 1587,
        "standard_elevation_m": 1586.55,
    })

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

def test_month_uses_75_percent_of_calendar_days():
    daily = summarize_environment(frame_for(24, month=2))
    feb = summarize_monthly(daily).iloc[0]
    assert math.isnan(feb["mean"]) and feb["expected_count"] == 29
    many = pd.concat([summarize_environment(frame_for(24, month=2).assign(timestamp=lambda x: x.timestamp + pd.Timedelta(days=d))) for d in range(22)])
    result = summarize_monthly(many).iloc[0]
    assert result["mean"] == 11.5 and result["valid_count"] == 22

def test_chunk_writer_separates_plot_year_and_withholds_unverified_ttz4_soil(tmp_path):
    frame = frame_for(24)
    other = frame.assign(plot_id="TTZ-4", metric="soil_temperature")
    paths = environment_chunks(pd.concat([frame, other]), tmp_path)
    assert (tmp_path / "env-daily" / "TTZ-1" / "2024.json") in paths
    assert not (tmp_path / "env-daily" / "TTZ-4" / "2024.json").exists()

