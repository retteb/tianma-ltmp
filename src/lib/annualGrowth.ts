import type { AnnualSpeciesGrowthSummary, GrowthRecord } from "../types";

export interface SpeciesAnnualGrowth {
  species: string;
  median_cm_year: number;
  tree_count: number;
}
export interface SpeciesGrowthDistribution extends SpeciesAnnualGrowth {
  box: [number, number, number, number, number];
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
function rounded(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}
function ratesBySpecies(records: GrowthRecord[]): Map<string, number[]> {
  const trees = new Map<string, GrowthRecord[]>();
  for (const record of records) {
    const key = `${record.species}\u0000${record.tree_key}`;
    trees.set(key, [...(trees.get(key) ?? []), record]);
  }
  const rates = new Map<string, number[]>();
  for (const observations of trees.values()) {
    const sorted = [...observations].sort((a, b) => a.date.localeCompare(b.date));
    if (sorted.length < 2) continue;
    const first = sorted[0];
    const last = sorted.at(-1)!;
    const days = (Date.parse(`${last.date}T00:00:00Z`) - Date.parse(`${first.date}T00:00:00Z`)) / 86400000;
    if (days <= 0) continue;
    const rate = (last.dbh_cm - first.dbh_cm) * 365.25 / days;
    rates.set(first.species, [...(rates.get(first.species) ?? []), rate]);
  }
  return rates;
}
export function summarizeSpeciesAnnualGrowth(records: GrowthRecord[]): SpeciesAnnualGrowth[] {
  return [...ratesBySpecies(records).entries()].map(([species, values]) => ({
    species,
    median_cm_year: rounded(median(values)),
    tree_count: values.length,
  })).sort((a, b) => a.species.localeCompare(b.species, "zh-CN"));
}
export function summarizeSpeciesAnnualGrowthDistribution(records: AnnualSpeciesGrowthSummary[]): SpeciesGrowthDistribution[] {
  return [...records]
    .map(item => ({
      species: item.species,
      median_cm_year: item.median,
      tree_count: item.tree_count,
      box: [item.min, item.q1, item.median, item.q3, item.max] as [number, number, number, number, number],
    }))
    .sort((a, b) => a.species.localeCompare(b.species, "zh-CN"));
}
