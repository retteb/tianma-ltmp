import { useEffect, useRef } from "react";
import type { ECharts } from "echarts/core";
import type { GrowthRecord } from "../../types";
import type { GrowthCompareResult } from "../../lib/compareData";
import { BASE_OPTION, CHART_COLORS, echarts } from "../../lib/chartTheme";
import { summarizeSpeciesAnnualGrowthDistribution } from "../../lib/annualGrowth";

interface GrowthChartProps {
  records?: GrowthRecord[];
  comparison?: GrowthCompareResult;
  mode?: "single" | "compare-plots" | "compare-years";
  onChartReady?: (chart: ECharts | null) => void;
}

export default function GrowthChart({
  records = [],
  comparison,
  mode = "single",
  onChartReady,
}: GrowthChartProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    onChartReady?.(chart);

    if (mode === "single") {
      const groups = summarizeSpeciesAnnualGrowthDistribution(records);
      chart.setOption({
        ...BASE_OPTION,
        color: CHART_COLORS,
        tooltip: {
          trigger: "item",
          formatter: (params: unknown) => {
            const item = params as { seriesType: string; name: string; value: number[] };
            if (item.seriesType === "boxplot") {
              const [min, q1, median, q3, max] = item.value;
              const group = groups.find((entry) => entry.species === item.name);
              return `${item.name}<br/>观测个体数 ${group?.tree_count ?? 0} 株<br/>最大值 ${max}<br/>上四分位 ${q3}<br/>中位数 ${median}<br/>下四分位 ${q1}<br/>最小值 ${min}`;
            }
            return `${item.name}<br/>匿名个体年胸径生长量 ${item.value[1]} cm/年`;
          },
        },
        xAxis: {
          type: "category",
          data: groups.map((item) => item.species),
          axisLabel: { rotate: 35, hideOverlap: true },
        },
        yAxis: { type: "value", name: "年胸径生长量（cm/年）", scale: true },
        series: [
          {
            name: "物种分布",
            type: "boxplot",
            data: groups.map((item) => item.box),
            itemStyle: { color: "#e7ebe1", borderColor: "#245a47", borderWidth: 2 },
          },
          {
            name: "匿名个体",
            type: "scatter",
            data: groups.flatMap((group, index) =>
              group.points.map((point) => [index + point.jitter, point.value]),
            ),
            symbolSize: 7,
            itemStyle: { color: "#b07825", opacity: 0.72 },
          },
        ],
      });
    } else if (comparison) {
      chart.setOption({
        ...BASE_OPTION,
        color: CHART_COLORS,
        legend: { data: comparison.series.map((s) => s.name) },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: (params: unknown) => {
            const items = params as { seriesIndex: number; dataIndex: number; seriesName: string; value: number | null; axisValueLabel: string }[];
            if (!Array.isArray(items) || !items.length) return "";
            const header = items[0].axisValueLabel;
            const lines = items.map((entry) => {
              const count = comparison.series[entry.seriesIndex]?.counts[entry.dataIndex] ?? 0;
              const val = entry.value === null || entry.value === undefined ? "无记录" : `${entry.value} cm/年（观测个体数 ${count} 株）`;
              return `${entry.seriesName}：${val}`;
            });
            return `${header}<br/>${lines.join("<br/>")}`;
          },
        },
        xAxis: {
          type: "category",
          data: comparison.species,
          axisLabel: { rotate: 35, hideOverlap: true },
        },
        yAxis: { type: "value", name: "年胸径生长量中位数（cm/年）", scale: true },
        series: comparison.series.map((s) => ({
          name: s.name,
          type: "bar" as const,
          data: s.values,
        })),
      });
    }

    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : undefined;
    observer?.observe(ref.current);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      onChartReady?.(null);
      chart.dispose();
    };
  }, [records, comparison, mode, onChartReady]);

  const ariaLabel =
    mode === "compare-plots"
      ? "多海拔样地各物种年胸径生长量中位数对比柱状图"
      : mode === "compare-years"
        ? "2023至2025年各物种年胸径生长量中位数跨年对比柱状图"
        : "各物种年胸径生长量箱线图与匿名个体抖动散点";

  return <div className="chart-canvas" ref={ref} role="img" aria-label={ariaLabel} />;
}
