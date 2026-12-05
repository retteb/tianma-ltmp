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
export const CHART_COLORS = ["#245a47", "#b07825", "#3b6b8c", "#9b5f45", "#77908a"];
export const BASE_OPTION = {
  textStyle: { fontFamily: "Microsoft YaHei, PingFang SC, sans-serif", color: "#46564e" },
  grid: { left: 60, right: 25, top: 55, bottom: 55 },
  tooltip: { trigger: "axis" as const },
  animation: false,
};
