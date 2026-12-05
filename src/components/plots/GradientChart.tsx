import { useEffect, useRef } from "react";
import type { EChartsCoreOption } from "echarts/core";
import { BASE_OPTION, CHART_COLORS, echarts } from "../../lib/chartTheme";

export default function GradientChart({ option, label }: { option: EChartsCoreOption; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    chart.setOption({ ...BASE_OPTION, color: CHART_COLORS, ...option });
    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : undefined;
    observer?.observe(ref.current);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, [option]);
  return <div className="chart-canvas gradient-chart" ref={ref} role="img" aria-label={label} />;
}
