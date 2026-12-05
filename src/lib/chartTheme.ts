import * as echarts from "echarts/core";
import { BarChart, BoxplotChart, LineChart, ScatterChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  BarChart,
  BoxplotChart,
  LineChart,
  ScatterChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
]);

export { echarts };

export const CHART_COLORS = ["#1b5e47", "#c87d20", "#2b6cb0", "#b84a39", "#5f7d6b"];

const FONT_FAMILY =
  '"Inter", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';

export const BASE_OPTION = {
  textStyle: { fontFamily: FONT_FAMILY, fontSize: 12, color: "#3d4f46" },
  grid: { left: 64, right: 28, top: 56, bottom: 58, containLabel: false },
  tooltip: {
    trigger: "axis" as const,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderColor: "#d5ddd3",
    borderWidth: 1,
    padding: [10, 14],
    textStyle: { color: "#1d2d25", fontSize: 12, lineHeight: 20, fontFamily: FONT_FAMILY },
    extraCssText: "box-shadow: 0 8px 24px rgba(21, 63, 50, 0.12); border-radius: 6px;",
    axisPointer: {
      type: "line" as const,
      lineStyle: { color: "#8fa698", width: 1, type: "dashed" as const },
    },
  },
  legend: {
    top: 12,
    right: 16,
    icon: "roundRect",
    itemWidth: 14,
    itemHeight: 8,
    itemGap: 18,
    textStyle: { color: "#2c3e35", fontSize: 12, fontWeight: 500, fontFamily: FONT_FAMILY },
  },
  animation: true,
  animationDuration: 420,
  animationEasing: "cubicOut" as const,
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function areaGradient(hex: string, topAlpha = 0.22, bottomAlpha = 0.01) {
  return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: hexToRgba(hex, topAlpha) },
    { offset: 1, color: hexToRgba(hex, bottomAlpha) },
  ]);
}

interface AxisOverrides {
  [key: string]: unknown;
  axisLabel?: Record<string, unknown>;
  nameTextStyle?: Record<string, unknown>;
  axisLine?: Record<string, unknown>;
  axisTick?: Record<string, unknown>;
  splitLine?: Record<string, unknown>;
}

export function axisCommon(overrides: AxisOverrides = {}) {
  const { axisLabel, nameTextStyle, axisLine, axisTick, splitLine, ...rest } = overrides;
  return {
    axisLine: { show: true, lineStyle: { color: "#cbd5c8" }, ...axisLine },
    axisTick: { show: true, alignWithLabel: true, lineStyle: { color: "#cbd5c8" }, ...axisTick },
    axisLabel: { color: "#4a5d52", fontSize: 12, margin: 10, ...axisLabel },
    nameTextStyle: { color: "#244738", fontSize: 12, fontWeight: 600, ...nameTextStyle },
    splitLine: { show: true, lineStyle: { color: "#e8ece4", type: "dashed" as const }, ...splitLine },
    ...rest,
  };
}

export function valueAxis(overrides: AxisOverrides = {}) {
  return axisCommon({
    type: "value",
    splitLine: { show: true, lineStyle: { color: "#e8ece4", type: "dashed" as const } },
    ...overrides,
  });
}

export function categoryAxis(overrides: AxisOverrides = {}) {
  return axisCommon({
    type: "category",
    splitLine: { show: false },
    ...overrides,
  });
}
