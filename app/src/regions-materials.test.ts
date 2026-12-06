import { describe, it, expect } from "vitest";
import { regions, findRegion, searchRegions } from "./regions";
import { emptyProfile, validateProfile, stats } from "./domain";
import { initialState, cities } from "./data";
import { filterPlaces, filterRoutes, emptyFilters } from "./catalog";
import {
  cityMaterials,
  materialsForCity,
  materialText,
} from "./city-materials";
describe("Region catalogue", () => {
  it("has stable unique codes and resolves existing city regions and legacy aliases", () => {
    expect(regions).toHaveLength(89);
    expect(new Set(regions.map((r) => r.code)).size).toBe(89);
    expect(new Set(regions.map((r) => r.name)).size).toBe(89);
    for (const c of cities) expect(findRegion(c.region)).toBeDefined();
    expect(findRegion(" г. Москва ")?.code).toBe("77");
    expect(findRegion("Кемеровская область")?.code).toBe("42");
    expect(searchRegions("ЯНАО").map((r) => r.code)).toEqual(["89"]);
    expect(searchRegions("77").map((r) => r.name)).toEqual(["Москва"]);
    expect(searchRegions("неизвестный регион")).toEqual([]);
  });
  it("requires a catalogue choice for citizens, allows omitted foreign region and respects disabled fields", () => {
    expect(validateProfile(emptyProfile, []).region).toBeTruthy();
    expect(
      validateProfile({ ...emptyProfile, region: "Выдуманный" }, []).region,
    ).toBeTruthy();
    expect(
      validateProfile({ ...emptyProfile, citizen: false, region: "" }, [])
        .region,
    ).toBeUndefined();
    expect(
      validateProfile({ ...emptyProfile, region: "Выдуманный" }, ["region"])
        .region,
    ).toBeUndefined();
    expect(
      validateProfile({ ...emptyProfile, region: "г. Москва" }, []).region,
    ).toBeUndefined();
  });
  it("combines region and city filters for both catalogs without exposing archived routes", () => {
    const s = initialState();
    const f = { ...emptyFilters, region: "Омская область" };
    expect(filterPlaces(s, f).map((p) => p.city)).toEqual(["Омск", "Омск"]);
    expect(filterRoutes(s, f).map((r) => r.id)).toEqual(["r1"]);
    expect(filterPlaces(s, { ...f, city: "Москва" })).toEqual([]);
    s.places.find((p) => p.id === "p1-0")!.published = false;
    expect(filterRoutes(s, f)).toEqual([]);
  });
});
describe("City materials", () => {
  it("provides a readable article for every city and explicitly pending PDFs", () => {
    expect(new Set(cityMaterials.map((m) => m.id)).size).toBe(
      cityMaterials.length,
    );
    for (const city of cities) {
      const m = materialsForCity(city.name);
      expect(m.filter((x) => x.status === "available")).toHaveLength(1);
      expect(m.find((x) => x.kind === "pdf")?.status).toBe("pending");
    }
    expect(materialsForCity("Неизвестный город")).toEqual([]);
  });
  it("exports original source paragraphs without affecting progress or promising audio", () => {
    const s = initialState(),
      before = stats(s);
    for (const m of cityMaterials.filter((m) => m.status === "available")) {
      const text = materialText(m);
      expect(text).toContain(m.city);
      expect(text).not.toContain(m.source);
      expect(m.sections.length).toBeGreaterThan(0);
      for (const section of m.sections) {
        expect(text).toContain(section.text);
        expect(
          s.places.some((p) => p.city === m.city && p.name === section.title),
        ).toBe(true);
      }
    }
    expect(stats(s)).toEqual(before);
  });
});
