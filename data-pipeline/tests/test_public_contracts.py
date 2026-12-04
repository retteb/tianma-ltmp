import json
from pathlib import Path
from jsonschema import validate
ROOT=Path(__file__).parents[2]
def schema(name):return json.loads((ROOT/"schemas"/name).read_text(encoding="utf-8"))
def data(name):return json.loads((ROOT/"public/data"/name).read_text(encoding="utf-8"))
def test_environment_contract():validate(data("env-monthly.json"),schema("environment.schema.json"))
def test_growth_contract():validate(data("growth/TTZ-1/2024.json"),schema("growth.schema.json"))
def test_species_contract():validate(data("species.json"),schema("species.schema.json"))
