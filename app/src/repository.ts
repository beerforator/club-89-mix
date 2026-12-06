import { initialState, clubPlaces, clubRoutes } from "./data";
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
export const repository: Repository = {
  async load() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    try {
      const s = JSON.parse(raw);
      if (
        s.version !== 1 ||
        !Array.isArray(s.places) ||
        !Array.isArray(s.checkins) ||
        !Array.isArray(s.routes) ||
        !Array.isArray(s.proposals)
      )
        throw Error();
      const next = upgradeDemo(s);
      if (next !== s) {
        localStorage.setItem(KEY + "-before-design-v2", raw);
        localStorage.setItem(KEY, JSON.stringify(next));
      }
      return next;
    } catch {
      throw Error(
        "Не удалось прочитать локальные данные. Скачайте резервную копию или сбросьте демо через настройки браузера.",
      );
    }
  },
  async save(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      throw Error(
        "Не удалось сохранить данные: хранилище заполнено или недоступно. Уменьшите размер фотографий.",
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
