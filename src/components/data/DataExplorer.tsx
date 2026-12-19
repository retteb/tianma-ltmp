import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ECharts } from "echarts/core";
import type { AnnualSpeciesGrowthSummary, EnvironmentRecord, Plot, SpeciesElevationData } from "../../types";
import { loadEnvironment, loadGrowth } from "../../lib/dataClient";
import {
  buildEnvPlotComparison,
  buildEnvTimeline,
  buildEnvYearComparison,
  buildGrowthComparison,
} from "../../lib/compareData";
import { downloadPngDataUrl } from "../../lib/exportUtils";
import {
  type ExploreMode,
  parseComparePlots,
  parseExploreMode,
  safeReplaceUrl,
} from "../../lib/queryState";
import EnvironmentChart from "./EnvironmentChart";
import GrowthChart from "./GrowthChart";
import SpeciesElevationExplorer from "./SpeciesElevationExplorer";

const METRICS = [
  { id: "air_temperature", label: "空气温度", unit: "℃", note: "空气温湿度仪记录的气温，与地上 12 厘米处的近地表温度分开统计。" },
  { id: "relative_humidity", label: "空气相对湿度", unit: "%", note: "已排除 TTZ-9 在 2023 年和 TTZ-2 在 2025 年连续恒为 1% 的可疑读数。" },
  { id: "soil_temperature", label: "土壤温度", unit: "℃", note: "地下 6 厘米处的土壤温度。" },
  { id: "surface_temperature", label: "地表温度", unit: "℃", note: "土壤表面的温度，与地下 6 厘米处的土壤温度分开统计。" },
  { id: "near_surface_temperature", label: "近地表温度", unit: "℃", note: "地上 12 厘米处的空气温度。" },
  { id: "soil_moisture", label: "土壤湿度", unit: "m³/m³", note: "地下 6 厘米处的土壤体积含水量，已暂时排除负值和待核实的零值。" },
  { id: "vpd", label: "饱和水汽压差（VPD）", unit: "kPa", note: "用同一小时的空气温度和初筛后的相对湿度计算。数值越大，空气越干燥。" },
  { id: "air_soil_difference", label: "空气与土壤温差", unit: "℃", note: "逐小时用空气温度减去地下 6 厘米处的土温。正值表示空气更暖。" },
  { id: "surface_soil_difference", label: "地表与土壤温差", unit: "℃", note: "逐小时用地表温度减去地下 6 厘米处的土温。正值表示地表更暖。" },
] as const;

const GROWTH_YEARS = [2023, 2024, 2025];
const ENV_YEARS = [2021, 2022, ...GROWTH_YEARS];

function yearRange(years: number[]) {
  return `${years[0]}—${years[years.length - 1]}`;
}

type Topic = "environment" | "growth" | "species";

function defaultComparePlot(primary: string): string {
  const num = Number(primary.replace("TTZ-", ""));
  return num <= 5 ? "TTZ-10" : "TTZ-1";
}

export default function DataExplorer({
  plots,
  speciesElevations,
}: {
  plots: Plot[];
  speciesElevations: SpeciesElevationData;
}) {
  const [plot, setPlot] = useState("TTZ-1");
  const [selectedYear, setYear] = useState(2024);
  const [topic, setTopic] = useState<Topic>("environment");
  const years = topic === "growth" ? GROWTH_YEARS : ENV_YEARS;
  const year = years.includes(selectedYear) ? selectedYear : 2024;
  const [metric, setMetric] = useState("air_temperature");
  const [month, setMonth] = useState("");
  const [overlay, setOverlay] = useState(false);
  const [mode, setMode] = useState<ExploreMode>("single");
  const [comparePlots, setComparePlots] = useState<string[]>([]);

  const [envByKey, setEnvByKey] = useState<Record<string, EnvironmentRecord[]>>({});
  const [growthByKey, setGrowthByKey] = useState<Record<string, AnnualSpeciesGrowthSummary[]>>({});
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
    if (ENV_YEARS.includes(Number(query.get("year")))) {
      setYear(Number(query.get("year")));
    }
    if (["environment", "growth", "species"].includes(query.get("topic") || "")) {
      setTopic(query.get("topic") as Topic);
    }
    if (METRICS.some((item) => item.id === query.get("metric"))) {
      setMetric(query.get("metric")!);
    }
    if (/^(0[1-9]|1[0-2])$/.test(query.get("month") || "")) {
      setMonth(query.get("month")!);
    }
    const parsedMode = parseExploreMode(query.get("mode"));
    setOverlay(query.get("view") === "overlay" || (parsedMode === "compare-years" && query.has("month")));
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

  const effectiveMode: ExploreMode = mode;
  const multiYearEnv = topic === "environment" && mode === "compare-years";
  const continuous = multiYearEnv && !overlay;
  const comparisonYears = years;
  const comparisonPeriod = yearRange(comparisonYears);

  // Sync state back to URL query string
  useEffect(() => {
    if (!loaded) return;
    const url = new URL(window.location.href);
    if (topic === "species") {
      url.searchParams.set("topic", "species");
      for (const key of ["plot", "year", "metric", "month", "mode", "compare", "view"]) {
        url.searchParams.delete(key);
      }
      safeReplaceUrl(url);
      return;
    }
    url.searchParams.delete("group");
    url.searchParams.delete("taxa");
    const entries: Record<string, string> = {
      plot,
      year: effectiveMode === "compare-years" ? "" : String(year),
      topic,
      metric: topic === "environment" ? metric : "",
      month: topic === "environment" && !continuous ? month : "",
      view: multiYearEnv && overlay ? "overlay" : "",
      mode: effectiveMode === "single" ? "" : effectiveMode,
      compare: effectiveMode === "compare-plots" ? activeComparePlots.join(",") : "",
    };
    for (const [key, value] of Object.entries(entries)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    safeReplaceUrl(url);
  }, [plot, year, topic, metric, month, effectiveMode, activeComparePlots, loaded, continuous, multiYearEnv, overlay]);

  // Fetch required chunks lazily based on active mode
  useEffect(() => {
    if (!loaded) return;
    const controller = new AbortController();
    setError("");

    if (topic === "species") {
      setLoading(false);
      return () => controller.abort();
    }

    const selectedPlots =
      effectiveMode === "compare-plots" ? [plot, ...activeComparePlots] : [plot];
    const selectedYears = effectiveMode === "compare-years" ? comparisonYears : [year];

    if (topic === "environment") {
      const requests: { key: string; plotId: string; yr: number }[] = [];
      for (const p of selectedPlots) {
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
  }, [plot, year, topic, metric, effectiveMode, activeComparePlots, retry, loaded, comparisonYears]);

  const metricInfo = METRICS.find((item) => item.id === metric)!;
  const singleEnvRecords = envByKey[`${plot}:${year}`] ?? [];
  const singleGrowthRecords = growthByKey[`${plot}:${year}`] ?? [];

  const visibleSingleEnv = useMemo(
    () =>
      singleEnvRecords.filter(
        (item) => item.metric === metric && (!month || item.week_start.slice(5, 7) === month),
      ),
    [singleEnvRecords, metric, month],
  );

  const timeline = useMemo(() => continuous ? buildEnvTimeline(
    comparisonYears,
    comparisonYears.flatMap(yr => envByKey[`${plot}:${yr}`] ?? []),
    metric,
  ) : undefined, [continuous, comparisonYears, plot, envByKey, metric]);

  const envComparison = useMemo(() => {
    if (topic !== "environment" || effectiveMode === "single") return undefined;
    if (effectiveMode === "compare-plots") {
      const selected = [plot, ...activeComparePlots];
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
      comparisonYears.map((yr) => ({
        year: yr,
        records: envByKey[`${plot}:${yr}`] ?? [],
      })),
      metric,
      continuous ? "" : month,
    );
  }, [topic, effectiveMode, plot, activeComparePlots, year, envByKey, metric, month, formatPlotLabel, comparisonYears, continuous]);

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
      GROWTH_YEARS.map((yr) => ({
        key: String(yr),
        name: `${yr}年`,
        records: growthByKey[`${plot}:${yr}`] ?? [],
      })),
    );
  }, [topic, effectiveMode, plot, activeComparePlots, year, growthByKey, formatPlotLabel]);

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
          ? `${plot}-${comparisonPeriod.replace("—", "-")}`
          : `${plot}-${year}`;
    const name = topic === "environment" ? `tianma-${metric}-${suffix}${continuous ? "-timeline" : ""}.png` : `tianma-growth-${suffix}.png`;
    downloadPngDataUrl(name, dataUrl);
  }

  const kickerText = effectiveMode === "compare-plots"
    ? `${[plot, ...activeComparePlots].join(" / ")} · ${year}`
    : effectiveMode === "compare-years"
      ? `${plot} · ${comparisonPeriod}`
      : `${plot} · ${year}`;

  const headingText =
    topic === "environment"
      ? effectiveMode === "compare-plots"
        ? `${metricInfo.label}（跨样地对比）`
        : effectiveMode === "compare-years"
          ? `${metricInfo.label}（跨年份对比）`
          : metricInfo.label
      : effectiveMode === "compare-plots"
        ? "物种年胸径生长量（跨样地对比）"
        : effectiveMode === "compare-years"
          ? "物种年胸径生长量（跨年份对比）"
          : "物种年胸径生长量";

  const canExportPng = !error;

  if (topic === "species") {
    return (
      <div className="data-app" data-hydrated={loaded ? "true" : undefined}>
        <div className="filter-bar">
          <label>
            主题
            <select value={topic} onChange={(event) => setTopic(event.target.value as Topic)}>
              <option value="environment">环境监测</option>
              <option value="growth">树木生长</option>
            <option value="species">物种海拔分布</option>
            </select>
          </label>
        </div>
        <section className="data-view" aria-live="polite">
          <div className="data-title">
            <div>
              <span className="kicker">固定样地 · 物种记录</span>
              <h2>物种海拔分布</h2>
            </div>
            <div className="data-title-right">
              <span className="data-status">历史调查 · 非实时</span>
            </div>
          </div>
          <SpeciesElevationExplorer data={speciesElevations} />
          <aside className="metric-help">
            <h3>记录说明</h3>
            <p>分布范围仅表示本平台固定样地记录，不代表物种的实际地理分布边界或连续海拔分布。浅色范围线仅连接最低与最高记录海拔；单点物种不绘制范围线。</p>
          </aside>
        </section>
      </div>
    );
  }

  return (
    <div className="data-app" data-hydrated={loaded ? "true" : undefined}>
      <div className="filter-bar">
        <label>
          主题
          <select value={topic} onChange={(e) => setTopic(e.target.value as Topic)}>
            <option value="environment">环境监测</option>
            <option value="growth">树木生长</option>
              <option value="species">物种海拔分布</option>
          </select>
        </label>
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
        {effectiveMode === "compare-years" ? (
          <label>
            对比年份
            <input value={comparisonPeriod} readOnly aria-label="对比年份" />
          </label>
        ) : (
          <label>
            年份
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((value) => (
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
              <select disabled={continuous} value={continuous ? "" : month} onChange={(e) => setMonth(e.target.value)}>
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
            <span className="data-status">{yearRange(years)}年 · 历史监测 · 非实时</span>
            {canExportPng && (
              <button type="button" className="export-btn" onClick={handleExportPng}>
                导出图表 PNG
              </button>
            )}
          </div>
        </div>

        {multiYearEnv && <div className="year-view" role="group" aria-label="跨年图表形式">
          <button type="button" aria-pressed={continuous} onClick={() => setOverlay(false)}>连续时间序列</button>
          <button type="button" aria-pressed={overlay} onClick={() => setOverlay(true)}>同周叠加</button>
        </div>}
        {loading && <p className="chart-caption">正在加载监测数据…</p>}

        {topic === "environment" && (
          <>
            {error ? (
              <div className="error-state">
                <p>{error}。请检查网络后重试；指标说明和筛选器仍可使用。</p>
                <button className="button" onClick={() => setRetry((value) => value + 1)}>
                  重试
                </button>
              </div>
            ) : (
              <>
                {["soil_temperature","surface_temperature","near_surface_temperature","soil_moisture","air_soil_difference","surface_soil_difference"].includes(metric) && (plot==="TTZ-4" || effectiveMode==="compare-plots") && <p className="quality-notice">TTZ-4 的 2023—2025 年土壤及关联指标暂未公开。</p>}
                <EnvironmentChart
                  timeline={timeline}
                  label={metricInfo.label}
                  records={visibleSingleEnv}
                  comparison={envComparison}
                  mode={effectiveMode}
                  metric={metric}
                  unit={metricInfo.unit}
                  onChartReady={handleChartReady}
                />
                {effectiveMode === "single" ? (
                  <p className="chart-caption">
                    单位：{metricInfo.unit}；所选序列：{visibleSingleEnv.length}个周记录；有数值记录
                    {visibleSingleEnv.filter((item) => item.mean !== null).length}周。折线中断表示缺测。
                  </p>
                ) : (
                  <p className="chart-caption">
                    {continuous ? "各年有效周数（" : `单位：${metricInfo.unit}；对比展示各序列周均值（`}
                    {envComparison?.series.map((s) => `${s.name} 有效${s.validWeeks}周`).join("；")}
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
                  本年度涵盖{singleGrowthRecords.reduce((sum,item)=>sum+item.tree_count,0)}株有效个体、
                  {new Set(singleGrowthRecords.map((item) => item.species)).size}
                  个物种名称。箱线图展示各物种年胸径生长量的预计算最小值、四分位数、中位数和最大值；悬停可查看观测个体数。零增长和负增长均纳入。
                </p>
              ) : (
                <p className="chart-caption">
                  对比各物种年胸径生长量中位数（cm/年），共涵盖{growthComparison?.species.length ?? 0}
                  个物种名称；悬停可查看各序列观测个体数。零增长和负增长均纳入。
                </p>
              )}
            </>
          ))}

        <aside className="metric-help">
          <h3>指标说明</h3>
          <p>
            {topic === "environment"
              ? `${metricInfo.note} 图中按ISO周（周一至周日）展示有效日均值的平均值，月份按周一归属。折线中断表示缺测或有效观测不足。`
              : "胸径单位为厘米。预计算箱线图与物种汇总用于展示分布与对比，不提供个体编号查询；跨年变化须结合实测日期解释。"}
          </p>
          {topic === "environment" && !["air_temperature", "relative_humidity", "vpd"].includes(metric) && (
            <p>同一小时内重复的相同读数只计一次。2023 年部分时次有不同读数，按指标取中位数。</p>
          )}
        </aside>
      </section>
    </div>
  );
}
