import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { initialState } from "../data";
import { emptyProfile } from "../domain";
import { Walks } from "./walks";
import { RouteCard, RouteDetail, City } from "./travel";
import { Home } from "./home";
const props = (s = initialState()) => ({ s, favorite: () => {}, save: async () => {} });

describe("Package 4–5: guides and walk lifecycle", () => {
  it("retains one link, count and progress without a status on either card layout", () => {
    const p = props();
    const render = () => renderToStaticMarkup(<RouteCard {...p} r={p.s.routes[2]} compact />);
    const before = render();
    expect(before.match(/href="#\/route\/r2"/g)).toHaveLength(1);
    expect(before).toContain('data-focus-id="walk-card-r2"');
    expect(before).not.toContain("reward-badge");
    expect(before).toContain("0 из 2 мест");
    expect(before).toContain('class="thin-progress"');
    p.s.steps.r2 = 1;
    const after = render();
    expect(after.match(/href="#\/route\/r2"/g)).toHaveLength(1);
    expect(after).toContain('data-focus-id="walk-card-r2"');
    expect(after).not.toContain("В процессе");
    const large=renderToStaticMarkup(<RouteCard {...p} r={p.s.routes[2]} />);
    expect(large).not.toContain("reward-badge");
    expect(large).toContain('class="route-count"');
  });
  it("renders all six public walks in a reusable list without extra controls", () => {
    const p = props();
    const html = renderToStaticMarkup(<Walks {...p} routes={p.s.routes} />);
    expect(html.match(/class="route-card compact"/g)).toHaveLength(6);
    expect(html).not.toContain("type=\"search\"");
    expect(html).not.toContain("Фильтры");
    expect(html).not.toContain("segmented");
  });
  it("keeps each guide's place and walk IDs and links to routes in the catalogue", () => {
    const html = renderToStaticMarkup(<City {...props()} name="Пермь" />);
    expect(html).toContain('href="#/route/r2"');
    for (const id of ["p2-0", "p2-1"]) expect(html).toContain(`href="#/place/${id}"`);
    expect(html).toContain('href="#/regions?kind=routes"');
    expect(html).not.toContain('href="#/routes"');
    expect(html).not.toContain('class="route-cover"');
    expect(html).not.toContain("/routes?city=");
    expect(html).toContain("Чем заняться");expect(html).not.toContain("city-reading-2");
    expect(html).not.toContain('href="#/place/p0-0"');
  });
  it("before start opens place links and never exposes a current-step selector", () => {
    const p = props(), before = structuredClone(p.s);
    const html = renderToStaticMarkup(<RouteDetail {...p} id="r0" />);
    expect(html).toContain("Начать маршрут");
    expect(html).toContain('class="stop" href="#/place/p0-0"');
    expect(html).not.toContain('class="current-stop"');
    expect(html).not.toContain('aria-current="step"');
    expect(html).toContain('class="reward-badge"><span class="reward-label">Не начат');
    expect(html).not.toContain("Вы сейчас здесь");
    expect(p.s).toEqual(before);
  });
  it("separates old visits and completion from start, including a single-point walk", () => {
    const s = initialState();
    s.profile = { ...emptyProfile };
    s.checkins = [{ id: "old", placeId: "p0-1", photo: "/synthetic.webp", date: "2024-01-01", points: 17 }];
    let html = renderToStaticMarkup(<RouteDetail {...props(s)} id="r0" />);
    expect(html).toContain("Посещено 1 из 2 мест");
    expect(html).toContain("Начать маршрут");
    expect(html).not.toContain('class="current-stop"');
    expect(renderToStaticMarkup(<Home s={s} />)).not.toContain("Продолжить прогулку");
    s.checkins.push({ ...s.checkins[0], id: "club-old", placeId: "club-arkhangelskoye" });
    html = renderToStaticMarkup(<RouteDetail {...props(s)} id="club-r0" />);
    expect(html).toContain("Маршрут пройден");
    expect(html).toContain("reward-check");
    expect(html).not.toContain("Начать маршрут");
    expect(html).not.toContain('class="current-stop"');
    s.steps.r0 = 1;
    html = renderToStaticMarkup(<RouteDetail {...props(s)} id="r0" />);
    expect(html).toContain("ТОЧКА 2 ИЗ 2");
    expect(html).toContain('aria-current="step"');
    expect(html).not.toContain("Вы сейчас здесь");
    expect(html).toMatch(/<button[^>]*aria-current="step"[^>]*disabled/);
    expect(html).toContain("В процессе");
    expect(html).not.toContain("reward-star");
    expect(html).not.toContain('class="stop" href=');
  });
  it("exposes five correct capital/year choices and one direct guide", () => {
    const html = renderToStaticMarkup(<Home s={initialState()} />);
    for (const [name, year] of [["Смоленск",2026],["Омск",2025],["Пермь",2025],["Владивосток",2024],["Москва",2024]])
      expect(html).toContain(`Показать ${name}, ${year}`);
    expect(html).toContain("Открыть путеводитель");
    expect(html).not.toContain("Выбрать из 5 городов");
  });
});
