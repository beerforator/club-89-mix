import { describe, it, expect } from "vitest";
import { initialState } from "./data";
import { addCheckin, emptyProfile, stats } from "./domain";
import {
  regionCatalog,
  regionContent,
  routeCollection,
  YOUTH,
} from "./exploration";
import { emptyFilters, filterPlaces, routeStatus } from "./catalog";

describe("Country exploration and youth guides", () => {
  it("keeps all 89 regions including empty ones, and separates Moscow from its oblast", () => {
    const s = initialState();
    expect(regionCatalog(s)).toHaveLength(89);
    expect(regionCatalog(s, "", "opened")).toHaveLength(0);
    expect(regionCatalog(s, "", "all", true)).toHaveLength(6);
    expect(regionContent(s, "77").places.map((p) => p.id)).toEqual([
      "p4-0",
      "p4-1",
    ]);
    expect(regionContent(s, "50").places.map((p) => p.id)).toEqual([
      "club-arkhangelskoye",
    ]);
    expect(regionContent(s, "89")).toEqual({ places: [], routes: [] });
    expect(regionCatalog(s, "янао")[0].code).toBe("89");
    expect(regionCatalog(s, "Любинский")[0].code).toBe("55");
  });
  it("hides unpublished contents without losing an already opened region", () => {
    let s = initialState();
    s.profile = {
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
    s = addCheckin(
      s,
      "club-arkhangelskoye",
      "data:image/png;base64,AA",
      s.places.at(-1)!,
    );
    s.places.at(-1)!.published = false;
    expect(regionCatalog(s, "", "opened").map((r) => r.code)).toEqual(["50"]);
    expect(regionContent(s, "50")).toEqual({ places: [], routes: [] });
    expect(regionCatalog(s, "", "all", true)).toHaveLength(5);
  });
  it("uses canonical region aliases when grouping imported places", () => {
    const s = initialState();
    s.places[0].region = "ЯНАО";
    expect(regionContent(s, "89").places[0].id).toBe("p0-0");
  });
  it("shares visits across guides and every route without requiring start or order or awarding twice", () => {
    let s = initialState();
    s.profile = {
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
    s.routes.push({ ...s.routes[0], id: "shared" });
    for (const id of ["p0-1", "p0-0"]) {
      const p = s.places.find((p) => p.id === id)!;
      s = addCheckin(s, id, "data:image/png;base64,AA", p);
    }
    expect(s.steps).toEqual({});
    expect(routeStatus(s, s.routes[0])).toBe("done");
    expect(routeStatus(s, s.routes.at(-1)!)).toBe("done");
    expect(stats(s)).toMatchObject({
      regions: 1,
      places: 2,
      routes: 2,
      points: 50,
    });
    expect(regionCatalog(s, "", "opened").map((r) => r.code)).toEqual(["67"]);
    expect(
      filterPlaces(s, {
        ...emptyFilters,
        source: YOUTH,
        city: "Смоленск",
        status: "done",
      }),
    ).toHaveLength(2);
    expect(() =>
      addCheckin(s, "p0-0", "data:image/png;base64,AA", s.places[0]),
    ).toThrow("уже");
  });
  it("labels mixed routes honestly and isolates city guide content by source", () => {
    const s = initialState();
    expect(routeCollection(s, s.routes[0])).toBe(YOUTH);
    expect(routeCollection(s, s.routes.at(-1)!)).toBe("Клуб 89");
    s.routes[0].places.push("club-arkhangelskoye");
    expect(routeCollection(s, s.routes[0])).toBe("Клуб 89 · столицы");
    s.places.at(-1)!.city = "Москва";
    expect(
      filterPlaces(s, { ...emptyFilters, source: YOUTH, city: "Москва" }),
    ).toHaveLength(2);
    expect(filterPlaces(s, { ...emptyFilters, city: "Москва" })).toHaveLength(
      3,
    );
  });
});
