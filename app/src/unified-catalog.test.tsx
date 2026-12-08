import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { initialState, cities } from "./data";
import { emptyProfile } from "./domain";
import { emptyConditions, initialConditions, cleanConditions, unifiedCatalog } from "./unified-catalog";
import { guideContent } from "./guides";
import { placePhotos, regionPhotos, isThematicPlace } from "./place-photos";
import { PlaceCard, PlaceDetail, RouteDetail } from "./features/travel";
import { PhotoGallery } from "./features/photo-gallery";
const noop = () => {};
describe("Stage 6: direct catalogue results", () => {
  it("hides old route visits from a guest while retaining the current step and participant view", () => {
    const s=initialState();s.profile={...emptyProfile};s.steps={r0:0};
    s.checkins=[{id:"old",placeId:"p0-0",photo:"synthetic",date:"2024-01-01",points:17}];
    const render=()=>renderToStaticMarkup(<RouteDetail id="r0" s={s} favorite={noop} save={async()=>{}} />);
    expect(render()).toContain("Посещено 1 из 2 мест");expect(render()).toContain("Вы уже отметили посещение этого места");
    s.profile=null;const before=structuredClone(s),guest=render();
    expect(guest).toContain("Посещено 0 из 2 мест");expect(guest).toContain("ТОЧКА 1 ИЗ 2");
    expect(guest).not.toContain("Посещение засчитано");expect(guest).not.toContain("Вы уже отметили посещение этого места");expect(guest).not.toContain('number visited');
    expect(s).toEqual(before);
    s.checkins.push({...s.checkins[0],id:"second",placeId:"p0-1"});s.steps={};
    expect(render()).toContain("Начать маршрут");expect(render()).not.toContain("Маршрут пройден");
    s.profile={...emptyProfile};expect(render()).toContain("Маршрут пройден");
  });

  it("keeps 89 regions, filled first, and ignores obsolete status/availability conditions", () => {
    const s=initialState(), f=cleanConditions({status:"done",withPlaces:true});
    expect(f).toEqual(emptyConditions);
    const r=unifiedCatalog(s,f);expect(r.active).toBe(false);expect(r.regions).toHaveLength(89);
    expect(r.regions.slice(0,6).every((r)=>r.places.length>0)).toBe(true);
    expect(r.regions.slice(6).every((r)=>!r.places.length)).toBe(true);
  });
  it("returns the museum directly and separates Moscow from its oblast", () => {
    const s=initialState();
    expect(unifiedCatalog(s,{...emptyConditions,query:"Архангельское"}).places.map(p=>p.id)).toEqual(["club-arkhangelskoye"]);
    expect(unifiedCatalog(s,{...emptyConditions,query:"Москва"}).places.map(p=>p.id)).toEqual(["p4-0","p4-1"]);
    expect(unifiedCatalog(s,{...emptyConditions,region:"Московская область"}).places.map(p=>p.id)).toEqual(["club-arkhangelskoye"]);
    expect(unifiedCatalog(s,{...emptyConditions,query:"ЯНАО"}).regions.map(r=>r.code)).toEqual(["89"]);
  });
  it("intersects geography, theme and guide membership, with two Perm objects", () => {
    const s=initialState(), f={...emptyConditions,youth:true,guideCity:"Пермь"};
    expect(unifiedCatalog(s,f).places.map(p=>p.id)).toEqual(["p2-0","p2-1"]);
    expect(unifiedCatalog(s,{...f,category:"Архитектура"}).places.map(p=>p.id)).toEqual(["p2-0"]);
    expect(unifiedCatalog(s,{...f,region:"Московская область"}).places).toHaveLength(0);
    expect(unifiedCatalog(s,{...emptyConditions,youth:true}).places).toHaveLength(10);
    expect(unifiedCatalog(s,{...emptyConditions,query:"Пермь"}).guides.map(g=>g.city)).toEqual(["Пермь"]);
  });
  it("uses explicit guide IDs independently of source and city, without duplicates", () => {
    const s=initialState();s.places[4].source="Клуб 89";s.places[4].city="Другая география";
    s.places.push({...s.places[5],id:"unrelated"});
    const f={...emptyConditions,youth:true,guideCity:"Пермь"};
    expect(unifiedCatalog(s,f).places.map(p=>p.id)).toEqual(["p2-0","p2-1"]);
    expect(guideContent(s,"Пермь").places.map(p=>p.id)).toEqual(["p2-0","p2-1"]);
    expect(unifiedCatalog(s,{...f,source:"Клуб 89"}).places.map(p=>p.id)).toEqual(["p2-0"]);
    s.places.push(s.places[4]);expect(unifiedCatalog(s,f).places).toHaveLength(2);
    s.places[4].published=false;expect(unifiedCatalog(s,f).places.map(p=>p.id)).toEqual(["p2-1"]);
  });
  it("keeps one city condition when switching between geography and guide membership", () => {
    expect(cleanConditions({...emptyConditions,youth:true,city:"Пермь"})).toMatchObject({city:"",guideCity:"Пермь"});
    expect(cleanConditions({...emptyConditions,youth:true,city:"Красногорск"})).toMatchObject({city:"",guideCity:""});
    const f=cleanConditions({...emptyConditions,youth:true,city:"Москва",guideCity:"Пермь"});
    expect(unifiedCatalog(initialState(),f).places.map(p=>p.id)).toEqual(["p2-0","p2-1"]);
  });
  it("gives explicit old links priority over memory, and restores an edited history entry", () => {
    const memory={...emptyConditions,query:"нет",category:"нет",city:"Москва"};
    const explicit=initialConditions("/places?city=Пермь&source=Молодёжные%20столицы",memory);
    expect(explicit).toEqual({...emptyConditions,city:"Пермь",source:"Молодёжные столицы"});
    expect(initialConditions("/regions?city=Пермь",memory,{...emptyConditions,city:"Омск"}).city).toBe("Омск");
    expect(initialConditions("/regions",memory).query).toBe("нет");
    expect(initialConditions("/regions?reset=1",memory)).toEqual(emptyConditions);
    expect(initialConditions("/regions?reset=1",memory,{...emptyConditions,query:"Адыгея"}).query).toBe("Адыгея");
  });
  it("labels city panoramas as illustrative covers and retains real object photos", () => {
    const s=initialState();expect(placePhotos(s.places[0])[0]).toBe(cities[0].image);expect(isThematicPlace(s.places[0])).toBe(true);
    expect(placePhotos(s.places.at(-1)!)).toEqual(["/images/figma/arkhangelskoye.webp"]);
    expect(regionPhotos(s,"77")).toEqual([cities[4].image]);
    expect(regionPhotos(s,"41")[0]).toContain("volcano");
    for(const code of ["40","42"])expect(regionPhotos(s,code)[0]).toMatch(/\/(river|blossom|hills)\.webp$/);
    expect(placePhotos(s.places[4])[0]).toBe(cities[2].image);
    expect(renderToStaticMarkup(<PhotoGallery images={[]} name="Место" />)).not.toContain('aria-label="Фото 2"');
    expect(renderToStaticMarkup(<PhotoGallery images={["/a.webp","/b.webp"]} name="Регион" />)).toContain('aria-label="Фото 2"');
  });
  it("uses one stable place link and hides personal visits and external rewards for guests", () => {
    const s=initialState(),p=s.places[0];s.checkins=[{id:"old",placeId:p.id,photo:"synthetic",date:"2024-01-01",points:25}];
    const render=()=>renderToStaticMarkup(<PlaceCard p={p} s={s} favorite={noop} />);
    let html=render();expect(html.match(/href="#\/place\/p0-0"/g)).toHaveLength(1);expect(html).toContain('data-focus-id="place-card-p0-0"');
    expect(html).not.toContain("Посещение засчитано");expect(html).not.toContain("25 баллов");expect(html).toContain(cities[0].image);expect(html).toContain("Иллюстративная обложка");
    s.profile={...emptyProfile};html=render();expect(html).toContain("Выполнено");
    s.profile=null;const detail=renderToStaticMarkup(<PlaceDetail id={p.id} s={s} favorite={noop} />);
    expect(detail).not.toContain("✓ Посещение засчитано");expect(detail).not.toContain("1 из 2 мест");expect(detail).toContain('<svg class="reward-star"');expect(detail).toContain('<span class="reward-label">25</span>');
  });
  it("M045 shows one award before the title, completion for the member and no award for an archived place", () => {
    const s=initialState(), p=s.places[0];
    const render=()=>renderToStaticMarkup(<PlaceDetail id={p.id} s={s} favorite={noop} />);
    s.profile={...emptyProfile};
    let html=render();
    expect(html.indexOf('class="detail-gallery"')).toBeLessThan(html.indexOf('class="reward-badge"'));
    expect(html.indexOf('class="reward-badge"')).toBeLessThan(html.indexOf("<h1>"));
    expect(html).not.toContain('class="context-links"');
    expect(html.match(/class="reward-badge"/g)).toHaveLength(1);
    s.checkins=[{id:"visit",placeId:p.id,photo:"synthetic",date:"2024-01-01",points:25}];
    expect(render()).toContain("Выполнено"); expect(render()).toContain("reward-check");
    p.published=false; html=render();
    expect(html).not.toContain('class="reward-badge"'); expect(html).toContain("Место снято с публикации"); expect(html).not.toContain("Об этом месте и баллах");
  });
});
