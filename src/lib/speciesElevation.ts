import type { SpeciesElevationPlotRecord } from "../types";

export const SPECIES_ELEVATION_AXES = {
  x: { type: "category", name: "物种", nameLocation: "middle", nameGap: 32 },
  y: {
    type: "value",
    name: "固定样地标准海拔（m）",
    nameLocation: "middle",
    nameGap: 38,
    min: 600,
    max: 1620,
  },
} as const;

export const SPECIES_ELEVATION_RANGE_SERIES = {
  itemStyle: { color: "#b7c9bb" },
  lineStyle: { color: "#b7c9bb" },
} as const;

export function summarizeSpecies(records: SpeciesElevationPlotRecord[]) {
  if (records.length === 0) throw new Error("Species has no elevation records");

  const elevations = records.map((record) => record.elevation);
  const min = Math.min(...elevations);
  const max = Math.max(...elevations);

  return {
    min,
    max,
    span: Math.round((max - min) * 100) / 100,
    count: records.length,
  };
}

export function speciesRange(records: SpeciesElevationPlotRecord[]) {
  const summary = summarizeSpecies(records);
  return summary.count === 1 ? null : { min: summary.min, max: summary.max };
}
