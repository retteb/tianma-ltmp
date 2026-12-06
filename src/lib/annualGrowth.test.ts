import { describe, expect, it } from "vitest";
import { summarizeSpeciesAnnualGrowthDistribution } from "./annualGrowth";
import type { AnnualSpeciesGrowthSummary } from "../types";

const records: AnnualSpeciesGrowthSummary[] = [
  { plot_id: "TTZ-1", year: 2024, species: "物种A", min: 0, q1: 0, median: 12.18, q3: 24.35, max: 24.35, tree_count: 2 },
  { plot_id: "TTZ-1", year: 2024, species: "物种B", min: -1.22, q1: -1.22, median: -1.22, q3: -1.22, max: -1.22, tree_count: 1 },
];

describe("summarizeSpeciesAnnualGrowthDistribution", () => {
  it("uses precomputed boxplot statistics and contains no individual observations", () => {
    const result = summarizeSpeciesAnnualGrowthDistribution(records);
    expect(result).toEqual([
      { species: "物种A", median_cm_year: 12.18, tree_count: 2, box: [0, 0, 12.18, 24.35, 24.35] },
      { species: "物种B", median_cm_year: -1.22, tree_count: 1, box: [-1.22, -1.22, -1.22, -1.22, -1.22] },
    ]);
    expect(JSON.stringify(result)).not.toContain("jitter");
    expect(JSON.stringify(result)).not.toContain("tree_key");
    expect(JSON.stringify(result)).not.toContain("dbh_cm");
  });
});
