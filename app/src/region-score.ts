import type { State } from "./domain";
import { findRegion } from "./regions";

export const visitReward = 25;
export function regionScore(s: State, code: string) {
  const available = new Set(s.places.filter(p => p.published && findRegion(p.region)?.code === code).map(p => p.id));
  const visited = new Set<string>();
  const amounts = new Map(s.pointLedger?.map(entry => [entry.eventId, entry.amount]));
  let earned = 0;
  if (s.profile) for (const checkin of s.checkins) {
    if (!available.has(checkin.placeId) || visited.has(checkin.placeId)) continue;
    visited.add(checkin.placeId);
    earned += amounts.get("checkin:" + checkin.id) ?? checkin.points;
  }
  return { earned, maximum: earned + visitReward * (available.size - visited.size), visited,
    available: available.size, complete: available.size > 0 && visited.size === available.size };
}
export type RegionScore = ReturnType<typeof regionScore>;
export function pointsLabel(n: number) {
  const tens = n % 100, units = n % 10;
  return n + " " + (tens >= 11 && tens <= 14 ? "баллов" : units === 1 ? "балл" : units >= 2 && units <= 4 ? "балла" : "баллов");
}
