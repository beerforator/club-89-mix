import type { State } from "../domain";
import { cities } from "../data";
import { regions } from "../regions";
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
  Section,
  go,
} from "../ui";
import { PlaceCard, RouteCard } from "./travel";
import { regionPhotos, isThematicRegion } from "../place-photos";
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
      <RegionMeter score={score} />
      {capitals.map((c) => (
        <a
          className="collection-link capital-entry"
          href={"#/city/" + encodeURIComponent(c.name)}
          key={c.name}
        >
          <img src={c.image} alt="" />
          <h2>{c.name === region.name ? c.subtitle : c.name}</h2>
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
        />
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
