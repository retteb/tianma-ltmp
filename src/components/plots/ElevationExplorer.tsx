import { useEffect, useRef, useState } from "react";
import type { MapPoint, Plot } from "../../types";
import PlotMap from "./PlotMap";
import cards from "../../content/forest-card.json";
import { dataHref, parsePlotQuery, plotDetailHref, safeReplaceUrl } from "../../lib/queryState";

export default function ElevationExplorer({ plots, points }: { plots: Plot[]; points: MapPoint[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(plots[0].id);
  const plot = plots.find((item) => item.id === active) || plots[0];
  const site = cards[plot.id as keyof typeof cards];

  useEffect(() => {
    root.current?.setAttribute("data-hydrated", "true");
  }, []);

  useEffect(() => {
    const query = parsePlotQuery(window.location.search).plot;
    if (query) setActive(query);
  }, []);

  function select(id: string) {
    setActive(id);
    const url = new URL(window.location.href);
    url.searchParams.set("plot", id);
    safeReplaceUrl(url);
    if (window.innerWidth < 900) {
      window.setTimeout(() => document.getElementById("plot-detail")?.scrollIntoView({ block: "start" }), 0);
    }
  }

  return (
    <div className="plot-explorer" ref={root}>
      <div className="plot-controls">
        <PlotMap points={points} active={active} onSelect={select} />
      </div>
      <article className="plot-detail" id="plot-detail" aria-live="polite">
        <span className="kicker">FIXED MONITORING PLOT</span>
        <div className="plot-elevation">
          {Math.round(plot.standard_elevation_m)}
          <small> m</small>
        </div>
        <h3>{plot.id}</h3>
        <p className="vegetation">{plot.vegetation}</p>
        <dl className="plot-facts">
          <div>
            <dt>样地面积</dt>
            <dd>{plot.area_m2} m²</dd>
          </div>
          <div>
            <dt>坡度</dt>
            <dd>{site.slope.toFixed(1)}°</dd>
          </div>
          <div>
            <dt>坡向</dt>
            <dd>{site.direction}坡（{site.aspect.toFixed(1)}°）</dd>
          </div>
          <div>
            <dt>冠层高度 H95</dt>
            <dd>{site.note === "周边估算" ? "约 " : ""}{(Math.round(site.h95 * 10) / 10).toFixed(1)} m {site.note && <span className="plot-flag">{site.note}</span>}</dd>
          </div>
          <div>
            <dt>优势种</dt>
            <dd>{plot.dominant_species_zh.split("、").map((name,i,names)=><span style={{display:"inline-block"}} key={name}>{name}{i < names.length-1 ? "、" : ""}</span>)}</dd>
          </div>
          <div>
            <dt>调查时间</dt>
            <dd>{plot.census_year}年</dd>
          </div>
        </dl>
        <p className="plot-source">地形与冠层数据来自 2023 年激光雷达观测。{site.note === "周边估算" ? "本样地无人机覆盖不足，采用框外 5 米缓冲带内的回波高度第 95 百分位。" : "H95 为无人机回波离地高度的第 95 百分位。"}{site.note === "待核验" && "两源地形差异较大，冠层高度待核验。"}</p>
        <div className="actions">
          <a className="button" href={dataHref(plot.id)}>
            查看监测数据
          </a>
          <a className="button secondary" href={plotDetailHref(plot.id)}>
            样地档案
          </a>
        </div>
      </article>
    </div>
  );
}
