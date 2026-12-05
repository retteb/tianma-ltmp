import { useEffect, useRef, useState } from "react";
import type { MapPoint, Plot } from "../../types";
import ElevationRail from "./ElevationRail";
import TerrainIllustration from "./TerrainIllustration";
import PlotMap from "./PlotMap";
import { dataHref, parsePlotQuery, plotDetailHref, speciesHref } from "../../lib/queryState";

export default function ElevationExplorer({ plots, points }: { plots: Plot[]; points: MapPoint[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(plots[0].id);
  const [tab, setTab] = useState<"map" | "profile" | "terrain">("map");
  const plot = plots.find((item) => item.id === active) || plots[0];

  useEffect(() => {
    root.current?.setAttribute("data-hydrated", "true");
  }, []);

  useEffect(() => {
    const query = parsePlotQuery(window.location.search).plot;
    if (query) setActive(query);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("plot", active);
    window.history.replaceState({}, "", url);
  }, [active]);

  function select(id: string) {
    setActive(id);
    if (window.innerWidth < 900) {
      window.setTimeout(() => document.getElementById("plot-detail")?.scrollIntoView({ block: "start" }), 0);
    }
  }

  return (
    <div className="plot-explorer" ref={root}>
      <div className="plot-controls">
        <div className="plot-tabs" role="tablist" aria-label="样地视图">
          <button role="tab" aria-selected={tab === "map"} onClick={() => setTab("map")}>
            地理分布
          </button>
          <button role="tab" aria-selected={tab === "profile"} onClick={() => setTab("profile")}>
            海拔剖面
          </button>
          <button role="tab" aria-selected={tab === "terrain"} onClick={() => setTab("terrain")}>
            地形示意
          </button>
        </div>
        {tab === "map" ? (
          <PlotMap points={points} active={active} onSelect={select} />
        ) : tab === "profile" ? (
          <ElevationRail plots={plots} active={active} onSelect={select} />
        ) : (
          <TerrainIllustration plots={plots} active={active} onSelect={select} />
        )}
      </div>
      <article className="plot-detail" id="plot-detail" aria-live="polite">
        <span className="kicker">FIXED MONITORING PLOT</span>
        <div className="plot-elevation">
          {Math.round(plot.standard_elevation_m)}
          <small> m</small>
        </div>
        <h2>{plot.id}</h2>
        <p className="vegetation">{plot.vegetation}</p>
        <dl>
          <div>
            <dt>样地面积</dt>
            <dd>{plot.area_m2} m²</dd>
          </div>
          <div>
            <dt>优势种</dt>
            <dd>{plot.dominant_species_zh}</dd>
          </div>
          <div>
            <dt>调查档案</dt>
            <dd>{plot.census_year}年</dd>
          </div>
        </dl>
        <div className="actions">
          <a className="button" href={dataHref(plot.id)}>
            查看监测数据
          </a>
          <a className="button secondary" href={plotDetailHref(plot.id)}>
            样地档案
          </a>
          <a className="button secondary" href={speciesHref(plot.id)}>
            查看关联物种
          </a>
        </div>
        <p className="source-note">关联物种按红外相机海拔层级整理，不表示相机与该样地位于同一地点。</p>
      </article>
    </div>
  );
}
