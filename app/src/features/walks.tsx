import type { Route } from "../domain";
import { RouteCard, type TravelProps } from "./travel";

export function Walks({ s, favorite, routes }: Pick<TravelProps, "s" | "favorite"> & { routes: Route[] }) {
  return (
    <div className="walk-feed" aria-label="Маршруты">
      {routes.map((r) => (
        <RouteCard key={r.id} r={r} s={s} favorite={favorite} compact />
      ))}
    </div>
  );
}
