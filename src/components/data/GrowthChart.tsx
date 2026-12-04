import { useEffect, useRef } from "react";
import type { GrowthRecord } from "../../types";
import { BASE_OPTION, CHART_COLORS, echarts } from "../../lib/chartTheme";
import { summarizeSpeciesAnnualGrowthDistribution } from "../../lib/annualGrowth";

export default function GrowthChart({ records }: { records: GrowthRecord[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    const groups = summarizeSpeciesAnnualGrowthDistribution(records);
    chart.setOption({
      ...BASE_OPTION,
      color: CHART_COLORS,
      tooltip: { trigger: "item", formatter: (params: unknown) => {
        const item = params as { seriesType: string; name: string; value: number[] };
        if (item.seriesType === "boxplot") {
          const [min, q1, median, q3, max] = item.value;
          const group = groups.find(entry => entry.species === item.name);
          return `${item.name}<br/>观测个体数 ${group?.tree_count ?? 0} 株<br/>最大值 ${max}<br/>上四分位 ${q3}<br/>中位数 ${median}<br/>下四分位 ${q1}<br/>最小值 ${min}`;
        }
        return `${item.name}<br/>匿名个体年胸径生长量 ${item.value[1]} cm/年`;
      } },
      xAxis: { type: "category", data: groups.map(item => item.species), axisLabel: { rotate: 35, hideOverlap: true } },
      yAxis: { type: "value", name: "年胸径生长量（cm/年）", scale: true },
      series: [
        { name: "物种分布", type: "boxplot", data: groups.map(item => item.box), itemStyle: { color: "#e7ebe1", borderColor: "#245a47", borderWidth: 2 } },
        { name: "匿名个体", type: "scatter", data: groups.flatMap((group, index) => group.points.map(point => [index + point.jitter, point.value])), symbolSize: 7, itemStyle: { color: "#b07825", opacity: 0.72 } },
      ],
    });
    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => { window.removeEventListener("resize", resize); chart.dispose(); };
  }, [records]);
  return <div className="chart-canvas" ref={ref} role="img" aria-label="各物种年胸径生长量箱线图与匿名个体抖动散点" />;
}
