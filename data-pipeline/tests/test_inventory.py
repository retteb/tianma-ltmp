from pathlib import Path
import pytest
from tianma_pipeline.models import load_plots
from tianma_pipeline.inventory import build_inventory, hash_source

ALIASES = Path(__file__).parents[2] / "config" / "plot_aliases.csv"

def test_ten_unique_plot_aliases_and_standard_elevations():
    plots = load_plots(ALIASES)
    assert len(plots) == 10
    assert plots[0].id == "TTZ-1"
    assert plots[-1].growth_alias == "T10"
    assert plots[-2].recorded_elevations_m == (677.0, 692.0)
    assert len({p.standard_elevation_m for p in plots}) == 10

def test_public_plot_does_not_expose_coordinates():
    public = load_plots(ALIASES)[0].public_dict()
    assert public["area_m2"] == 400
    assert public["census_year"] == 2019
    assert "long" not in public and "lat" not in public

def test_duplicate_plot_is_rejected(tmp_path):
    source = ALIASES.read_text(encoding="utf-8").replace("TTZ-2,1513.84", "TTZ-1,1513.84")
    f = tmp_path / "aliases.csv"
    f.write_text(source, encoding="utf-8")
    with pytest.raises(ValueError, match="Duplicate plot"):
        load_plots(f)

def test_inventory_hashes_without_modifying_source(tmp_path):
    source = tmp_path / "a.csv"
    source.write_text("a,b\n1,2\n", encoding="utf-8")
    before = source.read_bytes()
    records = build_inventory(tmp_path)
    assert records[0].sha256 == hash_source(source)
    assert records[0].bytes == len(before)
    assert source.read_bytes() == before
