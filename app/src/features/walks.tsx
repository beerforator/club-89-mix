import { emptyFilters, filterRoutes } from "../catalog";
import { Empty, Title } from "../ui";
import { RouteCard, type TravelProps } from "./travel";

export function Walks({ s, favorite }: TravelProps) {
  // Browsing conditions from the old routes catalogue never narrow this feed.
  const routes = filterRoutes(s, emptyFilters);
  return <>
    <Title title="Маршруты" />
    <div className="walk-feed" aria-label="Все прогулки">
      {routes.map((r) => <RouteCard key={r.id} r={r} s={s} favorite={favorite} compact />)}
    </div>
    {!routes.length && <Empty title="Прогулок пока нет" />}
  </>;
}
