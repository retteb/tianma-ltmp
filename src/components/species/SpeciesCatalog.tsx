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
const COLUMNS = ["中文名", "拉丁名", "科中文名", "科拉丁名", "属中文名", "属拉丁名"];

export default function SpeciesCatalog({
  plants,
  taxa,
  links,
}: {
  plants: Record<"woody" | "herbaceous" | "bryophytes", PlantCatalogRecord[]>;
  taxa: Taxon[];
  links: Record<string, string>;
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

  function elevationLink(item: PlantCatalogRecord | Taxon) {
    const key = "id" in item
      ? `${category}:${item.id}`
      : JSON.stringify([category, item.name, item.latin_name]);
    const id = links[key];
    if (!id) return null;
    const params = new URLSearchParams({ topic: "species", group: category, taxa: id });
    return <a data-elevation="" href={`../data/?${params}`} aria-label={`查看海拔记录（${item.name}）`}>查看海拔记录</a>;
  }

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
        {category === "herbaceous" && <p>本期仅提供草本名录，暂无对应海拔记录。</p>}
        <div className="catalog-controls">
          <label>
            搜索名录
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="中文名、拉丁名、科或属" />
          </label>
          {query && <button type="button" className="button-reset" onClick={() => setQuery("")}>重置筛选</button>}
        </div>
        <p className="catalog-count" aria-live="polite">当前显示 {filtered.length} / {records.length} 条记录</p>
        <div className="table-scroll">
          <table className="data-table catalog-table">
            <thead><tr>{COLUMNS.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{filtered.map(item => <tr key={`${item.name}-${item.latin_name}`}>
              <td data-label={COLUMNS[0]}>{item.name}{elevationLink(item)}</td>
              <td data-label={COLUMNS[1]}><i>{item.latin_name}</i></td>
              <td data-label={COLUMNS[2]}>{item.family || "—"}</td>
              <td data-label={COLUMNS[3]}>{item.family_latin || "—"}</td>
              <td data-label={COLUMNS[4]}>{item.genus || "—"}</td>
              <td data-label={COLUMNS[5]}>{item.genus_latin || "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="error-state">没有符合当前条件的记录，请调整搜索词。</p>}
    </section>
  </div>;
}
