import * as echarts from "echarts/core";
import { BarChart, BoxplotChart, LineChart, ScatterChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
echarts.use([BarChart, BoxplotChart, BoxplotChart, LineChart, ScatterChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);
export { echarts };
export const CHART_COLORS = ["#245a47", "#b07825", "#77908a", "#9b5f45"];
export const BASE_OPTION = { textStyle: { fontFamily: "Microsoft YaHei, sans-serif", color: "#46564e" }, grid: { left: 60, right: 25, top: 55, bottom: 55 }, tooltip: { trigger: "axis" as const }, animation: false };
