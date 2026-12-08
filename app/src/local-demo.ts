import { emptyProfile, type State } from "./domain";
import { initialState } from "./data";
import { synchronizeProgress } from "./progress";
export type DemoMode = "guest" | "participant" | "blank" | "foreign" | "filled";
export const allowLocalDemo = (dev: boolean, platform: string, host: string) =>
  platform === "local" && (
    host === "club-89-mix.onrender.com" ||
    (dev && ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host))
  );

const demoProfile = () => ({
      ...emptyProfile, firstName: "Демо", lastName: "Участник", birthDate: "1995-06-15",
      region: "Москва", phone: "+79990000000", email: "test@example.com",
      inn: "500100732259", snils: "11223344595", consent: true,
});
function filledState(): State {
  const state = initialState();
  state.profile = demoProfile();
  state.onboarded = true;
  state.steps = {r0: 1, r1: 1, "club-r0": 0};
  const ids = ["p0-0", "p0-1", "p1-0", "p2-0", "p4-0", "club-arkhangelskoye"];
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
