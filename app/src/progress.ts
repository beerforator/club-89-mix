import type { Profile, State } from "./domain";
import { findRegion } from "./regions";

export type PointEntry = {
  id: string;
  eventId: string;
  label: string;
  date: string;
  amount: number;
} & ({ kind: "checkin"; placeId: string } | { kind: "registration" });
export const registrationReward = 100;

// Record the bonus with the first successful profile save, never on load or edit.
export function saveProfile(s: State, profile: Profile, date = new Date().toISOString()) {
  const state = { ...s, profile };
  if (s.profile || s.pointLedger?.some((entry) => entry.kind === "registration"))
    return { state, registered: false };
  state.pointLedger = [...pointEntries(s), {
    id: "registration", eventId: "registration", kind: "registration",
    label: "Регистрация в Клубе 89", amount: registrationReward, date,
  }];
  return { state, registered: true };
}

export type Award = { id: string; earnedAt: string | null };
export const achievementDefinitions = [
  { id: "regions-1", target: 1, name: "Первый шаг" },
  { id: "regions-5", target: 5, name: "Новые горизонты" },
  { id: "regions-10", target: 10, name: "Исследователь" },
  { id: "regions-25", target: 25, name: "Большое путешествие" },
  { id: "regions-50", target: 50, name: "Полстраны за плечами" },
  { id: "regions-75", target: 75, name: "Дальние рубежи" },
  { id: "regions-89", target: 89, name: "Вся страна" },
].map((d) => ({ ...d, image: `/images/achievements/region-${d.target}.svg` }));

export function visitedRegionKeys(s: State) {
  const places = new Map(s.places.map((p) => [p.id, p]));
  return new Set(
    s.checkins.flatMap((c) => {
      const region = places.get(c.placeId)?.region;
      return region ? [findRegion(region)?.code || region.trim().toLocaleLowerCase("ru")] : [];
    }),
  );
}

// An immutable record of the original check-in amount, not a recalculated tariff.
export function pointEntries(s: State): PointEntry[] {
  const entries = [...(s.pointLedger || [])];
  const events = new Set(entries.map((e) => e.eventId));
  for (const c of s.checkins) {
    const eventId = `checkin:${c.id}`;
    if (events.has(eventId)) continue;
    entries.push({
      id: eventId,
      eventId,
      kind: "checkin",
      placeId: c.placeId,
      label: s.places.find((p) => p.id === c.placeId)?.name || "Место из архива",
      date: c.date,
      amount: c.points,
    });
    events.add(eventId);
  }
  return entries;
}
export const totalPoints = (s: State) => pointEntries(s).reduce((sum, e) => sum + e.amount, 0);

// One id per award. Historical dates come from check-ins, never from reload time.
export function synchronizeProgress(s: State): State {
  const awards = [...(s.awards || [])];
  const earned = new Set(awards.map((a) => a.id));
  const chronological = [...s.checkins].sort((a, b) => {
    const x = Date.parse(a.date),
      y = Date.parse(b.date);
    return (Number.isFinite(x) ? x : Infinity) - (Number.isFinite(y) ? y : Infinity);
  });
  const places = new Map(s.places.map((p) => [p.id, p]));
  const regions = new Set<string>();
  for (let i = 0; i < chronological.length; i++) {
    const region = places.get(chronological[i].placeId)?.region;
    if (region) regions.add(findRegion(region)?.code || region.trim().toLocaleLowerCase("ru"));
    const count = regions.size;
    for (const d of achievementDefinitions) {
      if (count < d.target || earned.has(d.id)) continue;
      awards.push({
        id: d.id,
        earnedAt: Number.isFinite(Date.parse(chronological[i].date)) ? chronological[i].date : null,
      });
      earned.add(d.id);
    }
  }
  return { ...s, progressVersion: 1, pointLedger: pointEntries(s), awards };
}
export function achievements(s: State) {
  const count = visitedRegionKeys(s).size;
  const awards = synchronizeProgress(s).awards!;
  return achievementDefinitions.map((d) => {
    const award = awards.find((a) => a.id === d.id);
    return {
      ...d,
      current: award ? d.target : Math.min(count, d.target),
      earned: !!award,
      earnedAt: award?.earnedAt ?? null,
    };
  });
}

export type Achievement = ReturnType<typeof achievements>[number];

// One check-in can add at most one region. Include historical awards on both sides.
export function unlockedByVisit(before: State, after: State): Achievement | undefined {
  if (after.checkins.length <= before.checkins.length) return;
  const earned = new Set(achievements(before).filter((a) => a.earned).map((a) => a.id));
  return achievements(after).find((a) => a.earned && !earned.has(a.id));
}

export type RankedParticipant = {
  id: string;
  name: string;
  points: number;
  regions: number;
  challenges: number;
  friend?: boolean;
  self?: boolean;
  rank: number;
};
export type RatingFilters = {
  scope: "all" | "friends";
  sort: "points" | "challenges" | "regions";
};
export const defaultRating: RatingFilters = { scope: "all", sort: "points" };

// Fictional participants; no VK people, avatars or friends are imported.
export const demoParticipants = [
  { id: "demo-1", name: "Александра Северная", points: 250, regions: 5, challenges: 4 },
  { id: "demo-2", name: "Михаил Ветров", points: 175, regions: 4, challenges: 6, friend: true },
  { id: "demo-3", name: "Анна Озёрная", points: 125, regions: 3, challenges: 2, friend: true },
  { id: "demo-4", name: "Даниил Лесной", points: 100, regions: 3, challenges: 5 },
  { id: "demo-5", name: "Мария Береговая", points: 75, regions: 2, challenges: 1, friend: true },
  { id: "demo-6", name: "Иван Полярный", points: 50, regions: 2, challenges: 3, friend: true },
  { id: "demo-7", name: "София Горная", points: 25, regions: 1, challenges: 1 },
  { id: "demo-8", name: "Артём Дорожный", points: 0, regions: 0, challenges: 0 },
];
export function leaderboard(s: State, { scope, sort } = defaultRating): RankedParticipant[] {
  const people: Omit<RankedParticipant, "rank">[] = demoParticipants.filter(
    (p) => scope === "all" || (s.profile && p.friend),
  );
  if (s.profile)
    people.push({
      id: "self",
      self: true,
      name: [s.profile.firstName, s.profile.lastName].filter(Boolean).join(" ") || "Вы",
      points: totalPoints(s),
      regions: visitedRegionKeys(s).size,
      challenges: s.demoChallenges ?? 0,
    });
  people.sort((a, b) => b[sort] - a[sort] || a.id.localeCompare(b.id));
  let rank = 0;
  return people.map((p, i) => {
    if (!i || p[sort] !== people[i - 1][sort]) rank = i + 1;
    return { ...p, rank };
  });
}
