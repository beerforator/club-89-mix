import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { initialState } from "../data";
import { emptyProfile, stats, type State } from "../domain";
import { leaderboard, synchronizeProgress } from "../progress";
import { TasksScreen } from "./progress";
import { Info, ProfileScreen } from "./profile";

const renderTasks = (s: State) => renderToStaticMarkup(<TasksScreen s={s} />);
const renderProfile = (s: State) =>
  renderToStaticMarkup(<ProfileScreen s={s} />);

function participant(): State {
  return {
    ...initialState(),
    profile: {
      ...emptyProfile,
      firstName: "Тестовый",
      lastName: "Участник",
    },
  };
}

function metric(html: string, path: string) {
  return html.match(
    new RegExp(`<a[^>]*href="#/${path}"[^>]*>[\\s\\S]*?</a>`),
  )?.[0];
}

describe("K89-028: guest and participant profiles", () => {
  it("opens the guest carousel at the first slide with a single participation action", () => {
    const html = renderProfile(initialState());

    expect(html).toContain("<h1>Профиль</h1>");
    expect(html).toContain('aria-roledescription="карусель"');
    expect(html).toContain("Открывай новые захватывающие регионы");
    expect(html.indexOf("<h1>Профиль")).toBeLessThan(html.indexOf(">Стать участником<"));
    expect(html.indexOf(">Стать участником<")).toBeGreaterThan(html.indexOf('aria-roledescription="карусель"'));
    expect(html.match(/aria-label="Экран /g)).toHaveLength(4);
    expect(html).not.toContain('href="#/register"');
    expect(html.match(/>Стать участником<\/button>/g)).toHaveLength(1);
  });

  it("does not expose personal sections when profile is absent, regardless of local progress", () => {
    const s = participant();
    s.profile = null;
    s.onboarded = true;
    s.favorites = [s.places[0].id];
    s.checkins = [{
      id: "guest-legacy-visit",
      placeId: s.places[0].id,
      date: "2026-12-01T12:00:00Z",
      photo: "/synthetic-visit.webp",
      points: 25,
    }];
    s.proposals = [{
      id: "guest-legacy-proposal",
      name: "Синтетическое предложение",
      city: "Тестовый город",
      description: "Тестовая запись",
      lat: 0,
      lon: 0,
      photo: "",
      status: "pending",
      reason: "",
    }];
    const before = structuredClone(s);
    const html = renderProfile(s);

    for (const path of [
      "points",
      "rating",
      "achievements",
      "photos",
      "history",
      "saved",
    ])
      expect(html).not.toContain(`href="#/${path}`);
    for (const text of [
      "Редактировать анкету",
      "Мои фото",
      "Мои места",
      "Предложить место",
      "Синтетическое предложение",
      "Посещено мест",
      "Пройдено маршрутов",
    ])
      expect(html).not.toContain(text);
    expect(html).not.toContain('class="avatar"');
    expect(html).not.toContain('class="task-metrics"');
    expect(html).not.toContain("Моя анкета");
    expect(renderTasks(s)).toContain("Заполнить анкету");
    expect(renderTasks(s)).not.toContain("task-metrics");
    expect(html).not.toContain("/synthetic-visit.webp");
    expect(html).toContain("Стать участником");
    expect(s).toEqual(before);
  });

  it("keeps a participant with zero results in the personal view", () => {
    const s = participant();
    const html = renderProfile(s);

    expect(html).toContain("Тестовый Участник");
    expect(html).not.toContain("Участник Клуба 89");
    expect(html).toContain("Моя анкета");
    expect(html).not.toContain("Настройки");
    expect(html).not.toMatch(/class="profile-heading-actions"[^]*?href="#\/history"[^]*?<\/div>\s*<\/div>\s*<div class="profile-person"/);
    expect(html).not.toContain('href="#/history"');
    expect(html).not.toContain("истории путешествий");
    expect(html).not.toContain("Стать участником");
    expect(html).not.toContain('aria-roledescription="карусель"');
    const tasks = renderTasks(s);
    expect(tasks).toContain('aria-label="Посещено регионов: 0 из 89"');
    expect(metric(tasks, "points")).toContain("<strong>0</strong>");
    expect(metric(tasks, "rating")).toContain(
      `<strong>№${leaderboard(s).find((p) => p.self)!.rank}</strong>`,
    );
    for (const path of ["points", "rating", "achievements"]) {
      expect(tasks).toContain(`href="#/${path}"`);
      expect(html).not.toContain(`href="#/${path}"`);
    }
    expect(tasks).toContain('href="#/regions?kind=places"');
    expect(tasks).toContain("+25 баллов");
    for (const path of ["register", "info"])
      expect(html).toContain(`href="#/${path}"`);
    expect(html).toContain("<h2>Мои фото</h2>");
    expect(html).toContain("У вас пока нет фото");
    expect(html).toContain("Откройте место и нажмите «Сделать фото»");
    expect(html).not.toContain('href="#/photos');
    expect(html).not.toContain("profile-photo-placeholder");
    expect(html).not.toContain("Поделитесь местом, которое стоит увидеть");
    expect(html).not.toContain("Мои места");
    expect(html).not.toContain("Предложить место");
    expect(html).not.toContain('href="#/saved"');
    expect(html).not.toContain("Сохранённое");
  });

  it("shows the list and moderation status when a place has been proposed", () => {
    const s = participant();
    s.proposals = [{id:"p", name:"Маяк", description:"Вид на море", photo:"", city:"Сочи", status:"pending", reason:""}];
    const html = renderProfile(s);
    expect(html).toContain("Мои места");
    expect(html).toContain("Маяк");
    expect(html).toContain("На модерации");
    expect(html).not.toContain("Предложить место");
  });

  it("offers registration only to guests and explains the prize chance to both audiences", () => {
    for (const registered of [false, true]) {
      const html = renderToStaticMarkup(<Info registered={registered} />);
      expect(html).toContain("топ-100 участников");
      expect(html).toContain("шанс выиграть путешествие по России");
      expect(html.includes("Заполнить анкету")).toBe(!registered);
      expect(html.includes("Заработать баллы")).toBe(registered);
      expect(html.includes("registration-bonus")).toBe(!registered);
    }
  });

  it("preserves historical results, favorites and photos across repeated profile renders", () => {
    let s = participant();
    s.favorites = [s.routes[0].id, s.places[0].id];
    s.checkins = [{
      id: "historical-visit",
      placeId: s.places[0].id,
      date: "2024-01-03T12:00:00Z",
      photo: "/synthetic-history.webp",
      points: 17,
    }];
    s = synchronizeProgress(s);
    const before = structuredClone(s);
    const html = renderProfile(s);

    const tasks = renderTasks(s);
    expect(metric(tasks, "points")).toContain("<strong>17</strong>");
    expect(metric(tasks, "rating")).toContain(
      `<strong>№${leaderboard(s).find((p) => p.self)!.rank}</strong>`,
    );
    expect(tasks).toContain('aria-label="Посещено регионов: 1 из 89"');
    expect(html).not.toContain("<span>Посещено мест</span>");
    expect(html).not.toContain("<span>Пройдено маршрутов</span>");
    expect(html).toContain('href="#/photos"');
    expect(html).not.toContain("profile-photos-empty");
    expect(html).toContain('href="#/photos?photo=historical-visit"');
    expect(html).toContain('src="/synthetic-history.webp"');
    expect(tasks).toContain("Первый шаг. Получено");
    expect(tasks).toContain("Исследователь. 1 из 10 регионов");
    for (const n of [1,5,10]) expect(tasks).toContain(`/images/achievements/profile/shield-${n}.svg`);
    expect(tasks).not.toContain('class="achievement-count"');
    expect(tasks).toContain("inset(90% 0 0)");
    expect(html).not.toContain("Стать участником");
    expect(html).not.toContain('href="#/saved"');
    expect(renderProfile(s)).toBe(html);
    expect(s).toEqual(before);
    expect(s.favorites).toEqual([s.routes[0].id, s.places[0].id]);
    expect(s.pointLedger).toHaveLength(1);
    expect(stats(s)).toEqual({ points: 17, regions: 1, places: 1, routes: 0 });
  });
});
