from __future__ import annotations

import pytest
from docx import Document

from tianma_pipeline.report_appendices import build_appendix_output, extract_appendices, trait_pca

FIELDS = ["leaf_area_cm2", "specific_leaf_area_cm2_g", "leaf_nitrogen_percent", "leaf_phosphorus_g_kg", "vessel_diameter_um", "parenchyma_percent"]


def taxonomy_table(document, names):
    table = document.add_table(rows=1, cols=6)
    for cell, value in zip(table.rows[0].cells, ["中文名", "拉丁名", "科中文名", "科拉丁名", "属中文名", "属拉丁名"]):
        cell.text = value
    for index, name in enumerate(names):
        cells = table.add_row().cells
        for cell, value in zip(cells, [name, f"Genus {name}", "测试科", "Testaceae", "测试属", "Genus"]):
            cell.text = value


@pytest.fixture()
def extracted():
    document = Document()
    document.add_paragraph("附录1：木本植物名录")
    taxonomy_table(document, [f"木本{i}" for i in range(111)])
    document.add_paragraph("附录2：草本植物名录")
    herbaceous = ["麦冬", "牛尾菜"] + [f"草本{i}" for i in range(107)] + ["麦冬", "牛尾菜"]
    taxonomy_table(document, herbaceous)
    document.add_paragraph("附录3：苔藓植物名录")
    for index in range(171):
        document.add_paragraph(f"苔藓{index} Bryum species{index} Author")
    document.add_paragraph("附录4：土壤动物（甲螨）名录")
    document.add_paragraph("附录7：主要树种功能性状数据集")
    table = document.add_table(rows=3, cols=8)
    for cell, value in zip(table.rows[0].cells, ["物种名", "拉丁名", "叶功能性状", "叶功能性状", "叶功能性状", "叶功能性状", "木质部性状", "木质部性状"]):
        cell.text = value
    for cell, value in zip(table.rows[1].cells, ["物种名", "拉丁名", "叶面积", "比叶面积", "氮含量", "磷含量", "导管直径", "薄壁组织含量"]):
        cell.text = value
    columns = [[f"物种{i}" for i in range(39)], [f"Genus species{i}" for i in range(39)]]
    for trait in range(6):
        columns.append([str(round(1 + trait + index * 0.25, 2)) for index in range(39)])
    for cell, values in zip(table.rows[2].cells, columns):
        cell.text = "\n".join(values)
    return extract_appendices(document)


def test_appendix_counts_and_taxonomy_fields(extracted):
    assert len(extracted["catalogs"]["woody"]) == 111
    assert len(extracted["catalogs"]["herbaceous"]) == 109
    assert len(extracted["catalogs"]["bryophytes"]) == 171
    assert len(extracted["traits"]) == 39
    assert extracted["catalogs"]["woody"][0]["family_latin"] == "Testaceae"
    assert extracted["catalogs"]["bryophytes"][0]["latin_name"] == "Bryum species0 Author"
    assert all(all(field in item for field in FIELDS) for item in extracted["traits"])


def test_pca_contract(extracted):
    pca = trait_pca(extracted["traits"])
    assert len(pca["scores"]) == 39
    assert len(pca["loadings"]) == 6
    assert pca["explained_variance"] == sorted(pca["explained_variance"], reverse=True)
    assert abs(sum(pca["explained_variance"]) - 1) < 1e-9
    assert all(set(score) == {"name", "pc1", "pc2"} for score in pca["scores"])


def test_appendix_output_contains_public_data_and_extraction_report(extracted):
    output = build_appendix_output(extracted)
    assert output["catalogs"] == extracted["catalogs"]
    assert output["functional_traits"]["traits"] == extracted["traits"]
    assert output["functional_traits"]["pca"]["explained_variance"] == output["report"]["pca_explained_variance"]
    assert output["report"]["appendix_2_raw_count"] == 111
    assert output["report"]["appendix_2_published_count"] == 109
    assert output["report"]["appendix_2_duplicate_names"] == ["麦冬", "牛尾菜"]


def test_bryophyte_parser_preserves_names_around_latin_genus():
    document = Document()
    document.add_paragraph("附录3：苔藓植物名录")
    document.add_paragraph("睫毛苔 Blepharostoma trichophyllum (L.) Dumort.")
    document.add_paragraph("Cryptolophocolea compacta (Mitt.) L.Söderstr.")
    document.add_paragraph("黄丛枝藓Dilutineuron anomodontoides (Cardot) Bedn.-Ochyra")
    document.add_paragraph("附录4：土壤动物（甲螨）名录")
    rows = extract_appendices(document)["catalogs"]["bryophytes"]
    assert rows == [
        {"name": "睫毛苔", "latin_name": "Blepharostoma trichophyllum (L.) Dumort."},
        {"name": "Cryptolophocolea", "latin_name": "Cryptolophocolea compacta (Mitt.) L.Söderstr."},
        {"name": "黄丛枝藓", "latin_name": "Dilutineuron anomodontoides (Cardot) Bedn.-Ochyra"},
    ]
