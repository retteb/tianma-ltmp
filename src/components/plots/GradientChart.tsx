import { useEffect, useRef } from "react";
import type { EChartsCoreOption } from "echarts/core";

export default function GradientChart({ option, label }: { option: EChartsCoreOption; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    import("../../lib/chartTheme").then(({ BASE_OPTION, CHART_COLORS, echarts }) => {
      if (cancelled || !ref.current) return;
      const chart = echarts.init(ref.current);
      chart.setOption({ ...BASE_OPTION, color: CHART_COLORS, ...option });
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
