import type { Plot } from "../../types";
export default function ElevationRail({ plots, active, onSelect }: { plots: Plot[]; active: string; onSelect: (id: string) => void }) {
  return <div className="elevation-rail" aria-label="选择样地海拔">{[...plots].reverse().map(plot => <button key={plot.id} aria-pressed={active === plot.id} onClick={() => onSelect(plot.id)}><span className="rail-point" /><strong>{Math.round(plot.standard_elevation_m)}<small> m</small></strong><span>{plot.id}</span></button>)}</div>;
}
