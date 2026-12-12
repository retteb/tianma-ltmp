import { useEffect, useMemo, useRef, useState } from "react";
import type { FunctionalTraitData, GradientData } from "../../types";
import GradientChart from "./GradientChart";
import FunctionalTraitExplorer from "./FunctionalTraitExplorer";
import BryophyteGradient from "./BryophyteGradient";
import { formatDayOfYear } from "../../lib/dateLabels";

const TABS = ["木本植物", "苔藓植物", "兽类与地面活动鸟类", "生长速率与物候", "植物功能性状", "气温与湿度", "土壤理化指标"] as const;
const WOODY_METRICS = {
  richness: { label: "物种丰富度（种）", key: "richness" },
  shannon: { label: "香农—威纳指数", key: "shannon" },
  simpson: { label: "辛普森指数", key: "simpson" },
  evenness: { label: "均匀度指数", key: "evenness" },
} as const;
const SOIL_METRICS = {
  ph: { label: "pH", key: "ph" },
  total_nitrogen: { label: "全氮（%）", key: "total_nitrogen" },
  total_phosphorus: { label: "全磷（g/kg）", key: "total_phosphorus" },
  organic_carbon: { label: "有机碳（%）", key: "organic_carbon" },
  total_potassium: { label: "全钾（%）", key: "total_potassium" },
  ammonium_nitrogen: { label: "铵态氮（mg/kg）", key: "ammonium_nitrogen" },
  nitrate_nitrogen: { label: "硝态氮（mg/kg）", key: "nitrate_nitrogen" },
} as const;

const formatSoilValue = (value: number) => (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2);

export default function GradientExplorer({ data, functionalTraits }: { data: GradientData; functionalTraits: FunctionalTraitData }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { root.current?.setAttribute("data-hydrated", "true"); }, []);
  const [tab, setTab] = useState<typeof TABS[number]>(TABS[0]);
  const [woodyMetric, setWoodyMetric] = useState<keyof typeof WOODY_METRICS>("richness");
  const [soilMetric, setSoilMetric] = useState<keyof typeof SOIL_METRICS>("ph");
  const [year, setYear] = useState(2024);
  const woody = [...data.woody_diversity].sort((a, b) => a.elevation - b.elevation);
  const growth = data.growth.filter(item => item.year === year).sort((a, b) => a.elevation - b.elevation);
  const soil = [...data.soil].sort((a, b) => a.elevation - b.elevation);
  const woodyOption = useMemo(() => ({
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 600, max: 1620 },
    yAxis: { type: "value" as const, name: WOODY_METRICS[woodyMetric].label, scale: true },
    series: [{ name: WOODY_METRICS[woodyMetric].label, type: "line" as const, data: woody.map(item => [item.elevation, item[woodyMetric]]), symbolSize: 8 }],
  }), [woodyMetric]);
  const animalOption = useMemo(() => ({
    legend: { data: ["兽类", "地面活动鸟类"] },
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 550, max: 1650 },
    yAxis: { type: "value" as const, name: "记录种数（种）", minInterval: 1 },
    series: [
      { name: "兽类", type: "line" as const, data: data.animals.map(item => [item.elevation, item.mammals]), symbolSize: 8 },
      { name: "地面活动鸟类", type: "line" as const, data: data.animals.map(item => [item.elevation, item.terrestrial_birds]), symbolSize: 8 },
    ],
  }), [data.animals]);
  const growthOption = useMemo(() => ({
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 600, max: 1620 },
    yAxis: { type: "value" as const, name: "绝对生长速率中位数（cm/年）", scale: true },
    series: [{ name: `${year}年`, type: "line" as const, data: growth.map(item => [item.elevation, item.agr_cm_year]), symbolSize: 8 }],
  }), [year]);
  const phenologyOption = useMemo(() => ({
    legend: { data: ["估算开始日期", "估算结束日期"] },
    tooltip: {
      trigger: "axis" as const,
      formatter: (params: unknown) => {
        const items = params as { seriesName: string; marker: string; value: [number, number | null] }[];
        if (!Array.isArray(items) || !items.length) return "";
        const elev = Math.round(items[0].value[0]);
        const lines = items.map((entry) => {
          const day = entry.value[1];
          const formatted = day === null || day === undefined ? "不适用" : formatDayOfYear(day, year);
          return `${entry.marker}${entry.seriesName}：<b>${formatted}</b>`;
        });
        return `海拔 ${elev} m<br/>${lines.join("<br/>")}`;
      },
    },
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 600, max: 1620 },
    yAxis: { type: "value" as const, name: "年内日期", min: 60, max: 330, axisLabel: { formatter: (value: number) => formatDayOfYear(value, year) } },
    series: [
      { name: "估算开始日期", type: "line" as const, data: growth.map(item => [item.elevation, item.start_day]), symbolSize: 8 },
      { name: "估算结束日期", type: "line" as const, data: growth.map(item => [item.elevation, item.end_day]), symbolSize: 8 },
    ],
  }), [year]);
  const environmentOption = useMemo(() => ({
    legend: { data: ["年均气温", "年均相对湿度"] },
    grid: { left: 68, right: 68, top: 56, bottom: 58 },
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 600, max: 1620 },
    yAxis: [
      {
        type: "value" as const,
        name: "气温（℃）",
        scale: true,
        nameTextStyle: { color: "#c87d20", fontWeight: 600 },
        axisLine: { lineStyle: { color: "#c87d20" } },
        axisLabel: { color: "#8f5710" },
      },
      {
        type: "value" as const,
        name: "相对湿度（%）",
        scale: true,
        nameTextStyle: { color: "#2b6cb0", fontWeight: 600 },
        axisLine: { lineStyle: { color: "#2b6cb0" } },
        axisLabel: { color: "#1f5389" },
        splitLine: { show: false },
      },
    ],
    series: [
      { name: "年均气温", type: "line" as const, itemStyle: { color: "#c87d20" }, data: data.environment.map(item => [item.elevation, item.air_temperature]), symbolSize: 8 },
      { name: "年均相对湿度", type: "line" as const, yAxisIndex: 1, itemStyle: { color: "#2b6cb0" }, data: data.environment.map(item => [item.elevation, item.relative_humidity]), symbolSize: 8 },
    ],
  }), [data.environment]);
  const soilOption = useMemo(() => ({
    tooltip: { valueFormatter: (value: unknown) => formatSoilValue(Number(value)) },
    xAxis: { type: "value" as const, name: "海拔（m）", axisLabel: { hideOverlap: true }, min: 600, max: 1620 },
    yAxis: { type: "value" as const, name: SOIL_METRICS[soilMetric].label, scale: true, axisLabel: { formatter: (value: number) => formatSoilValue(value) } },
    series: [{ name: SOIL_METRICS[soilMetric].label, type: "line" as const, data: soil.map(item => [item.elevation, item[soilMetric]]), symbolSize: 8 }],
  }), [soilMetric, data.soil]);

  return <div className="gradient-explorer" ref={root}>
    <div className="gradient-tabs" role="tablist" aria-label="海拔梯度监测结果主题">{TABS.map(item => <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>{item}</button>)}</div>
    <section className="gradient-panel" aria-live="polite">
      {tab === "木本植物" && <>
        <div className="gradient-toolbar"><div><h3>木本植物多样性</h3></div><label>木本多样性指标<select value={woodyMetric} onChange={event => setWoodyMetric(event.target.value as keyof typeof WOODY_METRICS)}>{Object.entries(WOODY_METRICS).map(([key, value]) => <option value={key} key={key}>{value.label}</option>)}</select></label></div>
        <GradientChart option={woodyOption} label={`木本植物${WOODY_METRICS[woodyMetric].label}随海拔变化`} />
        <details className="gradient-data"><summary>查看木本植物数据表</summary><div className="table-scroll"><table className="data-table"><thead><tr><th>海拔（m）</th><th>丰富度</th><th>香农指数</th><th>辛普森指数</th><th>均匀度</th></tr></thead><tbody>{woody.map(item => <tr key={item.elevation}><td>{item.elevation}</td><td>{item.richness}</td><td>{item.shannon}</td><td>{item.simpson}</td><td>{item.evenness}</td></tr>)}</tbody></table></div></details>
      </>}
      {tab === "苔藓植物" && <BryophyteGradient data={data.bryophytes} />}
      {tab === "兽类与地面活动鸟类" && <>
        <div className="gradient-heading"><h3>红外相机记录种数随海拔变化</h3><p>地面活动鸟类指被地面红外相机记录到的鸟类，包括啄木鸟和大山雀等，不是对物种生态习性的重新分类。</p></div>
        <GradientChart option={animalOption} label="兽类和地面活动鸟类记录种数随海拔变化" />
        <details className="gradient-data"><summary>查看动物记录种数表</summary><div className="table-scroll"><table className="data-table"><thead><tr><th>海拔（m）</th><th>兽类（种）</th><th>地面活动鸟类（种）</th></tr></thead><tbody>{data.animals.map(item => <tr key={item.elevation}><td>{item.elevation}</td><td>{item.mammals}</td><td>{item.terrestrial_birds}</td></tr>)}</tbody></table></div></details>
      </>}
      {tab === "生长速率与物候" && <>
        <div className="gradient-toolbar"><div><h3>树木径向生长速率</h3><p>胸径变化不代表树高变化。</p></div><label>年份<select value={year} onChange={event => setYear(Number(event.target.value))}>{[2023, 2024, 2025].map(value => <option key={value}>{value}</option>)}</select></label></div>
        <GradientChart option={growthOption} label={`${year}年树木绝对生长速率随海拔变化`} />
        <h3 className="gradient-subheading">胸径径向生长起止时间</h3><GradientChart option={phenologyOption} label={`${year}年胸径径向生长估算起止日期随海拔变化`} />
        <details className="phenology-method"><summary>计算方式</summary><ol><li>每年对每株树取首末胸径记录，年胸径生长量 AGR = (DBH<sub>末</sub> − DBH<sub>初</sub>) ÷ 观测天数 × 365.25；零增长和负增长均纳入生长速率。</li><li>仅对原始年胸径增量 &gt;0.05 cm（0.5 mm）的个体拟合物候。采用 Richards 广义 Logistic 曲线：y(t) = A + (K − A) / (1 + exp(−B(t − M)))<sup>1/v</sup>，观测前后按14天间隔补齐首末值，拟合要求 R² ≥ 0。</li><li>拟合曲线达到总增量5%和95%的日期分别作为估算起止日期，再汇总同一样地有效个体的中位数；未达到增量阈值或拟合失败的个体不计算物候。</li></ol></details>
        <details className="gradient-data"><summary>查看生长速率与物候数据表</summary><div className="table-scroll"><table className="data-table"><thead><tr><th>样地</th><th>海拔（m）</th><th>速率（cm/年）</th><th>估算开始</th><th>估算结束</th><th>速率个体</th><th>物候个体</th></tr></thead><tbody>{growth.map(item => <tr key={item.plot_id}><td>{item.plot_id}</td><td>{item.elevation}</td><td>{item.agr_cm_year}</td><td>{item.start_date??"不适用"}</td><td>{item.end_date??"不适用"}</td><td>{item.tree_count}</td><td>{item.phenology_tree_count}</td></tr>)}</tbody></table></div></details>
        <p className="gradient-method-note">胸径径向生长起止日期仅对年增量&gt;0.05 cm（0.5 mm）的个体采用Richards Logistic拟合，提取曲线总增量5%和95%的日期，再汇总样地中位数；该结果不属于叶物候观测。</p>
      </>}
      {tab === "植物功能性状" && <FunctionalTraitExplorer data={functionalTraits} />}
      {tab === "气温与湿度" && <>
        <div className="gradient-heading"><h3>年均气温与相对湿度随海拔变化</h3></div>
        <GradientChart option={environmentOption} label="年均气温和年均相对湿度随海拔变化" />
        <details className="gradient-data"><summary>查看环境汇总数据表</summary><div className="table-scroll"><table className="data-table"><thead><tr><th>海拔（m）</th><th>年均气温（℃）</th><th>年均相对湿度（%）</th></tr></thead><tbody>{data.environment.map(item => <tr key={item.elevation}><td>{item.elevation}</td><td>{item.air_temperature}</td><td>{item.relative_humidity}</td></tr>)}</tbody></table></div></details>
      </>}
      {tab === "土壤理化指标" && <>
        <div className="gradient-toolbar"><div><h3>土壤理化指标随海拔变化</h3></div><label>土壤理化指标<select value={soilMetric} onChange={event => setSoilMetric(event.target.value as keyof typeof SOIL_METRICS)}>{Object.entries(SOIL_METRICS).map(([key, value]) => <option value={key} key={key}>{value.label}</option>)}</select></label></div>
        <GradientChart option={soilOption} label={`土壤${SOIL_METRICS[soilMetric].label}随海拔变化`} />
        <details className="gradient-data"><summary>查看土壤理化数据表</summary><div className="table-scroll"><table className="data-table"><thead><tr><th>海拔（m）</th><th>pH</th><th>全氮（%）</th><th>全磷（g/kg）</th><th>有机碳（%）</th><th>全钾（%）</th><th>铵态氮（mg/kg）</th><th>硝态氮（mg/kg）</th></tr></thead><tbody>{soil.map(item => <tr key={item.elevation}><td>{item.elevation}</td><td>{formatSoilValue(item.ph)}</td><td>{formatSoilValue(item.total_nitrogen)}</td><td>{formatSoilValue(item.total_phosphorus)}</td><td>{formatSoilValue(item.organic_carbon)}</td><td>{formatSoilValue(item.total_potassium)}</td><td>{formatSoilValue(item.ammonium_nitrogen)}</td><td>{formatSoilValue(item.nitrate_nitrogen)}</td></tr>)}</tbody></table></div></details>
      </>}
    </section>
  </div>;
}
