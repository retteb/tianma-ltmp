import { describe, expect, it } from "vitest";
import { NAV_ITEMS, assetUrl, isActiveNav, pageUrl } from "./site";

describe("site paths", () => {
  it("joins root paths", () => {
    expect(pageUrl("/plots/", "/")).toBe("/plots/");
    expect(assetUrl("/data/index.json", "/")).toBe("/data/index.json");
  });
  it("supports GitHub project pages", () => {
    expect(pageUrl("/plots/", "/tianma-ltmp/")).toBe("/tianma-ltmp/plots/");
    expect(assetUrl("data/index.json", "/tianma-ltmp/")).toBe("/tianma-ltmp/data/index.json");
  });
  it("has seven navigation groups including research results", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      "首页",
      "平台概况",
      "海拔样地",
      "监测内容",
      "数据探索",
      "物种快照",
      "科研成果",
    ]);
  });
  it("matches active navigation routes across root and subpath bases", () => {
    expect(isActiveNav("/", "/", "/")).toBe(true);
    expect(isActiveNav("/", "/about/", "/")).toBe(false);
    expect(isActiveNav("/plots/", "/plots/ttz-1/", "/")).toBe(true);
    expect(isActiveNav("/species/", "/species/sp-001/", "/")).toBe(true);
    expect(isActiveNav("/results/", "/tianma-ltmp/results/", "/tianma-ltmp/")).toBe(true);
    expect(isActiveNav("/", "/tianma-ltmp/", "/tianma-ltmp/")).toBe(true);
    expect(isActiveNav("/", "/tianma-ltmp/about/", "/tianma-ltmp/")).toBe(false);
  });
  it("rejects external page targets", () => {
    expect(() => pageUrl("https://example.com", "/")).toThrow("Internal path required");
  });
});
