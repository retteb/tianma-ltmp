from __future__ import annotations

import pandas as pd

from tianma_pipeline.annual_growth import annual_species_growth


def sample_growth():
    rows = [
        ("A1", "物种A", "2024-01-01", 10.0),
        ("A1", "物种A", "2024-01-31", 12.0),
        ("A2", "物种A", "2024-01-01", 10.0),
        ("A2", "物种A", "2024-01-31", 10.0),
        ("B1", "物种B", "2024-04-01", 12.0),
        ("B1", "物种B", "2024-05-01", 11.9),
    ]
    return pd.DataFrame([
        {"plot_id": "TTZ-1", "standard_elevation_m": 1586.55, "tree_key": tree, "species": species, "date": date, "dbh_cm": dbh}
        for tree, species, date, dbh in rows
    ])


def test_annual_growth_summary_contains_only_distribution_statistics():
    result = annual_species_growth(sample_growth())
    assert result == [
        {"plot_id": "TTZ-1", "year": 2024, "species": "物种A", "min": 0.0, "q1": 0.0, "median": 12.18, "q3": 24.35, "max": 24.35, "tree_count": 2},
        {"plot_id": "TTZ-1", "year": 2024, "species": "物种B", "min": -1.22, "q1": -1.22, "median": -1.22, "q3": -1.22, "max": -1.22, "tree_count": 1},
    ]
    forbidden = {"tree_id", "tree_key", "dbh_cm", "date"}
    assert forbidden.isdisjoint(result[0])
