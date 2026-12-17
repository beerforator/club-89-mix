import type { Place, State } from "./domain";
import { cities } from "./data";
import { regions, findRegion } from "./regions";
const cityImages = new Set(cities.map((c) => c.image));
const cover = (name: string) => "/images/covers/" + name + ".webp";
// M039: only neutral scenery is shared without a specific geographic match.
const neutral = ["river", "blossom", "hills"];
export const thematicCover = (index: number) => cover(neutral[Math.abs(index) % neutral.length]);
export const objectPhotos = (p: Place) => p.image && !cityImages.has(p.image) ? [p.image] : [];
export const isThematicPlace = (p: Place) => !objectPhotos(p).length;
export function placePhotos(p: Place) {
  const exact = objectPhotos(p);
  if (exact.length) return exact;
  if (p.id === "p0-1" && p.name === "Сад Блонье") return ["/images/blonye.webp"];
  const city = cities.find((c) => c.name === p.city);
  return [city?.image || thematicCover([...p.id].reduce((n,c)=>n+c.charCodeAt(0),0))];
}
const coastal = new Set(["05","10","14","23","24","25","27","29","39","41","47","49","51","65","78","83","87","89","90","91","92","95"]);
const mountainous = new Set(["01","03","04","06","07","09","15","17","19","20"]);
export function regionPhotos(s: State, code: string) {
  const exact = [...new Set([
    ...cities.filter((c) => findRegion(c.region)?.code === code).map((c) => c.image),
    ...s.places.filter((p) => p.published && findRegion(p.region)?.code === code).flatMap(objectPhotos),
  ])];
  if (exact.length) return exact;
  if (code === "41") return [cover("volcano")];
  const index = regions.findIndex((r) => r.code === code);
  if (coastal.has(code)) return [cover("sea")];
  if (mountainous.has(code)) return [cover(index % 2 ? "mountains" : "rocks")];
  return [thematicCover(index)];
}
export const isThematicRegion = (s: State, code: string) => !cities.some((c)=>findRegion(c.region)?.code===code) && !s.places.some((p)=>p.published && findRegion(p.region)?.code===code && objectPhotos(p).length);
