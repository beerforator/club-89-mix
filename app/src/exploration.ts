import type { State, Route } from "./domain";
import { regions, findRegion, searchRegions } from "./regions";
import { visitedRegionKeys } from "./progress";
import { filterPlaces, filterRoutes, emptyFilters } from "./catalog";

export const YOUTH = "Молодёжные столицы";
export const sameRegion = (value: string, code: string) =>
  findRegion(value)?.code === code;
export function regionContent(s: State, code: string) {
  const places = filterPlaces(s, emptyFilters).filter((p) =>
    sameRegion(p.region, code),
  );
  const ids = new Set(places.map((p) => p.id));
  const routes = filterRoutes(s, emptyFilters).filter((r) =>
    r.places.some((id) => ids.has(id)),
  );
  return { places, routes };
}
export function regionCatalog(
  s: State,
  query = "",
  status = "all",
  withPlaces = false,
) {
  const opened = visitedRegionKeys(s);
  const matches = new Set(searchRegions(query).map((r) => r.code));
  const q = query.trim().toLocaleLowerCase("ru");
  return regions
    .map((region) => {
      const content = regionContent(s, region.code);
      return { ...region, ...content, opened: opened.has(region.code) };
    })
    .filter(
      (r) =>
        (matches.has(r.code) ||
          r.places.some((p) =>
            `${p.name} ${p.city}`.toLocaleLowerCase("ru").includes(q),
          )) &&
        (status === "all" || (status === "opened" ? r.opened : !r.opened)) &&
        (!withPlaces || r.places.length > 0),
    );
}
export function routeCollection(s: State, r: Route) {
  const sources = new Set(
    r.places
      .map((id) => s.places.find((p) => p.id === id)?.source)
      .filter(Boolean),
  );
  return sources.size === 1 && sources.has(YOUTH)
    ? YOUTH
    : sources.has(YOUTH)
      ? "Клуб 89 · столицы"
      : "Клуб 89";
}
