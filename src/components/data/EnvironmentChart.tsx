import { useEffect, useRef } from "react";
import type { ECharts } from "echarts/core";
import type { EnvironmentRecord } from "../../types";
import type { EnvCompareResult, EnvTimeline } from "../../lib/compareData";
import {
  BASE_OPTION,
  CHART_COLORS,
  areaGradient,
  categoryAxis,
  echarts,
  valueAxis,
} from "../../lib/chartTheme";

interface EnvironmentChartProps {
  timeline?: EnvTimeline;
  label: string;
  records?: EnvironmentRecord[];
  comparison?: EnvCompareResult;
  mode?: "single" | "compare-plots" | "compare-years";
  metric: string;
  unit: string;
  onChartReady?: (chart: ECharts | null) => void;
}

export default function EnvironmentChart({
  timeline,
  label,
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

    if (timeline) {
      const yearStart = (index: number) => timeline[index]?.week === 1;
      chart.setOption({
        ...BASE_OPTION,
        grid: { left: 58, right: 16, top: 35, bottom: 44 },
        tooltip: {
          ...BASE_OPTION.tooltip, confine: true,
          formatter: (items: {dataIndex: number}[]) => {
            const point = timeline[items[0]?.dataIndex];
            if (!point) return "";
            const value = point.mean === null ? "缺测" : point.mean.toFixed(metric === "soil_moisture" ? 4 : 2) + " " + unit;
            return `${point.date} 至 ${point.end}<br/>${label}周均值 <b>${value}</b>`;
          },
        },
        xAxis: categoryAxis({
          data: timeline.map(item => item.date),
          axisTick: { interval: yearStart },
          axisLabel: {
            interval: (index: number) => timeline[index]?.week === 26,
            formatter: (_date: string, index: number) => String(timeline[index].year),
            fontWeight: 600,
          },
          splitLine: { show: true, interval: yearStart, lineStyle: { color: "#bdcdc1", type: "dashed" } },
          axisLine: { onZero: false },
        }),
        yAxis: valueAxis({ name: `${metric === "vpd" ? "VPD" : label}（${unit}）`, nameLocation: "middle", nameGap: 40, scale: true }),
        series: [{
          name: "周均值", type: "line", smooth: false, connectNulls: false,
          showSymbol: false, lineStyle: { width: 2, color: "#1b5e47" },
          itemStyle: { color: "#1b5e47" },
          areaStyle: { color: areaGradient("#1b5e47", 0.17, 0.02), origin: "start" },
          data: timeline.map(item => item.mean),
        }],
      });
    } else if (mode === "single") {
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
        grid: { ...BASE_OPTION.grid, top: 66 },
        legend: { ...BASE_OPTION.legend, top: 5, left: "center", right: "auto", itemWidth: 12, itemGap: 10,
          data: comparison.series.map((s) => s.name) },
        xAxis: categoryAxis({
          data: comparison.axisLabels,
          axisLabel: { hideOverlap: true },
        }),
        yAxis: valueAxis({ name: `周均值（${unit}）`, nameLocation: "middle", nameGap: 42, scale: true }),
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
  }, [records, comparison, mode, metric, unit, onChartReady, timeline, label]);

  const names = comparison?.series.map(series => series.name) ?? [];
  const ariaLabel =
    mode === "compare-plots"
      ? "多海拔样地环境指标周均值对比折线图，缺测区间不连线"
      : mode === "compare-years"
        ? `${names.join("、")}${label}跨年周均值${timeline ? "连续时间序列" : "按ISO周叠加"}，缺测区间不连线`
        : "环境指标ISO周均值折线图，缺测区间不连线";

  return <div className="chart-canvas" ref={ref} role="img" aria-label={ariaLabel} />;
}
