import { describe, expect, it } from "vitest";
import { summarizeSpeciesAnnualGrowth, summarizeSpeciesAnnualGrowthDistribution } from "./annualGrowth";
import type { GrowthRecord } from "../types";

const base = { plot_id: "TTZ-1", standard_elevation_m: 1586.55, recorded_elevation_m: 1587 };
const records = [
  { ...base, tree_key: "A1", species: "物种A", date: "2024-01-01", dbh_cm: 10 },
  { ...base, tree_key: "A1", species: "物种A", date: "2024-01-31", dbh_cm: 12 },
  { ...base, tree_key: "A2", species: "物种A", date: "2024-01-01", dbh_cm: 10 },
  { ...base, tree_key: "A2", species: "物种A", date: "2024-01-31", dbh_cm: 10 },
  { ...base, tree_key: "B1", species: "物种B", date: "2024-04-01", dbh_cm: 12 },
  { ...base, tree_key: "B1", species: "物种B", date: "2024-05-01", dbh_cm: 11.9 },
] as GrowthRecord[];

describe("summarizeSpeciesAnnualGrowth", () => {
  it("calculates median annual DBH increments and includes zero and negative growth", () => {
    expect(summarizeSpeciesAnnualGrowth(records)).toEqual([
      { species: "物种A", median_cm_year: 12.18, tree_count: 2 },
      { species: "物种B", median_cm_year: -1.22, tree_count: 1 },
    ]);
  });

  it("builds boxplot summaries and deterministic jitter without tree identifiers", () => {
    const first = summarizeSpeciesAnnualGrowthDistribution(records);
    expect(first[0]).toMatchObject({ species: "物种A", box: [0, 0, 12.18, 24.35, 24.35], tree_count: 2 });
    expect(first[0].points).toHaveLength(2);
    expect(first[0].points[0].jitter).not.toBe(first[0].points[1].jitter);
    expect(summarizeSpeciesAnnualGrowthDistribution(records)).toEqual(first);
    expect(JSON.stringify(first)).not.toContain("A1");
  });
});
