import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { State } from "../domain";
import { cities } from "../data";
import { findRegion } from "../regions";
import { regionScore, pointsLabel } from "../region-score";
import { RegionPin, RewardBadge } from "./region-score";
import { regionPhotos, isThematicRegion } from "../place-photos";
import { catalogMemoryKey, emptyConditions, initialConditions, unifiedCatalog, type CatalogConditions } from "../unified-catalog";
import { Action, Empty, Icon, Photo, Title } from "../ui";
import { PlaceCard } from "./travel";

// CSS lays out the pair. Only the line count depends on the rendered text.
function RegionGrid({children}: {children: ReactNode}) {
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const titles = [...grid.current!.querySelectorAll<HTMLHeadingElement>(".region-card-copy h2")];
    const classify = (headings: Element[]) => {
      const measured = headings.map(h => ({
        card: h.closest<HTMLElement>(".region-card")!,
        lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)),
      }));
      for (const {card,lines} of measured) card.dataset.titleLines = String(lines);
    };
    classify(titles);
    const observer = new ResizeObserver(entries => classify(entries.map(e => e.target)));
    titles.forEach(h => observer.observe(h));
    return () => observer.disconnect();
  }, [children]);
  return <div className="region-grid" ref={grid}>{children}</div>;
}

export function UnifiedCatalog({ s, favorite, path }: { s: State; favorite: (id: string) => void; path: string }) {
  const [f, set] = useState<CatalogConditions>(() => {
    let memory: unknown;
    try { memory = JSON.parse(sessionStorage.getItem(catalogMemoryKey) || "null"); } catch { /* Optional memory. */ }
    return initialConditions(path, memory, history.state?.k89Catalog);
  });
  const [expanded, expand] = useState(false), toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try { sessionStorage.setItem(catalogMemoryKey, JSON.stringify(f)); } catch { /* Current browsing remains available. */ }
    // Each history entry owns its conditions; a new explicit URL outranks browsing memory.
    history.replaceState({ ...history.state, k89Catalog: f }, "");
  }, [f]);
  const result = unifiedCatalog(s, f);
  const noResults = result.active && !result.places.length && !result.regions.length;
  const published = s.places.filter((p) => p.published);
  const options = (key: "region" | "city" | "category" | "source") => [...new Set(published.filter((p) => key !== "city" || !f.region || findRegion(p.region)?.code === findRegion(f.region)?.code || p.region === f.region).map((p) => p[key]))].sort((a,b) => a.localeCompare(b,"ru"));
  const update = (next: Partial<CatalogConditions>) => set({ ...f, ...next });
  const reset = () => set({ ...emptyConditions });
  const close = () => { expand(false); toggle.current?.focus(); };
  const conditions = [
    ...(f.query ? [{ key: "query", label: `Поиск: ${f.query}`, clear: () => update({ query: "" }) }] : []),
    ...(["region", "city", "category", "source"] as const).filter((key) => f[key]).map((key) => ({ key, label: f[key], clear: () => update({ [key]: "" }) })),
    ...(f.youth ? [{ key: "youth", label: "Молодёжные столицы России", clear: () => update({ youth: false, guideCity: "" }) }] : []),
    ...(f.youth && f.guideCity ? [{ key: "guideCity", label: `Город: ${f.guideCity}`, clear: () => update({ guideCity: "" }) }] : []),
  ];
  return <>
    <Title title="Регионы" />
    <div className="search-row catalog-search">
      <label className="search"><Icon name="search" /><input type="search" aria-label="Поиск региона, города или места" placeholder="Регион, город, место" value={f.query} onChange={(e) => update({ query: e.target.value })} /></label>
      <button ref={toggle} className={"icon-button filter-button" + (conditions.length ? " has-filters" : "")} aria-label="Фильтры" aria-expanded={expanded} aria-controls="catalog-filters" onClick={() => expand(!expanded)}><Icon name="filter" /></button>
    </div>
    {expanded && <section id="catalog-filters" className="catalog-filters form" aria-label="Условия поиска" onKeyDown={(e) => { if(e.key === "Escape") { e.stopPropagation(); close(); } }}>
      <div className="filter-geography">
        <label>Регион<select aria-label="Регион" value={f.region} onChange={(e) => update({ region: e.target.value })}><option value="">Все регионы</option>{options("region").map((v) => <option key={v}>{v}</option>)}</select></label>
        <label>Город<select aria-label="Город" value={f.youth ? f.guideCity : f.city} onChange={(e) => update(f.youth ? {guideCity:e.target.value,city:""} : {city:e.target.value,guideCity:""})}><option value="">{f.youth ? "Все пять городов" : "Все города"}</option>{(f.youth ? cities.map((c)=>c.name) : [...new Set([...options("city"), ...(f.city ? [f.city] : [])])]).map((v) => <option key={v}>{v}</option>)}</select></label>
      </div>
      <label>Тематика<select aria-label="Тематика" value={f.category} onChange={(e) => update({ category: e.target.value })}><option value="">Все тематики</option>{options("category").map((v) => <option key={v}>{v}</option>)}</select></label>
      <label className="catalog-checkbox"><input type="checkbox" checked={f.youth} onChange={(e) => { const candidate=f.youth ? f.guideCity : f.city; update(e.target.checked ? {youth:true,city:"",guideCity:cities.some((c)=>c.name===candidate)?candidate:""} : {youth:false,city:candidate,guideCity:""}); }} />Молодёжные столицы России</label>

      <div className="catalog-filter-actions">{!noResults && <button className="text-link" onClick={reset}>Сбросить всё</button>}<Action onClick={close}>{result.active ? `Показать результаты · ${result.places.length}` : "Показать 89 регионов"}</Action></div>
    </section>}
    {conditions.length > 0 && <div className="active-conditions" aria-label="Активные условия">{conditions.map((c) => <button key={c.key} onClick={() => { c.clear(); toggle.current?.focus(); }} aria-label={"Снять условие: " + c.label}>{c.label}<span aria-hidden="true"> ×</span></button>)}{!noResults && <button onClick={() => { reset(); toggle.current?.focus(); }}>Сбросить всё</button>}</div>}
    {result.active && result.places.length > 0 && <><h2 className="catalog-region-heading results-count" aria-live="polite">Места <small>{result.places.length}</small></h2><div className="place-grid">{result.places.map((p) => <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />)}</div></>}
    {!!result.regions.length && <>
      <h2 className="catalog-region-heading">{result.active ? "Регионы" : "89 регионов"}</h2>
      <RegionGrid>{result.regions.map((r) => {
        const score = s.profile && regionScore(s,r.code);
        return <a className="region-card" href={"#/region/"+r.code} key={r.code} data-focus-id={"region-card-"+r.code}>
        <div className="region-card-cover">{regionPhotos(s,r.code)[0] ? <Photo image={regionPhotos(s,r.code)[0]} name={isThematicRegion(s,r.code) ? "Тематическая обложка демо" : ""} /> : <div className="region-neutral" />}{score && score.visited.size > 0 && <RewardBadge done={score.complete} label={score.complete ? "Выполнено" : score.earned+"/"+score.maximum} />}</div>
        <div className="region-card-copy"><RegionPin /><h2>{r.name}</h2></div>
      </a>})}</RegionGrid>
    </>}
    {noResults && <Empty title="Ничего не найдено" action={<Action secondary onClick={() => { reset(); toggle.current?.focus(); }}>Сбросить всё</Action>}>Попробуйте снять часть условий или изменить поиск.</Empty>}
  </>;
}
