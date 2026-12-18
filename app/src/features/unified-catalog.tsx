import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { State } from "../domain";
import { findRegion } from "../regions";
import { regionScore } from "../region-score";
import { RegionPin, StatusBadge } from "./region-score";
import { regionPhotos, isThematicRegion } from "../place-photos";
import {
  catalogMemoryKey,
  catalogFilters,
  filtersActive,
  emptyConditions,
  initialConditions,
  defaultCatalogSort,
  nearestPlaces,
  sortCatalog,
  unifiedCatalog,
  type CatalogConditions,
  type CatalogOrder,
  type CatalogSection,
  type CatalogSort,
} from "../unified-catalog";
import { Action, Empty, Icon, Photo, Title } from "../ui";
import { Filters, Choices } from "./filters";
import { SortButton } from "./sort-button";
import { Walks } from "./walks";
import { PlaceCard } from "./travel";

const sortOptions = {
  default: "По умолчанию",
  nearby: "Ближе ко мне",
  points: "По баллам",
  name: "По алфавиту",
};
const sectionOptions = {
  regions: sortOptions,
  routes: { ...sortOptions, count: "Больше точек" },
  places: sortOptions,
};
const proximityHints: Partial<Record<CatalogSection, string>> = {
  regions: "До ближайшего места в регионе",
  routes: "До первой точки маршрута",
};

// CSS lays out the pair. Only the line count depends on the rendered text.
function RegionGrid({ children }: { children: ReactNode }) {
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const titles = [...grid.current!.querySelectorAll<HTMLHeadingElement>(".region-card-copy h2")];
    const classify = (headings: Element[]) => {
      const measured = headings.map((h) => ({
        card: h.closest<HTMLElement>(".region-card")!,
        lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)),
      }));
      for (const { card, lines } of measured) card.dataset.titleLines = String(lines);
    };
    classify(titles);
    const observer = new ResizeObserver((entries) => classify(entries.map((e) => e.target)));
    titles.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [children]);
  return (
    <div className="region-grid" ref={grid}>
      {children}
    </div>
  );
}

export function UnifiedCatalog({
  s,
  favorite,
  path,
}: {
  s: State;
  favorite: (id: string) => void;
  path: string;
}) {
  const [f, set] = useState<CatalogConditions>(() => {
    let memory: unknown;
    try {
      memory = JSON.parse(sessionStorage.getItem(catalogMemoryKey) || "null");
    } catch {
      /* Optional memory. */
    }
    return catalogFilters(s, initialConditions(path, memory, history.state?.k89Catalog)).value;
  });
  const toggle = useRef<HTMLButtonElement>(null);
  const [sorts, setSorts] = useState<CatalogSort>(() => {
    const saved = history.state?.k89Sort ?? defaultCatalogSort;
    return saved.regions === "count" ? { ...saved, regions: "default" } : saved;
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(catalogMemoryKey, JSON.stringify(f));
    } catch {
      /* Current browsing remains available. */
    }
    // Each history entry owns its conditions; a new explicit URL outranks browsing memory.
    history.replaceState({ ...history.state, k89Catalog: f, k89Sort: sorts }, "");
  }, [f, sorts]);
  const result = sortCatalog(s, unifiedCatalog(s, f), sorts);
  const noResults = result.active && !result.places.length && !result.regions.length && !result.routes.length;
  const published = s.places.filter((p) => p.published);
  const options = (key: "region" | "category") =>
    [...new Set(published.map((p) => key === "region" ? findRegion(p.region)?.name || p.region : p.category))]
      .sort((a, b) => a.localeCompare(b, "ru"));
  const kinds = { all: "Все", places: "Места", routes: "Маршруты" };
  const update = (next: Partial<CatalogConditions>) => set({ ...f, ...next });
  const reset = () => set({ ...emptyConditions });
  function heading(section: CatalogSection, title: string) {
    const order = sorts[section];
    const options: Partial<Record<CatalogOrder, string>> = sectionOptions[section];
    return (
      <div className="catalog-sort-row">
        <h2 className="catalog-region-heading" aria-live="polite">{title}</h2>
        <SortButton<CatalogOrder>
          value={order}
          options={options}
          label={order === "default" ? "Сортировка" : options[order]}
          locationOption="nearby"
          hints={{
            nearby: proximityHints[section],
            points: section === "places" ? "Сначала места, где вы ещё не были" : "Учитываются только места, где вы ещё не были",
          }}
          onSelect={(order, position) => setSorts({
            ...sorts, [section]: order,
            ...(position && { nearbyIds: nearestPlaces(s, position) }),
          })}
        />
      </div>
    );
  }
  const conditions = [
    ...(f.kind !== "all"
      ? [{ key: "kind", label: kinds[f.kind], clear: () => update({ kind: "all" }) }]
      : []),
    ...(["region", "city", "category", "source"] as const)
      .filter((key) => f[key])
      .map((key) => ({ key, label: f[key], clear: () => update({ [key]: "" }) })),
    ...(f.youth
      ? [
          {
            key: "youth",
            label: "Молодёжные столицы России",
            clear: () => update({ youth: false, guideCity: "" }),
          },
        ]
      : []),
    ...(f.youth && f.guideCity
      ? [{ key: "guideCity", label: `Город: ${f.guideCity}`, clear: () => update({ guideCity: "" }) }]
      : []),
  ];
  return (
    <>
      <Title title="Регионы" />
      <div className="search-row catalog-search">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Поиск региона, города, места или маршрута"
            placeholder="Поиск по каталогу"
            value={f.query}
            onChange={(e) => update({ query: e.target.value })}
          />
        </label>
        <Filters
          value={f}
          defaults={emptyConditions}
          active={filtersActive}
          onApply={set}
          trigger={toggle}
          label="Показать результаты"
        >
          {(draft, setDraft) => {
            const city = draft.youth ? draft.guideCity : draft.city;
            const { cities, capitals, hasRoutes } = catalogFilters(s, draft);
            const change = (patch: Partial<CatalogConditions>) =>
              setDraft(catalogFilters(s, { ...draft, ...patch }).value);
            return (
              <>
                <Choices
                  label="Что показать"
                  options={kinds}
                  value={draft.kind}
                  disabled={hasRoutes ? undefined : "routes"}
                  select={(kind) => change({ kind })}
                />
                <label>
                  Регион
                  <select
                    value={draft.region}
                    onChange={(e) => change({ region: e.target.value })}
                  >
                    <option value="">Все регионы</option>
                    {options("region").map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Город
                  <select
                    value={city}
                    onChange={(e) =>
                      change(draft.youth ? { guideCity: e.target.value } : { city: e.target.value })
                    }
                  >
                    <option value="">Все города</option>
                    {cities.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Тематика
                  <select value={draft.category} onChange={(e) => change({ category: e.target.value })}>
                    <option value="">Все тематики</option>
                    {options("category").map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                {capitals.length > 0 && <label className="catalog-checkbox">
                  <input
                    type="checkbox"
                    checked={draft.youth}
                    onChange={(e) =>
                      change(
                        e.target.checked
                          ? {
                              youth: true,
                              city: "",
                              guideCity: capitals.includes(city) ? city : "",
                            }
                          : { youth: false, city, guideCity: "" },
                      )
                    }
                  />
                  Молодёжные столицы России
                </label>}
              </>
            );
          }}
        </Filters>
      </div>
      {conditions.length > 0 && (
        <div className="active-conditions" aria-label="Активные условия">
          {conditions.map((c) => (
            <button
              key={c.key}
              onClick={() => {
                c.clear();
                toggle.current?.focus();
              }}
              aria-label={"Снять условие: " + c.label}
            >
              {c.label}
              <span aria-hidden="true"> ×</span>
            </button>
          ))}
          {!noResults && (
            <button
              onClick={() => {
                reset();
                toggle.current?.focus();
              }}
            >
              Сбросить всё
            </button>
          )}
        </div>
      )}
      {result.routes.length > 0 && (
        <>
          {heading("routes", "Маршруты")}
          <Walks routes={result.routes} s={s} favorite={favorite} />
        </>
      )}
      {result.active && result.places.length > 0 && (
        <>
          {heading("places", "Места")}
          <div className="place-grid">
            {result.places.map((p) => (
              <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />
            ))}
          </div>
        </>
      )}
      {!!result.regions.length && (
        <>
          {heading("regions", result.active ? "Регионы" : "89 регионов")}
          <RegionGrid>
            {result.regions.map((r) => {
              const score = regionScore(s, r.code);
              return (
                <a
                  className="region-card"
                  href={"#/region/" + r.code}
                  key={r.code}
                  data-focus-id={"region-card-" + r.code}
                >
                  <div className="region-card-cover">
                    {regionPhotos(s, r.code)[0] ? (
                      <Photo
                        image={regionPhotos(s, r.code)[0]}
                        name={isThematicRegion(s, r.code) ? "Тематическая обложка демо" : ""}
                      />
                    ) : (
                      <div className="region-neutral" />
                    )}
                    {score.available > 0 && (
                      <StatusBadge
                        icon={score.complete ? "check" : "points"}
                        label={score.complete ? "Выполнено" : score.earned + "/" + score.maximum}
                      />
                    )}
                  </div>
                  <div className="region-card-copy">
                    <RegionPin />
                    <h2>{r.name}</h2>
                  </div>
                </a>
              );
            })}
          </RegionGrid>
        </>
      )}
      {noResults && (
        <Empty
          title="Ничего не найдено"
          action={
            <Action
              secondary
              onClick={() => {
                reset();
                toggle.current?.focus();
              }}
            >
              {conditions.length ? "Сбросить всё" : "Очистить поиск"}
            </Action>
          }
        >
          {conditions.length ? "Снимите часть условий или измените поиск" : "Попробуйте другой запрос"}
        </Empty>
      )}
    </>
  );
}
