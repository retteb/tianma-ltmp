import { clientUrl } from "../config/site";
import type { AnnualSpeciesGrowthSummary, EnvironmentRecord } from "../types";
let manifestPromise: Promise<Record<string, Record<string, string[]>>> | undefined;
const cache = new Map<string, Promise<unknown>>();
function fetchJSON<T>(path: string): Promise<T> {
  const key = clientUrl(path, import.meta.env.BASE_URL);
  if (!cache.has(key)) cache.set(key, fetch(key).then(response => { if (!response.ok) throw new Error(`数据加载失败（${response.status}）`); return response.json(); }).catch(error => { cache.delete(key); throw error; }));
  return cache.get(key) as Promise<T>;
}
function validEnvironment(record: EnvironmentRecord): boolean {
  return typeof record.week_start === "string" && Number.isInteger(record.iso_year) && Number.isInteger(record.iso_week) && typeof record.metric === "string" && (record.mean === null || typeof record.mean === "number");
}
export async function loadEnvironment(plotId: string, year: number): Promise<EnvironmentRecord[]> {
  manifestPromise ||= fetchJSON<Record<string, Record<string, string[]>>>("data/env-manifest.json");
  const manifest = await manifestPromise;
  const paths = manifest[plotId]?.[String(year)];
  if (!paths) throw new Error("该样地与年份没有可发布的环境数据");
  const chunks = await Promise.all(paths.map(path => fetchJSON<EnvironmentRecord[]>(`data/${path}`)));
  const records = chunks.flat();
  if (!records.every(validEnvironment)) throw new Error("环境数据结构校验失败");
  return records;
}
export function loadGrowth(plotId: string, year: number): Promise<AnnualSpeciesGrowthSummary[]> {
  return fetchJSON<AnnualSpeciesGrowthSummary[]>(`data/growth-annual.json`).then(records => records.filter(item => item.plot_id === plotId && item.year === year));
}
