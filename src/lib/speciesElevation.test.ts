import { describe, expect, it } from "vitest";
import data from "../../public/data/species-elevations.json";
import type { SpeciesElevationData, SpeciesElevationGroupId, SpeciesElevationPlotRecord } from "../types";
import { speciesRange, summarizeSpecies } from "./speciesElevation";

const singleRecord: SpeciesElevationPlotRecord[] = [
  { plot_id: "TTZ-8", elevation: 917.89 },
];

const multipleRecords: SpeciesElevationPlotRecord[] = [
  { plot_id: "TTZ-10", elevation: 630.22 },
  { plot_id: "TTZ-1", elevation: 1586.55 },
];

describe("species elevation data", () => {
  it("matches the four non-empty species groups in the published data", () => {
    const typedData: SpeciesElevationData = data;
    const groupIds: SpeciesElevationGroupId[] = ["woody", "bryophytes", "birds", "mammals"];

    expect(Object.keys(typedData.groups)).toEqual(groupIds);
    for (const groupId of groupIds) {
      expect(typedData.groups[groupId].species.length).toBeGreaterThan(0);
      for (const species of typedData.groups[groupId].species) {
        expect(species.records.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("summarizeSpecies", () => {
  it("returns a zero span for a single record", () => {
    expect(summarizeSpecies(singleRecord)).toEqual({
      min: 917.89,
      max: 917.89,
      span: 0,
      count: 1,
    });
  });

  it("returns the minimum, maximum, two-decimal span, and count for multiple records", () => {
    expect(summarizeSpecies(multipleRecords)).toEqual({
      min: 630.22,
      max: 1586.55,
      span: 956.33,
      count: 2,
    });
  });

  it("throws a clear error for empty records", () => {
    expect(() => summarizeSpecies([])).toThrow("Species has no elevation records");
  });
});

describe("speciesRange", () => {
  it("returns null for a single record", () => {
    expect(speciesRange(singleRecord)).toBeNull();
  });

  it("returns the minimum and maximum for multiple records", () => {
    expect(speciesRange(multipleRecords)).toEqual({ min: 630.22, max: 1586.55 });
  });

  it("throws a clear error for empty records", () => {
    expect(() => speciesRange([])).toThrow("Species has no elevation records");
  });
});
