import json
from pathlib import Path
from jsonschema import validate
ROOT = Path(__file__).resolve().parents[1]
def schema(name):return json.loads((ROOT/"schemas"/name).read_text(encoding="utf-8"))
def data(name):
    source = ROOT / "src/content/data" / name
    if not source.exists():
        source = ROOT / "public/data" / name
    return json.loads(source.read_text(encoding="utf-8"))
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

def test_species_elevation_contract():
    validate(data("species-elevations.json"), schema("species-elevations.schema.json"))


def test_beetles_agree_with_plot_totals_and_standard_elevations():
    species = data("species-elevations.json")["groups"]["beetles"]["species"]
    summary = data("gradient.json")["beetles"]
    elevations = {p["id"]: p["standard_elevation_m"] for p in data("plots.json")}
    assert len({s["id"] for s in species}) == summary["total"] == 25
    counts = dict.fromkeys(elevations, 0)
    for item in species:
        assert len({r["plot_id"] for r in item["records"]}) == len(item["records"])
        for record in item["records"]:
            assert elevations[record["plot_id"]] == record["elevation"]
            counts[record["plot_id"]] += 1
    assert counts == {row["plot_id"]: row["richness"] for row in summary["sites"]}
    assert [counts[f"TTZ-{n}"] for n in range(10, 0, -1)] == [11, 12, 12, 13, 10, 14, 14, 12, 7, 9]


def test_species_elevation_counts_and_records():
    groups = data("species-elevations.json")["groups"]
    assert {key: len(value["species"]) for key, value in groups.items()} == {
        "woody": 110, "bryophytes": 171, "birds": 23, "mammals": 13, "beetles": 25,
    }
    assert all(item["records"] for group in groups.values() for item in group["species"])


def test_species_elevation_schema_rejects_invalid_records_and_extra_fields():
    import copy

    released = data("species-elevations.json")
    released_schema = schema("species-elevations.schema.json")
    invalid_documents = []

    extra_top_level = copy.deepcopy(released)
    extra_top_level["unexpected"] = True
    invalid_documents.append(extra_top_level)

    extra_group = copy.deepcopy(released)
    extra_group["groups"]["unexpected"] = extra_group["groups"]["woody"]
    invalid_documents.append(extra_group)

    extra_species_field = copy.deepcopy(released)
    extra_species_field["groups"]["woody"]["species"][0]["unexpected"] = True
    invalid_documents.append(extra_species_field)

    empty_records = copy.deepcopy(released)
    empty_records["groups"]["woody"]["species"][0]["records"] = []
    invalid_documents.append(empty_records)

    zero_elevation = copy.deepcopy(released)
    zero_elevation["groups"]["woody"]["species"][0]["records"][0]["elevation"] = 0
    invalid_documents.append(zero_elevation)

    invalid_plot = copy.deepcopy(released)
    invalid_plot["groups"]["woody"]["species"][0]["records"][0]["plot_id"] = "TTZ-0"
    invalid_documents.append(invalid_plot)

    for document in invalid_documents:
        with pytest.raises(ValidationError):
            validate(document, released_schema)


def test_plot_schema():
    validate(data("plots.json"), schema("plots.schema.json"))


def test_published_environment_files_match_manifest():
    from jsonschema import Draft202012Validator
    validator = Draft202012Validator(schema("environment.schema.json"))
    manifest = data("env-manifest.json")
    assert set(manifest) == {p["id"] for p in data("plots.json")}
    expected = {"growth-annual.json", "env-manifest.json"}
    for plot, years in manifest.items():
        for year, paths in years.items():
            assert paths == [f"env-weekly/{plot}/{year}.json"]
            for name in paths:
                weekly = data(name)
                validator.validate(weekly)
                assert all(row["plot_id"] == plot and str(row["iso_year"]) == year for row in weekly)
                expected.add(name)
    for base in [ROOT / "public/data", ROOT / "dist/data"]:
        actual = {p.relative_to(base).as_posix() for p in base.rglob("*") if p.is_file()}
        if base == ROOT / "dist/data":
            actual.discard("index.html")
        assert actual == expected


def test_microclimate_only_has_aggregates_for_ten_plots():
    metrics = json.loads((ROOT / "src/content/microclimate.json").read_text(encoding="utf-8"))
    assert len(metrics) == 4
    plots = {p["id"]: round(p["standard_elevation_m"]) for p in data("plots.json")}
    for metric in metrics:
        assert set(metric) == {"label","unit","rate","intercept","r2","rows"}
        assert len(metric["rows"]) == len(plots)
        assert {row["plot"]:row["elev"] for row in metric["rows"]} == plots
        for row in metric["rows"]:
            assert set(row) == {"plot","elev","annual","months"}
            assert len(row["months"]) == 12
            for month in row["months"]:
                assert set(month) == {"value","years"}
                assert len(set(month["years"])) >= 3


def test_public_media_metadata():
    from PIL import Image
    images = list((ROOT / "dist/media").rglob("*.webp"))
    assert images
    for path in images:
        with Image.open(path) as image:
            assert 34853 not in image.getexif(), path.name
            assert {"XML:com.adobe.xmp","xmp","iptc","photoshop"}.isdisjoint(image.info), path.name
