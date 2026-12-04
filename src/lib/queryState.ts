import { pageUrl } from "../config/site";
const PLOT_IDS = new Set(Array.from({ length: 10 }, (_, index) => `TTZ-${index + 1}`));
const base = () => import.meta.env.BASE_URL || "/";
export function parsePlotQuery(search: string): { plot?: string } {
  const plot = new URLSearchParams(search).get("plot") || "";
  return PLOT_IDS.has(plot) ? { plot } : {};
}
export function plotHref(id: string): string { return `${pageUrl("/plots/", base())}?plot=${encodeURIComponent(id)}`; }
export function dataHref(id: string): string { return `${pageUrl("/data/", base())}?plot=${encodeURIComponent(id)}`; }
export function speciesHref(id: string): string { return `${pageUrl("/species/", base())}?plot=${encodeURIComponent(id)}`; }
