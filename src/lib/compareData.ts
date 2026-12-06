import type { AnnualSpeciesGrowthSummary, EnvironmentRecord } from "../types";

export interface EnvCompareSeries {
  name: string;
  key: string;
  values: (number | null)[];
  validDays: number;
}

export interface EnvCompareResult {
  axisLabels: string[];
  series: EnvCompareSeries[];
}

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
      if (month && record.date.slice(5, 7) !== month) continue;
      dateSet.add(record.date);
      byDate.set(record.date, record.mean);
    }
    return { key: group.key, name: group.name, byDate };
  });

  const axisLabels = [...dateSet].sort((a, b) => a.localeCompare(b));
  const series = maps.map(({ key, name, byDate }) => {
    let validDays = 0;
    const values = axisLabels.map((date) => {
      const value = byDate.has(date) ? (byDate.get(date) ?? null) : null;
      if (value !== null) validDays += 1;
      return value;
    });
    return { key, name, values, validDays };
  });

  return { axisLabels, series };
}

export function buildEnvYearComparison(
  groups: { year: number; records: EnvironmentRecord[] }[],
  metric: string,
  month: string,
): EnvCompareResult {
  const mdSet = new Set<string>();
  const maps = groups.map((group) => {
    const byMd = new Map<string, number | null>();
    for (const record of group.records) {
      if (record.metric !== metric) continue;
      if (month && record.date.slice(5, 7) !== month) continue;
      const md = record.date.slice(5, 10);
      mdSet.add(md);
      byMd.set(md, record.mean);
    }
    return { key: String(group.year), name: `${group.year}年`, byMd };
  });

  const axisLabels = [...mdSet].sort((a, b) => a.localeCompare(b));
  const series = maps.map(({ key, name, byMd }) => {
    let validDays = 0;
    const values = axisLabels.map((md) => {
      const value = byMd.has(md) ? (byMd.get(md) ?? null) : null;
      if (value !== null) validDays += 1;
      return value;
    });
    return { key, name, values, validDays };
  });

  return { axisLabels, series };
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
