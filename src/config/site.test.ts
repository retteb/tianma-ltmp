import { describe, expect, it } from "vitest";
import { NAV_ITEMS, assetUrl, pageUrl } from "./site";

describe("site paths", () => {
  it("joins root paths", () => {
    expect(pageUrl("/plots/", "/")).toBe("/plots/");
    expect(assetUrl("/data/index.json", "/")).toBe("/data/index.json");
  });
  it("supports GitHub project pages", () => {
    expect(pageUrl("/plots/", "/tianma-ltmp/")).toBe("/tianma-ltmp/plots/");
    expect(assetUrl("data/index.json", "/tianma-ltmp/")).toBe("/tianma-ltmp/data/index.json");
  });
  it("has six concise navigation groups", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual(["首页", "平台概况", "海拔样地", "监测与方法", "数据探索", "物种与成果"]);
  });
  it("rejects external page targets", () => {
    expect(() => pageUrl("https://example.com", "/")).toThrow("Internal path required");
  });
});
