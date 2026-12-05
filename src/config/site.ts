export const SITE = {
  name: "天马国家级自然保护区海拔梯度长期观测平台",
  shortName: "天马海拔梯度长期观测平台",
  description: "沿海拔梯度，长期记录森林生物多样性、树木生长与环境变化。",
  version: "2.0",
  surveyCutoff: "2025年监测数据",
  speciesCutoff: "按资料目录标注：2024年6月—2026年6月",
} as const;

export const NAV_ITEMS = [
  { label: "首页", href: "/" },
  { label: "平台概况", href: "/about/" },
  { label: "海拔样地", href: "/plots/" },
  { label: "监测内容", href: "/methods/" },
  { label: "数据探索", href: "/data/" },
  { label: "物种快照", href: "/species/" },
  { label: "科研成果", href: "/results/" },
] as const;

function normalizedBase(base: string): string {
  const clean = `/${base.replace(/^\/+|\/+$/g, "")}`;
  return clean === "/" ? "/" : `${clean}/`;
}

function internalPath(path: string): string {
  if (/^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith("//")) {
    throw new Error("Internal path required");
  }
  return path.replace(/^\/+/, "");
}

export function pageUrl(path: string, base = "/"): string {
  return `${normalizedBase(base)}${internalPath(path)}`;
}

export function assetUrl(path: string, base = "/"): string {
  return pageUrl(path, base);
}

export function relativeRoot(pathname: string, base = "/"): string {
  const normBase = normalizedBase(base);
  const pathOnly = (pathname.split(/[?#]/)[0] || "/");
  let rel = pathOnly;
  if (normBase !== "/") {
    const baseNoTrail = normBase.slice(0, -1);
    if (pathOnly === baseNoTrail || pathOnly === normBase) {
      rel = "";
    } else if (pathOnly.startsWith(normBase)) {
      rel = pathOnly.slice(normBase.length);
    }
  }
  const segments = rel.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  return segments.length === 0 ? "." : Array(segments.length).fill("..").join("/");
}

export function clientUrl(path: string, base = "/"): string {
  const clean = internalPath(path);
  if (typeof document !== "undefined") {
    const siteRoot = document.documentElement.dataset.siteRoot;
    if (siteRoot) {
      return clean ? `${siteRoot}/${clean}` : `${siteRoot}/`;
    }
  }
  return pageUrl(path, base);
}

function normalizePathname(pathname: string): string {
  const stripped = pathname.split(/[?#]/)[0] || "/";
  if (stripped === "/") return "/";
  return stripped.endsWith("/") ? stripped : `${stripped}/`;
}

export function isActiveNav(href: string, pathname: string, base = "/"): boolean {
  const target = normalizePathname(pageUrl(href, base));
  const current = normalizePathname(pathname);
  const root = normalizedBase(base);
  if (target === root) return current === root;
  return current === target || current.startsWith(target);
}
