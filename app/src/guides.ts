import type { Place, Route, State } from "./domain";

// Editorial membership is independent of an object's import source and geography.
export const guideLinks = [
  { city: "Смоленск", places: ["p0-0", "p0-1"], routes: ["r0"] },
  { city: "Омск", places: ["p1-0", "p1-1"], routes: ["r1"] },
  { city: "Пермь", places: ["p2-0", "p2-1"], routes: ["r2"] },
  { city: "Владивосток", places: ["p3-0", "p3-1"], routes: ["r3"] },
  { city: "Москва", places: ["p4-0", "p4-1"], routes: ["r4"] },
];
export const placeGuides = (id: string) => guideLinks.filter((g) => g.places.includes(id));
export const inGuide = (id: string, city = "") =>
  guideLinks.some((g) => (!city || g.city === city) && g.places.includes(id));
export function guideContent(s: State, city: string): { places: Place[]; routes: Route[] } {
  const guide = guideLinks.find((g) => g.city === city);
  const places = s.places.filter((p, index) => p.published && guide?.places.includes(p.id) && s.places.findIndex((item) => item.id === p.id) === index);
  const routes = s.routes.filter((r) => guide?.routes.includes(r.id) && r.places.length > 0 &&
    r.places.every((id) => s.places.some((p) => p.id === id && p.published)));
  return { places, routes };
}
