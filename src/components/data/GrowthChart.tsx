import { useEffect, useRef } from "react";
import type { ECharts } from "echarts/core";
import type { AnnualSpeciesGrowthSummary } from "../../types";
import type { GrowthCompareResult } from "../../lib/compareData";
import { BASE_OPTION, CHART_COLORS, categoryAxis, echarts, valueAxis } from "../../lib/chartTheme";
import { summarizeSpeciesAnnualGrowthDistribution } from "../../lib/annualGrowth";

interface GrowthChartProps {
  records?: AnnualSpeciesGrowthSummary[];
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
        grid: { ...BASE_OPTION.grid, bottom: 78 },
        tooltip: {
          ...BASE_OPTION.tooltip,
          trigger: "item",
          formatter: (params: unknown) => {
            const item = params as { seriesType: string; name: string; value: number[] };
            if (item.seriesType === "boxplot") {
              const [min, q1, median, q3, max] = item.value;
              const group = groups.find((entry) => entry.species === item.name);
              return `<i>${item.name}</i><br/>观测个体数 ${group?.tree_count ?? 0} 株<br/>最大值 ${max}<br/>上四分位 ${q3}<br/>中位数 <b>${median}</b><br/>下四分位 ${q1}<br/>最小值 ${min}`;
            }
            return `<i>${item.name}</i><br/>匿名个体年胸径生长量 <b>${item.value[1]} cm/年</b>`;
          },
        },
        xAxis: categoryAxis({
          data: groups.map((item) => item.species),
          axisLabel: { rotate: 32, hideOverlap: true, fontStyle: "italic" },
        }),
        yAxis: valueAxis({ name: "年胸径生长量（cm/年）", scale: true }),
        series: [
          {
            name: "物种分布",
            type: "boxplot",
            boxWidth: [14, 38],
            data: groups.filter((item) => item.tree_count > 1).map((item) => ({ name: item.species, value: item.box })),
            markLine: {
              silent: true, symbol: ["none", "none"],
              label: { show: true, formatter: "0", position: "insideEndTop", color: "#9b5f45" },
              lineStyle: { color: "#9b5f45", width: 1.1, type: "solid" },
              data: [{ yAxis: 0 }],
            },
            itemStyle: { color: "rgba(27, 94, 71, 0.14)", borderColor: "#1b5e47", borderWidth: 1.8 },
          }
        ],
      });
    } else if (comparison) {
      chart.setOption({
        ...BASE_OPTION,
        color: CHART_COLORS,
        grid: { ...BASE_OPTION.grid, bottom: 78 },
        legend: { ...BASE_OPTION.legend, data: comparison.series.map((s) => s.name) },
        tooltip: {
          ...BASE_OPTION.tooltip,
          trigger: "axis",
          axisPointer: {
            type: "shadow",
            shadowStyle: { color: "rgba(27, 94, 71, 0.06)" },
          },
          formatter: (params: unknown) => {
            const items = params as {
              seriesIndex: number;
              dataIndex: number;
              seriesName: string;
              marker: string;
              value: number | null;
              axisValueLabel: string;
            }[];
            if (!Array.isArray(items) || !items.length) return "";
            const header = items[0].axisValueLabel;
            const lines = items.map((entry) => {
              const count = comparison.series[entry.seriesIndex]?.counts[entry.dataIndex] ?? 0;
              const val =
                entry.value === null || entry.value === undefined
                  ? "无记录"
                  : `<b>${entry.value} cm/年</b>（观测个体数 ${count} 株）`;
              return `${entry.marker}${entry.seriesName}：${val}`;
            });
            return `<i>${header}</i><br/>${lines.join("<br/>")}`;
          },
        },
        xAxis: categoryAxis({
          data: comparison.species,
          axisLabel: { rotate: 32, hideOverlap: true, fontStyle: "italic" },
        }),
        yAxis: valueAxis({ name: "年胸径生长量中位数（cm/年）", scale: true }),
        series: comparison.series.map((s) => ({
          name: s.name,
          type: "bar" as const,
          barMaxWidth: 26,
          barGap: "18%",
          itemStyle: { borderRadius: [4, 4, 0, 0] },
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
        : "各物种年胸径生长量预计算箱线图";

  return <div className="chart-canvas" ref={ref} role="img" aria-label={ariaLabel} />;
}
