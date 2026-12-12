from tianma_pipeline.species import SpeciesCatalog, Taxon
import csv
import json

from tianma_pipeline.animal_taxonomy import enrich_animal_taxonomy, load_taxonomy_records, parse_sp2000_detail


def make_taxon():
    return Taxon(
        id="sp-001", name="大嘴乌鸦", latin_name="Corvus macrorhynchos", order="雀形目", family="鸦科",
        group="鸟类", fauna="P", red_list_status="LC", national_grade="", endemic=False,
        identified=True, recorded_elevations_m=[630],
    )


def test_taxonomy_enrichment_preserves_original_and_adds_source():
    catalog = SpeciesCatalog([make_taxon()])
    record = {
        "original_latin_name": "Corvus macrorhynchos", "accepted_latin_name": "Corvus macrorhynchos",
        "family": "鸦科", "family_latin": "Corvidae", "genus": "鸦属", "genus_latin": "Corvus",
        "taxonomy_source": "Species 2000 China Node", "taxonomy_source_url": "http://www.sp2000.org.cn/species/example",
        "taxonomy_match_status": "exact", "taxonomy_query_date": "2026-12-09",
    }
    enriched = enrich_animal_taxonomy(catalog, [record])
    taxon = enriched.taxa[0]
    assert taxon.family_latin == "Corvidae"
    assert taxon.genus_latin == "Corvus"
    assert taxon.genus == "鸦属"
    assert taxon.taxonomy_source_url.endswith("example")
    assert taxon.original_latin_name == taxon.latin_name == "Corvus macrorhynchos"
    assert taxon.accepted_latin_name == "Corvus macrorhynchos"


def test_unmatched_taxon_is_flagged_without_guessing():
    catalog = SpeciesCatalog([make_taxon()])
    enriched = enrich_animal_taxonomy(catalog, [])
    taxon = enriched.taxa[0]
    assert taxon.taxonomy_match_status == "unmatched"
    assert taxon.family_latin == ""
    assert taxon.genus_latin == ""


def test_sp2000_detail_parser_extracts_chinese_and_latin_taxonomy():
    html = "<div>科 &nbsp; Corvidae &nbsp;-&nbsp; 鸦科 &nbsp; ( yā kē )</div><div>属 &nbsp; Corvus &nbsp;-&nbsp; 鸦属 &nbsp; ( yā shǔ )</div>"
    assert parse_sp2000_detail(html) == {
        "family": "鸦科", "family_latin": "Corvidae", "genus": "鸦属", "genus_latin": "Corvus",
    }


def test_sp2000_detail_parser_accepts_hyphenated_genus():
    html = "<div>科 &nbsp; Thuidiaceae &nbsp;-&nbsp; 羽藓科</div><div>属 &nbsp; Cyrto-hypnum &nbsp;-&nbsp; 多毛藓属</div>"
    assert parse_sp2000_detail(html)["genus_latin"] == "Cyrto-hypnum"


def test_cached_taxonomy_records_merge_manual_crosschecks(tmp_path):
    source = tmp_path / "sp2000.json"
    source.write_text(json.dumps([{
        "original_latin_name": "Corvus macrorhynchos", "accepted_latin_name": "Corvus macrorhynchos",
        "family": "鸦科", "family_latin": "Corvidae", "genus": "鸦属", "genus_latin": "Corvus",
        "taxonomy_source": "Species 2000 China Node", "taxonomy_source_url": "http://example.test/corvus",
        "taxonomy_match_status": "exact", "taxonomy_query_date": "2026-12-09",
    }]), encoding="utf-8")
    overrides = tmp_path / "overrides.csv"
    with overrides.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["original_latin_name", "taxonomy_match_status", "taxonomy_secondary_source_url"])
        writer.writeheader()
        writer.writerow({
            "original_latin_name": "Corvus macrorhynchos",
            "taxonomy_match_status": "exact+genus-crosscheck",
            "taxonomy_secondary_source_url": "http://example.test/corvus-secondary",
        })
    records = load_taxonomy_records(source, overrides)
    assert len(records) == 1
    assert records[0]["family_latin"] == "Corvidae"
    assert records[0]["taxonomy_match_status"] == "exact+genus-crosscheck"
    assert records[0]["taxonomy_secondary_source_url"] == "http://example.test/corvus-secondary"
