from __future__ import annotations

import pandas as pd

from tianma_pipeline.gradient import (
    animal_gradient,
    environment_gradient,
    project_plot_locations,
    publish_map_image,
    soil_gradient,
    summarize_growth,
    woody_diversity_from_rows,
)


def test_public_map_locations_preserve_coordinates_for_leaflet():
    frame = pd.DataFrame([
        {"site": "TTZ-1", "long": 115.0, "lat": 31.0, "elev": 1586.55},
        {"site": "TTZ-2", "long": 116.0, "lat": 32.0, "elev": 1513.84},
        {"site": "TTZ-3", "long": 115.764199, "lat": 31.113991, "elev": 1422.56},
    ])
    assert project_plot_locations(frame) == [
        {"plot_id": "TTZ-1", "elevation": 1586.55, "coordinates": [115.0, 31.0]},
        {"plot_id": "TTZ-2", "elevation": 1513.84, "coordinates": [116.0, 32.0]},
        {"plot_id": "TTZ-3", "elevation": 1422.56, "coordinates": [115.764, 31.114]},
    ]


def test_growth_summary_estimates_radial_growth_rate_and_phenology():
    import math
    from datetime import datetime, timedelta

    def richards(day, A=10.0, K=12.0, B=0.08, M=180.0, v=1.0):
        return A + (K - A) / (1 + math.exp(-B * (day - M))) ** (1 / v)

    rows = []
    for day in range(1, 366, 14):
        date = (datetime(2024, 1, 1) + timedelta(days=day - 1)).strftime("%Y-%m-%d")
        rows.append({"plot_id": "TTZ-10", "standard_elevation_m": 630.22, "tree_key": "anonymous-1", "species": "樱桃", "date": date, "dbh_cm": richards(day)})
    result = summarize_growth(pd.DataFrame(rows))
    expected_start = next(day for day in range(1, 366) if richards(day) >= 10.05)
    expected_end = next(day for day in range(1, 366) if richards(day) >= 11.9)
    assert len(result) == 1
    item = result[0]
    assert item["tree_count"] == 1
    assert item["phenology_tree_count"] == 1
    assert item["agr_cm_year"] == 2.01
    assert abs(item["start_day"] - expected_start) <= 10
    assert abs(item["end_day"] - expected_end) <= 1
    assert item["start_date"] == (datetime(2024, 1, 1) + timedelta(days=item["start_day"] - 1)).strftime("%Y-%m-%d")


def test_phenology_requires_more_than_half_millimeter_total_growth():
    frame = pd.DataFrame([
        {"plot_id": "TTZ-1", "standard_elevation_m": 1586.55, "tree_key": "anonymous-small", "species": "台湾松", "date": date, "dbh_cm": dbh}
        for date, dbh in [("2024-03-01", 10.0), ("2024-05-01", 10.02), ("2024-07-01", 10.04)]
    ])
    result = summarize_growth(frame)
    assert result[0]["phenology_tree_count"] == 0
    assert result[0]["start_day"] is None
    assert result[0]["end_day"] is None


def test_environment_gradient_uses_report_annual_means():
    frame = pd.DataFrame([
        {"海拔": 1587, "hobo_air_Temperaure_mean_yearly": 9.32769, "hobo_air_Moisure_mean_yearly": 83.9965},
        {"海拔": 630, "hobo_air_Temperaure_mean_yearly": 13.93892, "hobo_air_Moisure_mean_yearly": 81.60649},
    ])
    assert environment_gradient(frame) == [
        {"elevation": 630.0, "air_temperature": 13.94, "relative_humidity": 81.61},
        {"elevation": 1587.0, "air_temperature": 9.33, "relative_humidity": 84.0},
    ]


def test_soil_gradient_reads_all_reported_physicochemical_indicators():
    frame = pd.DataFrame([
        {"海拔": 630, "pH_mean": 4.1875, "TN_mean": 0.2675, "TP_mean": 0.37175, "OC_mean": 3.3675, "TK_mean": 2.305, "NH4_N_mean": 4.579149, "NO3_N_mean": 8.495044},
        {"海拔": 1587, "pH_mean": 4.07, "TN_mean": 0.425, "TP_mean": 0.7405, "OC_mean": 6.255, "TK_mean": 2.41, "NH4_N_mean": 6.079667, "NO3_N_mean": 5.040477},
    ])
    assert soil_gradient(frame) == [
        {"elevation": 630.0, "ph": 4.1875, "total_nitrogen": 0.2675, "total_phosphorus": 0.37175, "organic_carbon": 3.3675, "total_potassium": 2.305, "ammonium_nitrogen": 4.579149, "nitrate_nitrogen": 8.495044},
        {"elevation": 1587.0, "ph": 4.07, "total_nitrogen": 0.425, "total_phosphorus": 0.7405, "organic_carbon": 6.255, "total_potassium": 2.41, "ammonium_nitrogen": 6.079667, "nitrate_nitrogen": 5.040477},
    ]


def test_animal_gradient_counts_identified_taxa_by_group_and_elevation():
    taxa = [
        {"identified": True, "group": "兽类", "recorded_elevations_m": [600, 900]},
        {"identified": True, "group": "兽类", "recorded_elevations_m": [600]},
        {"identified": True, "group": "地栖鸟类", "recorded_elevations_m": [900]},
        {"identified": False, "group": "兽类", "recorded_elevations_m": [600]},
    ]
    assert animal_gradient(taxa) == [
        {"elevation": 600, "mammals": 2, "terrestrial_birds": 0},
        {"elevation": 900, "mammals": 1, "terrestrial_birds": 1},
    ]


def test_woody_diversity_reads_report_table_values():
    rows = [["海拔", "物种丰富度", "香农-威纳指数", "辛普森指数", "均匀度指数"]] + [
        [str(elevation), str(richness), "2.01", "0.77", "0.64"]
        for elevation, richness in [(1587, 16), (630, 23)]
    ]
    assert woody_diversity_from_rows(rows) == [
        {"elevation": 630.0, "richness": 23, "shannon": 2.01, "simpson": 0.77, "evenness": 0.64},
        {"elevation": 1587.0, "richness": 16, "shannon": 2.01, "simpson": 0.77, "evenness": 0.64},
    ]

def test_animal_gradient_counts_all_camera_recorded_birds_as_ground_activity():
    taxa = [
        {"name": "白冠长尾雉", "identified": True, "group": "鸟类", "recorded_elevations_m": [600]},
        {"name": "大山雀", "identified": True, "group": "鸟类", "recorded_elevations_m": [600]},
    ]
    assert animal_gradient(taxa) == [{"elevation": 600, "mammals": 0, "terrestrial_birds": 2}]

def test_growth_summary_returns_empty_when_no_tree_has_positive_increment():
    frame = pd.DataFrame([
        {"plot_id": "TTZ-1", "standard_elevation_m": 1586.55, "tree_key": "T1-1", "species": "台湾松", "date": date, "dbh_cm": dbh}
        for date, dbh in [("2024-04-01", 12.0), ("2024-05-01", 11.9)]
    ])
    assert summarize_growth(frame) == [{
        "plot_id": "TTZ-1", "elevation": 1586.55, "year": 2024,
        "tree_count": 1, "phenology_tree_count": 0, "agr_cm_year": -1.22,
        "start_day": None, "end_day": None, "start_date": None, "end_date": None,
    }]


def test_map_image_is_webp_without_metadata(tmp_path):
    from io import BytesIO
    from PIL import Image
    source = BytesIO()
    Image.new("RGB", (8, 8), "green").save(source, format="JPEG", exif=b"Exif\x00\x00test")
    output = tmp_path / "plot-map.webp"
    publish_map_image(source.getvalue(), output)
    with Image.open(output) as image:
        assert image.format == "WEBP"
        assert not image.getexif()

def test_richards_remains_finite_for_extreme_shape_parameter():
    from tianma_pipeline.gradient import richards
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("error")
        values = richards(__import__("numpy").array([1.0, 180.0, 365.0]), 10.0, 12.0, 1.0, 180.0, 1e-6)
    assert __import__("numpy").isfinite(values).all()

def test_flat_curve_is_rejected_for_phenology():
    from tianma_pipeline.gradient import fit_richards
    assert fit_richards(__import__("numpy").arange(1, 366, 14, dtype=float), __import__("numpy").full(26, 10.0)) is None
