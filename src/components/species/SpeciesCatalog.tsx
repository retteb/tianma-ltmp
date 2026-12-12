import { useEffect, useRef, useState } from "react";
import type { PlantCatalogRecord, Taxon } from "../../types";

const CATEGORIES = [
  { id: "woody", label: "木本植物" },
  { id: "herbaceous", label: "草本植物" },
  { id: "bryophytes", label: "苔藓植物" },
  { id: "birds", label: "鸟类" },
  { id: "mammals", label: "兽类" },
] as const;

type Category = typeof CATEGORIES[number]["id"];

export default function SpeciesCatalog({
  plants,
  taxa,
}: {
  plants: Record<"woody" | "herbaceous" | "bryophytes", PlantCatalogRecord[]>;
  taxa: Taxon[];
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { root.current?.setAttribute("data-hydrated", "true"); }, []);
  const [category, setCategory] = useState<Category>("woody");
  const [query, setQuery] = useState("");
  const records = category === "birds"
    ? taxa.filter(taxon => taxon.identified && taxon.group === "鸟类")
    : category === "mammals"
      ? taxa.filter(taxon => taxon.identified && taxon.group === "兽类")
      : plants[category];
  const normalized = query.trim().toLowerCase();
  const filtered = records.filter((item) =>
    !normalized || [item.name, item.latin_name, item.family, item.family_latin, item.genus, item.genus_latin]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalized),
  );

  return <div className="species-catalog" ref={root}>
    <div className="catalog-tabs" role="tablist" aria-label="物种名录类群">
      {CATEGORIES.map(item => <button
        key={item.id}
        type="button"
        role="tab"
        aria-selected={category === item.id}
        onClick={() => { setCategory(item.id); setQuery(""); }}
      >{item.label}</button>)}
    </div>

    <section className="catalog-browser">
        <div className="catalog-controls">
          <label>
            搜索名录
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="中文名、拉丁名、科或属" />
          </label>
          {query && <button type="button" className="button-reset" onClick={() => setQuery("")}>重置筛选</button>}
        </div>
        <p className="catalog-count" aria-live="polite">当前显示 {filtered.length} / {records.length} 种</p>
        <div className="table-scroll">
          <table className="data-table catalog-table">
            <thead><tr><th>中文名</th><th>拉丁名</th><th>科中文名</th><th>科拉丁名</th><th>属中文名</th><th>属拉丁名</th></tr></thead>
            <tbody>{filtered.map(item => <tr key={`${item.name}-${item.latin_name}`}>
              <td>{item.name}</td><td><i>{item.latin_name}</i></td><td>{item.family || "—"}</td><td>{item.family_latin || "—"}</td><td>{item.genus || "—"}</td><td>{item.genus_latin || "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="error-state">没有符合当前条件的记录，请调整搜索词。</p>}
    </section>
  </div>;
}
