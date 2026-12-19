from pathlib import Path

from docx import Document
import pytest

from tianma_pipeline.ground_beetles import beetle_dataset
from tianma_pipeline.models import load_plots


def test_occurrences_filtered_and_mapped_by_s1(tmp_path):
    plots = load_plots(Path(__file__).resolve().parents[2] / "config/plot_aliases.csv")
    doc = Document()
    s1 = doc.add_table(rows=11, cols=4)
    s2 = doc.add_table(rows=6, cols=12)
    s2.cell(1, 1).text = "Mt.Mazongling"
    s2.cell(3, 1).text = "√"
    s2.cell(3, 0).text = "Excluded"
    s2.cell(4, 0).text = "Species A"
    s2.cell(5, 0).text = "Species B"
    for i, plot in enumerate(sorted(plots, key=lambda p: p.standard_elevation_m), 1):
        s1.cell(i, 2).text = f"TTZ{i}"
        s1.cell(i, 3).text = str(int(plot.standard_elevation_m))
        s2.cell(1, i + 1).text = "Mt.Tiantangzhai"
        s2.cell(2, i + 1).text = str(i)
    s2.cell(4, 2).text = s2.cell(4, 11).text = s2.cell(5, 2).text = "√"
    path = tmp_path / "tables.docx"
    doc.save(path)
    result, group = beetle_dataset(path, plots)
    assert [s["name"] for s in group["species"]] == ["Species A", "Species B"]
    assert [r["plot_id"] for r in group["species"][0]["records"]] == ["TTZ-10", "TTZ-1"]
    assert result["total"] == 2
    assert result["sites"][0]["plot_id"] == "TTZ-10"
    assert result["sites"][0]["richness"] == 2
    assert result["sites"][-1]["plot_id"] == "TTZ-1"
    assert result["sites"][-1]["richness"] == 1
    s2.cell(4, 4).text = "?"
    doc.save(path)
    with pytest.raises(ValueError, match="presence code"):
        beetle_dataset(path, plots)
