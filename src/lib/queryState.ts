import { clientUrl } from "../config/site";
import type { SpeciesElevationGroupId } from "../types";

export type ExploreMode = "single" | "compare-plots" | "compare-years";

const PLOT_IDS = new Set(Array.from({ length: 10 }, (_, index) => `TTZ-${index + 1}`));
const EXPLORE_MODES = new Set<ExploreMode>(["single", "compare-plots", "compare-years"]);
const base = () => import.meta.env.BASE_URL || "/";

export function isKnownPlot(id: string | null | undefined): id is string {
  return Boolean(id && PLOT_IDS.has(id));
}

/** Homepage hosts both the plot explorer and the species filter, so they use separate keys. */
export const SPECIES_PLOT_PARAM = "species_plot";

export const SPECIES_ELEVATION_GROUP_IDS = [
  "woody",
  "bryophytes",
  "birds",
  "mammals",
  "beetles",
] as const satisfies readonly SpeciesElevationGroupId[];

export function parseSpeciesElevationGroup(value: string | null): SpeciesElevationGroupId {
  return SPECIES_ELEVATION_GROUP_IDS.includes(value as SpeciesElevationGroupId)
    ? value as SpeciesElevationGroupId
    : "woody";
}

export function parseSpeciesElevationTaxa(
  value: string | null,
  validIds: ReadonlySet<string>,
  limit = 10,
): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of value.split(",")) {
    const id = raw.trim();
    if (!validIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= limit) break;
  }
  return result;
}

export function parsePlotQuery(search: string, key = "plot"): { plot?: string } {
  const plot = new URLSearchParams(search).get(key) || "";
  return PLOT_IDS.has(plot) ? { plot } : {};
}

export function parseExploreMode(value: string | null): ExploreMode {
  return value && EXPLORE_MODES.has(value as ExploreMode) ? (value as ExploreMode) : "single";
}

export function parseComparePlots(value: string | null, exclude?: string): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of value.split(",")) {
    const id = raw.trim();
    if (!PLOT_IDS.has(id) || id === exclude || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= 2) break;
  }
  return result;
}

export function plotHref(id: string): string {
  return `${clientUrl("/", base())}?plot=${encodeURIComponent(id)}#plots`;
}

export function plotDetailHref(id: string): string {
  return clientUrl(`/plots/${encodeURIComponent(id.toLowerCase())}/`, base());
}

export function dataHref(id: string): string {
  return `${clientUrl("/data/", base())}?plot=${encodeURIComponent(id)}`;
}

export function safeReplaceUrl(url: URL): void {
  try {
    window.history.replaceState({}, "", url);
  } catch {
    // Ignore SecurityError in sandboxed iframes or restricted history contexts
  }
}
