import type { GrowthRecord } from "../types";

export interface SpeciesAnnualGrowth {
  species: string;
  median_cm_year: number;
  tree_count: number;
}
export interface SpeciesGrowthDistribution extends SpeciesAnnualGrowth {
  box: [number, number, number, number, number];
  points: { value: number; jitter: number }[];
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
export function summarizeSpeciesAnnualGrowthDistribution(records: GrowthRecord[]): SpeciesGrowthDistribution[] {
  return [...ratesBySpecies(records).entries()].map(([species, values]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const lower = sorted.slice(0, middle);
    const upper = sorted.slice(sorted.length % 2 ? middle + 1 : middle);
    const points = sorted.map((value, index) => {
      const text = `${species}:${index}:${value.toFixed(8)}`;
      const hash = [...text].reduce((sum, char) => ((sum * 33) ^ char.charCodeAt(0)) >>> 0, 5381);
      return { value: rounded(value, 4), jitter: rounded(((hash % 1000) / 999 - 0.5) * 0.55, 4) };
    });
    return {
      species,
      median_cm_year: rounded(median(sorted)),
      tree_count: sorted.length,
      box: [rounded(sorted[0]), rounded(median(lower)), rounded(median(sorted)), rounded(median(upper)), rounded(sorted.at(-1)!)] as [number, number, number, number, number],
      points,
    };
  }).sort((a, b) => a.species.localeCompare(b.species, "zh-CN"));
}
