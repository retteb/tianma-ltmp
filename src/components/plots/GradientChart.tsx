import { useEffect, useRef } from "react";
import type { EChartsCoreOption } from "echarts/core";

export default function GradientChart({ option, label }: { option: EChartsCoreOption; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    import("../../lib/chartTheme").then(({ BASE_OPTION, CHART_COLORS, areaGradient, echarts, valueAxis }) => {
      if (cancelled || !ref.current) return;
      const chart = echarts.init(ref.current);
      const raw = option as Record<string, unknown>;
      const rawYAxis = raw.yAxis;
      const isMultiY = Array.isArray(rawYAxis);
      const styledXAxis = raw.xAxis
        ? valueAxis({ ...(raw.xAxis as Record<string, unknown>), splitLine: { show: true, lineStyle: { color: "#edf1ea", type: "dashed" as const } } })
        : undefined;
      const styledYAxis = isMultiY
        ? (rawYAxis as Record<string, unknown>[]).map((axis) => valueAxis(axis))
        : rawYAxis
          ? valueAxis(rawYAxis as Record<string, unknown>)
          : undefined;
      const rawSeries = Array.isArray(raw.series) ? (raw.series as Record<string, unknown>[]) : [];
      const styledSeries = rawSeries.map((series, idx) => {
        if (series.type !== "line") return series;
        const seriesItemStyle = (series.itemStyle as Record<string, unknown> | undefined) || {};
        const color = (seriesItemStyle.color as string | undefined) || CHART_COLORS[idx % CHART_COLORS.length];
        const useArea = !isMultiY && rawSeries.length <= 2 && series.areaStyle === undefined;
        return {
          smooth: 0.25,
          symbol: "circle",
          symbolSize: 8,
          ...series,
          lineStyle: { width: 2.8, ...(series.lineStyle as Record<string, unknown> | undefined) },
          itemStyle: { color, borderColor: "#ffffff", borderWidth: 2, ...seriesItemStyle },
          ...(useArea ? { areaStyle: { color: areaGradient(color, idx === 0 ? 0.16 : 0.1, 0.01) } } : {}),
        };
      });

      chart.setOption({
        ...BASE_OPTION,
        color: CHART_COLORS,
        ...raw,
        grid: { ...BASE_OPTION.grid, ...(raw.grid as Record<string, unknown> | undefined) },
        tooltip: { ...BASE_OPTION.tooltip, ...(raw.tooltip as Record<string, unknown> | undefined) },
        legend: raw.legend ? { ...BASE_OPTION.legend, ...(raw.legend as Record<string, unknown>) } : undefined,
        ...(styledXAxis ? { xAxis: styledXAxis } : {}),
        ...(styledYAxis ? { yAxis: styledYAxis } : {}),
        series: styledSeries,
      });
      ref.current.setAttribute("data-chart-ready", "true");
      const resize = () => chart.resize();
      window.addEventListener("resize", resize);
      const observer =
        typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : undefined;
      observer?.observe(ref.current);
      cleanup = () => {
        observer?.disconnect();
        window.removeEventListener("resize", resize);
        chart.dispose();
      };
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [option]);
  return <div className="chart-canvas gradient-chart" ref={ref} role="img" aria-label={label} />;
}
