import { expect, it } from "vitest";
import { initialState } from "./data";
import { addCheckin, emptyProfile, stats, type State } from "./domain";
import {
  achievements,
  leaderboard,
  pointEntries,
  saveProfile,
  synchronizeProgress,
  totalPoints,
  unlockedByVisit,
} from "./progress";

const photo = "data:image/png;base64,aGVsbG8=";
function participant(): State {
  return {
    ...initialState(),
    profile: {
      ...emptyProfile,
      firstName: "Тест",
      lastName: "Путешественник",
      consent: true,
    },
    disabledFields: ["birthDate", "phone", "email", "region", "inn", "snils"],
  };
}
it("awards registration once without counting a visit or a region", () => {
  const guest = initialState();
  const profile = participant().profile!;
  const date = "2026-12-16T10:00:00Z";
  const { state, registered } = saveProfile(guest, profile, date);
  expect(registered).toBe(true);
  expect(stats(state)).toEqual({ points: 100, regions: 0, places: 0, routes: 0 });
  expect(leaderboard(state).find((p) => p.self)?.points).toBe(100);
  expect(achievements(state).some((a) => a.earned)).toBe(false);
  const edited = saveProfile(synchronizeProgress(state), { ...profile, firstName: "Иван" });
  expect(edited.registered).toBe(false);
  expect(edited.state.profile?.firstName).toBe("Иван");
  expect(pointEntries(edited.state)).toEqual([expect.objectContaining({kind:"registration", amount:100, date})]);
  expect(saveProfile({ ...state, profile: null }, profile).registered).toBe(false);
  expect(totalPoints(saveProfile(participant(), profile).state)).toBe(0);
  expect(totalPoints(guest)).toBe(0);
});

it("migrates historical amounts, dates and names once without changing unrelated data", () => {
  const s = participant();
  s.favorites = [s.places[0].id];
  s.steps.r0 = 1;
  s.checkins = [
    {
      id: "old",
      placeId: s.places[0].id,
      date: "2024-01-03T12:00:00Z",
      photo,
      points: 17,
    },
  ];
  const next = synchronizeProgress(s);
  expect(totalPoints(next)).toBe(17);
  expect(next.awards).toEqual([
    { id: "regions-1", earnedAt: s.checkins[0].date },
  ]);
  expect(next.checkins).toEqual(s.checkins);
  expect(next.favorites).toEqual(s.favorites);
  expect(next.steps).toEqual(s.steps);
  expect(s.pointLedger).toBeUndefined();
  expect(synchronizeProgress(next)).toEqual(next);
  const renamed = {
    ...next,
    places: next.places.map((p) => ({ ...p, name: "Новое название" })),
  };
  expect(pointEntries(renamed)[0].label).toBe(s.places[0].name);
});
it("check-in updates ledger, award, profile and rank together; repeats fail", () => {
  const s = participant(),
    p = s.places[0];
  const before = leaderboard(s).find((p) => p.self)!;
  const next = addCheckin(s, p.id, photo, p, "2026-12-06T12:00:00Z");
  expect(pointEntries(next)).toHaveLength(1);
  expect(achievements(next).filter((a) => a.earned)).toHaveLength(1);
  expect(stats(next).points).toBe(25);
  const after = leaderboard(next).find((p) => p.self)!;
  expect(after.rank).toBeLessThan(before.rank);
  expect(after.points).toBe(stats(next).points);
  expect(() => addCheckin(next, p.id, photo, p)).toThrow("уже засчитано");
  expect(synchronizeProgress(next).pointLedger).toHaveLength(1);
});
it("celebrates only newly earned region milestones, including a visit after importing old check-ins", () => {
  let s = participant();
  for (const [i, id] of ["p0-0", "p0-1", "p1-0", "p2-0", "p3-0", "p4-0"].entries()) {
    const place = s.places.find((p) => p.id === id)!;
    const next = addCheckin(s, id, photo, place);
    const expected = i === 0 ? "regions-1" : i === 5 ? "regions-5" : undefined;
    expect(unlockedByVisit(s, next)?.id).toBe(expected);
    expect(unlockedByVisit({ ...s, awards: [] }, next)?.id).toBe(expected);
    expect(unlockedByVisit(next, synchronizeProgress(next))).toBeUndefined();
    s = next;
  }
  expect(totalPoints(s)).toBe(150);
});
it("does not award a new region for another place in the same region or a route step", () => {
  let s = participant();
  const p = s.places[0];
  s.places.push({ ...p, id: "second" });
  s = addCheckin(s, p.id, photo, p);
  s = addCheckin(s, "second", photo, p);
  s.steps.r0 = 99;
  expect(totalPoints(s)).toBe(50);
  expect(achievements(s)[1].current).toBe(1);
  expect(s.awards).toHaveLength(1);
});
it("awards threshold at the historical event date even with unordered check-ins", () => {
  const s = participant();
  const places = [
    "Москва",
    "Омская область",
    "Смоленская область",
    "Пермский край",
    "Приморский край",
  ].map((region, i) => ({ ...s.places[0], id: `test-${i}`, region }));
  s.places = places;
  s.checkins = places
    .map((p, i) => ({
      id: p.id,
      placeId: p.id,
      points: 25,
      photo,
      date: `2026-12-0${i + 1}T10:00:00Z`,
    }))
    .reverse();
  const next = synchronizeProgress(s);
  expect(next.awards?.find((a) => a.id === "regions-5")?.earnedAt).toBe(
    "2026-12-05T10:00:00Z",
  );
  expect(achievements(next)[2].current).toBe(5);
  expect(totalPoints(next)).toBe(125);
});
it("canonicalizes region aliases and preserves an earned award if content is archived", () => {
  const s = participant();
  s.places = [
    { ...s.places[0], id: "a", region: "Москва" },
    { ...s.places[0], id: "b", region: "г. Москва" },
  ];
  s.checkins = s.places.map((p) => ({
    id: p.id,
    placeId: p.id,
    photo,
    points: 25,
    date: "2026-12-05",
  }));
  const next = synchronizeProgress(s);
  expect(stats(next).regions).toBe(1);
  expect(achievements({ ...next, places: [] })[0].earned).toBe(true);
});
it("ties share rank and guests have no fabricated position", () => {
  const s = participant();
  s.checkins = [
    {
      id: "old",
      placeId: s.places[0].id,
      date: "2026-12-05",
      photo,
      points: 50,
    },
  ];
  const rows = leaderboard(s),
    tied = rows.filter((p) => p.points === 50);
  expect(tied).toHaveLength(2);
  expect(tied[0].rank).toBe(tied[1].rank);
  expect(rows.find((p) => p.points === 25)!.rank).toBe(tied[0].rank + 2);
  expect(leaderboard(initialState()).some((p) => p.self)).toBe(false);
  expect(
    achievements(initialState()).every((a) => !a.earned && !a.current),
  ).toBe(true);
});
it("does not invent a date or restore the demo tariff over historical data", () => {
  const s = participant();
  s.checkins = [
    { id: "old", placeId: s.places[0].id, date: "unknown", photo, points: 10 },
  ];
  const next = synchronizeProgress(s);
  expect(next.awards?.[0].earnedAt).toBeNull();
  expect(pointEntries(next)[0].amount).toBe(10);
  expect(
    totalPoints({
      ...next,
      checkins: next.checkins.map((c) => ({ ...c, points: 25 })),
    }),
  ).toBe(10);
});

it("ranks each audience by its selected metric, independent of route visits", () => {
  const s = participant();
  s.demoChallenges = 5;
  const before = structuredClone(s);
  const friends = leaderboard(s, { scope: "friends", sort: "challenges" });
  expect(friends.every(p => p.self || p.friend)).toBe(true);
  expect(friends.find(p => p.self)?.rank).toBe(2);
  expect(friends.map(p => p.challenges)).toEqual([6, 5, 3, 2, 1]);
  const all = leaderboard(s, { scope: "all", sort: "regions" });
  expect(all.filter(p => p.regions === 3).map(p => p.rank)).toEqual([3, 3]);
  expect(all.find(p => p.self)?.rank).toBe(8);
  expect(leaderboard(initialState(), { scope: "friends", sort: "points" })).toEqual([]);
  expect(s).toEqual(before);
});
