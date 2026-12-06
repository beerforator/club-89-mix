import { describe, it, expect } from "vitest";
import { initialState } from "./data";
import {
  emptyFilters,
  filterPlaces,
  filterRoutes,
  routeStatus,
} from "./catalog";
import { upgradeDemo } from "./repository";
import { addCheckin, emptyProfile, stats } from "./domain";
const profile = {
  ...emptyProfile,
  firstName: "Тест",
  lastName: "Тест",
  birthDate: "1990-01-01",
  region: "Москва",
  phone: "+79990000000",
  email: "test@example.com",
  inn: "500100732259",
  snils: "11223344595",
  consent: true,
};
describe("Unified catalogs and continuation", () => {
  it("shows both content sources and combines filters, hides archived items", () => {
    const s = initialState();
    expect(
      new Set(filterPlaces(s, emptyFilters).map((p) => p.source)).size,
    ).toBe(2);
    expect(
      filterPlaces(s, { ...emptyFilters, source: "Клуб 89" }).map((p) => p.id),
    ).toEqual(["club-arkhangelskoye"]);
    expect(
      filterPlaces(s, {
        ...emptyFilters,
        query: "  смОЛенСК  ",
        city: "Смоленск",
      }),
    ).toHaveLength(2);
    s.places[0].published = false;
    expect(
      filterPlaces(s, { ...emptyFilters, query: "Смоленск" }),
    ).toHaveLength(1);
    expect(filterRoutes(s, emptyFilters).some((r) => r.id === "r0")).toBe(
      false,
    );
  });
  it("separates browsing progress from verified visits, shared places never earn twice", () => {
    let s = initialState();
    s.profile = profile;
    const r = s.routes[0];
    expect(routeStatus(s, r)).toBe("new");
    s.steps[r.id] = 1;
    expect(routeStatus(s, r)).toBe("active");
    expect(stats(s).points).toBe(0);
    s.routes.push({ ...r, id: "shared-route" });
    for (const id of r.places) {
      const p = s.places.find((p) => p.id === id)!;
      s = addCheckin(s, id, "data:image/png;base64,AA", p);
    }
    expect(routeStatus(s, r)).toBe("done");
    expect(stats(s)).toMatchObject({ points: 50, routes: 2, places: 2 });
    expect(filterRoutes(s, { ...emptyFilters, status: "done" })).toHaveLength(
      2,
    );
    expect(() =>
      addCheckin(s, r.places[0], "data:image/png;base64,AA", s.places[0]),
    ).toThrow("уже");
  });
  it("upgrades a previous demo once, retaining edits, profile and history", () => {
    const old = initialState();
    delete old.seedRevision;
    old.profile = profile;
    old.favorites = ["p0-0"];
    old.steps.r0 = 1;
    old.places = old.places.filter((p) => !p.id.startsWith("club-"));
    old.routes = old.routes.filter((r) => !r.id.startsWith("club-"));
    old.places[0].name = "Название от редактора";
    const upgraded = upgradeDemo(old);
    expect(upgraded.profile).toEqual(profile);
    expect(upgraded.favorites).toEqual(["p0-0"]);
    expect(upgraded.steps.r0).toBe(1);
    expect(upgraded.places[0].name).toBe("Название от редактора");
    expect(
      upgraded.places.filter((p) => p.id === "club-arkhangelskoye"),
    ).toHaveLength(1);
    expect(upgradeDemo(upgraded)).toBe(upgraded);
    expect(old.seedRevision).toBeUndefined();
  });
});
