import { useEffect, useState } from "react";
import type { State } from "../domain";
import { cities } from "../data";
import { regions, findRegion } from "../regions";
import { visitedRegionKeys } from "../progress";
import {
  regionCatalog,
  regionContent,
  sameRegion,
  YOUTH,
} from "../exploration";
import { emptyFilters, filterPlaces, filterRoutes } from "../catalog";
import {
  Action,
  Empty,
  Icon,
  Photo,
  RegionProgress,
  Section,
  Title,
  go,
  plural,
} from "../ui";
import { PlaceCard, RouteCard } from "./travel";

type Props = { s: State; favorite: (id: string) => void };
export function RegionCatalog({ s }: { s: State }) {
  const [initial] = useState(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("club89-region-browser") || "{}",
      );
    } catch {
      return {};
    }
  });
  const [query, setQuery] = useState<string>(
    typeof initial.query === "string" ? initial.query : "",
  );
  const [status, setStatus] = useState<string>(
    ["all", "opened", "new"].includes(initial.status) ? initial.status : "all",
  );
  const [withPlaces, setWithPlaces] = useState(initial.withPlaces === true);
  useEffect(() => {
    try {
      sessionStorage.setItem(
        "club89-region-browser",
        JSON.stringify({ query, status, withPlaces }),
      );
    } catch {
      /* Nonessential browsing preferences. */
    }
  }, [query, status, withPlaces]);
  const list = regionCatalog(s, query, status, withPlaces);
  return (
    <>
      <Title title="Регионы" sub="Клуб 89 · исследуйте страну через её места" />
      <RegionProgress count={visitedRegionKeys(s).size} />
      <div className="segmented" aria-label="Посещение регионов">
        {[
          ["all", "Все"],
          ["opened", "Открыты"],
          ["new", "Не открыты"],
        ].map(([id, title]) => (
          <button
            key={id}
            className={status === id ? "selected" : ""}
            aria-pressed={status === id}
            onClick={() => setStatus(id)}
          >
            {title}
          </button>
        ))}
      </div>
      <label className="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Поиск региона, города или места"
          placeholder="Регион, город или место"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label className="region-toggle">
        <input
          type="checkbox"
          checked={withPlaces}
          onChange={(e) => setWithPlaces(e.target.checked)}
        />
        Только с местами в макете
      </label>
      <div className="section-title">
        <p className="results-count" aria-live="polite">
          Регионов: {list.length} из 89
        </p>
        <a href="#/places">
          Все места <Icon name="arrow" />
        </a>
      </div>
      <div className="region-grid">
        {list.map((r) => (
          <a className="region-card" href={"#/region/" + r.code} key={r.code}>
            <div className="region-card-cover">
              {r.places[0]?.image ? (
                <Photo image={r.places[0].image} name={r.name} />
              ) : (
                <div className="region-placeholder">
                  <Icon name="places" />
                  <span>Регион {r.code}</span>
                </div>
              )}
            </div>
            <div className="region-card-copy">
              <span className={"region-state " + (r.opened ? "is-open" : "")}>
                {r.opened ? "✓ Открыт" : "Ещё не открыт"}
              </span>
              <h2>{r.name}</h2>
              <small>
                {r.places.length
                  ? `${r.places.length} ${plural(r.places.length, ["место", "места", "мест"])} в макете`
                  : "Места ещё не добавлены"}
              </small>
            </div>
          </a>
        ))}
      </div>
      {!list.length && (
        <Empty
          title="Нет подходящих регионов"
          action={
            <Action
              secondary
              onClick={() => {
                setQuery("");
                setStatus("all");
                setWithPlaces(false);
              }}
            >
              Сбросить фильтры
            </Action>
          }
        >
          Измените поиск или условия отбора.
        </Empty>
      )}
      <p className="source-note">
        Каталог содержит 89 регионов. Наполнение действующего приложения пока не
        перенесено; в макете показаны только доступные демонстрационные места.
      </p>
    </>
  );
}
export function RegionDetail({ code, s, favorite }: Props & { code: string }) {
  const region = regions.find((r) => r.code === code);
  if (!region)
    return (
      <Empty
        title="Регион не найден"
        action={<Action onClick={() => go("/regions")}>К регионам</Action>}
      />
    );
  const { places, routes } = regionContent(s, code);
  const capitals = cities.filter((c) => sameRegion(c.region, code));
  const opened = visitedRegionKeys(s).has(code);
  return (
    <>
      <a className="text-link context-link" href="#/regions">
        Клуб 89 · все регионы
      </a>
      <Title
        title={region.name}
        sub={
          opened
            ? "Регион открыт · посещение сохранено"
            : "Первое посещение места откроет регион"
        }
      />
      <p className="guide-intro">
        Выбирайте отдельные места или исследуйте их по маршруту. Подтверждённое
        посещение учитывается в обоих случаях.
      </p>
      {capitals.map((c) => (
        <a
          className="collection-link"
          href={"#/city/" + encodeURIComponent(c.name)}
          key={c.name}
        >
          <span className="collection-label">Молодёжные столицы</span>
          <b>{c.name} · городской путеводитель</b>
          <span>
            Места, прогулки и материалы города <Icon name="arrow" />
          </span>
        </a>
      ))}
      <Section title="Места региона" />
      <div className="place-grid">
        {places.map((p) => (
          <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />
        ))}
      </div>
      {!places.length && (
        <Empty
          title="Места ещё не добавлены"
          action={
            <Action secondary onClick={() => go("/regions")}>
              Выбрать другой регион
            </Action>
          }
        >
          Регион есть в каталоге. После переноса данных здесь появятся его места
          и маршруты; отсутствие наполнения не означает, что вы прошли регион.
        </Empty>
      )}
      {!!routes.length && (
        <>
          <Section title="Маршруты региона" />
          <p className="muted">Готовые прогулки по связанным местам.</p>
          <div className="route-list">
            {routes.map((r) => (
              <RouteCard key={r.id} r={r} s={s} favorite={favorite} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
export function Capitals({ s }: { s: State }) {
  const [query, setQuery] = useState("");
  const list = [...cities]
    .sort((a, b) => a.name.localeCompare(b.name, "ru"))
    .filter((c) =>
      `${c.name} ${c.region}`
        .toLocaleLowerCase("ru")
        .includes(query.trim().toLocaleLowerCase("ru")),
    );
  return (
    <>
      <a className="text-link context-link" href="#/regions">
        Клуб 89 · исследовать регионы
      </a>
      <Title
        title="Молодёжные столицы"
        sub="Городские путеводители внутри Клуба 89"
      />
      <p className="guide-intro">
        Знакомьтесь с городами через места, самостоятельные прогулки и
        материалы. Все посещения сохраняются в общем профиле Клуба 89.
      </p>
      <label className="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Поиск молодёжной столицы"
          placeholder="Город или регион"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <p className="results-count">Городов в подборке: {list.length}</p>
      <div className="capital-list">
        {list.map((c) => {
          const f = { ...emptyFilters, city: c.name, source: YOUTH };
          const region = findRegion(c.region);
          return (
            <article className="capital-card" key={c.name}>
              <a href={"#/city/" + encodeURIComponent(c.name)}>
                <Photo image={c.image} name={c.name} />
                <div className="capital-copy">
                  <small>Молодёжные столицы · {c.year}</small>
                  <h2>{c.name}</h2>
                  <p>{c.subtitle}</p>
                  <span>
                    {filterPlaces(s, f).length} мест ·{" "}
                    {filterRoutes(s, f).length} маршрутов <Icon name="arrow" />
                  </span>
                </div>
              </a>
              {region && (
                <a className="capital-region" href={"#/region/" + region.code}>
                  {c.region}
                  <Icon name="places" />
                </a>
              )}
            </article>
          );
        })}
      </div>
      {!list.length && (
        <Empty
          title="Город не найден"
          action={
            <Action secondary onClick={() => setQuery("")}>
              Показать все города
            </Action>
          }
        >
          Попробуйте другое название.
        </Empty>
      )}
    </>
  );
}
