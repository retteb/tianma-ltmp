from __future__ import annotations

import csv
from datetime import date
from html import unescape
from http.cookiejar import CookieJar
import json
import re
import urllib.parse
import urllib.request

from .species import SpeciesCatalog

FIELDS = [
    "accepted_latin_name", "family", "family_latin", "genus", "genus_latin",
    "taxonomy_source", "taxonomy_source_url", "taxonomy_secondary_source_url", "taxonomy_match_status", "taxonomy_query_date",
]


def load_taxonomy_records(source_path, overrides_path) -> list[dict]:
    records = json.loads(source_path.read_text(encoding="utf-8"))
    by_original_name = {record["original_latin_name"]: record for record in records}
    if overrides_path.exists():
        with overrides_path.open(encoding="utf-8-sig", newline="") as handle:
            for override in csv.DictReader(handle):
                original_name = override.pop("original_latin_name")
                record = by_original_name.setdefault(original_name, {"original_latin_name": original_name})
                record.update({key: value for key, value in override.items() if value is not None})
    return list(by_original_name.values())


def enrich_animal_taxonomy(catalog: SpeciesCatalog, records: list[dict]) -> SpeciesCatalog:
    by_original_name = {record["original_latin_name"]: record for record in records}
    for taxon in catalog.taxa:
        taxon.original_latin_name = taxon.latin_name
        record = by_original_name.get(taxon.latin_name)
        if record is None:
            taxon.taxonomy_match_status = "unmatched"
            continue
        for field in FIELDS:
            setattr(taxon, field, record.get(field, ""))
    return catalog


def _plain_text(html: str) -> str:
    text = re.sub(r"<script\b.*?</script>|<style\b.*?</style>", "", html, flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", unescape(text)).strip()


def parse_sp2000_detail(html: str) -> dict:
    text = _plain_text(html)
    family = re.search(r"科\s+([A-Z][A-Za-z-]+)\s+-\s+([^\s(]+)", text)
    genus = re.search(r"属\s+([A-Z][A-Za-z-]+)\s+-\s+([^\s(]+)", text)
    if not family or not genus:
        raise ValueError("SP2000 detail lacks family or genus taxonomy")
    return {"family": family.group(2), "family_latin": family.group(1), "genus": genus.group(2), "genus_latin": genus.group(1)}


def fetch_sp2000_taxonomy(latin_name: str, query_date: str | None = None) -> dict:
    base = "http://www.sp2000.org.cn"
    headers = {"User-Agent": "Mozilla/5.0", "X-Requested-With": "XMLHttpRequest"}
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))
    form_url = f"{base}/search/search_for_scientific_names"
    form = opener.open(urllib.request.Request(form_url, headers=headers), timeout=30).read().decode("utf-8", "replace")
    csrf = re.search(r'name="_csrf" value="([^"]+)"', form)
    if not csrf:
        raise ValueError("SP2000 search form lacks CSRF token")
    payload = urllib.parse.urlencode({"search_text": latin_name, "match_option": "fuzzy", "_csrf": csrf.group(1)}).encode()
    result = opener.open(urllib.request.Request(f"{base}/search/search_for_scientific_names_results", data=payload, headers=headers), timeout=30).read().decode("utf-8", "replace")
    table_match = re.search(r'data-url="([^"]+)"', result)
    if not table_match:
        raise ValueError(f"SP2000 result table missing for {latin_name}")
    table_url = urllib.parse.urljoin(base, unescape(table_match.group(1)))
    separator = "&" if "?" in table_url else "?"
    table_url += separator + urllib.parse.urlencode({"limit": 100, "offset": 0})
    rows = json.loads(opener.open(urllib.request.Request(table_url, headers=headers), timeout=30).read().decode("utf-8"))["rows"]
    accepted = None
    for row in rows:
        full_name = _plain_text(row["full_name"])
        if re.match(rf"^{re.escape(latin_name)}(?:\s|$)", full_name) and _plain_text(row["name_status"]) == "接受名":
            accepted = row
            break
    if accepted is None:
        raise ValueError(f"No exact accepted SP2000 record for {latin_name}")
    detail_path = re.search(r"href='([^']+)'", accepted["show_details"]).group(1)
    detail_url = urllib.parse.urljoin(base, detail_path)
    detail = opener.open(urllib.request.Request(detail_url, headers=headers), timeout=30).read().decode("utf-8", "replace")
    return {
        "original_latin_name": latin_name,
        "accepted_latin_name": latin_name,
        **parse_sp2000_detail(detail),
        "taxonomy_source": "Species 2000 China Node",
        "taxonomy_source_url": detail_url,
        "taxonomy_match_status": "exact",
        "taxonomy_query_date": query_date or date.today().isoformat(),
    }
