import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ECharts } from "echarts/core";
import type { EnvironmentRecord, GrowthRecord, Plot } from "../../types";
import { loadEnvironment, loadGrowth } from "../../lib/dataClient";
import { summarizeSpeciesAnnualGrowthDistribution } from "../../lib/annualGrowth";
import {
  buildEnvPlotComparison,
  buildEnvYearComparison,
  buildGrowthComparison,
} from "../../lib/compareData";
import { downloadCsv, downloadPngDataUrl } from "../../lib/exportUtils";
import {
  type ExploreMode,
  parseComparePlots,
  parseExploreMode,
} from "../../lib/queryState";
import EnvironmentChart from "./EnvironmentChart";
import GrowthChart from "./GrowthChart";

const METRICS = [
  { id: "air_temperature", label: "空气温度", unit: "℃" },
  { id: "relative_humidity", label: "空气相对湿度", unit: "%" },
  { id: "soil_temperature", label: "土壤温度", unit: "℃" },
  { id: "surface_temperature", label: "地表温度", unit: "℃" },
  { id: "near_surface_temperature", label: "近地表温度", unit: "℃" },
  { id: "soil_moisture", label: "土壤湿度", unit: "原始体积含水量" },
] as const;

const YEARS = [2023, 2024, 2025] as const;
const WITHHELD_SOIL_METRICS = new Set([
  "soil_temperature",
  "surface_temperature",
  "near_surface_temperature",
  "soil_moisture",
]);

type Topic = "environment" | "growth" | "community";

interface CommunityRecord {
  plot_id: string;
  richness: number;
  woody_individuals: number;
  dominant_species: string[];
  census_year: number;
  species: { name: string; individuals: number; basal_area_m2: number }[];
}

function isWithheld(plotId: string, metric: string): boolean {
  return plotId === "TTZ-4" && WITHHELD_SOIL_METRICS.has(metric);
}

function defaultComparePlot(primary: string): string {
  const num = Number(primary.replace("TTZ-", ""));
  return num <= 5 ? "TTZ-10" : "TTZ-1";
}

export default function DataExplorer({
  plots,
  community,
}: {
  plots: Plot[];
  community: CommunityRecord[];
}) {
  const [plot, setPlot] = useState("TTZ-1");
  const [year, setYear] = useState(2024);
  const [topic, setTopic] = useState<Topic>("environment");
  const [metric, setMetric] = useState("air_temperature");
  const [month, setMonth] = useState("");
  const [mode, setMode] = useState<ExploreMode>("single");
  const [comparePlots, setComparePlots] = useState<string[]>([]);

  const [envByKey, setEnvByKey] = useState<Record<string, EnvironmentRecord[]>>({});
  const [growthByKey, setGrowthByKey] = useState<Record<string, GrowthRecord[]>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const chartRef = useRef<ECharts | null>(null);
  const handleChartReady = useCallback((chart: ECharts | null) => {
    chartRef.current = chart;
  }, []);

  const plotMap = useMemo(() => new Map(plots.map((item) => [item.id, item])), [plots]);
  const formatPlotLabel = useCallback(
    (id: string) => {
      const info = plotMap.get(id);
      return info ? `${id} (${Math.round(info.standard_elevation_m)} m)` : id;
    },
    [plotMap],
  );

  // Hydrate initial state from URL search params
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const initialPlot = plots.some((item) => item.id === query.get("plot"))
      ? query.get("plot")!
      : "TTZ-1";
    setPlot(initialPlot);
    if (YEARS.includes(Number(query.get("year")) as (typeof YEARS)[number])) {
      setYear(Number(query.get("year")));
    }
    if (["environment", "growth", "community"].includes(query.get("topic") || "")) {
      setTopic(query.get("topic") as Topic);
    }
    if (METRICS.some((item) => item.id === query.get("metric"))) {
      setMetric(query.get("metric")!);
    }
    if (/^(0[1-9]|1[0-2])$/.test(query.get("month") || "")) {
      setMonth(query.get("month")!);
    }
    const parsedMode = parseExploreMode(query.get("mode"));
    setMode(parsedMode);
    const parsedCompare = parseComparePlots(query.get("compare"), initialPlot);
    setComparePlots(
      parsedMode === "compare-plots" && parsedCompare.length === 0
        ? [defaultComparePlot(initialPlot)]
        : parsedCompare,
    );
    setLoaded(true);
  }, [plots]);

  // Keep comparePlots distinct from primary plot when switching plot or entering compare-plots mode
  const activeComparePlots = useMemo(() => {
    const filtered = comparePlots.filter((id) => id !== plot);
    if (mode === "compare-plots" && filtered.length === 0) {
      return [defaultComparePlot(plot)];
    }
    return filtered;
  }, [comparePlots, plot, mode]);

  const effectiveMode: ExploreMode = topic === "community" ? "single" : mode;

  // Sync state back to URL query string
  useEffect(() => {
    if (!loaded) return;
    const url = new URL(window.location.href);
    const entries: Record<string, string> = {
      plot,
      year: topic === "community" || effectiveMode === "compare-years" ? "" : String(year),
      topic,
      metric: topic === "environment" ? metric : "",
      month: topic === "environment" ? month : "",
      mode: effectiveMode === "single" ? "" : effectiveMode,
      compare: effectiveMode === "compare-plots" ? activeComparePlots.join(",") : "",
    };
    for (const [key, value] of Object.entries(entries)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState({}, "", url);
  }, [plot, year, topic, metric, month, effectiveMode, activeComparePlots, loaded]);

  // Fetch required chunks lazily based on active mode
  useEffect(() => {
    if (!loaded || topic === "community") return;
    const controller = new AbortController();
    setError("");

    const selectedPlots =
      effectiveMode === "compare-plots" ? [plot, ...activeComparePlots] : [plot];
    const selectedYears = effectiveMode === "compare-years" ? [...YEARS] : [year];

    if (topic === "environment") {
      const requests: { key: string; plotId: string; yr: number }[] = [];
      for (const p of selectedPlots) {
        if (isWithheld(p, metric)) continue;
        for (const yr of selectedYears) {
          requests.push({ key: `${p}:${yr}`, plotId: p, yr });
        }
      }

      if (requests.length === 0) {
        setEnvByKey({});
        setLoading(false);
        return () => controller.abort();
      }

      setLoading(true);
      Promise.all(
        requests.map(async (req) => {
          const data = await loadEnvironment(req.plotId, req.yr);
          return [req.key, data] as const;
        }),
      )
        .then((pairs) => {
          if (controller.signal.aborted) return;
          setEnvByKey(Object.fromEntries(pairs));
          setLoading(false);
        })
        .catch((reason: Error) => {
          if (controller.signal.aborted) return;
          setError(reason.message);
          setLoading(false);
        });
    } else {
      const requests: { key: string; plotId: string; yr: number }[] = [];
      for (const p of selectedPlots) {
        for (const yr of selectedYears) {
          requests.push({ key: `${p}:${yr}`, plotId: p, yr });
        }
      }

      setLoading(true);
      Promise.all(
        requests.map(async (req) => {
          const data = await loadGrowth(req.plotId, req.yr);
          return [req.key, data] as const;
        }),
      )
        .then((pairs) => {
          if (controller.signal.aborted) return;
          setGrowthByKey(Object.fromEntries(pairs));
          setLoading(false);
        })
        .catch((reason: Error) => {
          if (controller.signal.aborted) return;
          setError(reason.message);
          setLoading(false);
        });
    }

    return () => controller.abort();
  }, [plot, year, topic, metric, effectiveMode, activeComparePlots, retry, loaded]);

  const metricInfo = METRICS.find((item) => item.id === metric)!;
  const singleEnvRecords = envByKey[`${plot}:${year}`] ?? [];
  const singleGrowthRecords = growthByKey[`${plot}:${year}`] ?? [];

  const visibleSingleEnv = useMemo(
    () =>
      singleEnvRecords.filter(
        (item) => item.metric === metric && (!month || item.date.slice(5, 7) === month),
      ),
    [singleEnvRecords, metric, month],
  );

  const envComparison = useMemo(() => {
    if (topic !== "environment" || effectiveMode === "single") return undefined;
    if (effectiveMode === "compare-plots") {
      const selected = [plot, ...activeComparePlots].filter((p) => !isWithheld(p, metric));
      return buildEnvPlotComparison(
        selected.map((p) => ({
          key: p,
          name: formatPlotLabel(p),
          records: envByKey[`${p}:${year}`] ?? [],
        })),
        metric,
        month,
      );
    }
    return buildEnvYearComparison(
      YEARS.map((yr) => ({
        year: yr,
        records: envByKey[`${plot}:${yr}`] ?? [],
      })),
      metric,
      month,
    );
  }, [topic, effectiveMode, plot, activeComparePlots, year, envByKey, metric, month, formatPlotLabel]);

  const growthComparison = useMemo(() => {
    if (topic !== "growth" || effectiveMode === "single") return undefined;
    if (effectiveMode === "compare-plots") {
      const selected = [plot, ...activeComparePlots];
      return buildGrowthComparison(
        selected.map((p) => ({
          key: p,
          name: formatPlotLabel(p),
          records: growthByKey[`${p}:${year}`] ?? [],
        })),
      );
    }
    return buildGrowthComparison(
      YEARS.map((yr) => ({
        key: String(yr),
        name: `${yr}年`,
        records: growthByKey[`${plot}:${yr}`] ?? [],
      })),
    );
  }, [topic, effectiveMode, plot, activeComparePlots, year, growthByKey, formatPlotLabel]);

  const stand = community.find((item) => item.plot_id === plot);
  const singleWithheld = effectiveMode !== "compare-plots" && isWithheld(plot, metric);
  const compareWithheldNote =
    effectiveMode === "compare-plots" &&
    topic === "environment" &&
    [plot, ...activeComparePlots].some((p) => isWithheld(p, metric));

  function toggleComparePlot(id: string) {
    if (id === plot) return;
    setComparePlots((prev) => {
      const clean = prev.filter((item) => item !== plot);
      if (clean.includes(id)) {
        const next = clean.filter((item) => item !== id);
        return next.length > 0 ? next : clean;
      }
      if (clean.length >= 2) {
        return [clean[1], id];
      }
      return [...clean, id];
    });
  }

  function handleExportPng() {
    const chart = chartRef.current;
    if (!chart) return;
    const dataUrl = chart.getDataURL({
      type: "png",
      pixelRatio: 2,
      backgroundColor: "#ffffff",
    });
    const suffix =
      effectiveMode === "compare-plots"
        ? `${plot}-vs-${activeComparePlots.join("-")}-${year}`
        : effectiveMode === "compare-years"
          ? `${plot}-2023-2025`
          : `${plot}-${year}`;
    const name = topic === "environment" ? `tianma-${metric}-${suffix}.png` : `tianma-growth-${suffix}.png`;
    downloadPngDataUrl(name, dataUrl);
  }

  function handleExportCsv() {
    if (topic === "community" && stand) {
      const sorted = [...stand.species].sort((a, b) => b.basal_area_m2 - a.basal_area_m2);
      downloadCsv(
        `tianma-community-${plot}-${stand.census_year}.csv`,
        ["样地", "清查年份", "物种名", "个体数（株）", "胸高断面积（m²）"],
        sorted.map((item) => [
          plot,
          stand.census_year,
          item.name,
          item.individuals,
          item.basal_area_m2.toFixed(6),
        ]),
      );
      return;
    }

    if (topic === "environment") {
      if (effectiveMode === "single") {
        const sorted = [...visibleSingleEnv].sort((a, b) => a.date.localeCompare(b.date));
        downloadCsv(
          `tianma-${metric}-${plot}-${year}${month ? `-${month}` : ""}.csv`,
          ["样地", "日期", `日均值（${metricInfo.unit}）`, `日最小值（${metricInfo.unit}）`, `日最大值（${metricInfo.unit}）`],
          sorted.map((item) => [plot, item.date, item.mean, item.min, item.max]),
        );
      } else if (envComparison) {
        const headers = [
          effectiveMode === "compare-years" ? "月-日" : "日期",
          ...envComparison.series.map((s) => `${s.name} 日均值（${metricInfo.unit}）`),
        ];
        const rows = envComparison.axisLabels.map((label, idx) => [
          label,
          ...envComparison.series.map((s) => s.values[idx]),
        ]);
        const suffix =
          effectiveMode === "compare-years"
            ? `${plot}-2023-2025`
            : `${[plot, ...activeComparePlots].join("-")}-${year}`;
        downloadCsv(`tianma-${metric}-${suffix}.csv`, headers, rows);
      }
      return;
    }

    if (topic === "growth") {
      if (effectiveMode === "single") {
        const summary = summarizeSpeciesAnnualGrowthDistribution(singleGrowthRecords);
        downloadCsv(
          `tianma-growth-${plot}-${year}.csv`,
          ["样地", "年份", "物种", "观测个体数（株）", "最小值（cm/年）", "下四分位（cm/年）", "中位数（cm/年）", "上四分位（cm/年）", "最大值（cm/年）"],
          summary.map((item) => [
            plot,
            year,
            item.species,
            item.tree_count,
            item.box[0],
            item.box[1],
            item.box[2],
            item.box[3],
            item.box[4],
          ]),
        );
      } else if (growthComparison) {
        const headers = [
          "物种",
          ...growthComparison.series.flatMap((s) => [`${s.name} 中位数（cm/年）`, `${s.name} 个体数（株）`]),
        ];
        const rows = growthComparison.species.map((sp, idx) => [
          sp,
          ...growthComparison.series.flatMap((s) => [s.values[idx], s.counts[idx]]),
        ]);
        const suffix =
          effectiveMode === "compare-years"
            ? `${plot}-2023-2025`
            : `${[plot, ...activeComparePlots].join("-")}-${year}`;
        downloadCsv(`tianma-growth-${suffix}.csv`, headers, rows);
      }
    }
  }

  const kickerText =
    topic === "community"
      ? `${plot} · ${stand?.census_year}`
      : effectiveMode === "compare-plots"
        ? `${[plot, ...activeComparePlots].join(" / ")} · ${year}`
        : effectiveMode === "compare-years"
          ? `${plot} · 2023—2025`
          : `${plot} · ${year}`;

  const headingText =
    topic === "environment"
      ? effectiveMode === "compare-plots"
        ? `${metricInfo.label}（跨样地对比）`
        : effectiveMode === "compare-years"
          ? `${metricInfo.label}（跨年份对比）`
          : metricInfo.label
      : topic === "growth"
        ? effectiveMode === "compare-plots"
          ? "物种年胸径生长量（跨样地对比）"
          : effectiveMode === "compare-years"
            ? "物种年胸径生长量（跨年份对比）"
            : "物种年胸径生长量"
        : "植物群落组成";

  const canExportPng = topic !== "community" && !singleWithheld && !error;
  const canExportCsv =
    (topic === "community" && Boolean(stand)) ||
    (topic !== "community" && !singleWithheld && !error);

  return (
    <div className="data-app" data-hydrated={loaded ? "true" : undefined}>
      <div className="filter-bar">
        <label>
          主题
          <select value={topic} onChange={(e) => setTopic(e.target.value as Topic)}>
            <option value="environment">环境监测</option>
            <option value="growth">树木生长</option>
            <option value="community">植物群落</option>
          </select>
        </label>
        {topic !== "community" && (
          <label>
            视图模式
            <select
              value={mode}
              onChange={(e) => {
                const next = e.target.value as ExploreMode;
                setMode(next);
                if (next === "compare-plots" && comparePlots.filter((id) => id !== plot).length === 0) {
                  setComparePlots([defaultComparePlot(plot)]);
                }
              }}
            >
              <option value="single">单样地详情</option>
              <option value="compare-plots">跨样地对比</option>
              <option value="compare-years">跨年份对比</option>
            </select>
          </label>
        )}
        <label>
          {effectiveMode === "compare-plots" ? "基准样地" : "样地"}
          <select value={plot} onChange={(e) => setPlot(e.target.value)}>
            {plots.map((item) => (
              <option value={item.id} key={item.id}>
                {item.id} · {Math.round(item.standard_elevation_m)} m
              </option>
            ))}
          </select>
        </label>
        {topic === "community" ? (
          <label>
            资料年份
            <input value="2019" readOnly aria-label="资料年份" />
          </label>
        ) : effectiveMode === "compare-years" ? (
          <label>
            对比年份
            <input value="2023—2025" readOnly aria-label="对比年份" />
          </label>
        ) : (
          <label>
            年份
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {YEARS.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        )}
        {topic === "environment" && (
          <>
            <label>
              指标
              <select value={metric} onChange={(e) => setMetric(e.target.value)}>
                {METRICS.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              月份
              <select value={month} onChange={(e) => setMonth(e.target.value)}>
                <option value="">全年</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option value={String(i + 1).padStart(2, "0")} key={i}>
                    {i + 1}月
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      {effectiveMode === "compare-plots" && (
        <div className="compare-bar" role="group" aria-label="选择对比样地（最多额外选2个）">
          <span className="compare-bar-label">对比样地（可额外选 1—2 个）：</span>
          <div className="compare-chips">
            {[...plots]
              .sort((a, b) => a.standard_elevation_m - b.standard_elevation_m)
              .map((item) => {
                const isPrimary = item.id === plot;
                const isSelected = activeComparePlots.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={
                      isPrimary
                        ? "compare-chip primary"
                        : isSelected
                          ? "compare-chip selected"
                          : "compare-chip"
                    }
                    disabled={isPrimary}
                    aria-pressed={isPrimary || isSelected}
                    onClick={() => toggleComparePlot(item.id)}
                  >
                    {item.id} · {Math.round(item.standard_elevation_m)} m
                    {isPrimary ? "（基准）" : ""}
                  </button>
                );
              })}
          </div>
        </div>
      )}

      <section className="data-view" aria-live="polite">
        <div className="data-title">
          <div>
            <span className="kicker">{kickerText}</span>
            <h2>{headingText}</h2>
          </div>
          <div className="data-title-right">
            <span className="data-status">历史监测 · 非实时</span>
            {canExportCsv && (
              <button type="button" className="export-btn" onClick={handleExportCsv}>
                导出 CSV
              </button>
            )}
            {canExportPng && (
              <button type="button" className="export-btn" onClick={handleExportPng}>
                导出图表 PNG
              </button>
            )}
          </div>
        </div>

        {loading && <p className="chart-caption">正在加载监测数据…</p>}

        {topic === "environment" && (
          <>
            {singleWithheld ? (
              <div className="empty-state">当前选择暂无公开展示数据，请选择其他指标或样地。</div>
            ) : error ? (
              <div className="error-state">
                <p>{error}。请检查网络后重试；指标说明和筛选器仍可使用。</p>
                <button className="button" onClick={() => setRetry((value) => value + 1)}>
                  重试
                </button>
              </div>
            ) : (
              <>
                {compareWithheldNote && (
                  <p className="chart-caption">注：TTZ-4 当前土壤指标暂无公开展示数据，已自动跳过。</p>
                )}
                <EnvironmentChart
                  records={singleEnvRecords.filter((item) => !month || item.date.slice(5, 7) === month)}
                  comparison={envComparison}
                  mode={effectiveMode}
                  metric={metric}
                  unit={metricInfo.unit}
                  onChartReady={handleChartReady}
                />
                {effectiveMode === "single" ? (
                  <p className="chart-caption">
                    单位：{metricInfo.unit}；所选序列：{visibleSingleEnv.length}个日记录；有数值记录
                    {visibleSingleEnv.filter((item) => item.mean !== null).length}天。折线中断表示缺测。
                  </p>
                ) : (
                  <p className="chart-caption">
                    单位：{metricInfo.unit}；对比展示各序列日均值（
                    {envComparison?.series.map((s) => `${s.name} 有效${s.validDays}天`).join("；")}
                    ）。折线中断表示缺测。
                  </p>
                )}
              </>
            )}
          </>
        )}

        {topic === "growth" &&
          (error ? (
            <div className="error-state">
              <p>{error}</p>
              <button className="button" onClick={() => setRetry((value) => value + 1)}>
                重试
              </button>
            </div>
          ) : (
            <>
              <GrowthChart
                records={singleGrowthRecords}
                comparison={growthComparison}
                mode={effectiveMode}
                onChartReady={handleChartReady}
              />
              {effectiveMode === "single" ? (
                <p className="chart-caption">
                  本年度{singleGrowthRecords.length}条观测，涉及
                  {new Set(singleGrowthRecords.map((item) => item.tree_key)).size}株、
                  {new Set(singleGrowthRecords.map((item) => item.species)).size}
                  个物种名称。箱线图展示各物种年胸径生长量中位数、四分位及匿名个体抖动散点；悬停可查看观测个体数。零增长和负增长均纳入。
                </p>
              ) : (
                <p className="chart-caption">
                  对比各物种年胸径生长量中位数（cm/年），共涵盖{growthComparison?.species.length ?? 0}
                  个物种名称；悬停可查看各序列观测个体数。零增长和负增长均纳入。
                </p>
              )}
            </>
          ))}

        {topic === "community" && stand && (
          <section className="community-composition">
            <div className="community-summary">
              <div>
                <strong>{stand.richness}</strong>
                <span>种木本植物</span>
              </div>
              <div>
                <strong>{stand.woody_individuals}</strong>
                <span>株木本植物个体</span>
              </div>
              <p>
                优势种拉丁名：
                {stand.dominant_species.map((name) => (
                  <i key={name}>{name}</i>
                ))}
              </p>
              <p>{stand.census_year}年固定样地群落清查。</p>
            </div>
            <div className="table-scroll">
              <table className="data-table community-species-table">
                <caption>{stand.census_year}年木本植物物种组成（按胸高断面积排序）</caption>
                <thead>
                  <tr>
                    <th>物种名</th>
                    <th>个体数（株）</th>
                    <th>胸高断面积（m²）</th>
                  </tr>
                </thead>
                <tbody>
                  {[...stand.species]
                    .sort((a, b) => b.basal_area_m2 - a.basal_area_m2)
                    .map((item) => (
                      <tr key={item.name}>
                        <td>{item.name}</td>
                        <td>{item.individuals}</td>
                        <td>{item.basal_area_m2.toFixed(6)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {topic !== "community" && (
          <aside className="metric-help">
            <h3>指标说明</h3>
            <p>
              {topic === "environment"
                ? "空气温湿度为地上1.5米观测口径；近地表温度为地上12厘米，土壤温湿度为地下6厘米。单样地模式展示日汇总均值、最小值和最大值，对比模式展示各序列日均值。"
                : "胸径单位为厘米。匿名散点与物种汇总用于展示分布与对比，不提供个体编号查询；跨年变化须结合实测日期解释。"}
            </p>
          </aside>
        )}
      </section>
    </div>
  );
}
