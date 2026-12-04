export const SITE = {
  name: "天马国家级自然保护区海拔梯度长期观测平台",
  shortName: "天马海拔梯度长期观测平台",
  description: "沿海拔梯度，长期记录森林生物多样性、树木生长与环境变化。",
  surveyCutoff: "2025年监测数据",
  speciesCutoff: "按资料目录标注：2024年6月—2026年6月",
} as const;

export const NAV_ITEMS = [
  { label: "首页", href: "/" },
  { label: "平台概况", href: "/about/" },
  { label: "海拔样地", href: "/plots/" },
  { label: "监测与方法", href: "/methods/" },
  { label: "数据探索", href: "/data/" },
  { label: "物种与成果", href: "/species/" },
] as const;

function normalizedBase(base: string): string {
  const clean = `/${base.replace(/^\/+|\/+$/g, "")}`;
  return clean === "/" ? "/" : `${clean}/`;
}
function internalPath(path: string): string {
  if (/^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith("//")) throw new Error("Internal path required");
  return path.replace(/^\/+/, "");
}
export function pageUrl(path: string, base = "/"): string {
  return `${normalizedBase(base)}${internalPath(path)}`;
}
export function assetUrl(path: string, base = "/"): string {
  return pageUrl(path, base);
}
