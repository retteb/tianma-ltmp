import { useEffect, useRef } from "react";
import type { ECharts } from "echarts/core";
import type { EnvironmentRecord } from "../../types";
import type { EnvCompareResult } from "../../lib/compareData";
import {
  BASE_OPTION,
  CHART_COLORS,
  areaGradient,
  categoryAxis,
  echarts,
  valueAxis,
} from "../../lib/chartTheme";

interface EnvironmentChartProps {
  records?: EnvironmentRecord[];
  comparison?: EnvCompareResult;
  mode?: "single" | "compare-plots" | "compare-years";
  metric: string;
  unit: string;
  onChartReady?: (chart: ECharts | null) => void;
}

export default function EnvironmentChart({
  records = [],
  comparison,
  mode = "single",
  metric,
  unit,
  onChartReady,
}: EnvironmentChartProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    onChartReady?.(chart);

    if (mode === "single") {
      const data = records
        .filter((item) => item.metric === metric)
        .sort((a, b) => a.week_start.localeCompare(b.week_start));
      chart.setOption({
        ...BASE_OPTION,
        color: ["#1b5e47"],
        legend: { ...BASE_OPTION.legend, data: ["周均值"] },
        xAxis: categoryAxis({
          data: data.map((item) => item.week_start),
          axisLabel: { hideOverlap: true },
        }),
        yAxis: valueAxis({ name: `周均值（${unit}）`, scale: true }),
        series: [
          {
            name: "周均值",
            type: "line",
            showSymbol: false,
            connectNulls: false,
            smooth: 0.15,
            z: 3,
            lineStyle: { width: 2.6 },
            areaStyle: { color: areaGradient("#1b5e47", 0.16, 0.01) },
            data: data.map((item) => item.mean),
          },
        ],
      });
    } else if (comparison) {
      chart.setOption({
        ...BASE_OPTION,
        color: CHART_COLORS,
        legend: { ...BASE_OPTION.legend, data: comparison.series.map((s) => s.name) },
        xAxis: categoryAxis({
          data: comparison.axisLabels,
          axisLabel: { hideOverlap: true },
        }),
        yAxis: valueAxis({ name: `周均值（${unit}）`, scale: true }),
        series: comparison.series.map((s, idx) => {
          const color = CHART_COLORS[idx % CHART_COLORS.length];
          return {
            name: s.name,
            type: "line" as const,
            showSymbol: false,
            connectNulls: false,
            smooth: 0.15,
            lineStyle: { width: 2.2 },
            ...(idx === 0 ? { areaStyle: { color: areaGradient(color, 0.12, 0.01) } } : {}),
            data: s.values,
          };
        }),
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
  }, [records, comparison, mode, metric, unit, onChartReady]);

  const ariaLabel =
    mode === "compare-plots"
      ? "多海拔样地环境指标周均值对比折线图，缺测区间不连线"
      : mode === "compare-years"
        ? "2023至2025年环境指标按ISO周对齐的跨年周均值对比折线图，缺测区间不连线"
        : "环境指标ISO周均值折线图，缺测区间不连线";

  return <div className="chart-canvas" ref={ref} role="img" aria-label={ariaLabel} />;
}
