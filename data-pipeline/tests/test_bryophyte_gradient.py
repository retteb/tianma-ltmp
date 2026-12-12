from pathlib import Path

import pandas as pd

import json

from tianma_pipeline.bryophyte_gradient import build_bryophyte_dataset, reconcile_bryophyte_taxonomy
from tianma_pipeline.models import load_plots


def test_xlsx_names_drive_catalog_and_elevation_distribution():
    frame = pd.DataFrame({
        "Species name": ["Anomodon tristis (Ces.) Sull. & Lesq.", "Unknownia testingii Author"],
        "647 m": [0, 1],
        "692 m": [1, 0],
    })
    report_catalog = [{
        "name": "暗绿多枝藓", "latin_name": "Haplohymenium triste (Ces.) Kindb.",
        "accepted_latin_name": "Anomodon tristis", "family": "牛舌藓科",
        "family_latin": "Anomodontaceae", "genus": "牛舌藓属", "genus_latin": "Anomodon",
    }]
    taxonomy = [{
        "original_latin_name": "Haplohymenium triste", "accepted_latin_name": "Anomodon tristis",
        "chinese_name": "暗绿多枝藓", "family": "牛舌藓科", "family_latin": "Anomodontaceae",
        "genus": "牛舌藓属", "genus_latin": "Anomodon", "taxonomy_source": "Species 2000 China Node",
        "taxonomy_source_url": "http://example.test/anomodon", "taxonomy_match_status": "exact",
        "taxonomy_query_date": "2026-12-09",
    }, {
        "original_latin_name": "Anomodon tristis", "accepted_latin_name": "Anomodon tristis",
        "chinese_name": "暗绿多枝藓", "family": "牛舌藓科", "family_latin": "Updatedaceae",
        "genus": "牛舌藓属", "genus_latin": "Anomodon", "taxonomy_source": "GBIF",
        "taxonomy_source_url": "http://example.test/anomodon-current", "taxonomy_match_status": "exact",
        "taxonomy_query_date": "2026-12-09",
    }]
    plots = load_plots(Path(__file__).parents[2] / "config" / "plot_aliases.csv")
    result = build_bryophyte_dataset(frame, plots, report_catalog, taxonomy)
    assert result["catalog"][0]["name"] == "暗绿多枝藓"
    assert result["catalog"][0]["latin_name"] == "Anomodon tristis (Ces.) Sull. & Lesq."
    assert result["catalog"][0]["original_latin_name"] == "Haplohymenium triste (Ces.) Kindb."
    assert result["catalog"][0]["family_latin"] == "Updatedaceae"
    assert result["gradient"]["elevations"] == [
        {"plot_id": "TTZ-10", "elevation": 630.22, "recorded_elevation_m": 647, "richness": 1},
        {"plot_id": "TTZ-9", "elevation": 676.74, "recorded_elevation_m": 692, "richness": 1},
    ]
    assert result["gradient"]["species"][0]["presence"] == [0, 1]
    assert result["gradient"]["species"][0]["latin_name"] == result["catalog"][0]["latin_name"]
    assert result["gradient"]["species"][1]["name"] == "Unknownia testingii"
    assert result["catalog"][1]["taxonomy_match_status"] == "unmatched"


def test_reconcile_updates_current_genus_and_blanks_unverified_chinese(tmp_path):
    gbif = tmp_path / "gbif.json"
    gbif.write_text(json.dumps([
        {"xlsx_name": "Brideliella wahlenbergii", "match": {"usageKey": 1, "status": "ACCEPTED", "rank": "SPECIES", "family": "Rhabdoweisiaceae", "genus": "Brideliella"}},
        {"xlsx_name": "Bryochenea vestitissima", "match": {"usageKey": 2, "status": "ACCEPTED", "rank": "SPECIES", "family": "Helodiaceae", "genus": "Bryochenea"}},
        {"xlsx_name": "Forsstroemia flexiramea", "match": {"usageKey": 3, "status": "ACCEPTED", "rank": "SPECIES", "family": "Neckeraceae", "genus": "Forsstroemia"}},
    ]), encoding="utf-8")
    iplant = tmp_path / "iplant.json"
    iplant.write_text(json.dumps([
        {"genus_latin": "Brideliella", "chinese_name": "Brideliella", "classification": {}, "url": "http://example.test/brideliella"},
        {"genus_latin": "Bryochenea", "chinese_name": "", "classification": {"faml": "Thuidiaceae", "famctxt": "羽藓科"}, "url": "http://example.test/bryochenea"},
        {"genus_latin": "Forsstroemia", "chinese_name": "残齿藓属", "classification": {"faml": "Neckeraceae", "famctxt": "平藓科"}, "url": "http://example.test/forsstroemia"},
    ]), encoding="utf-8")
    catalog = [
        {"latin_name": "Brideliella wahlenbergii (Brid.) Fedosov", "accepted_latin_name": "Brideliella wahlenbergii", "family": "粗石藓科", "family_latin": "Rhabdoweisiaceae", "genus": "曲背藓属", "genus_latin": "Oncophorus", "taxonomy_match_status": "exact"},
        {"latin_name": "Bryochenea vestitissima (Besch.) Touw", "accepted_latin_name": "Bryochenea vestitissima", "family": "薄罗藓科", "family_latin": "Leskeaceae", "genus": "细羽藓属", "genus_latin": "Cyrto-hypnum", "taxonomy_match_status": "exact"},
        {"latin_name": "Forsstroemia flexiramea (Cardot) Enroth", "accepted_latin_name": "Forsstroemia flexiramea", "family": "平藓科", "family_latin": "Neckeraceae", "genus": "平藓属", "genus_latin": "Neckera", "taxonomy_match_status": "exact"},
    ]
    result = reconcile_bryophyte_taxonomy(catalog, gbif, iplant)
    assert result[0]["genus_latin"] == "Brideliella"
    assert result[0]["genus"] == ""
    assert result[0]["family"] == "粗石藓科"
    assert result[0]["taxonomy_match_status"] == "partial"
    assert result[1]["family_latin"] == "Helodiaceae"
    assert result[1]["family"] == ""
    assert result[1]["genus"] == ""
    assert result[1]["taxonomy_match_status"] == "partial"
    assert result[2]["genus_latin"] == "Forsstroemia"
    assert result[2]["genus"] == "残齿藓属"
    assert result[2]["family"] == "平藓科"
    assert result[2]["taxonomy_match_status"] == "updated-name+crosscheck"
