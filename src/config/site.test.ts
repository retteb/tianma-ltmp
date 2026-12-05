import { describe, expect, it } from "vitest";
import { HOME_SECTIONS, LEGACY_ROUTES, NAV_ITEMS, assetUrl, clientUrl, isActiveNav, legacyTarget, pageUrl, relativeRoot } from "./site";

describe("site paths", () => {
  it("joins root paths", () => {
    expect(pageUrl("/plots/", "/")).toBe("/plots/");
    expect(assetUrl("/data/index.json", "/")).toBe("/data/index.json");
  });
  it("supports GitHub project pages", () => {
    expect(pageUrl("/plots/", "/tianma-ltmp/")).toBe("/tianma-ltmp/plots/");
    expect(assetUrl("data/index.json", "/tianma-ltmp/")).toBe("/tianma-ltmp/data/index.json");
  });
  it("computes relative root prefixes from route pathnames", () => {
    expect(relativeRoot("/")).toBe(".");
    expect(relativeRoot("/plots/")).toBe("..");
    expect(relativeRoot("/plots/ttz-1/")).toBe("../..");
    expect(relativeRoot("/tianma-ltmp/", "/tianma-ltmp/")).toBe(".");
    expect(relativeRoot("/tianma-ltmp/data/", "/tianma-ltmp/")).toBe("..");
  });
  it("falls back to pageUrl for clientUrl when document is unavailable and uses data-site-root in browser", () => {
    expect(clientUrl("data/env-manifest.json", "/")).toBe("/data/env-manifest.json");
    expect(clientUrl("/species/sp-001/", "/tianma-ltmp/")).toBe("/tianma-ltmp/species/sp-001/");
    const prevDoc = globalThis.document;
    (globalThis as { document?: unknown }).document = {
      documentElement: { dataset: { siteRoot: ".." } },
    };
    try {
      expect(clientUrl("data/env-manifest.json", "/")).toBe("../data/env-manifest.json");
      expect(clientUrl("/species/sp-001/", "/")).toBe("../species/sp-001/");
      expect(clientUrl("/", "/")).toBe("../");
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  });
  it("has a compact navigation without research results", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual(["首页", "数据探索", "物种名录"]);
  });
  it("orders homepage sections as specified", () => {
    expect(HOME_SECTIONS.map((item) => item.label)).toEqual([
      "地理位置",
      "自然条件",
      "海拔样地",
      "监测内容",
      "监测结果",
      "物种快照",
      "联系方式",
    ]);
  });
  it("maps retired routes onto homepage sections and carries filters", () => {
    const route = (path: string) => LEGACY_ROUTES.find((item) => item.path === path)!;
    expect(legacyTarget(route("/about/"), "", "")).toBe("#location");
    expect(legacyTarget(route("/about/"), "?plot=TTZ-4", "#plot-network")).toBe("?plot=TTZ-4#plots");
    expect(legacyTarget(route("/about/"), "", "#contact")).toBe("#contact");
    expect(legacyTarget(route("/methods/"), "", "")).toBe("#methods");
    expect(legacyTarget(route("/plots/"), "", "")).toBe("#results");
    expect(legacyTarget(route("/species/"), "?plot=TTZ-1&q=麝", "")).toBe(
      `?species_plot=TTZ-1&q=${encodeURIComponent("麝")}#species`,
    );
    expect(legacyTarget(route("/results/"), "", "")).toBe("");
  });
  it("matches active navigation routes across root and subpath bases", () => {
    expect(isActiveNav("/", "/", "/")).toBe(true);
    expect(isActiveNav("/", "/data/", "/")).toBe(false);
    expect(isActiveNav("/data/", "/data/", "/")).toBe(true);
    expect(isActiveNav("/species/", "/species/sp-001/", "/")).toBe(true);
    expect(isActiveNav("/species/", "/", "/")).toBe(false);
    expect(isActiveNav("/data/", "/tianma-ltmp/data/", "/tianma-ltmp/")).toBe(true);
    expect(isActiveNav("/", "/tianma-ltmp/", "/tianma-ltmp/")).toBe(true);
    expect(isActiveNav("/", "/tianma-ltmp/data/", "/tianma-ltmp/")).toBe(false);
  });
  it("rejects external page targets", () => {
    expect(() => pageUrl("https://example.com", "/")).toThrow("Internal path required");
  });
});
