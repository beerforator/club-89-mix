import { emptyProfile, type State } from "./domain";
import { initialState } from "./data";
import { synchronizeProgress } from "./progress";
export type DemoMode = "guest" | "participant" | "blank" | "foreign" | "filled";
export const allowLocalDemo = (dev: boolean, platform: string, host: string) =>
  platform === "local" && (
    host === "club-89-mix.onrender.com" ||
    (dev && ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host))
  );

export const demoRegistration = {
  firstName: "Алексей", lastName: "Путешественник", birthDate: "1995-06-15",
  region: "Москва", phone: "+79990000000", email: "test@example.com",
  inn: "500100732259", snils: "11223344595",
};
const demoProfile = () => ({
  ...emptyProfile, ...demoRegistration, firstName: "Демо", lastName: "Участник", consent: true,
});
function filledState(): State {
  const state = initialState();
  state.profile = demoProfile();
  state.onboarded = true;
  state.demoChallenges = 5;
  state.steps = {r0: 1, r1: 1, "club-r0": 0};
  const ids = ["p0-0", "p0-1", "p1-0", "p2-0", "p4-0", "club-arkhangelskoye"];
  // Additional visits belong only to the filled demo session.
  const stops: [string,string,number,number][] = [
    ["Казань","Республика Татарстан",55.80,49.11], ["Уфа","Республика Башкортостан",54.73,55.96],
    ["Самара","Самарская область",53.20,50.13], ["Тула","Тульская область",54.19,37.62],
    ["Тверь","Тверская область",56.86,35.91], ["Псков","Псковская область",57.82,28.33],
    ["Вологда","Вологодская область",59.22,39.89], ["Курск","Курская область",51.73,36.19],
    ["Рязань","Рязанская область",54.63,39.74], ["Томск","Томская область",56.49,84.95],
    ["Тюмень","Тюменская область",57.15,65.53], ["Орёл","Орловская область",52.97,36.07],
    ["Астрахань","Астраханская область",46.35,48.04], ["Киров","Кировская область",58.60,49.67],
    ["Пенза","Пензенская область",53.19,45.02],
  ];
  stops.forEach(([city,region,lat,lon],i) => {
    const id = "sample-stop-" + i;
    state.places.push({id,city,region,lat,lon,name:"Прогулка по городу " + city,category:"Прогулка",
      description:"Демонстрационная точка в центре города.",source:"Клуб 89",published:true,image:"/images/covers/river.webp"});
    ids.unshift(id);
  });
  state.checkins = ids.map((id, i) => {
    const place = state.places.find(p => p.id === id && p.published)!;
    return {id: "demo-" + id, placeId: id, photo: place.image, points: 25,
      date: new Date(Date.UTC(2026, 6, i + 1, 12)).toISOString()};
  });
  return synchronizeProgress(state);
}
// Session-only views. This module never reads or writes a persistent store.
export class LocalDemo {
  private original: State | null = null;
  mode: DemoMode | null = null;
  get active() { return this.mode !== null; }
  start(current: State, search: string): State {
    const personal = current.profile || current.checkins.length || current.proposals.length ||
      current.favorites.length || Object.keys(current.steps).length || current.pointLedger?.length || current.awards?.length;
    return !personal && new URLSearchParams(search).get("demo") !== "off"
      ? this.select("filled", current) : current;
  }
  private guest(): State {
    const source = this.original!;
    return {
      version: 1, seedRevision: source.seedRevision, progressVersion: 1,
      onboarded: true, profile: null, favorites: [], steps: {}, checkins: [],
      proposals: [], pointLedger: [], awards: [],
      ...structuredClone({places: source.places, routes: source.routes, disabledFields: source.disabledFields}),
    };
  }
  select(mode: DemoMode, current: State): State {
    this.original ??= current;
    this.mode = mode;
    if (mode === "filled") return filledState();
    if (mode === "blank") return {...this.guest(),profile:{...demoProfile(),consent:false}};
    if (mode === "foreign" || mode === "guest") return this.guest();
    if (this.original.profile) return structuredClone(this.original);
    return {...this.guest(), profile: demoProfile()};
  }
  write(next: State): State {
    if (!this.active) throw Error("Демонстрация не включена");
    this.mode = next.profile ? (this.mode === "filled" ? "filled" : this.mode==="blank" ? "blank" : "participant") : this.mode==="foreign"?"foreign":"guest";
    return synchronizeProgress(structuredClone(next));
  }
}
