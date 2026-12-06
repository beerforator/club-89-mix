import { describe, it, expect } from "vitest";
import { initialState } from "./data";
import {
  addCheckin,
  emptyProfile,
  stats,
  validateProfile,
  validInn,
  validSnils,
  distanceMeters,
} from "./domain";
import { csvCell } from "./repository";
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
describe("Registration and checkin boundaries", () => {
  it("validates checksums and rejects altered identifiers", () => {
    expect(validInn(profile.inn)).toBe(true);
    expect(validInn("500100732258")).toBe(false);
    expect(validSnils(profile.snils)).toBe(true);
    expect(validSnils("11223344594")).toBe(false);
    expect(validSnils("00000000000")).toBe(false);
  });
  it("requires registration but permits configured exclusions", () => {
    expect(validateProfile(profile, [])).toEqual({});
    expect(validateProfile({ ...profile, inn: "" }, []).inn).toBeTruthy();
    expect(validateProfile({ ...profile, inn: "" }, ["inn"])).toEqual({});
    expect(
      validateProfile({ ...profile, citizen: false, resident: false }, [])
        .resident,
    ).toBeTruthy();
  });
  it("rejects guest, missing photo, out-of-radius and duplicate checkins", () => {
    let s = initialState();
    const p = s.places[0];
    expect(() => addCheckin(s, p.id, "data:image/png;base64,AA", p)).toThrow(
      "анкету",
    );
    s.profile = profile;
    expect(() => addCheckin(s, p.id, "", p)).toThrow("фотографию");
    expect(() =>
      addCheckin(s, p.id, "data:image/png;base64,AA", {
        ...p,
        lat: p.lat + 0.01,
      }),
    ).toThrow("500");
    expect(() =>
      addCheckin(s, p.id, "data:image/png;base64,AA", { lat: NaN, lon: p.lon }),
    ).toThrow("координаты");
    s = addCheckin(s, p.id, "data:image/png;base64,AA", p);
    expect(stats(s)).toMatchObject({
      points: 25,
      places: 1,
      regions: 1,
      routes: 0,
    });
    expect(() => addCheckin(s, p.id, "data:image/png;base64,AA", p)).toThrow(
      "уже",
    );
    expect(distanceMeters(p, p)).toBe(0);
  });
  it("route viewing does not count as a visit; visits open one region once", () => {
    let s = initialState();
    s.profile = profile;
    s.steps.r0 = 1;
    expect(stats(s).points).toBe(0);
    for (const p of s.places.slice(0, 2))
      s = addCheckin(s, p.id, "data:image/png;base64,AA", p);
    expect(stats(s)).toEqual({ points: 50, regions: 1, places: 2, routes: 1 });
  });
  it("neutralizes spreadsheet formula injection", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  });
});
