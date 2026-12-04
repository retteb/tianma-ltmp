import { describe, expect, it } from "vitest";
import { dataHref, parsePlotQuery, plotHref, speciesHref } from "./queryState";

describe("cross-page plot state", () => {
  it("accepts only known plot identifiers", () => {
    expect(parsePlotQuery("?plot=TTZ-4")).toEqual({ plot: "TTZ-4" });
    expect(parsePlotQuery("?plot=UNKNOWN")).toEqual({});
  });
  it("builds shareable internal links", () => {
    expect(plotHref("TTZ-4")).toBe("/plots/?plot=TTZ-4");
    expect(dataHref("TTZ-4")).toBe("/data/?plot=TTZ-4");
    expect(speciesHref("TTZ-4")).toBe("/species/?plot=TTZ-4");
  });
});
