from pathlib import Path
from docx import Document
from tianma_pipeline.models import load_plots
from tianma_pipeline.species import align_recorded_elevations_to_plots, read_species_documents

HEADERS = ["序号", "目", "科", "种", "拉丁名", "动物区系", "中国红色名录", "国家保护等级", "中国特有种"]
def make_doc(path, rows):
    doc = Document()
    table = doc.add_table(rows=1, cols=9)
    for i, value in enumerate(HEADERS): table.rows[0].cells[i].text = value
    for values in rows:
        cells = table.add_row().cells
        for i, value in enumerate(values): cells[i].text = value
    doc.save(path)

def test_catalog_separates_unidentified_rodents_and_merges_elevations(tmp_path):
    rows = [
        ["1", "鲸偶蹄目", "麝科", "安徽麝", "Moschus anhuiensis", "O", "EN", "一级", "是"],
        ["2", "鸡形目", "雉科", "白冠长尾雉", "Syrmaticus reevesii", "P", "EN", "一级", "是"],
        ["3", "雀形目", "噪鹛科", "画眉", "Garrulax canorus", "O", "NT", "二级", ""],
        ["4", "啮齿目", "", "小型啮齿类", "", "", "", "", ""],
    ]
    make_doc(tmp_path / "完整物种名录.docx", rows)
    make_doc(tmp_path / "ttz-S1000-物种名录.docx", rows)
    make_doc(tmp_path / "ttz-S1100-物种名录.docx", rows[:1])
    catalog = read_species_documents(tmp_path)
    assert catalog.identified_count == 3
    assert catalog.total_count == 4
    deer = next(t for t in catalog.taxa if t.name == "安徽麝")
    assert deer.recorded_elevations_m == [1000, 1100]
    assert deer.group == "兽类"
    assert next(t for t in catalog.taxa if t.name == "小型啮齿类").identified is False
    plots = load_plots(Path(__file__).parents[2] / "config" / "plot_aliases.csv")
    aligned = align_recorded_elevations_to_plots(catalog, plots)
    aligned_deer = next(t for t in aligned.taxa if t.name == "安徽麝")
    assert aligned_deer.recorded_elevations_m == [991, 1084]
