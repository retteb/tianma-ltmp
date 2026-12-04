import json
from pathlib import Path
from jsonschema import validate
ROOT=Path(__file__).parents[2]
def schema(name):return json.loads((ROOT/"schemas"/name).read_text(encoding="utf-8"))
def data(name):return json.loads((ROOT/"public/data"/name).read_text(encoding="utf-8"))
def test_environment_contract():validate(data("env-monthly.json"),schema("environment.schema.json"))
def test_growth_contract():validate(data("growth/TTZ-1/2024.json"),schema("growth.schema.json"))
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
    record = data("growth/TTZ-1/2024.json")[0]
    with pytest.raises(ValidationError):
        validate([{**record, "Tree_ID": "T1-1"}], schema("growth.schema.json"))
