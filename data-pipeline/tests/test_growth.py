from pathlib import Path
import pandas as pd
import pytest
from tianma_pipeline.models import load_plots, aliases_by_source
from tianma_pipeline.growth import normalize_growth, growth_chunks

PLOTS = aliases_by_source(load_plots(Path(__file__).parents[2] / "config" / "plot_aliases.csv"))
def sample():
    return pd.DataFrame({"Date": ["2023/3/2", "2023/3/24"], "Species": ["黄山松", "黄山松"], "样地": ["T1", "T1"], "海拔": [1587, 1587], "Tree_ID ": ["T1-1", "T1-1"], "DBH": [21.15, 21.18]})

def test_growth_normalizes_alias_and_trims_tree_field():
    result = normalize_growth(sample(), PLOTS)
    assert result.iloc[0]["plot_id"] == "TTZ-1"
    assert result.iloc[0]["tree_key"] != "T1-1"
    assert len(result.iloc[0]["tree_key"]) == 16
    assert result.iloc[0]["tree_key"] == result.iloc[1]["tree_key"]
    assert "tree_id" not in result.columns
    assert result.iloc[1]["dbh_cm"] == 21.18
    assert result.iloc[0]["date"] == "2023-03-02"

def test_growth_rejects_unknown_plot_and_nonpositive_dbh():
    with pytest.raises(ValueError, match="Unmapped"):
        normalize_growth(sample().assign(样地="T99"), PLOTS)
    with pytest.raises(ValueError, match="positive"):
        normalize_growth(sample().assign(DBH=0), PLOTS)

def test_growth_chunks_by_plot_and_year(tmp_path):
    paths = growth_chunks(normalize_growth(sample(), PLOTS), tmp_path)
    assert paths == [tmp_path / "growth" / "TTZ-1" / "2023.json"]

def test_tree_key_is_randomized_between_publications():
    first = normalize_growth(sample(), PLOTS).iloc[0]["tree_key"]
    second = normalize_growth(sample(), PLOTS).iloc[0]["tree_key"]
    assert first != second
