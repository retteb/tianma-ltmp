import type { AnnualSpeciesGrowthSummary, EnvironmentRecord } from "../types";

export interface EnvCompareSeries {
  name: string;
  key: string;
  values: (number | null)[];
  validWeeks: number;
}

export interface EnvCompareResult {
  axisLabels: string[];
  series: EnvCompareSeries[];
}

const DAY = 86_400_000;

function firstIsoMonday(year: number) {
  const jan4 = Date.UTC(year, 0, 4);
  return jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY;
}

/** Allocate every ISO week, even if the entire week is absent from a data file. */
export function buildEnvTimeline(years: readonly number[], records: EnvironmentRecord[], metric: string) {
  const values = new Map(records.filter(r => r.metric === metric).map(r => [r.week_start, r.mean]));
  return years.flatMap(year => {
    const start = firstIsoMonday(year);
    const count = (firstIsoMonday(year + 1) - start) / (7 * DAY);
    return Array.from({ length: count }, (_, i) => {
      const monday = start + i * 7 * DAY;
      const date = new Date(monday).toISOString().slice(0, 10);
      return {
        year, week: i + 1, date,
        end: new Date(monday + 6 * DAY).toISOString().slice(0, 10),
        mean: values.get(date) ?? null,
      };
    });
  });
}

export type EnvTimeline = ReturnType<typeof buildEnvTimeline>;

export interface GrowthCompareSeries {
  name: string;
  key: string;
  values: (number | null)[];
  counts: number[];
}

export interface GrowthCompareResult {
  species: string[];
  series: GrowthCompareSeries[];
}

export function buildEnvPlotComparison(
  groups: { key: string; name: string; records: EnvironmentRecord[] }[],
  metric: string,
  month: string,
): EnvCompareResult {
  const dateSet = new Set<string>();
  const maps = groups.map((group) => {
    const byDate = new Map<string, number | null>();
    for (const record of group.records) {
      if (record.metric !== metric) continue;
      if (month && record.week_start.slice(5, 7) !== month) continue;
      dateSet.add(record.week_start);
      byDate.set(record.week_start, record.mean);
    }
    return { key: group.key, name: group.name, byDate };
  });

  const axisLabels = [...dateSet].sort((a, b) => a.localeCompare(b));
  const series = maps.map(({ key, name, byDate }) => {
    let validWeeks = 0;
    const values = axisLabels.map((date) => {
      const value = byDate.has(date) ? (byDate.get(date) ?? null) : null;
      if (value !== null) validWeeks += 1;
      return value;
    });
    return { key, name, values, validWeeks };
  });

  return { axisLabels, series };
}

export function buildEnvYearComparison(
  groups: { year: number; records: EnvironmentRecord[] }[],
  metric: string,
  month: string,
): EnvCompareResult {
  const weekSet = new Set<number>();
  const maps = groups.map((group) => {
    const byWeek = new Map<number, number | null>();
    for (const record of group.records) {
      if (record.metric !== metric) continue;
      if (month && record.week_start.slice(5, 7) !== month) continue;
      weekSet.add(record.iso_week);
      byWeek.set(record.iso_week, record.mean);
    }
    return { key: String(group.year), name: `${group.year}年`, byWeek };
  });

  const weeks = [...weekSet].sort((a, b) => a - b);
  const series = maps.map(({ key, name, byWeek }) => {
    let validWeeks = 0;
    const values = weeks.map((week) => {
      const value = byWeek.has(week) ? (byWeek.get(week) ?? null) : null;
      if (value !== null) validWeeks += 1;
      return value;
    });
    return { key, name, values, validWeeks };
  });

  return { axisLabels: weeks.map((week) => `第${week}周`), series };
}

export function buildGrowthComparison(
  groups: { key: string; name: string; records: AnnualSpeciesGrowthSummary[] }[],
): GrowthCompareResult {
  const speciesSet = new Set<string>();
  const summaries = groups.map((group) => {
    const list = group.records.map(item => ({ species: item.species, median_cm_year: item.median, tree_count: item.tree_count }));
    const bySpecies = new Map(list.map((item) => [item.species, item]));
    for (const item of list) speciesSet.add(item.species);
    return { key: group.key, name: group.name, bySpecies };
  });

  const species = [...speciesSet].sort((a, b) => a.localeCompare(b, "zh-CN"));
  const series = summaries.map(({ key, name, bySpecies }) => ({
    key,
    name,
    values: species.map((sp) => bySpecies.get(sp)?.median_cm_year ?? null),
    counts: species.map((sp) => bySpecies.get(sp)?.tree_count ?? 0),
  }));

  return { species, series };
}
