from __future__ import annotations

import re

TAXONOMY_FIELDS = [
    "accepted_latin_name", "family", "family_latin", "genus", "genus_latin",
    "taxonomy_source", "taxonomy_source_url", "taxonomy_secondary_source_url",
    "taxonomy_match_status", "taxonomy_query_date",
]


def canonical_scientific_name(latin_name: str) -> str:
    match = re.match(
        r"^([A-Z][A-Za-z-]+\s+[a-z][a-z-]+(?:\s+(?:subsp\.|var\.)\s+[a-z][a-z-]+)?)",
        latin_name.strip(),
    )
    if not match:
        raise ValueError(f"Cannot parse scientific name: {latin_name}")
    return re.sub(r"\s+", " ", match.group(1))


def enrich_bryophyte_taxonomy(records: list[dict], taxonomy_records: list[dict]) -> list[dict]:
    by_canonical_name = {record["original_latin_name"]: record for record in taxonomy_records}
    enriched = []
    for record in records:
        item = record.copy()
        original_latin_name = item["latin_name"]
        item["original_latin_name"] = original_latin_name
        source = by_canonical_name.get(canonical_scientific_name(original_latin_name))
        if source is None:
            item.update({
                "accepted_latin_name": "", "family": "", "family_latin": "",
                "genus": "", "genus_latin": "", "taxonomy_source": "",
                "taxonomy_source_url": "", "taxonomy_secondary_source_url": "",
                "taxonomy_match_status": "unmatched", "taxonomy_query_date": "",
            })
        else:
            for field in TAXONOMY_FIELDS:
                item[field] = source.get(field, "")
        enriched.append(item)
    return enriched
