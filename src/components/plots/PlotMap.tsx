import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MapPoint } from "../../types";
import { clientUrl } from "../../config/site";

const TILE_TIMEOUT_MS = 8000;

export default function PlotMap({ points, active, onSelect }: { points: MapPoint[]; active: string; onSelect: (id: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<Record<string, CircleMarker>>({});
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const ordered = [...points].sort((a, b) => a.elevation - b.elevation);

  useEffect(() => {
    let disposed = false;
    let fallbackTimer: number | undefined;
    async function initialize() {
      if (!container.current || map.current) return;
      const L = await import("leaflet");
      if (disposed || !container.current) return;
      const instance = L.map(container.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
      map.current = instance;
      let tileLoaded = false;
      let tileErrors = 0;
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      });
      const showFallback = () => {
        if (disposed || tileLoaded) return;
        window.clearTimeout(fallbackTimer);
        setFailed(true);
        setReady(false);
      };
      tiles.on("tileload", () => {
        tileLoaded = true;
        tileErrors = 0;
        window.clearTimeout(fallbackTimer);
        if (!disposed) setFailed(false);
      });
      tiles.on("tileerror", () => {
        tileErrors += 1;
        if (tileErrors >= 3) showFallback();
      });
      tiles.addTo(instance);
      fallbackTimer = window.setTimeout(showFallback, TILE_TIMEOUT_MS);
      const bounds = L.latLngBounds(points.map(point => [point.coordinates[1], point.coordinates[0]] as [number, number]));
      points.forEach(point => {
        const marker = L.circleMarker([point.coordinates[1], point.coordinates[0]], {
          radius: 7, color: "#153f32", weight: 2, fillColor: "#f6f4ed", fillOpacity: 1,
        }).addTo(instance);
        marker.bindTooltip(`${point.plot_id} · ${Math.round(point.elevation)} m（概化位置）`, { direction: "top", offset: [0, -5] });
        marker.on("click", () => onSelect(point.plot_id));
        markers.current[point.plot_id] = marker;
      });
      instance.fitBounds(bounds, { padding: [45, 45], maxZoom: 13 });
      instance.whenReady(() => { if (!disposed && !tileLoaded) setReady(true); });
    }
    initialize().catch(() => { if (!disposed) { setFailed(true); setReady(false); } });
    return () => { disposed = true; window.clearTimeout(fallbackTimer); map.current?.remove(); map.current = null; markers.current = {}; };
  }, [points, retry]);

  useEffect(() => {
    for (const [id, marker] of Object.entries(markers.current)) {
      const selected = id === active;
      marker.setStyle({ color: selected ? "#8a5a12" : "#153f32", fillColor: selected ? "#b07825" : "#f6f4ed", radius: selected ? 9 : 7 });
      if (selected) marker.openTooltip(); else marker.closeTooltip();
    }
  }, [active, ready]);

  function retryMap() {
    setFailed(false);
    setReady(false);
    setRetry(value => value + 1);
  }

  return <div className="plot-map" aria-label="十个固定样地地理分布图">
    <div className="plot-map-meta"><span>安徽省六安市金寨县 · 天堂寨</span><span>样地点位概化至约百米</span></div>
    <div className="public-map-shell">
      <div ref={container} className="public-map" data-map-ready={ready} style={{ visibility: failed ? "hidden" : "visible" }} role="region" aria-label="OpenStreetMap样地分布地图"></div>
      {!ready && !failed && <div className="public-map-loading">正在加载公开地图底图…</div>}
      {failed && <><img className="plot-map-fallback" src={clientUrl("media/plot-distribution.webp", import.meta.env.BASE_URL)} alt="天马保护区十个长期观测样地的地形高程与点位分布图" /><button className="button map-retry" onClick={retryMap}>重试公开地图</button></>}
    </div>
    <div className="plot-map-selector" aria-label="选择样地">{ordered.map(point => <button key={point.plot_id} aria-pressed={active === point.plot_id} onClick={() => onSelect(point.plot_id)}><b>{point.plot_id}</b><small>{Math.round(point.elevation)} m</small></button>)}</div>
    <div className="plot-map-footer"><span>公开底图 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>；点位为约百米概化位置，不用于精确导航；底图加载失败时显示研究报告地形图。</span></div>
  </div>;
}
