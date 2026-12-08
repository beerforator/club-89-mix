import type { State } from "./domain";
import { emptyFilters, filterPlaces, type Filters } from "./catalog";
import { regions, findRegion, searchRegions } from "./regions";
import { regionCatalog } from "./exploration";
import { guideLinks, inGuide } from "./guides";

export type CatalogConditions = Filters & { youth: boolean; guideCity: string };
export const emptyConditions: CatalogConditions = { ...emptyFilters, youth: false, guideCity: "" };
export const catalogMemoryKey = "club89-unified-catalog-v1";
export const conditionsActive = (f: CatalogConditions) =>
  !!(f.query.trim() || f.region || f.city || f.category || f.source || f.youth);
export function cleanConditions(value: unknown): CatalogConditions {
  const v = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const f = { ...emptyConditions };
  for (const key of ["query", "city", "region", "category", "source", "guideCity"] as const)
    if (typeof v[key] === "string") f[key] = v[key];
  f.region = (findRegion(f.region) || regions.find((r) => r.code === f.region))?.name || f.region;
  f.youth = v.youth === true;
  if (f.youth) {
    const candidate = f.guideCity || f.city;
    f.guideCity = guideLinks.some((g)=>g.city===candidate) ? candidate : "";
    f.city = "";
  } else f.guideCity = "";
  return f;
}
export function initialConditions(path: string, memory: unknown, entry?: unknown): CatalogConditions {
  if (entry) return cleanConditions(entry);
  const params = new URLSearchParams(path.split("?")[1]);
  if (params.get("reset") === "1") return { ...emptyConditions };
  const keys = ["city", "region", "source", "query", "category", "youth", "guideCity"];
  if (!keys.some((key) => params.has(key))) return cleanConditions(memory);
  return cleanConditions({ ...Object.fromEntries(params), youth: params.get("youth") === "1" });
}
const normalized = (s: string) => s.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");
export function unifiedCatalog(s: State, input: CatalogConditions) {
  const f = cleanConditions(input);
  const active = conditionsActive(f), q = normalized(f.query), exact = findRegion(f.query);
  const regionMatches = new Set((exact ? [exact] : searchRegions(f.query)).map((r) => r.code));
  const selectedRegion = findRegion(f.region)?.code || regions.find((r) => r.code === f.region)?.code;
  const list = filterPlaces(s, { ...f, query: "", region: "", status: "all" }).filter((p) =>
    (!f.region || (selectedRegion ? findRegion(p.region)?.code === selectedRegion : p.region === f.region)) &&
    (!f.youth || inGuide(p.id, f.guideCity)) &&
    (!q || (exact ? findRegion(p.region)?.code === exact.code :
      normalized(`${p.name} ${p.city} ${p.region}`).includes(q) || regionMatches.has(findRegion(p.region)?.code || ""))));
  const places = list.filter((p, i) => list.findIndex((other) => p.id === other.id) === i);
  const placeRegions = new Set(places.map((p) => findRegion(p.region)?.code));
  const constrained = !!(f.city || f.region || f.category || f.source || f.youth);
  const matchedRegions = regionCatalog(s).filter((r) => !active ||
    ((!q || regionMatches.has(r.code) || placeRegions.has(r.code)) && (!constrained || placeRegions.has(r.code))))
    .sort((a, b) => Number(b.places.length > 0) - Number(a.places.length > 0) || a.name.localeCompare(b.name, "ru"));
  const guides = active ? guideLinks.filter((g) =>
    [q, normalized(f.city), normalized(f.guideCity)].includes(normalized(g.city)) &&
    places.some((p) => g.places.includes(p.id))) : [];
  return { active, places, regions: matchedRegions, guides };
}
