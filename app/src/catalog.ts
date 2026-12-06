import type { Place, Route, State } from "./domain";
export type Filters = {
  query: string;
  city: string;
  region: string;
  category: string;
  source: string;
  status: string;
};
export const emptyFilters: Filters = {
  query: "",
  city: "",
  region: "",
  category: "",
  source: "",
  status: "all",
};
export const isVisited = (s: State, id: string) =>
  s.checkins.some((c) => c.placeId === id);
export function routeStatus(s: State, r: Route): "new" | "active" | "done" {
  const n = r.places.filter((id) => isVisited(s, id)).length;
  return r.places.length > 0 && n === r.places.length
    ? "done"
    : n > 0 || Object.hasOwn(s.steps, r.id)
      ? "active"
      : "new";
}
export function filterPlaces(s: State, f: Filters): Place[] {
  return s.places.filter(
    (p) =>
      p.published &&
      (!f.city || p.city === f.city) &&
      (!f.region || p.region === f.region) &&
      (!f.category || p.category === f.category) &&
      (!f.source || p.source === f.source) &&
      (f.status === "all" ||
        (f.status === "done" ? isVisited(s, p.id) : !isVisited(s, p.id))) &&
      `${p.name} ${p.city} ${p.region} ${p.source}`
        .toLocaleLowerCase("ru")
        .includes(f.query.trim().toLocaleLowerCase("ru")),
  );
}
export function filterRoutes(s: State, f: Filters): Route[] {
  return s.routes.filter(
    (r) =>
      r.places.length > 0 &&
      r.places.every((id) =>
        s.places.some((p) => p.id === id && p.published),
      ) &&
      (!f.city || r.city === f.city) &&
      (!f.region ||
        r.places.some(
          (id) => s.places.find((p) => p.id === id)?.region === f.region,
        )) &&
      (!f.source ||
        r.places.some(
          (id) => s.places.find((p) => p.id === id)?.source === f.source,
        )) &&
      (f.status === "all" || routeStatus(s, r) === f.status) &&
      `${r.name} ${r.city}`
        .toLocaleLowerCase("ru")
        .includes(f.query.trim().toLocaleLowerCase("ru")),
  );
}
