import { describe, expect, it } from "vitest";
import {
  dataHref,
  parseComparePlots,
  parseExploreMode,
  parsePlotQuery,
  plotDetailHref,
  plotHref,
  speciesHref,
} from "./queryState";

describe("cross-page plot state", () => {
  it("accepts only known plot identifiers", () => {
    expect(parsePlotQuery("?plot=TTZ-4")).toEqual({ plot: "TTZ-4" });
    expect(parsePlotQuery("?plot=UNKNOWN")).toEqual({});
    expect(parsePlotQuery("?plot=TTZ-2&species_plot=TTZ-7", "species_plot")).toEqual({ plot: "TTZ-7" });
  });
  it("builds shareable internal links", () => {
    expect(plotHref("TTZ-4")).toBe("/?plot=TTZ-4#plots");
    expect(plotDetailHref("TTZ-4")).toBe("/plots/ttz-4/");
    expect(dataHref("TTZ-4")).toBe("/data/?plot=TTZ-4");
    expect(speciesHref("TTZ-4")).toBe("/?species_plot=TTZ-4#species");
  });
  it("parses comparison plots and explore modes safely", () => {
    expect(parseExploreMode("compare-plots")).toBe("compare-plots");
    expect(parseExploreMode("compare-years")).toBe("compare-years");
    expect(parseExploreMode("invalid")).toBe("single");
    expect(parseComparePlots("TTZ-1,TTZ-10,TTZ-5,TTZ-2", "TTZ-1")).toEqual(["TTZ-10", "TTZ-5"]);
    expect(parseComparePlots("BAD,TTZ-3,TTZ-3", "TTZ-1")).toEqual(["TTZ-3"]);
  });
});
