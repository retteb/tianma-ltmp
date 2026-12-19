import type { GradientData } from "../../types";
import GradientChart from "./GradientChart";

export default function BeetleGradient({ data }: { data: GradientData["beetles"] }) {
  const { sites, total } = data;
  const peak = Math.max(...sites.map(site => site.richness));
  const peaks = sites.filter(site => site.richness === peak).map(site => site.elevation).join("、");
  const option = {
    grid: { left: 40, right: 24, top: 52, bottom: 54 },
    xAxis: { type: "value" as const, name: "海拔（m）", nameLocation: "middle" as const, nameGap: 30,
      min: 600, max: 1620, axisLabel: { hideOverlap: true } },
    yAxis: { type: "value" as const, name: "形态种数（种）", minInterval: 1, min: 0, max: peak + 2 },
    series: [{
      name: "地表甲虫形态种数",
      type: "line" as const,
      smooth: false,
      symbolSize: 9,
      label: { show: true, position: "top" as const, formatter: "{@[1]}", color: "#174e3c" },
      labelLayout: { hideOverlap: true },
      data: sites.map((site, i) => {
        const below = site.richness <= (sites[i-1]?.richness ?? Infinity)
          && site.richness < (sites[i+1]?.richness ?? -Infinity);
        return { value: [site.elevation, site.richness], label: { position: below ? "bottom" as const : "top" as const } };
      }),
    }],
  };
  return <>
    <div className="gradient-heading beetle-heading">
      <h3>地表甲虫种数随海拔变化</h3>
      <p>2023 年 6 月至 10 月，安徽大学万霞教授团队在本平台共记录 <strong>{total} 个形态种</strong>。海拔 {peaks} m 的样地记录最多，各有 {peak} 种。</p>
    </div>
    <GradientChart option={option} label={`天堂寨地表甲虫形态种数随海拔变化，${peaks} 米样地各记录 ${peak} 种`} />
    <div className="gradient-method-note beetle-source">
      <a href="https://doi.org/10.1002/ece3.11492" target="_blank" rel="noopener noreferrer">Shen 等（2024） · Ecology and Evolution · 10.1002/ece3.11492 ↗</a>
    </div>
  </>;
}
