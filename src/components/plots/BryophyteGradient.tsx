import type { GradientData } from "../../types";
import GradientChart from "./GradientChart";

export default function BryophyteGradient({ data }: { data: GradientData["bryophytes"] }) {
  const elevations = [...data.elevations].sort((a, b) => a.elevation - b.elevation);
  const option = {
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 600, max: 1620 },
    yAxis: { type: "value" as const, name: "苔藓物种丰富度（种）", scale: true },
    series: [{
      name: "苔藓物种丰富度（种）",
      type: "line" as const,
      data: elevations.map(item => [item.elevation, item.richness]),
      symbolSize: 8,
    }],
  };
  return <>
    <div className="gradient-heading"><h3>苔藓物种丰富度随海拔变化</h3></div>
    <div className="bryophyte-chart"><GradientChart option={option} label="苔藓物种丰富度（种）随海拔变化点线图" /></div>
    <details className="gradient-data">
      <summary>查看苔藓种数汇总表</summary>
      <div className="table-scroll"><table className="data-table bryophyte-richness-table"><thead><tr><th>样地</th><th>标准海拔（m）</th><th>原始海拔（m）</th><th>丰富度（种）</th></tr></thead><tbody>{elevations.map(item => <tr key={item.plot_id}><td>{item.plot_id}</td><td>{item.elevation}</td><td>{item.recorded_elevation_m}</td><td>{item.richness}</td></tr>)}</tbody></table></div>
    </details>
    <p className="gradient-method-note">分布矩阵中0表示未记录、1表示有记录。原始调查海拔{elevations.map(item => item.recorded_elevation_m).join("、")} m，分别对应{elevations.map(item => item.plot_id).join("、")}的标准样地海拔。</p>
  </>;
}
