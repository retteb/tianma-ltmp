export const SITE = {
  name: "天马国家级自然保护区海拔梯度长期观测平台",
  shortName: "天马海拔梯度长期观测平台",
  description: "沿海拔梯度，长期记录森林生物多样性、树木生长与环境变化。",
  version: "2.0",
  surveyCutoff: "2025年监测数据",
  speciesCutoff: "按资料目录标注：2024年6月—2026年6月",
} as const;

export interface NavItem {
  label: string;
  href: string;
  /** Path prefix used for active highlighting when `href` is an in-page anchor. */
  match?: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "首页", href: "/" },
  { label: "数据探索", href: "/data/" },
  { label: "物种名录", href: "/#species", match: "/species/" },
];

/** Homepage sections, in the fixed display order. */
export const HOME_SECTIONS = [
  { id: "location", label: "地理位置" },
  { id: "environment", label: "自然条件" },
  { id: "plots", label: "海拔样地" },
  { id: "methods", label: "监测内容" },
  { id: "results", label: "监测结果" },
  { id: "species", label: "物种快照" },
  { id: "contact", label: "联系方式" },
] as const;

export interface LegacyRoute {
  path: string;
  title: string;
  /** Homepage section id to land on ("" = top of page). */
  target: string;
  /** Query parameters to carry over, renamed old → new. */
  params?: Record<string, string>;
  /** Section used instead of `target` when a carried-over parameter is present. */
  paramTarget?: string;
  /** Old in-page anchors mapped to new homepage section ids. */
  hashes?: Record<string, string>;
}

/** Retired v1 routes and the homepage section that replaced each of them. */
export const LEGACY_ROUTES: readonly LegacyRoute[] = [
  {
    path: "/about/",
    title: "平台概况",
    target: "location",
    params: { plot: "plot" },
    paramTarget: "plots",
    hashes: { "plot-network": "plots", contact: "contact" },
  },
  { path: "/methods/", title: "监测内容", target: "methods" },
  { path: "/plots/", title: "海拔梯度监测结果", target: "results" },
  {
    path: "/species/",
    title: "物种快照",
    target: "species",
    params: { plot: "species_plot", q: "q", grade: "grade", group: "group" },
  },
  { path: "/results/", title: "科研成果", target: "" },
];

/** Resolve a legacy URL's search/hash to the new homepage search + hash. */
export function legacyTarget(route: LegacyRoute, search: string, hash: string): string {
  const incoming = new URLSearchParams(search);
  const outgoing = new URLSearchParams();
  for (const [from, to] of Object.entries(route.params || {})) {
    const value = incoming.get(from);
    if (value) outgoing.set(to, value);
  }
  const query = outgoing.toString();
  const oldHash = hash.replace(/^#/, "");
  let section = route.target;
  if (query && route.paramTarget) section = route.paramTarget;
  if (oldHash && route.hashes?.[oldHash]) section = route.hashes[oldHash];
  return `${query ? `?${query}` : ""}${section ? `#${section}` : ""}`;
}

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
