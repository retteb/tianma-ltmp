import type { SpeciesElevationPlotRecord } from "../types";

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
