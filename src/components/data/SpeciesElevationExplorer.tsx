import { useEffect, useMemo, useRef, useState } from "react";
import { CustomChart } from "echarts/charts";
import type { CustomSeriesRenderItem } from "echarts";
import type {
  SpeciesElevationData,
  SpeciesElevationGroupId,
  SpeciesElevationRecord,
} from "../../types";
import { BASE_OPTION, categoryAxis, echarts, valueAxis } from "../../lib/chartTheme";
import {
  parseSpeciesElevationGroup,
  parseSpeciesElevationTaxa,
  safeReplaceUrl,
  SPECIES_ELEVATION_GROUP_IDS,
} from "../../lib/queryState";
import { speciesRange, summarizeSpecies, SPECIES_ELEVATION_AXES } from "../../lib/speciesElevation";

echarts.use([CustomChart]);

const MAX_SPECIES = 10;

function SpeciesElevationChart({
  groupLabel,
  species,
}: {
  groupLabel: string;
  species: SpeciesElevationRecord[];
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    const renderRange: CustomSeriesRenderItem = (params, api) => {
      const item = species[params.dataIndex];
      const range = speciesRange(item.records);
      if (!range) return null;
      const start = api.coord([params.dataIndex, range.min]);
      const end = api.coord([params.dataIndex, range.max]);
      return {
        type: "line",
        shape: { x1: start[0], y1: start[1], x2: end[0], y2: end[1] },
        style: { stroke: "#b7c9bb", lineWidth: 5, lineCap: "round" },
        silent: true,
      };
    };

    chart.setOption({
      ...BASE_OPTION,
      animationDuration: 240,
      grid: { left: 22, right: 30, top: 28, bottom: 58, containLabel: true },
      tooltip: {
        ...BASE_OPTION.tooltip,
        trigger: "item",
        formatter: (params: unknown) => {
          const item = params as { seriesType: string; value?: [number, number, string] };
          if (item.seriesType !== "scatter" || !item.value) return "";
          const [index, elevation, plotId] = item.value;
          const selected = species[index];
          return `<i>${selected.latin_name}</i><br/>${selected.name}<br/>样地 ${plotId}<br/>标准海拔 <b>${elevation.toFixed(2)} m</b>`;
        },
      },
      xAxis: categoryAxis({
        ...SPECIES_ELEVATION_AXES.x,
        data: species.map(item => item.name),
        axisLabel: {
          fontSize: 12,
          rotate: species.length > 5 ? 30 : 0,
          width: 110,
          overflow: "truncate",
          hideOverlap: true,
        },
      }),
      yAxis: valueAxis(SPECIES_ELEVATION_AXES.y),
      series: [
        {
          name: "最低—最高记录范围",
          type: "custom",
          renderItem: renderRange,
          data: species.map(item => item.id),
          z: 1,
        },
        {
          name: "真实样地记录",
          type: "scatter",
          symbolSize: 11,
          itemStyle: { color: "#1b5e47", borderColor: "#ffffff", borderWidth: 1.5 },
          data: species.flatMap((item, index) =>
            item.records.map(record => [index, record.elevation, record.plot_id]),
          ),
          z: 2,
        },
      ],
    });

    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : undefined;
    observer?.observe(ref.current);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      chart.dispose();
    };
  }, [species]);

  const names = species.map(item => item.name).join("、");
  const height = Math.min(520, 180 + species.length * 34);
  return (
    <div className="species-chart-scroll" tabIndex={0} aria-label="物种海拔图，可横向滚动">
      <div
        ref={ref}
        className="species-elevation-chart"
        style={{ height }}
        role="img"
        aria-label={`${groupLabel}固定样地海拔记录图，纵轴为固定样地标准海拔，已选物种：${names}`}
      />
    </div>
  );
}

export default function SpeciesElevationExplorer({ data }: { data: SpeciesElevationData }) {
  const [group, setGroup] = useState<SpeciesElevationGroupId>("woody");
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [activeOption, setActiveOption] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const tabRefs = useRef<Partial<Record<SpeciesElevationGroupId, HTMLButtonElement | null>>>({});
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);
  const keyboardNavigation = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialGroup = parseSpeciesElevationGroup(params.get("group"));
    const validIds = new Set(data.groups[initialGroup].species.map(item => item.id));
    setGroup(initialGroup);
    setSelected(parseSpeciesElevationTaxa(params.get("taxa"), validIds, MAX_SPECIES));
    setReady(true);
  }, [data]);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    url.searchParams.set("topic", "species");
    url.searchParams.set("group", group);
    if (selected.length > 0) url.searchParams.set("taxa", selected.join(","));
    else url.searchParams.delete("taxa");
    safeReplaceUrl(url);
  }, [group, selected, ready]);

  const currentGroup = data.groups[group];
  const speciesById = useMemo(
    () => new Map(currentGroup.species.map(item => [item.id, item])),
    [currentGroup],
  );
  const selectedSpecies = useMemo(
    () => selected.map(id => speciesById.get(id)).filter((item): item is SpeciesElevationRecord => Boolean(item)),
    [selected, speciesById],
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const sortedSpecies = useMemo(
    () => currentGroup.species
      .map((item, index) => ({ item, index }))
      .sort((a, b) => b.item.records.length - a.item.records.length || a.index - b.index)
      .map(({ item }) => item),
    [currentGroup],
  );
  const matches = useMemo(() => {
    const filtered = normalizedQuery
      ? sortedSpecies
      .filter(item =>
        `${item.name} ${item.latin_name}`.toLocaleLowerCase().includes(normalizedQuery),
      )
      : sortedSpecies;
    return filtered.slice(0, 20);
  }, [sortedSpecies, normalizedQuery]);
  const atLimit = selected.length >= MAX_SPECIES;
  const showOptions = dropdownOpen && !atLimit;

  useEffect(() => {
    if (!keyboardNavigation.current || !dropdownOpen || matches.length === 0) return;
    optionRefs.current[activeOption]?.scrollIntoView({ block: "nearest" });
    keyboardNavigation.current = false;
  }, [activeOption, dropdownOpen, matches.length]);

  function addSpecies(id: string) {
    if (selected.includes(id) || selected.length >= MAX_SPECIES) return;
    setSelected(current => [...current, id]);
    setQuery("");
    setActiveOption(0);
    setDropdownOpen(false);
  }

  function changeGroup(next: SpeciesElevationGroupId) {
    if (next === group) return;
    setGroup(next);
    setSelected([]);
    setQuery("");
    setActiveOption(0);
    setDropdownOpen(false);
  }

  function handleGroupKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % SPECIES_ELEVATION_GROUP_IDS.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + SPECIES_ELEVATION_GROUP_IDS.length) % SPECIES_ELEVATION_GROUP_IDS.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = SPECIES_ELEVATION_GROUP_IDS.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    const next = SPECIES_ELEVATION_GROUP_IDS[nextIndex];
    changeGroup(next);
    tabRefs.current[next]?.focus();
  }

  const accessibleNames = selectedSpecies.map(item => item.name).join("、");

  return (
    <div className="species-elevation-explorer">
      <div className="species-group-tabs" role="tablist" aria-label="选择物种类群">
        {SPECIES_ELEVATION_GROUP_IDS.map((id, index) => (
          <button
            key={id}
            ref={node => { tabRefs.current[id] = node; }}
            type="button"
            role="tab"
            aria-selected={group === id}
            tabIndex={group === id ? 0 : -1}
            onClick={() => changeGroup(id)}
            onKeyDown={event => handleGroupKeyDown(event, index)}
          >
            {data.groups[id].label}
          </button>
        ))}
      </div>

      <p className="species-group-period">{currentGroup.period}。仅比较当前类群内的固定样地记录。</p>

      <div className="species-selection-heading">
        <label htmlFor="species-search">搜索物种</label>
        <span aria-live="polite">已选 {selected.length} / {MAX_SPECIES}</span>
      </div>
      <div className="species-search-wrap">
        <input
          id="species-search"
          type="search"
          value={query}
          disabled={atLimit}
          placeholder={atLimit ? "已达到选择上限" : "输入中文名或拉丁名"}
          role="combobox"
          aria-autocomplete="list"
          aria-controls={showOptions
            ? matches.length > 0 ? "species-search-options" : "species-no-results"
            : undefined}
          aria-expanded={showOptions}
          aria-activedescendant={showOptions && matches[activeOption] ? `species-option-${activeOption}` : undefined}
          autoComplete="off"
          onFocus={() => {
            setDropdownOpen(true);
            setActiveOption(0);
          }}
          onClick={() => {
            setDropdownOpen(true);
            setActiveOption(0);
          }}
          onBlur={() => window.setTimeout(() => setDropdownOpen(false), 120)}
          onChange={event => {
            setQuery(event.target.value);
            setActiveOption(0);
            setDropdownOpen(true);
          }}
          onKeyDown={event => {
            if (event.key === "ArrowDown" && matches.length > 0) {
              event.preventDefault();
              keyboardNavigation.current = true;
              if (dropdownOpen) setActiveOption(current => (current + 1) % matches.length);
              else setDropdownOpen(true);
            } else if (event.key === "ArrowUp" && matches.length > 0) {
              event.preventDefault();
              keyboardNavigation.current = true;
              if (dropdownOpen) setActiveOption(current => (current - 1 + matches.length) % matches.length);
              else setDropdownOpen(true);
            } else if (event.key === "Enter" && matches[activeOption]) {
              event.preventDefault();
              addSpecies(matches[activeOption].id);
            } else if (event.key === "Escape") {
              setQuery("");
              setDropdownOpen(false);
            }
          }}
        />
        {showOptions && (matches.length > 0 ? (
          <ul id="species-search-options" className="species-search-options" role="listbox" aria-label="物种搜索结果">
            {matches.map((item, index) => (
              <li
                ref={node => { optionRefs.current[index] = node; }}
                id={`species-option-${index}`}
                key={item.id}
                role="option"
                aria-selected={selected.includes(item.id)}
                className={activeOption === index ? "active" : undefined}
                onMouseEnter={() => {
                  keyboardNavigation.current = false;
                  setActiveOption(index);
                }}
                onMouseDown={event => event.preventDefault()}
                onClick={() => addSpecies(item.id)}
              >
                <strong>{item.name}</strong>
                <span>{item.latin_name}</span>
                <small>{selected.includes(item.id) ? "已选择 · " : ""}{item.records.length} / 10样地</small>
              </li>
            ))}
          </ul>
        ) : (
          <div id="species-no-results" className="species-search-options species-no-results" role="status">
            未找到匹配物种
          </div>
        ))}
      </div>

      {atLimit && <p className="species-limit-note" role="status">最多选择10个物种</p>}

      {selectedSpecies.length > 0 && (
        <div className="selected-species-area">
          <div className="selected-species-list" aria-label="已选物种">
            {selectedSpecies.map(item => (
              <span className="selected-species-chip" key={item.id}>
                <span>{item.name}</span>
                <button type="button" aria-label={`移除${item.name}`} onClick={() => setSelected(current => current.filter(id => id !== item.id))}>×</button>
              </span>
            ))}
          </div>
          <button type="button" className="clear-species" onClick={() => setSelected([])}>清空全部物种</button>
        </div>
      )}

      {selectedSpecies.length === 0 ? (
        <div className="empty-state species-empty-state">请选择1—10个物种</div>
      ) : (
        <>
          <SpeciesElevationChart groupLabel={currentGroup.label} species={selectedSpecies} />
          <div className="species-chart-key" aria-label="图例">
            <span><i className="record-point" aria-hidden="true" />真实样地记录</span>
            <span><i className="record-range" aria-hidden="true" />最低—最高记录范围</span>
          </div>
          <div className="table-scroll species-summary-scroll" tabIndex={0} aria-label="物种海拔摘要表，可横向滚动">
            <table className="data-table species-elevation-summary" aria-label={`${currentGroup.label}海拔记录摘要：${accessibleNames}`}>
              <caption>已选物种的固定样地记录摘要（海拔单位：m）</caption>
              <thead><tr><th scope="col">物种</th><th scope="col">最低海拔</th><th scope="col">最高海拔</th><th scope="col">记录跨度</th><th scope="col">记录样地数</th></tr></thead>
              <tbody>
                {selectedSpecies.map(item => {
                  const summary = summarizeSpecies(item.records);
                  return (
                    <tr key={item.id}>
                      <th scope="row"><span>{item.name}</span><small>{item.latin_name}</small></th>
                      <td>{summary.min.toFixed(2)}</td><td>{summary.max.toFixed(2)}</td><td>{summary.span.toFixed(2)}</td><td>{summary.count} / 10</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
