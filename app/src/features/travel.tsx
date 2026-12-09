import { routeCollection } from "../exploration";
import { useLayoutEffect, useRef, useState } from "react";
import { cities } from "../data";
import { guideContent } from "../guides";
import { placePhotos, isThematicPlace } from "../place-photos";
import { RegionPin, RewardBadge } from "./region-score";
import { visitReward } from "../region-score";
import { PhotoGallery } from "./photo-gallery";
import { type State, type Place, type Route } from "../domain";
import {
  isVisited,
  routeStatus,
} from "../catalog";
import {
  Action,
  Empty,
  Icon,
  Photo,
  Section,
  Sheet,
  Title,
  go,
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
  regionVisited,
}: {
  regionVisited?: boolean;
  p: Place;
  s: State;
  favorite: (id: string) => void;
}) {
  const done = !!s.profile && isVisited(s, p.id);
  return (
    <article className={"place-card" + (regionVisited !== undefined ? " region-place-card" : "")}>
      <a className="place-card-link" href={"#/place/" + p.id} data-focus-id={"place-card-" + p.id}>
        <Photo image={placePhotos(p)[0] || ""} name={isThematicPlace(p) ? `Иллюстративная обложка · ${p.city}` : ""} />
        {(regionVisited !== undefined || done) && <RewardBadge done={done} label={done ? "Выполнено" : String(visitReward)} />}
        <div className="card-body">
          {regionVisited === undefined && <small>{p.city} · {p.region}</small>}
          <h3>{p.name}</h3>

        </div>
      </a>
    </article>
  );
}
export function RouteCard({
  r,
  s,
  favorite,
  compact = false,
}: {
  r: Route;
  s: State;
  favorite: (id: string) => void;
  compact?: boolean;
}) {
  const visible = s.profile ? s : { ...s, checkins: [] };
  const count = r.places.filter((id) => isVisited(visible, id)).length;
  return (
    <article className={"route-card" + (compact ? " compact" : "")}>
      <a href={"#/route/" + r.id} className="route-card-link" data-focus-id={"walk-card-" + r.id}>
      <div className="route-cover">
        <Photo
          image={
            s.places.find((p) => p.id === r.places[0])?.image ||
            cityPhoto(r.city)
          }
          name=""
        />
      </div>
      <div className="route-body">
        <small className="content-origin">{routeCollection(s, r)}</small>
        <small>
          {r.city}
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
      </div>
      </a>
    </article>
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
  const { places, routes } = guideContent(s, c.name);
  return (
    <>
      <PhotoGallery images={[c.image]} name={c.name}/>
      <div className="page-title region-title"><RegionPin/><h1>{c.name}</h1></div>
      <p className="lead">{c.subtitle}</p>
      <p className="muted">
        Мест: {places.length} · Маршрутов: {routes.length}
      </p>
      <Section
        title="Маршруты города"
        link="/routes"
        label="Все прогулки"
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
          "/places?youth=1&guideCity=" + encodeURIComponent(c.name)
        }
      />
      {!places.length && <Empty title="Места ещё готовятся" />}
      <div className="place-grid">
        {places.map((p) => (
          <PlaceCard key={p.id} p={p} s={s} favorite={favorite} />
        ))}
      </div>
      <div className="section-title activity-heading"><h2>Чем заняться</h2><span className="activity-all">Все активности<Icon name="arrow"/></span></div>
      <div className="paper activity-demo"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg><div><b>Встреча путешественников</b><small>Мероприятие · Турпространство «Точка»</small></div><Icon name="arrow"/></div>
    </>
  );
}
export function PlaceDetail({
  id,
  s,
  cameraDemo = false,
}: {
  cameraDemo?: boolean;
  id: string;
  s: State;
  favorite: (id: string) => void;
}) {
  const [previous,show]=useState(false),p=s.places.find(p=>p.id===id);
  const [registration, setRegistration] = useState(false);
  const continueToForm = useRef(false);
  if(!p)return <Empty title="Место не найдено"/>;
  const visit=s.profile && s.checkins.find(c=>c.placeId===id), done=!!visit;
  return <>
    <PhotoGallery images={placePhotos(p)} name={isThematicPlace(p) ? "Иллюстративная обложка · "+p.city : p.name}/>
    {p.published && <RewardBadge done={done} label={done?"Выполнено":String(visitReward)}/>}
    <Title title={p.name}/><p>{p.description}</p>
    {!p.published && <p>Место снято с публикации. История посещения сохранена.</p>}
    <div className="detail-actions stacked">
      <Action disabled={!p.published || (done && !cameraDemo)} onClick={()=>s.profile ? go("/checkin/"+id) : setRegistration(true)}>{done?(cameraDemo?"Обновить фото":"Посещение засчитано"):"Сделать фото"}</Action>
      {visit && <Action secondary onClick={()=>show(true)}>Ранее загруженное фото</Action>}
      {Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&<a className="secondary" href={`https://yandex.ru/maps/?pt=${p.lon},${p.lat}&z=16&l=map`} target="_blank" rel="noopener noreferrer"><RegionPin/>Как добраться?</a>}
    </div>
    {registration && <Sheet title="Сохраните своё посещение" onClose={() => {
      setRegistration(false);
      if (continueToForm.current) go("/register?next="+encodeURIComponent("/checkin/"+id));
    }}>{close => <><p>После регистрации вы сможете делать фото в местах, которые посетили, и получать за это баллы.</p>
      <Action onClick={() => { continueToForm.current = true; close(); }}>Стать участником</Action></>}</Sheet>}
    {previous && visit && <Sheet title="Ранее загруженное фото" onClose={()=>show(false)}><img className="gallery-full" src={visit.photo} alt={p.name}/></Sheet>}
    {p.audioUrl && <a className="text-link" href={p.audioUrl} target="_blank" rel="noreferrer">Открыть аудиогид</a>}
  </>;
}
export function RouteDetail({
  id,
  s,
  save,
  favorite,
}: TravelProps & { id: string }) {
  const currentAction = useRef<HTMLElement>(null);
  const focusCurrent = useRef(false);
  const r = s.routes.find((r) => r.id === id);
  const step = r ? Math.max(0, Math.min(s.steps[r.id] || 0, r.places.length - 1)) : 0;
  const started = !!r && Object.hasOwn(s.steps, r.id);
  useLayoutEffect(() => {
    if (focusCurrent.current && started) {
      currentAction.current?.querySelector<HTMLButtonElement>(".primary")?.focus();
      focusCurrent.current = false;
    }
  }, [started, step]);
  if (!r) return <Empty title="Маршрут не найден" />;
  if (!r.places.length) return <Empty title="В маршруте пока нет мест" />;
  const visible = s.profile ? s : { ...s, checkins: [] };
  const p = s.places.find((p) => p.id === r.places[step]),
    count = r.places.filter((id) => isVisited(visible, id)).length,
    done = routeStatus(visible, r) === "done";
  return (
    <>
      <PhotoGallery images={[...new Set(r.places.flatMap(id=>{const p=s.places.find(p=>p.id===id);return p?placePhotos(p):[]}))]} name={r.city}><RewardBadge done={done} label={done?"Пройден":started?"В процессе":"Не начат"}/></PhotoGallery>
      <Title title={r.name} sub={r.city}/>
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
      </div>
      {!started && !done && (
        <Action
          onClick={() => { focusCurrent.current = true; void save({ ...s, steps: { ...s.steps, [r.id]: 0 } }); }}
        >
          Начать маршрут
          <Icon name="arrow" />
        </Action>
      )}
      {started && p && (
        <section className="current-stop" ref={currentAction}>
          <small>
            ТОЧКА {step + 1} ИЗ {r.places.length}
          </small>
          <img className="stop-photo" src={placePhotos(p)[0]} alt=""/><h2>{p.name}</h2>{r.places.map(id=><h2 key={id} className="stop-size" aria-hidden="true">{s.places.find(x=>x.id===id)?.name}</h2>)}
          <p>
            {isVisited(visible, p.id)
              ? "Вы уже отметили посещение этого места"
              : "Рассмотрите место поближе и сохраните впечатления"}
          </p>
          <p className="stop-size" aria-hidden="true">Рассмотрите место поближе и сохраните впечатления</p>
          <Action onClick={() => go("/place/" + p.id)}>
            Открыть место
            <Icon name="arrow" />
          </Action>
          <div className="step-controls">
            <button
              disabled={step === 0}
              onClick={() => {
                if (step === 1) focusCurrent.current = true;
                void save({ ...s, steps: { ...s.steps, [r.id]: step - 1 } });
              }}
            >
              Предыдущая
            </button>
            <button
              disabled={step === r.places.length - 1}
              onClick={() => {
                if (step === r.places.length - 2) focusCurrent.current = true;
                void save({ ...s, steps: { ...s.steps, [r.id]: step + 1 } });
              }}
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
          if (!place) return null;
          const content = <>
            <span className={"number " + (isVisited(visible, id) ? "visited" : "")}>{isVisited(visible, id) ? "✓" : i + 1}</span>
            <div><strong>{place.name}</strong><small>{isVisited(visible, id) ? "Посещение засчитано" : "Ещё не посещено"}</small></div>
            <Icon name="arrow" />
          </>;
          return started ? <button key={id} className={"stop " + (i === step ? "current" : "")} aria-current={i === step ? "step" : undefined} onClick={() => void save({ ...s, steps: { ...s.steps, [r.id]: i } })}>{content}</button>
            : <a key={id} className="stop" href={"#/place/" + id}>{content}</a>;
        })}
      </div>
    </>
  );
}
