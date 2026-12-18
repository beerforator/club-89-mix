import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { initialState } from "../data";
import { emptyProfile } from "../domain";
import { Home } from "./home";
import { PlaceCard, RouteCard, PlaceDetail, RouteDetail, City } from "./travel";

describe("Package 2–3: home and retired favorites UI", () => {
  it("shows non-interactive announcements and the agreed guest composition with an empty region meter", () => {
    const html = renderToStaticMarkup(<Home s={initialState()} />);
    expect(html).not.toContain("#/material/");
    expect(html.match(/Идеи для прогулки:/g)).toHaveLength(5);
    expect(html).not.toContain("city-pdf");
    expect(html).toContain("Посещено регионов: 0 из 89");
    expect(html).not.toContain("Предложить место");
    expect(html).not.toContain("Страна начинается");
    expect(html).toContain("Проверим, как хорошо ты знаешь регионы России?");
    expect(html).toContain("+100 баллов");
    expect(html).toContain("Найди регион");
    expect(html).not.toContain("Об игре");
    expect(html.indexOf('class="home-explore"')).toBeLessThan(html.indexOf('class="home-capitals capital-slider"'));
    expect(html.indexOf('class="home-capitals capital-slider"')).toBeLessThan(html.indexOf('class="home-game"'));
    expect(html).not.toContain('class="home-prizes"');
    expect(html).toContain("Узнать о проекте");
  });
  it("uses the participant result and only a genuinely active walk", () => {
    const s = initialState();
    s.profile = { ...emptyProfile, firstName: "Тест", lastName: "Участник" };
    s.steps[s.routes[0].id] = 0;
    const html = renderToStaticMarkup(<Home s={s} />);
    expect(html).toContain('class="home-results"');
    expect(html).not.toContain('href="#/rating"');
    expect(html).not.toContain(`href="#/route/${s.routes[0].id}"`);
    expect(html).toContain("Продолжить прогулку");
    expect(html).not.toContain("+25");
  });
  it("removes favorite actions from every former card/detail entry without changing data", () => {
    const s = initialState();
    s.favorites = [s.routes[0].id, s.places[0].id];
    const original = structuredClone(s);
    const props = { s, favorite: () => { throw Error("favorite action must not run"); }, save: async () => {} };
    for (const element of [
      <PlaceCard {...props} p={s.places[0]} />,
      <RouteCard {...props} r={s.routes[0]} />,
      <PlaceDetail {...props} id={s.places[0].id} />,
      <RouteDetail {...props} id={s.routes[0].id} />,
      <City {...props} name={s.places[0].city} />,
    ]) {
      const html = renderToStaticMarkup(element);
      expect(html).not.toContain('class="save');
      expect(html).not.toContain("Сохранить маршрут");
      expect(html).not.toContain("Сохранить место");
      expect(html).not.toContain("Сохраняйте интересное");
    }
    expect(s).toEqual(original);
  });
});
