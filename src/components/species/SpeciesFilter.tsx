import { useEffect, useRef, useState } from "react";
import type { MediaRecord, Plot, Taxon } from "../../types";
import { clientUrl } from "../../config/site";
import { SPECIES_PLOT_PARAM, parsePlotQuery, safeReplaceUrl } from "../../lib/queryState";

export default function SpeciesFilter({
  taxa,
  media,
  plots,
  lockedGroup,
}: {
  taxa: Taxon[];
  media: MediaRecord[];
  plots: Plot[];
  lockedGroup?: "鸟类" | "兽类";
}) {
  const root = useRef<HTMLDivElement>(null);
  const [grade, setGrade] = useState("");
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [plot, setPlot] = useState("");

  useEffect(() => {
    root.current?.setAttribute("data-hydrated", "true");
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setPlot(
      parsePlotQuery(window.location.search).plot ||
        parsePlotQuery(window.location.search, SPECIES_PLOT_PARAM).plot ||
        "",
    );
    setGrade(params.get("grade") || "");
    setGroup(params.get("group") || "");
    setQuery(params.get("q") || "");
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete(SPECIES_PLOT_PARAM);
    for (const [key, value] of Object.entries({ plot, grade, group, q: query })) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    safeReplaceUrl(url);
  }, [plot, grade, group, query]);

  const effectiveGroup = lockedGroup ?? group;
  const identifiedTaxa = taxa.filter((taxon) => taxon.identified && (!lockedGroup || taxon.group === lockedGroup));
  const activePlot = plots.find((item) => item.id === plot);
  const hasFilters = Boolean(query || group || grade || plot);

  function visible(taxon: Taxon) {
    return (
      taxon.identified &&
      (!grade || taxon.national_grade === grade) &&
      (!effectiveGroup || taxon.group === effectiveGroup) &&
      (!query || `${taxon.name} ${taxon.latin_name} ${taxon.family} ${taxon.family_latin} ${taxon.genus} ${taxon.genus_latin}`.toLowerCase().includes(query.toLowerCase())) &&
      (!activePlot ||
        taxon.recorded_elevations_m.includes(Math.round(activePlot.standard_elevation_m)))
    );
  }

  function resetFilters() {
    setQuery("");
    setGroup("");
    setGrade("");
    setPlot("");
  }

  const shown = identifiedTaxa.filter(visible).length;

  return (
    <div ref={root} className="species-app">
      <div className="species-filters">
        <label>
          搜索物种
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="中文名或拉丁名"
          />
        </label>
        {!lockedGroup && <label>
          类群
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">全部类群</option>
            <option>兽类</option>
            <option>鸟类</option>
          </select>
        </label>}
        <label>
          保护等级
          <select value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="">全部等级</option>
            <option value="一级">国家一级</option>
            <option value="二级">国家二级</option>
          </select>
        </label>
        <label>
          关联样地
          <select value={plot} onChange={(e) => setPlot(e.target.value)}>
            <option value="">全部海拔</option>
            {plots.map((item) => (
              <option key={item.id} value={item.id}>
                {Math.round(item.standard_elevation_m)} m · {item.id}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="species-status-bar" aria-live="polite">
        <span className="species-count">
          当前匹配 <strong>{shown}</strong> / {identifiedTaxa.length} 种
        </span>
        {hasFilters && (
          <button type="button" className="button-reset" onClick={resetFilters}>
            重置筛选
          </button>
        )}
      </div>

      {activePlot && (
        <p className="chart-caption">
          正在显示{activePlot.id}样地（海拔{Math.round(activePlot.standard_elevation_m)}米）内的相机记录。
        </p>
      )}

      <div className="species-grid">
        {identifiedTaxa.map((taxon) => {
          const photo = media.find((item) => item.species_name === taxon.name);
          return (
            <article className="species-card" key={taxon.id} hidden={!visible(taxon)}>
              {photo ? (
                <img
                  src={clientUrl(photo.thumbnail_src, import.meta.env.BASE_URL)}
                  alt={photo.alt_text}
                  loading="lazy"
                />
              ) : (
                <div className="photo-unavailable">暂未提供经整理的代表照片</div>
              )}
              <div className="species-card-body">
                <div className="species-tags">
                  <span>{taxon.group}</span>
                  <span>国家保护等级：{taxon.national_grade || "否"}</span>
                  <span>中国特有种：{taxon.endemic ? "是" : "否"}</span>
                  <span>{taxon.red_list_status || "—"}</span>
                </div>
                <h3>{taxon.name}</h3>
                <p className="latin">{taxon.latin_name || "分类鉴定待完善"}</p>
                <p className="taxonomy">科：{taxon.family} / <i>{taxon.family_latin}</i><br />属：{taxon.genus} / <i>{taxon.genus_latin}</i></p>
                <p className="elevations">
                  {taxon.recorded_elevations_m.length
                    ? `记录海拔：${taxon.recorded_elevations_m.join("、")} m`
                    : "汇总名录记录"}
                </p>
                <a href={clientUrl(`/species/${taxon.id}/`, import.meta.env.BASE_URL)}>
                  查看物种档案 →
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {shown === 0 && (
        <div className="error-state">
          <p>没有符合当前条件的记录，请调整或清除筛选。</p>
          <button type="button" className="button" onClick={resetFilters}>
            清除全部筛选
          </button>
        </div>
      )}
    </div>
  );
}
