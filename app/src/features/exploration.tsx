import { useState } from "react";
import type { State } from "../domain";
import { cities } from "../data";
import { regions, findRegion } from "../regions";
import { regionScore } from "../region-score";
import { RegionMeter, RegionPin } from "./region-score";
import {
  regionContent,
  sameRegion,
} from "../exploration";
import {
  Action,
  Empty,
  Icon,
  Photo,
  Section,
  Title,
  go,
} from "../ui";
import { PlaceCard, RouteCard } from "./travel";
import { regionPhotos, isThematicRegion } from "../place-photos";
import { guideContent } from "../guides";
import { PhotoGallery } from "./photo-gallery";

type Props = { s: State; favorite: (id: string) => void };
export { UnifiedCatalog as RegionCatalog } from "./unified-catalog";
export function RegionDetail({ code, s, favorite }: Props & { code: string }) {
  const region = regions.find((r) => r.code === code);
  if (!region)
    return (
      <Empty
        title="Регион не найден"
        action={<Action onClick={() => go("/regions?reset=1")}>К регионам</Action>}
      />
    );
  const { places, routes } = regionContent(s, code);
  const capitals = cities.filter((c) => sameRegion(c.region, code));
  const score = regionScore(s,code);
  return (
    <>
      <PhotoGallery images={regionPhotos(s, code)} name={isThematicRegion(s,code) ? "Тематическая обложка демо" : region.name} />
      <div className="page-title region-title"><RegionPin /><h1>{region.name}</h1></div>
      {s.profile && <RegionMeter score={score} />}
      {capitals.map((c) => (
        <a
          className="collection-link capital-entry"
          href={"#/city/" + encodeURIComponent(c.name)}
          key={c.name}
        >
          <img src={c.image} alt="" /><h2>{c.name}</h2>
          <span className="primary">Открыть путеводитель <Icon name="arrow" /></span>
        </a>
      ))}
      <Section title="Места региона" />
      <div className="place-grid">
        {places.map((p) => (
          <PlaceCard key={p.id} p={p} s={s} favorite={favorite} regionVisited={score.visited.has(p.id)} />
        ))}
      </div>
      {!places.length && (
        <Empty
          title="В этом регионе пока нет мест"
          action={
            <Action secondary onClick={() => go("/regions?reset=1")}>
              Выбрать другой регион
            </Action>
          }
        >
          Выберите другой регион или вернитесь к поиску.
        </Empty>
      )}
      {!!routes.length && (
        <>
          <Section title="Маршруты региона" />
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
          const content = guideContent(s, c.name);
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
                    {content.places.length} мест ·{" "}
                    {content.routes.length} маршрутов <Icon name="arrow" />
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
