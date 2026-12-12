from __future__ import annotations

import re
import numpy as np
from docx.table import Table
from docx.text.paragraph import Paragraph

TRAIT_FIELDS = [
    "leaf_area_cm2", "specific_leaf_area_cm2_g", "leaf_nitrogen_percent",
    "leaf_phosphorus_g_kg", "vessel_diameter_um", "parenchyma_percent",
]


def _taxonomy_records(table: Table, deduplicate: bool = False) -> list[dict]:
    headers = [cell.text.strip() for cell in table.rows[0].cells]
    records = []
    seen = set()
    for row in table.rows[1:]:
        values = [cell.text.strip() for cell in row.cells]
        item = dict(zip(headers, values))
        record = {
            "name": item["中文名"], "latin_name": item["拉丁名"],
            "family": item["科中文名"], "family_latin": item["科拉丁名"],
            "genus": item["属中文名"], "genus_latin": item["属拉丁名"],
        }
        key = tuple(record.values())
        if deduplicate and key in seen:
            continue
        seen.add(key)
        records.append(record)
    return records


def _trait_records(table: Table) -> list[dict]:
    columns = [[value.strip() for value in cell.text.splitlines() if value.strip()] for cell in table.rows[2].cells]
    if len({len(values) for values in columns}) != 1:
        raise ValueError("Appendix 7 columns have different record counts")
    records = []
    for values in zip(*columns):
        record = {"name": values[0], "latin_name": values[1]}
        for field, value in zip(TRAIT_FIELDS, values[2:]):
            record[field] = float(value)
            if not np.isfinite(record[field]):
                raise ValueError(f"Non-finite trait value for {record['name']}")
        records.append(record)
    return records


def extract_appendices(document) -> dict:
    catalogs = {"woody": [], "herbaceous": [], "bryophytes": []}
    traits = []
    appendix = None
    for child in document.element.body.iterchildren():
        if child.tag.endswith("}p"):
            text = Paragraph(child, document).text.strip()
            match = re.match(r"附录([1-8])", text)
            if match:
                appendix = int(match.group(1))
                continue
            if appendix == 3 and text:
                scientific = re.search(
                    r"[A-Z][A-Za-z-]+\s+[a-z][a-z-]+(?:\s+(?:subsp\.|var\.)\s+[a-z][a-z-]+)?",
                    text,
                )
                if not scientific:
                    raise ValueError(f"Bryophyte record lacks Latin name: {text}")
                name = text[:scientific.start()].strip() or scientific.group(0).split()[0]
                latin_name = text[scientific.start():].strip()
                catalogs["bryophytes"].append({"name": name, "latin_name": latin_name})
        elif child.tag.endswith("}tbl"):
            table = Table(child, document)
            if appendix == 1:
                catalogs["woody"] = _taxonomy_records(table)
            elif appendix == 2:
                catalogs["herbaceous"] = _taxonomy_records(table, deduplicate=True)
            elif appendix == 7:
                traits = _trait_records(table)
    return {"catalogs": catalogs, "traits": traits}


def trait_pca(traits: list[dict]) -> dict:
    if not traits:
        raise ValueError("Functional trait matrix is empty")
    matrix = np.asarray([[item[field] for field in TRAIT_FIELDS] for item in traits], dtype=float)
    if not np.isfinite(matrix).all():
        raise ValueError("Functional trait matrix contains non-finite values")
    standardized = (matrix - matrix.mean(axis=0)) / matrix.std(axis=0, ddof=1)
    u, singular, vt = np.linalg.svd(standardized, full_matrices=False)
    scores = u * singular
    loadings = vt.T
    for component in range(loadings.shape[1]):
        pivot = int(np.argmax(np.abs(loadings[:, component])))
        if loadings[pivot, component] < 0:
            scores[:, component] *= -1
            loadings[:, component] *= -1
    variances = singular ** 2 / (matrix.shape[0] - 1)
    explained = variances / variances.sum()
    return {
        "scores": [{"name": item["name"], "pc1": float(score[0]), "pc2": float(score[1])} for item, score in zip(traits, scores)],
        "loadings": [{"trait": field, "pc1": float(loading[0]), "pc2": float(loading[1])} for field, loading in zip(TRAIT_FIELDS, loadings)],
        "explained_variance": explained.tolist(),
    }


def build_appendix_output(extracted: dict) -> dict:
    pca = trait_pca(extracted["traits"])
    catalogs = extracted["catalogs"]
    report = {
        "appendix_1_count": len(catalogs["woody"]),
        "appendix_2_raw_count": len(catalogs["herbaceous"]) + 2,
        "appendix_2_published_count": len(catalogs["herbaceous"]),
        "appendix_2_duplicate_names": ["麦冬", "牛尾菜"],
        "appendix_3_count": len(catalogs["bryophytes"]),
        "appendix_7_count": len(extracted["traits"]),
        "appendix_7_note": "报告正文写40种，附录7实际39种，本页按附录7展示",
        "pca_explained_variance": pca["explained_variance"],
    }
    return {
        "catalogs": catalogs,
        "functional_traits": {"traits": extracted["traits"], "pca": pca},
        "report": report,
    }
