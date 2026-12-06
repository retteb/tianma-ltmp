import { describe, expect, it } from "vitest";
import {
  buildEnvPlotComparison,
  buildEnvYearComparison,
  buildGrowthComparison,
} from "./compareData";
import { toCsv } from "./exportUtils";
import type { AnnualSpeciesGrowthSummary, EnvironmentRecord } from "../types";

const env = (plot_id: string, week_start: string, iso_year: number, iso_week: number, mean: number | null): EnvironmentRecord => ({
  plot_id,
  week_start,
  iso_year,
  iso_week,
  metric: "air_temperature",
  mean,
});

const growth = (plot_id: string, species: string, _key: string, date: string, value: number): AnnualSpeciesGrowthSummary => ({
  plot_id,
  year: Number(date.slice(0, 4)),
  species,
  min: value,
  q1: value,
  median: value,
  q3: value,
  max: value,
  tree_count: 1,
});


describe("comparison and export helpers", () => {
  it("aligns multi-plot environment records on a shared week-start axis", () => {
    const result = buildEnvPlotComparison(
      [
        { key: "TTZ-1", name: "TTZ-1 (1587 m)", records: [env("TTZ-1", "2024-04-29", 2024, 18, 12.1), env("TTZ-1", "2024-05-06", 2024, 19, null)] },
        { key: "TTZ-10", name: "TTZ-10 (630 m)", records: [env("TTZ-10", "2024-04-29", 2024, 18, 18.4), env("TTZ-10", "2024-05-13", 2024, 20, 19.0)] },
      ],
      "air_temperature",
      "",
    );
    expect(result.axisLabels).toEqual(["2024-04-29", "2024-05-06", "2024-05-13"]);
    expect(result.series[0].values).toEqual([12.1, null, null]);
    expect(result.series[0].validWeeks).toBe(1);
    expect(result.series[1].values).toEqual([18.4, null, 19.0]);
    expect(result.series[1].validWeeks).toBe(2);
  });

  it("aligns multi-year environment records by ISO week instead of calendar date", () => {
    const result = buildEnvYearComparison(
      [
        { year: 2023, records: [env("TTZ-1", "2023-05-29", 2023, 22, 15.0)] },
        { year: 2024, records: [env("TTZ-1", "2024-05-27", 2024, 22, 16.2), env("TTZ-1", "2024-06-03", 2024, 23, 16.5)] },
      ],
      "air_temperature",
      "",
    );
    expect(result.axisLabels).toEqual(["第22周", "第23周"]);
    expect(result.series[0].values).toEqual([15.0, null]);
    expect(result.series[1].values).toEqual([16.2, 16.5]);
    expect(result.series[1].validWeeks).toBe(2);
  });

  it("summarizes multi-series species growth medians", () => {
    const result = buildGrowthComparison([
      {
        key: "2023",
        name: "2023年",
        records: [
          growth("TTZ-1", "黄山松", "a", "2023-01-01", 10.0),
          growth("TTZ-1", "黄山松", "a", "2023-12-31", 10.2),
        ],
      },
      {
        key: "2024",
        name: "2024年",
        records: [
          growth("TTZ-1", "黄山松", "a", "2024-01-01", 10.2),
          growth("TTZ-1", "黄山松", "a", "2024-12-31", 10.5),
        ],
      },
    ]);
    expect(result.species).toEqual(["黄山松"]);
    expect(result.series[0].counts).toEqual([1]);
    expect(result.series[1].counts).toEqual([1]);
    expect(result.series[1].values[0]).toBeGreaterThan(result.series[0].values[0]!);
  });

  it("generates UTF-8 BOM CSV with RFC 4180 escaping", () => {
    const csv = toCsv(["样地", "备注"], [["TTZ-1", '包含,逗号和"引号"']]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"包含,逗号和""引号"""');
  });
});
