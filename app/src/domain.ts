import {
  synchronizeProgress,
  totalPoints,
  visitedRegionKeys,
  type PointEntry,
  type Award,
} from "./progress";
import { findRegion } from "./regions";
export type Place = {
  id: string;
  name: string;
  city: string;
  region: string;
  category: string;
  description: string;
  image: string;
  lat: number;
  lon: number;
  published: boolean;
  source: string;
  audioUrl?: string;
};
export type Route = {
  id: string;
  name: string;
  city: string;
  description: string;
  places: string[];
  duration: string;
};
export type Profile = {
  firstName: string;
  lastName: string;
  patronymic: string;
  birthDate: string;
  citizen: boolean;
  resident: boolean;
  region: string;
  phone: string;
  email: string;
  inn: string;
  snils: string;
  consent: boolean;
};
export type Checkin = {
  id: string;
  placeId: string;
  date: string;
  photo: string;
  points: number;
  photoPreview?: string;
  photoType?: string;
};
export type Proposal = {
  id: string;
  name: string;
  city: string;
  description: string;
  // Old proposals stored coordinates instead of a map link.
  lat?: number;
  lon?: number;
  mapUrl?: string;
  photo: string;
  status: "pending" | "approved" | "rejected";
  reason: string;
};
export type State = {
  version: 1;
  progressVersion?: 1;
  pointLedger?: PointEntry[];
  awards?: Award[];
  seedRevision?: number;
  demoChallenges?: number;
  onboarded: boolean;
  profile: Profile | null;
  favorites: string[];
  steps: Record<string, number>;
  checkins: Checkin[];
  proposals: Proposal[];
  places: Place[];
  routes: Route[];
  disabledFields: string[];
};
export const emptyProfile: Profile = {
  firstName: "",
  lastName: "",
  patronymic: "",
  birthDate: "",
  citizen: true,
  resident: false,
  region: "",
  phone: "",
  email: "",
  inn: "",
  snils: "",
  consent: false,
};
export function validInn(value: string) {
  const n = value.replace(/\D/g, "");
  if (!/^\d{12}$/.test(n) || /^0+$/.test(n)) return false;
  const d = [...n].map(Number);
  const check = (w: number[]) =>
    (w.reduce((s, v, i) => s + v * d[i], 0) % 11) % 10;
  return (
    check([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] &&
    check([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11]
  );
}
export function validSnils(value: string) {
  const n = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(n) || /^0+$/.test(n)) return false;
  const sum = [...n.slice(0, 9)].reduce(
    (s, v, i) => s + Number(v) * (9 - i),
    0,
  );
  return (sum % 101 === 100 ? 0 : sum % 101) === Number(n.slice(9));
}
export function validateProfile(
  p: Profile,
  disabled: string[],
  today = new Date().toISOString().slice(0, 10),
) {
  const errors: Record<string, string> = {};
  const enabled = (k: string) => !disabled.includes(k);
  for (const k of [
    "firstName",
    "lastName",
    "birthDate",
    "phone",
    "email",
  ] as const)
    if (enabled(k) && !p[k].trim()) errors[k] = "Заполните поле";
  if (
    enabled("birthDate") &&
    p.birthDate &&
    (p.birthDate > today || p.birthDate < "1900-01-01")
  )
    errors.birthDate = "Проверьте дату рождения";
  if (enabled("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))
    errors.email = "Введите корректный email";
  if (
    enabled("phone") &&
    !(p.citizen ? /^7\d{10}$/ : /^\d{7,15}$/).test(p.phone.replace(/\D/g, ""))
  )
    errors.phone = p.citizen
      ? "Нужен номер +7 и 10 цифр"
      : "Проверьте номер телефона";
  if (enabled("region") && p.region.trim() && !findRegion(p.region))
    errors.region = "Выберите регион из списка";
  if (p.citizen) {
    if (enabled("region") && !p.region) errors.region = "Выберите регион";
    if (enabled("inn") && !validInn(p.inn))
      errors.inn = "Проверьте 12 цифр и контрольную сумму ИНН";
    if (enabled("snils") && !validSnils(p.snils))
      errors.snils = "Контрольная сумма СНИЛС не совпадает";
  } else if (!p.resident)
    errors.resident = "Подтвердите регистрацию в РФ";
  if (!p.consent) errors.consent = "Нужно согласие";
  return errors;
}
export function distanceMeters(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
) {
  const rad = (n: number) => (n * Math.PI) / 180;
  const dlat = rad(b.lat - a.lat),
    dlon = rad(b.lon - a.lon);
  const h =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dlon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
// Demo policy, not an approved tariff. Production scoring belongs to the backend.
export function addCheckin(
  s: State,
  placeId: string,
  photo: string,
  coords: { lat: number; lon: number },
  now = new Date().toISOString(),
): State {
  const place = s.places.find((p) => p.id === placeId && p.published);
  if (
    !s.profile ||
    Object.keys(validateProfile(s.profile, s.disabledFields)).length
  )
    throw Error("Сначала заполните анкету");
  if (!place) throw Error("Место недоступно");
  if (!photo.startsWith("data:image/") && !photo.startsWith("blob:"))
    throw Error("Добавьте фотографию");
  if (s.checkins.some((c) => c.placeId === placeId))
    throw Error("Посещение уже засчитано");
  if (
    ![coords.lat, coords.lon].every(Number.isFinite) ||
    Math.abs(coords.lat) > 90 ||
    Math.abs(coords.lon) > 180
  )
    throw Error("Не удалось определить координаты. Повторите попытку");
  if (distanceMeters(coords, place) > 500)
    throw Error("До места больше 500 метров");
  return synchronizeProgress({
    ...s,
    checkins: [
      ...s.checkins,
      { id: crypto.randomUUID(), placeId, photo, date: now, points: 25 },
    ],
  });
}
export function stats(s: State) {
  const visited = new Set(s.checkins.map((c) => c.placeId));
  return {
    points: totalPoints(s),
    regions: visitedRegionKeys(s).size,
    places: visited.size,
    routes: s.routes.filter(
      (r) => r.places.length > 0 && r.places.every((id) => visited.has(id)),
    ).length,
  };
}
