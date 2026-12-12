import { useMemo, useState } from "react";
import type { FunctionalTraitData } from "../../types";
import GradientChart from "./GradientChart";

const TRAITS = {
  leaf_area_cm2: { label: "叶面积", unit: "cm²" },
  specific_leaf_area_cm2_g: { label: "比叶面积", unit: "cm²·g⁻¹" },
  leaf_nitrogen_percent: { label: "叶氮含量", unit: "%" },
  leaf_phosphorus_g_kg: { label: "叶磷含量", unit: "g/kg" },
  vessel_diameter_um: { label: "导管直径", unit: "μm" },
  parenchyma_percent: { label: "薄壁组织含量", unit: "%" },
} as const;

type TraitKey = keyof typeof TRAITS;
const formatValue = (value: number) => (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2);

export default function FunctionalTraitExplorer({ data }: { data: FunctionalTraitData }) {
  const [metric, setMetric] = useState<TraitKey>("leaf_area_cm2");
  const pc1 = data.pca.explained_variance[0] * 100;
  const pc2 = data.pca.explained_variance[1] * 100;
  const pcaOption = useMemo(() => {
    const scoreExtent = Math.max(...data.pca.scores.flatMap(item => [Math.abs(item.pc1), Math.abs(item.pc2)]));
    const loadingExtent = Math.max(...data.pca.loadings.flatMap(item => [Math.abs(item.pc1), Math.abs(item.pc2)]));
    const scale = scoreExtent / loadingExtent * 0.8;
    const loadingSeries = data.pca.loadings.map(item => {
      const meta = TRAITS[item.trait as TraitKey];
      const labelOffset = item.trait === "leaf_nitrogen_percent"
        ? [0, -10]
        : item.trait === "leaf_phosphorus_g_kg"
          ? [0, 10]
          : [0, 0];
      return {
        name: meta.label,
        type: "line" as const,
        data: [[0, 0], [item.pc1 * scale, item.pc2 * scale]],
        symbol: ["none", "arrow"],
        symbolSize: 9,
        lineStyle: { color: "#c87d20", width: 2 },
        itemStyle: { color: "#c87d20" },
        endLabel: {
          show: true,
          formatter: meta.label,
          color: "#8f5710",
          fontSize: 11,
          align: item.pc1 < 0 ? "right" : "left",
          offset: labelOffset,
        },
        tooltip: { show: false },
      };
    });
    return {
      tooltip: {
        trigger: "item" as const,
        formatter: (params: unknown) => {
          const item = params as { seriesName?: string; value?: [number, number, string] };
          if (item.seriesName !== "物种" || !item.value) return "";
          return `<b>${item.value[2]}</b><br/>PC1：${formatValue(item.value[0])}<br/>PC2：${formatValue(item.value[1])}`;
        },
      },
      xAxis: { type: "value" as const, name: `PC1（${formatValue(pc1)}%）`, scale: true },
      yAxis: { type: "value" as const, name: `PC2（${formatValue(pc2)}%）`, scale: true },
      series: [
        { name: "物种", type: "scatter" as const, data: data.pca.scores.map(item => [item.pc1, item.pc2, item.name]), symbolSize: 10, itemStyle: { color: "#1b5e47" } },
        ...loadingSeries,
      ],
    };
  }, [data.pca]);
  const metricOption = useMemo(() => {
    const meta = TRAITS[metric];
    const sorted = [...data.traits].sort((a, b) => a[metric] - b[metric]);
    return {
      tooltip: { valueFormatter: (value: unknown) => formatValue(Number(value)) },
      xAxis: { type: "category" as const, data: sorted.map(item => item.name), axisLabel: { rotate: 45, hideOverlap: true } },
      yAxis: { type: "value" as const, name: `${meta.label}（${meta.unit}）`, scale: true, axisLabel: { formatter: (value: number) => formatValue(value) } },
      series: [{ name: meta.label, type: "bar" as const, data: sorted.map(item => item[metric]), itemStyle: { color: "#1b5e47" } }],
      grid: { left: 70, right: 28, top: 56, bottom: 110 },
    };
  }, [metric, data.traits]);

  return <div className="functional-trait-explorer">
    <section className="trait-section">
      <div className="gradient-heading"><h3>植物功能性状 PCA 双标图</h3><p>六项指标经 Z-score 标准化。点表示物种，箭头表示性状载荷；该图不表示海拔或因果关系。</p></div>
      <div className="trait-pca"><GradientChart option={pcaOption} label="39种植物六项功能性状PCA双标图" /></div>
      <p className="trait-pca-summary">PC1解释 {formatValue(pc1)}%，PC2解释 {formatValue(pc2)}%，前两轴合计解释 {formatValue(pc1 + pc2)}% 的性状变异。</p>
    </section>
    <section className="trait-section">
      <div className="gradient-toolbar"><div><h3>单指标物种对比</h3></div><label>功能性状<select className="trait-metric-select" value={metric} onChange={event => setMetric(event.target.value as TraitKey)}>{Object.entries(TRAITS).map(([key, value]) => <option key={key} value={key}>{value.label}（{value.unit}）</option>)}</select></label></div>
      <div className="trait-metric-chart"><GradientChart option={metricOption} label={`39种植物${TRAITS[metric].label}对比`} /></div>
    </section>
    <details className="gradient-data trait-table-details" open>
      <summary>查看完整功能性状表</summary>
      <div className="table-scroll"><table className="data-table trait-table"><thead><tr><th>物种名</th><th>拉丁名</th><th>叶面积（cm²）</th><th>比叶面积（cm²·g⁻¹）</th><th>叶氮含量（%）</th><th>叶磷含量（g/kg）</th><th>导管直径（μm）</th><th>薄壁组织含量（%）</th></tr></thead><tbody>{data.traits.map(item => <tr key={item.name}><td>{item.name}</td><td><i>{item.latin_name}</i></td><td>{formatValue(item.leaf_area_cm2)}</td><td>{formatValue(item.specific_leaf_area_cm2_g)}</td><td>{formatValue(item.leaf_nitrogen_percent)}</td><td>{formatValue(item.leaf_phosphorus_g_kg)}</td><td>{formatValue(item.vessel_diameter_um)}</td><td>{formatValue(item.parenchyma_percent)}</td></tr>)}</tbody></table></div>
    </details>
  </div>;
}
