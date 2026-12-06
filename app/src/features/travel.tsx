import { YOUTH, routeCollection } from "../exploration";
import { findRegion } from "../regions";
import { CityMaterials } from "./city-materials";
import { useState } from "react";
import { cities } from "../data";
import { stats, type State, type Place, type Route } from "../domain";
import {
  emptyFilters,
  filterPlaces,
  filterRoutes,
  isVisited,
  routeStatus,
  type Filters,
} from "../catalog";
import {
  Action,
  Empty,
  Icon,
  Photo,
  RegionProgress,
  Section,
  Sheet,
  Title,
  go,
  plural,
} from "../ui";
export type TravelProps = {
  s: State;
  save: (s: State) => Promise<void>;
  favorite: (id: string) => void;
};
const cityPhoto = (name: string) =>
  cities.find((c) => c.name === name)?.image ||
  "/images/figma/arkhangelskoye.webp";
export function PlaceCard({
  p,
  s,
  favorite,
}: {
  p: Place;
  s: State;
  favorite: (id: string) => void;
}) {
  const saved = s.favorites.includes(p.id),
    done = isVisited(s, p.id);
  return (
    <article className="place-card">
      <a className="card-cover" href={"#/place/" + p.id}>
        <Photo image={p.image} name={p.name} />
        <span className={"tag " + (done ? "tag-done" : "")}>
          {done ? "Посещено" : p.category}
        </span>
      </a>
      <button
        className={"save " + (saved ? "saved" : "")}
        aria-label={
          (saved ? "Убрать из сохранённого: " : "Сохранить: ") + p.name
        }
        aria-pressed={saved}
        onClick={() => favorite(p.id)}
      >
        <Icon name={saved ? "heartFilled" : "heart"} />
      </button>
      <div className="card-body">
        <small className="content-origin">{p.source}</small>
        <small>{p.city}</small>
        <a href={"#/place/" + p.id}>
          <h3>{p.name}</h3>
        </a>
        <span className="card-foot">
          {done ? "✓ Посещение засчитано" : "+25 баллов"}
        </span>
      </div>
    </article>
  );
}
export function RouteCard({
  r,
  s,
  favorite,
}: {
  r: Route;
  s: State;
  favorite: (id: string) => void;
}) {
  const status = routeStatus(s, r),
    saved = s.favorites.includes(r.id),
    count = r.places.filter((id) => isVisited(s, id)).length;
  return (
    <article className="route-card">
      <a href={"#/route/" + r.id} className="route-cover">
        <Photo
          image={
            s.places.find((p) => p.id === r.places[0])?.image ||
            cityPhoto(r.city)
          }
          name={r.city}
        />
        <span className={"tag " + (status === "done" ? "tag-done" : "")}>
          {
            { new: "Новый маршрут", active: "В процессе", done: "Пройден" }[
              status
            ]
          }
        </span>
      </a>
      <button
        className={"save " + (saved ? "saved" : "")}
        aria-pressed={saved}
        aria-label={
          (saved ? "Убрать маршрут: " : "Сохранить маршрут: ") + r.name
        }
        onClick={() => favorite(r.id)}
      >
        <Icon name={saved ? "heartFilled" : "heart"} />
      </button>
      <a className="route-body" href={"#/route/" + r.id}>
        <small className="content-origin">{routeCollection(s, r)}</small>
        <small>
          {r.city} · {r.duration}
        </small>
        <h3>{r.name}</h3>
        <div className="route-count">
          <span>
            {count} из {r.places.length} мест
          </span>
          <Icon name="arrow" />
        </div>
        <div className="thin-progress">
          <i
            style={{
              width:
                (r.places.length ? (count / r.places.length) * 100 : 0) + "%",
            }}
          />
        </div>
      </a>
    </article>
  );
}
export function Home({ s }: TravelProps) {
  const active = filterRoutes(s, emptyFilters).find(
    (r) => routeStatus(s, r) === "active",
  );
  return (
    <>
      <RegionProgress count={stats(s).regions} />
      <section className="explore-hero">
        <span className="eyebrow">Клуб 89</span>
        <h1>
          Страна начинается
          <br />с вашего открытия
        </h1>
        <p>
          89 регионов, их города и места. Выбирайте направление и сохраняйте
          впечатления от поездок.
        </p>
        <Action onClick={() => go("/regions")}>
          Исследовать регионы <Icon name="arrow" />
        </Action>
        <a className="text-link" href="#/places">
          Посмотреть все места
        </a>
      </section>
      {active && (
        <section className="continue-card">
          <div className="continue-copy">
            <small>Продолжить прогулку</small>
            <h2>{active.name}</h2>
            <p>
              {active.city} ·{" "}
              {active.places.filter((id) => isVisited(s, id)).length} из{" "}
              {active.places.length} мест
            </p>
          </div>
          <img src={cityPhoto(active.city)} alt="" />
          <Action onClick={() => go("/route/" + active.id)}>
            К маршруту <Icon name="arrow" />
          </Action>
        </section>
      )}
      <section className="youth-home">
        <span className="collection-label">Специальная подборка</span>
        <h2>
          Молодёжные
          <br />
          столицы
        </h2>
        <p>
          Городские путеводители: что посмотреть, где погулять и что прочитать о
          городе.
        </p>
        <div className="capital-mosaic" aria-hidden="true">
          {cities.slice(0, 3).map((c) => (
            <img key={c.name} src={c.image} alt="" />
          ))}
        </div>
        <a className="secondary" href="#/capitals">
          Выбрать из {cities.length} городов <Icon name="arrow" />
        </a>
        <small>Часть Клуба 89 · общий профиль и история посещений</small>
      </section>
      <a className="link-banner" href="#/routes">
        <Icon name="routes" />
        <div>
          <b>Прогулки по местам</b>
          <span>
            Готовые маршруты. Уже посещённые места учитываются автоматически.
          </span>
        </div>
        <Icon name="arrow" />
      </a>
      <a className="link-banner" href="#/propose">
        <Icon name="plus" />
        <div>
          <b>Знаете особенное место?</b>
          <span>Предложите его для Клуба 89</span>
        </div>
        <Icon name="arrow" />
      </a>
    </>
  );
}
function useFilters(kind: string) {
  const [f, set] = useState<Filters>(() => {
    const params = new URLSearchParams(location.hash.split("?")[1]);
    // Explicit catalogue links take precedence over remembered browsing filters.
    if (["city", "region", "source"].some((key) => params.has(key)))
      return {
        ...emptyFilters,
        city: params.get("city") || "",
        region: params.get("region") || "",
        source: params.get("source") || "",
      };
    try {
      return {
        ...emptyFilters,
        ...JSON.parse(sessionStorage.getItem("club89-filters-" + kind) || "{}"),
      };
    } catch {
      return { ...emptyFilters };
    }
  });
  const update = (next: Filters) => {
    if (location.hash.includes("?"))
      history.replaceState(null, "", location.hash.split("?")[0]);
    set(next);
    try {
      sessionStorage.setItem("club89-filters-" + kind, JSON.stringify(next));
    } catch {
      /* Browsing remains available without session storage. */
    }
  };
  return [f, update] as const;
}
export function Catalog({
  s,
  favorite,
  kind,
}: {
  s: State;
  favorite: (id: string) => void;
  kind: "places" | "routes";
}) {
  const [f, set] = useFilters(kind),
    [sheet, show] = useState(false),
    isPlaces = kind === "places";
  const list = isPlaces ? filterPlaces(s, f) : filterRoutes(s, f),
    filterCount = [f.region, f.city, f.category, f.source].filter(
      Boolean,
    ).length;
  return (
    <>
      <Title
        title={isPlaces ? "Места" : "Маршруты"}
        sub={
          isPlaces
            ? "Места всех регионов и городских подборок"
            : "Готовые прогулки по местам Клуба 89 и молодёжных столиц"
        }
      />
      <div className="context-links">
        <a href="#/regions">По регионам</a>
        <a href="#/capitals">Молодёжные столицы</a>
      </div>
      {!isPlaces && (
        <p className="muted">
          Посещённое место учитывается во всех маршрутах, куда оно входит. Баллы
          за него начисляются один раз; отдельного бонуса за маршрут в макете
          нет.
        </p>
      )}
      <div className="segmented" aria-label="Статус">
        {(isPlaces
          ? [
              ["all", "Все"],
              ["new", "Не посещены"],
              ["done", "Посещены"],
            ]
          : [
              ["all", "Все"],
              ["active", "В процессе"],
              ["done", "Пройдены"],
            ]
        ).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={f.status === key}
            className={f.status === key ? "selected" : ""}
            onClick={() => set({ ...f, status: key })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="search-row">
        <label className="search">
          <Icon name="search" />
          <input
            aria-label="Поиск по названию или городу"
            type="search"
            placeholder="Название или город"
            value={f.query}
            onChange={(e) => set({ ...f, query: e.target.value })}
          />
        </label>
        <button
          className={
            "icon-button filter-button " + (filterCount ? "has-filters" : "")
          }
          aria-label={"Фильтры" + (filterCount ? ": " + filterCount : "")}
          onClick={() => show(true)}
        >
          <Icon name="filter" />
          {filterCount > 0 && <span>{filterCount}</span>}
        </button>
      </div>
      {filterCount > 0 && (
        <div className="filter-summary">
          <span>
            {[f.region, f.city, f.category, f.source]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <button
            onClick={() =>
              set({ ...f, region: "", city: "", category: "", source: "" })
            }
          >
            Сбросить
          </button>
        </div>
      )}
      <p className="results-count">
        {isPlaces ? "Мест" : "Маршрутов"}: {list.length}
      </p>
      <div className={isPlaces ? "place-grid" : "route-list"}>
        {isPlaces
          ? (list as Place[]).map((p) => (
              <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />
            ))
          : (list as Route[]).map((r) => (
              <RouteCard key={r.id} r={r} s={s} favorite={favorite} />
            ))}
      </div>
      {!list.length && (
        <Empty
          title="Пока ничего не найдено"
          action={
            <Action secondary onClick={() => set({ ...emptyFilters })}>
              Сбросить фильтры
            </Action>
          }
        >
          Попробуйте другой город или название
        </Empty>
      )}
      {sheet && (
        <Sheet title="Подобрать путешествие" onClose={() => show(false)}>
          <div className="form">
            <label>
              Регион
              <select
                value={f.region}
                onChange={(e) =>
                  set({ ...f, region: e.target.value, city: "" })
                }
              >
                <option value="">Все регионы</option>
                {[
                  ...new Set(
                    s.places.filter((p) => p.published).map((p) => p.region),
                  ),
                ]
                  .sort((a, b) => a.localeCompare(b, "ru"))
                  .map((region) => (
                    <option key={region}>{region}</option>
                  ))}
              </select>
            </label>
            <label>
              Город
              <select
                value={f.city}
                onChange={(e) => set({ ...f, city: e.target.value })}
              >
                <option value="">Все города</option>
                {[
                  ...new Set(
                    s.places
                      .filter(
                        (p) =>
                          p.published && (!f.region || p.region === f.region),
                      )
                      .map((p) => p.city),
                  ),
                ]
                  .sort()
                  .map((c) => (
                    <option key={c}>{c}</option>
                  ))}
              </select>
            </label>
            {isPlaces && (
              <label>
                Категория
                <select
                  value={f.category}
                  onChange={(e) => set({ ...f, category: e.target.value })}
                >
                  <option value="">Все категории</option>
                  {[
                    ...new Set(
                      s.places
                        .filter((p) => p.published)
                        .map((p) => p.category),
                    ),
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Подборка
              <select
                value={f.source}
                onChange={(e) => set({ ...f, source: e.target.value })}
              >
                <option value="">Все подборки</option>
                {[
                  ...new Set(
                    s.places.filter((p) => p.published).map((p) => p.source),
                  ),
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <Action onClick={() => show(false)}>
              Показать {list.length}{" "}
              {plural(
                list.length,
                isPlaces
                  ? ["место", "места", "мест"]
                  : ["маршрут", "маршрута", "маршрутов"],
              )}
            </Action>
            <button
              className="text-link"
              onClick={() => set({ ...emptyFilters })}
            >
              Сбросить все фильтры
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
export function City({
  name,
  s,
  favorite,
}: {
  name: string;
  s: State;
  favorite: (id: string) => void;
}) {
  const c = cities.find((c) => c.name === name);
  if (!c) return <Empty title="Город не найден" />;
  const places = filterPlaces(s, {
    ...emptyFilters,
    city: c.name,
    source: YOUTH,
  });
  const routes = filterRoutes(s, {
    ...emptyFilters,
    city: c.name,
    source: YOUTH,
  });
  const region = findRegion(c.region);
  return (
    <>
      <div className="context-links">
        <a href="#/capitals">Молодёжные столицы</a>
        {region && <a href={"#/region/" + region.code}>{region.name}</a>}
      </div>
      <div className="detail-cover">
        <Photo image={c.image} name={c.name} large />
        <span className="tag">Молодёжная столица · {c.year}</span>
      </div>
      <Title title={c.name} sub={c.region} />
      <p className="lead">{c.subtitle}</p>
      <p>
        Собрали места и прогулки для знакомства с городом. Сохраняйте интересное
        и отправляйтесь за новыми впечатлениями. Это городской путеводитель
        внутри Клуба 89: посещения и баллы общие.
      </p>
      <p className="muted">
        Мест: {places.length} · Маршрутов: {routes.length}
      </p>
      <Section
        title="Маршруты города"
        link={
          "/routes?city=" +
          encodeURIComponent(c.name) +
          "&source=" +
          encodeURIComponent(YOUTH)
        }
      />
      {!routes.length && <Empty title="Маршруты ещё готовятся" />}
      <div className="route-list">
        {routes.map((r) => (
          <RouteCard key={r.id} r={r} s={s} favorite={favorite} />
        ))}
      </div>
      <Section
        title="Что посмотреть"
        link={
          "/places?city=" +
          encodeURIComponent(c.name) +
          "&source=" +
          encodeURIComponent(YOUTH)
        }
      />
      {!places.length && <Empty title="Места ещё готовятся" />}
      <div className="place-grid">
        {places.slice(0, 3).map((p) => (
          <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />
        ))}
      </div>
      <CityMaterials city={c.name} />
      <details className="source-note">
        <summary>О подборке</summary>
        <p>
          Основа — прототип молодёжных столиц. Фотографии города используются
          как иллюстрации подборки; точные материалы каждого места и ссылки на
          аудиогиды ожидают сверки с выгрузкой.
        </p>
      </details>
    </>
  );
}
export function PlaceDetail({
  id,
  s,
  favorite,
}: {
  id: string;
  s: State;
  favorite: (id: string) => void;
}) {
  const [map, showMap] = useState(false),
    p = s.places.find((p) => p.id === id);
  if (!p) return <Empty title="Место не найдено" />;
  const done = isVisited(s, p.id),
    saved = s.favorites.includes(p.id);
  return (
    <>
      <div className="detail-cover">
        <Photo image={p.image} name={p.name} large />
        <span className={"tag " + (done ? "tag-done" : "")}>
          {done ? "✓ Посещение засчитано" : "+25 баллов"}
        </span>
        <button
          className={"save " + (saved ? "saved" : "")}
          aria-label={saved ? "Убрать из сохранённого" : "Сохранить место"}
          aria-pressed={saved}
          onClick={() => favorite(p.id)}
        >
          <Icon name={saved ? "heartFilled" : "heart"} />
        </button>
      </div>
      <div className="context-links">
        {findRegion(p.region) && (
          <a href={"#/region/" + findRegion(p.region)!.code}>{p.region}</a>
        )}
        {p.source === YOUTH && (
          <a href={"#/city/" + encodeURIComponent(p.city)}>
            Молодёжные столицы · {p.city}
          </a>
        )}
      </div>
      <Title title={p.name} sub={p.city + " · " + p.category} />
      <p>{p.description}</p>
      {!p.published && (
        <div className="info">
          Место снято с публикации. История посещения сохранена.
        </div>
      )}
      <div className="detail-actions stacked">
        <Action
          disabled={done || !p.published}
          onClick={() =>
            go(
              s.profile
                ? "/checkin/" + p.id
                : "/register?next=" + encodeURIComponent("/checkin/" + p.id),
            )
          }
        >
          <Icon name="camera" />
          {done ? "Посещение засчитано" : "Сделать фото и отметить посещение"}
        </Action>
        <Action secondary onClick={() => showMap(true)}>
          Как добраться?
          <Icon name="arrow" />
        </Action>
      </div>
      {p.audioUrl && (
        <a
          className="link-banner"
          href={p.audioUrl}
          target="_blank"
          rel="noreferrer"
        >
          <div>
            <b>Аудиогид по месту</b>
            <span>Открыть на izi.TRAVEL</span>
          </div>
          <Icon name="arrow" />
        </a>
      )}
      <details className="source-note">
        <summary>Об этом месте и баллах</summary>
        <p>
          Источник: {p.source}. В локальной версии — 25 тестовых баллов за
          первое посещение, радиус 500 м. Тариф и правило открытия региона ещё
          согласуются. Изображение может быть иллюстрацией города, точные
          координаты ожидают сверки.
        </p>
      </details>
      <Section title="Входит в маршруты" />
      <p className="muted">
        Отметьте место один раз — посещение учтётся во всех маршрутах ниже, даже
        если вы ещё не начали прогулку.
      </p>
      <div className="route-list">
        {s.routes
          .filter((r) => r.places.includes(p.id))
          .map((r) => (
            <RouteCard key={r.id} r={r} s={s} favorite={favorite} />
          ))}
      </div>
      {map && (
        <Sheet title="Как добраться" onClose={() => showMap(false)}>
          <p>{p.name}</p>
          <div className="location-card">
            <Icon name="places" />
            <div>
              <b>{p.city}</b>
              <span>
                {p.lat.toFixed(4)}, {p.lon.toFixed(4)}
              </span>
            </div>
          </div>
          <p className="muted">
            Координаты демонстрационные. Встроенная карта будет подключена после
            проверки данных.
          </p>
          <a
            className="primary"
            href={`https://yandex.ru/maps/?pt=${p.lon},${p.lat}&z=16&l=map`}
            target="_blank"
            rel="noreferrer"
          >
            Открыть Яндекс Карты
            <Icon name="arrow" />
          </a>
        </Sheet>
      )}
    </>
  );
}
export function RouteDetail({
  id,
  s,
  save,
  favorite,
}: TravelProps & { id: string }) {
  const r = s.routes.find((r) => r.id === id);
  if (!r) return <Empty title="Маршрут не найден" />;
  const step = Math.max(0, Math.min(s.steps[r.id] || 0, r.places.length - 1)),
    p = s.places.find((p) => p.id === r.places[step]),
    count = r.places.filter((id) => isVisited(s, id)).length,
    started = Object.hasOwn(s.steps, r.id),
    done = routeStatus(s, r) === "done";
  return (
    <>
      <div className="detail-cover">
        <Photo image={cityPhoto(r.city)} name={r.city} large />
        <span className="tag">{r.duration}</span>
        <button
          className={"save " + (s.favorites.includes(r.id) ? "saved" : "")}
          aria-label="Сохранить маршрут"
          aria-pressed={s.favorites.includes(r.id)}
          onClick={() => favorite(r.id)}
        >
          <Icon name={s.favorites.includes(r.id) ? "heartFilled" : "heart"} />
        </button>
      </div>
      <div className="context-links">
        <a href="#/routes">Все маршруты</a>
        {routeCollection(s, r) === YOUTH && (
          <a href={"#/city/" + encodeURIComponent(r.city)}>
            Молодёжные столицы · {r.city}
          </a>
        )}
      </div>
      <Title title={r.name} sub={r.city + " · " + routeCollection(s, r)} />
      <p>{r.description}</p>
      <div className="route-progress">
        <strong>
          {done
            ? "Маршрут пройден"
            : `Посещено ${count} из ${r.places.length} мест`}
        </strong>
        <div className="thin-progress">
          <i
            style={{
              width: (count / Math.max(1, r.places.length)) * 100 + "%",
            }}
          />
        </div>
        <small>
          Уже посещённые места учитываются автоматически, в любом порядке. Новое
          посещение подтверждается фотографией. Баллы за место начисляются один
          раз, без дополнительного бонуса за маршрут.
        </small>
      </div>
      {!started && !done && (
        <Action
          onClick={() => void save({ ...s, steps: { ...s.steps, [r.id]: 0 } })}
        >
          Начать маршрут
          <Icon name="arrow" />
        </Action>
      )}
      {(started || done) && p && (
        <section className="current-stop">
          <small>
            ТОЧКА {step + 1} ИЗ {r.places.length}
          </small>
          <h2>{p.name}</h2>
          <p>
            {isVisited(s, p.id)
              ? "Вы уже отметили посещение этого места"
              : "Рассмотрите место поближе и сохраните впечатления"}
          </p>
          <Action onClick={() => go("/place/" + p.id)}>
            Открыть место
            <Icon name="arrow" />
          </Action>
          <div className="step-controls">
            <button
              disabled={step === 0}
              onClick={() =>
                void save({ ...s, steps: { ...s.steps, [r.id]: step - 1 } })
              }
            >
              Предыдущая
            </button>
            <button
              disabled={step === r.places.length - 1}
              onClick={() =>
                void save({ ...s, steps: { ...s.steps, [r.id]: step + 1 } })
              }
            >
              Следующая
            </button>
          </div>
        </section>
      )}
      <Section title="Точки маршрута" />
      <div className="route-stops">
        {r.places.map((id, i) => {
          const place = s.places.find((p) => p.id === id);
          return (
            place && (
              <button
                key={id}
                className={"stop " + (started && i === step ? "current" : "")}
                onClick={() => {
                  void save({ ...s, steps: { ...s.steps, [r.id]: i } });
                }}
              >
                <span
                  className={"number " + (isVisited(s, id) ? "visited" : "")}
                >
                  {isVisited(s, id) ? "✓" : i + 1}
                </span>
                <div>
                  <strong>{place.name}</strong>
                  <small>
                    {isVisited(s, id)
                      ? "Посещение засчитано"
                      : "Ещё не посещено"}
                  </small>
                </div>
                <Icon name="arrow" />
              </button>
            )
          );
        })}
      </div>
      <p className="muted">
        Переключение точек сохраняет место остановки. Баллы начисляются только
        за подтверждённое посещение.
      </p>
    </>
  );
}
export function Saved({ s, favorite }: TravelProps) {
  const [tab, set] = useState("places");
  const ps = s.places.filter((p) => s.favorites.includes(p.id) && p.published),
    rs = s.routes.filter((r) => s.favorites.includes(r.id));
  return (
    <>
      <Title title="Сохранённое" sub="Идеи для следующего путешествия" />
      <div className="segmented">
        {[
          ["places", `Места · ${ps.length}`],
          ["routes", `Маршруты · ${rs.length}`],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            className={tab === key ? "selected" : ""}
            onClick={() => set(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={tab === "places" ? "place-grid" : "route-list"}>
        {tab === "places"
          ? ps.map((p) => (
              <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />
            ))
          : rs.map((r) => (
              <RouteCard key={r.id} r={r} s={s} favorite={favorite} />
            ))}
      </div>
      {!(tab === "places" ? ps.length : rs.length) && (
        <Empty
          title="Здесь будут ваши планы"
          action={
            <Action
              onClick={() => go(tab === "places" ? "/places" : "/routes")}
            >
              Выбрать {tab === "places" ? "место" : "маршрут"}
            </Action>
          }
        >
          Сохраняйте понравившиеся карточки сердечком
        </Empty>
      )}
    </>
  );
}
