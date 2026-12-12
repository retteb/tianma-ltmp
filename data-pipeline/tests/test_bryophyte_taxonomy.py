from tianma_pipeline.bryophyte_taxonomy import canonical_scientific_name, enrich_bryophyte_taxonomy


def test_canonical_scientific_name_removes_authors_and_retains_infraspecific_rank():
    assert canonical_scientific_name("Blepharostoma trichophyllum (L.) Dumort.") == "Blepharostoma trichophyllum"
    assert canonical_scientific_name("Scapania ligulata subsp. stephanii (Müll. Frib.) Potemkin") == "Scapania ligulata subsp. stephanii"
    assert canonical_scientific_name("Cryptolophocolea\u00a0compacta (Mitt.) L.Söderstr.") == "Cryptolophocolea compacta"


def test_bryophyte_enrichment_preserves_report_name_and_adds_traceable_taxonomy():
    rows = [{"name": "睫毛苔", "latin_name": "Blepharostoma trichophyllum (L.) Dumort."}]
    source = [{
        "original_latin_name": "Blepharostoma trichophyllum",
        "accepted_latin_name": "Blepharostoma trichophyllum",
        "family": "睫毛苔科", "family_latin": "Blepharostomataceae",
        "genus": "睫毛苔属", "genus_latin": "Blepharostoma",
        "taxonomy_source": "Species 2000 China Node",
        "taxonomy_source_url": "http://example.test/blepharostoma",
        "taxonomy_match_status": "exact", "taxonomy_query_date": "2026-12-09",
    }]
    enriched = enrich_bryophyte_taxonomy(rows, source)
    assert enriched[0]["latin_name"] == "Blepharostoma trichophyllum (L.) Dumort."
    assert enriched[0]["original_latin_name"] == "Blepharostoma trichophyllum (L.) Dumort."
    assert enriched[0]["family_latin"] == "Blepharostomataceae"
    assert enriched[0]["genus"] == "睫毛苔属"
    assert enriched[0]["taxonomy_source_url"] == "http://example.test/blepharostoma"


def test_unmatched_bryophyte_is_flagged_without_guessing():
    rows = [{"name": "测试苔", "latin_name": "Unknownia testingii Author"}]
    enriched = enrich_bryophyte_taxonomy(rows, [])
    assert enriched[0]["taxonomy_match_status"] == "unmatched"
    assert enriched[0]["family_latin"] == ""
    assert enriched[0]["genus_latin"] == ""
