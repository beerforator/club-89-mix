import { synchronizeProgress } from "./progress";
import { readStored, writeStored } from "./storage";
import {
  initialState,
  clubPlaces,
  clubRoutes,
  places as seedPlaces,
} from "./data";
import type { State } from "./domain";
export interface Repository {
  load(): Promise<State>;
  save(state: State): Promise<void>;
  reset(): Promise<State>;
}
const KEY = "club89-local-v1";
export function upgradeDemo(s: State): State {
  if ((s.seedRevision || 1) >= 2) return s;
  return {
    ...s,
    seedRevision: 2,
    places: [
      ...s.places.map((p) =>
        p.city === "Москва" && !p.image
          ? { ...p, image: "/images/figma/moscow.webp" }
          : p,
      ),
      ...structuredClone(
        clubPlaces.filter((p) => !s.places.some((old) => old.id === p.id)),
      ),
    ],
    routes: [
      ...s.routes,
      ...structuredClone(
        clubRoutes.filter((r) => !s.routes.some((old) => old.id === r.id)),
      ),
    ],
  };
}
// Refresh only exact legacy seed text. Never rewrite editor-authored content.
export function refreshSeedCopy(s: State): State {
  let changed = false;
  const places = s.places.map((p) => {
    const seed = seedPlaces.find((x) => x.id === p.id);
    const legacy =
      seed &&
      `Откройте ${seed.name.toLocaleLowerCase("ru")} в своём темпе. Остановитесь, рассмотрите детали и добавьте эту точку в историю путешествия. Это демонстрационное описание; точный текст и координаты будут сверены с выгрузкой заказчика.`;
    const club = clubPlaces.find((x) => x.id === p.id);
    const legacyClub =
      club &&
      club.description +
        " Название, описание и фотография — из макета Клуба 89; координаты в этой версии служат для проверки сценария.";
    const replacement =
      seed && p.description === legacy
        ? seed.description
        : club && p.description === legacyClub
          ? club.description
          : undefined;
    if (replacement === undefined) return p;
    changed = true;
    return { ...p, description: replacement };
  });
  const routes = s.routes.map((r) => {
    const seed = clubRoutes.find((x) => x.id === r.id);
    if (
      !seed ||
      r.description !==
        seed.description.replace(
          "Маршрут с одной точкой посещения.",
          "Демонстрационный маршрут с одной точкой посещения.",
        )
    )
      return r;
    changed = true;
    return { ...r, description: seed.description };
  });
  return changed ? { ...s, places, routes } : s;
}
export const repository: Repository = {
  async load() {
    try {
      const stored = await readStored();
      if (stored) {
        const refreshed = refreshSeedCopy(stored);
        const next = synchronizeProgress(refreshed);
        if (
          refreshed !== stored ||
          JSON.stringify([
            stored.progressVersion,
            stored.pointLedger,
            stored.awards,
          ]) !==
            JSON.stringify([
              next.progressVersion,
              next.pointLedger,
              next.awards,
            ])
        )
          await writeStored(next);
        return next;
      }
      const raw = localStorage.getItem(KEY);
      const old = raw ? JSON.parse(raw) : initialState();
      if (
        old.version !== 1 ||
        !Array.isArray(old.checkins) ||
        !Array.isArray(old.places) ||
        !Array.isArray(old.routes)
      )
        throw Error("Не удалось прочитать сохранённые данные");
      const next = synchronizeProgress(refreshSeedCopy(upgradeDemo(old)));
      await writeStored(next, raw || undefined);
      // Remove the active legacy snapshot only after the atomic transaction commits.
      if (raw) localStorage.removeItem(KEY);
      return (await readStored())!;
    } catch (e) {
      throw Error(
        "Не удалось открыть хранилище. Данные не сброшены. Разрешите хранение данных сайта и повторите. " +
          (e instanceof Error ? e.message : ""),
      );
    }
  },
  async save(s) {
    try {
      await writeStored(synchronizeProgress(s));
    } catch {
      throw Error(
        "Не удалось сохранить: хранилище заполнено или недоступно. Освободите место и повторите — посещение пока не засчитано.",
      );
    }
  },
  async reset() {
    const s = initialState();
    await this.save(s);
    return s;
  },
};
export function csvCell(v: unknown) {
  let text = String(v ?? "");
  if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function download(
  name: string,
  data: string,
  type = "text/csv;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
