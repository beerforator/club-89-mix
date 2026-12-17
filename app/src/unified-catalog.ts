import { distanceMeters, type Place, type State } from "./domain";
import { visitReward } from "./region-score";
import { emptyFilters, filterPlaces, filterRoutes, type Filters } from "./catalog";
import { regions, findRegion, searchRegions } from "./regions";
import { regionCatalog } from "./exploration";
import { guideLinks, inGuide } from "./guides";

export type CatalogConditions = Filters & {
  kind: "all" | "places" | "routes";
  youth: boolean;
  guideCity: string;
};
export const emptyConditions: CatalogConditions = {
  ...emptyFilters,
  kind: "all",
  youth: false,
  guideCity: "",
};
export const catalogMemoryKey = "club89-unified-catalog-v1";
export const filtersActive = (f: CatalogConditions) =>
  !!(f.kind !== "all" || f.region || f.city || f.category || f.source || f.youth);
export const conditionsActive = (f: CatalogConditions) => filtersActive(f) || !!f.query.trim();
export function cleanConditions(value: unknown): CatalogConditions {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const f = { ...emptyConditions };
  for (const key of ["query", "city", "region", "category", "source", "guideCity"] as const)
    if (typeof v[key] === "string") f[key] = v[key];
  f.region = (findRegion(f.region) || regions.find((r) => r.code === f.region))?.name || f.region;
  if (v.kind === "routes" || v.kind === "places") f.kind = v.kind;
  f.youth = v.youth === true;
  if (f.youth) {
    const candidate = f.guideCity || f.city;
    f.guideCity = guideLinks.some((g) => g.city === candidate) ? candidate : "";
    f.city = "";
  } else f.guideCity = "";
  return f;
}
export function initialConditions(path: string, memory: unknown, entry?: unknown): CatalogConditions {
  if (entry) return cleanConditions(entry);
  const params = new URLSearchParams(path.split("?")[1]);
  if (params.get("reset") === "1") return { ...emptyConditions };
  const keys = ["kind", "city", "region", "source", "query", "category", "youth", "guideCity"];
  if (!keys.some((key) => params.has(key))) return cleanConditions(memory);
  return cleanConditions({ ...Object.fromEntries(params), youth: params.get("youth") === "1" });
}

// Keep the chosen geography when changing tabs. A changed region may invalidate
// a previous city, capital or route selection, including saved filter state.
export function catalogFilters(s: State, input: CatalogConditions) {
  const f = cleanConditions(input);
  const code = findRegion(f.region)?.code;
  const places = s.places.filter((p) => p.published &&
    (!f.region || p.region === f.region || (code && findRegion(p.region)?.code === code)));
  const capitals = guideLinks.filter((g) => places.some((p) => g.places.includes(p.id))).map((g) => g.city);
  if (!capitals.length) f.youth = false;
  const cities = f.youth ? capitals : [...new Set(places.map((p) => p.city))].sort((a,b) => a.localeCompare(b, "ru"));
  if (!f.youth || !cities.includes(f.guideCity)) f.guideCity = "";
  if (!cities.includes(f.city)) f.city = "";
  const hasRoutes = unifiedCatalog(s, { ...f, kind: "routes", query: "" }).routes.length > 0;
  if (!hasRoutes && f.kind === "routes") f.kind = "all";
  return { value: f, cities, capitals, hasRoutes };
}

const normalized = (s: string) => s.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");
export function unifiedCatalog(s: State, input: CatalogConditions) {
  const f = cleanConditions(input);
  const active = conditionsActive(f),
    q = normalized(f.query),
    exact = findRegion(f.query);
  const regionMatches = new Set((exact ? [exact] : searchRegions(f.query)).map((r) => r.code));
  const selectedRegion = findRegion(f.region)?.code || regions.find((r) => r.code === f.region)?.code;
  const eligible = filterPlaces(s, { ...f, query: "", region: "", status: "all" }).filter(
    (p) =>
      (!f.region ||
        (selectedRegion ? findRegion(p.region)?.code === selectedRegion : p.region === f.region)) &&
      (!f.youth || inGuide(p.id, f.guideCity)),
  );
  const eligibleIds = new Set(eligible.map((p) => p.id));
  const matches = eligible.filter(
    (p) =>
      !q ||
      (exact
        ? findRegion(p.region)?.code === exact.code
        : normalized(`${p.name} ${p.city} ${p.region}`).includes(q) ||
          regionMatches.has(findRegion(p.region)?.code || "")),
  );
  const matchingIds = new Set(matches.map((p) => p.id));
  const routes =
    !active || f.kind === "places"
      ? []
      : filterRoutes(s, emptyFilters).filter(
          (r) =>
            (!f.youth ||
              guideLinks.some((g) => (!f.guideCity || g.city === f.guideCity) && g.routes.includes(r.id))) &&
            r.places.some((id) => eligibleIds.has(id)) &&
            ((!exact && normalized(`${r.name} ${r.city}`).includes(q)) ||
              r.places.some((id) => matchingIds.has(id))),
        );
  const places =
    f.kind === "routes"
      ? []
      : matches.filter((p, i) => matches.findIndex((other) => p.id === other.id) === i);
  const placeRegions = new Set(places.map((p) => findRegion(p.region)?.code));
  const constrained = !!(f.city || f.region || f.category || f.source || f.youth);
  const matchedRegions =
    f.kind !== "all"
      ? []
      : regionCatalog(s)
          .filter(
            (r) =>
              !active ||
              ((!q || regionMatches.has(r.code) || placeRegions.has(r.code)) &&
                (!constrained || placeRegions.has(r.code))),
          )
          .sort(
            (a, b) =>
              Number(b.places.length > 0) - Number(a.places.length > 0) || a.name.localeCompare(b.name, "ru"),
          );
  const guides = active
    ? guideLinks.filter(
        (g) =>
          [q, normalized(f.city), normalized(f.guideCity)].includes(normalized(g.city)) &&
          places.some((p) => g.places.includes(p.id)),
      )
    : [];
  return { active, places, routes, regions: matchedRegions, guides };
}

export type CatalogSection = "regions" | "places" | "routes";
export type CatalogOrder = "default" | "nearby" | "points" | "name" | "count";
export type CatalogSort = Record<CatalogSection, CatalogOrder> & { nearbyIds?: string[] };
export const defaultCatalogSort: CatalogSort = { regions: "default", places: "default", routes: "default" };

// Keep only the relative order in the current history entry, never the user's coordinates.
export function nearestPlaces(s: State, origin: Pick<Place, "lat" | "lon">) {
  return s.places
    .filter((p) => p.published && Number.isFinite(p.lat) && Number.isFinite(p.lon) &&
      Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180)
    .map((p) => ({ id: p.id, distance: distanceMeters(origin, p) }))
    .sort((a, b) => a.distance - b.distance)
    .map((p) => p.id);
}

export function sortCatalog(s: State, result: ReturnType<typeof unifiedCatalog>, sort: CatalogSort) {
  const visited = new Set(s.profile ? s.checkins.map((c) => c.placeId) : []);
  const proximity = new Map(sort.nearbyIds?.map((id, i) => [id, i]));
  function order<T extends { name: string }>(
    items: T[], by: CatalogOrder, idsOf: (item: T) => string[],
  ) {
    if (by === "default") return items;
    if (by === "name") return [...items].sort((a, b) => a.name.localeCompare(b.name, "ru"));
    function key(item: T) {
      const ids = idsOf(item);
      if (by === "count") return -ids.length;
      if (by === "points") return -visitReward * new Set(ids.filter((id) => !visited.has(id))).size;
      return ids.reduce((best, id) => Math.min(best, proximity.get(id) ?? proximity.size), proximity.size);
    }
    return items.map((item) => ({ item, key: key(item) }))
      .sort((a, b) => a.key - b.key)
      .map(({ item }) => item);
  }
  return {
    ...result,
    regions: order(result.regions, sort.regions, (r) => r.places.map((p) => p.id)),
    places: order(result.places, sort.places, (p) => [p.id]),
    routes: order(result.routes, sort.routes, (r) => sort.routes === "nearby" ? r.places.slice(0, 1) : r.places),
  };
}
