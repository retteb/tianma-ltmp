import json
from pathlib import Path
from jsonschema import validate
ROOT=Path(__file__).parents[2]
def schema(name):return json.loads((ROOT/"schemas"/name).read_text(encoding="utf-8"))
def data(name):return json.loads((ROOT/"public/data"/name).read_text(encoding="utf-8"))
def test_environment_contract():validate(data("env-weekly/TTZ-1/2024.json"),schema("environment.schema.json"))
def test_growth_contract():validate(data("growth-annual.json"),schema("growth.schema.json"))
def test_species_contract():validate(data("species.json"),schema("species.schema.json"))
def test_gradient_contract():validate(data("gradient.json"),schema("gradient.schema.json"))


def test_public_map_coordinates_are_generalized():
    for point in data("gradient.json")["map_points"]:
        assert all(round(value, 3) == value for value in point["coordinates"])

def test_community_composition_is_2019_with_basal_area():
    for stand in data("community.json"):
        assert stand["census_year"] == 2019
        assert stand["species"]
        assert all({"name", "individuals", "basal_area_m2"} <= set(item) for item in stand["species"])

def test_community_basal_area_retains_small_nonzero_values():
    assert all(item["basal_area_m2"] > 0 for stand in data("community.json") for item in stand["species"])
import pytest
from jsonschema import ValidationError

def test_growth_schema_rejects_additional_raw_identifiers():
    record = data("growth-annual.json")[0]
    with pytest.raises(ValidationError):
        validate([{**record, "Tree_ID": "T1-1"}], schema("growth.schema.json"))


def test_species_schema_requires_taxonomy_provenance_fields():
    record = data("species.json")["taxa"][0]
    record.pop("taxonomy_source_url")
    with pytest.raises(ValidationError):
        validate(record, schema("species.schema.json")["properties"]["taxa"]["items"])

def test_growth_release_contains_only_annual_summary_and_no_raw_directory():
    assert (ROOT / "public/data/growth-annual.json").exists()
    assert not (ROOT / "public/data/growth").exists()
    for item in data("growth-annual.json"):
        assert {"plot_id", "year", "species", "min", "q1", "median", "q3", "max", "tree_count"} <= set(item)
        assert {"tree_id", "tree_key", "dbh_cm", "date"}.isdisjoint(item)

def test_environment_release_contains_only_weekly_means():
    assert (ROOT / "public/data/env-weekly").exists()
    assert not (ROOT / "public/data/env-daily").exists()
    assert not (ROOT / "public/data/env-monthly.json").exists()
    for path in (ROOT / "public/data/env-weekly").glob("TTZ-*/*.json"):
        for item in data(path.relative_to(ROOT / "public/data")):
            assert set(item) == {"plot_id", "iso_year", "iso_week", "week_start", "metric", "mean"}
            assert 1 <= item["iso_week"] <= 53
            assert {"date", "min", "max", "coverage", "quality_flags"}.isdisjoint(item)
