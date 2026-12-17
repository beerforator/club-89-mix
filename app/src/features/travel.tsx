import { useDrag } from "./drag";
import { routeCollection } from "../exploration";
import { useLayoutEffect, useRef, useState } from "react";
import { cities } from "../data";
import { guideContent } from "../guides";
import { placePhotos, isThematicPlace } from "../place-photos";
import { RegionPin, StatusBadge } from "./region-score";
import { visitReward } from "../region-score";
import { PhotoGallery } from "./photo-gallery";
import { type State, type Place, type Route } from "../domain";
import { isVisited, routeStatus } from "../catalog";
import { Action, Empty, Icon, Photo, Section, Sheet, Title, go } from "../ui";
export type TravelProps = {
  s: State;
  save: (s: State) => Promise<void>;
  favorite: (id: string) => void;
};
const description = (text: string) =>
  text
    .trim()
    .replace(/\.$/, "")
    .replace(/\. (?=[А-ЯЁ])/g, "\n");
const cityPhoto = (name: string) =>
  cities.find((c) => c.name === name)?.image || "/images/figma/arkhangelskoye.webp";
export function PlaceCard({
  p,
  s,
  regionVisited,
  inCity = false,
}: {
  regionVisited?: boolean;
  inCity?: boolean;
  p: Place;
  s: State;
  favorite: (id: string) => void;
}) {
  const done = !!s.profile && isVisited(s, p.id);
  return (
    <article className={"place-card" + (regionVisited !== undefined ? " region-place-card" : "")}>
      <a className="place-card-link" href={"#/place/" + p.id} data-focus-id={"place-card-" + p.id}>
        <Photo
          image={placePhotos(p)[0] || ""}
          name={isThematicPlace(p) ? `Иллюстративная обложка · ${p.city}` : ""}
        />
        {(!inCity || done) && (
          <StatusBadge icon={done ? "check" : "points"} label={done ? "Уже были" : String(visitReward)} />
        )}
        <div className="card-body">
          {regionVisited === undefined && !inCity && (
            <small>{[...new Set([p.city, p.region])].join(" · ")}</small>
          )}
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
  inCity = false,
}: {
  r: Route;
  s: State;
  favorite: (id: string) => void;
  compact?: boolean;
  inCity?: boolean;
}) {
  const visible = s.profile ? s : { ...s, checkins: [] };
  const count = r.places.filter((id) => isVisited(visible, id)).length;
  const cityInTitle = r.name.toLocaleLowerCase("ru").includes(r.city.toLocaleLowerCase("ru"));
  const progress = r.places.length ? count / r.places.length : 0;
  return (
    <article className={"route-card" + (compact ? " compact" : inCity ? " city-walk" : "")}>
      <a href={"#/route/" + r.id} className="route-card-link" data-focus-id={"walk-card-" + r.id}>
        {!inCity && (
          <div className="route-cover">
            <Photo image={s.places.find((p) => p.id === r.places[0])?.image || cityPhoto(r.city)} name="" />
          </div>
        )}
        <div className="route-body">
          {!inCity && !compact && <small className="content-origin">{routeCollection(s, r)}</small>}
          <small className="walk-meta">
            {inCity && <Icon name="clock" />}
            {!inCity && !cityInTitle && r.city + " · "}
            {r.duration}
          </small>
          <h3>{r.name}</h3>
          <div className="route-count">
            <span>
              {r.places.length === 1 ? "Посещено " : ""}
              {count} из {r.places.length}
              {r.places.length === 1 ? "" : " мест"}
            </span>
            <Icon name="arrow" />
          </div>
          <div
            className="thin-progress"
            role="progressbar"
            aria-label="Посещено мест"
            aria-valuenow={count}
            aria-valuemax={r.places.length}
          >
            <i style={{ width: progress * 100 + "%" }} />
          </div>
        </div>
      </a>
    </article>
  );
}
export function City({ name, s, favorite }: { name: string; s: State; favorite: (id: string) => void }) {
  const c = cities.find((c) => c.name === name);
  if (!c) return <Empty title="Город не найден" />;
  const { places, routes } = guideContent(s, c.name);
  return (
    <>
      <PhotoGallery images={[c.image]} name={c.name} />
      <div className="page-title region-title">
        <RegionPin />
        <h1>{c.name}</h1>
      </div>
      <p className="lead">{c.subtitle}</p>
      <Section title="Маршруты" link="/regions?kind=routes" label="Все" />
      {!routes.length && <Empty title="Маршруты ещё готовятся" />}
      <div className="route-list">
        {routes.map((r) => (
          <RouteCard inCity key={r.id} r={r} s={s} favorite={favorite} />
        ))}
      </div>
      <Section
        title="Что посмотреть"
        link={"/regions?kind=places&youth=1&guideCity=" + encodeURIComponent(c.name)}
      />
      {!places.length && <Empty title="Места ещё готовятся" />}
      <div className="place-grid">
        {places.map((p) => (
          <PlaceCard inCity key={p.id} p={p} s={s} favorite={favorite} />
        ))}
      </div>
      <div className="section-title activity-heading">
        <h2>Чем заняться</h2>
        <span className="activity-all">
          Все активности
          <Icon name="arrow" />
        </span>
      </div>
      <div className="paper activity-demo">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 3v4m10-4v4M3 10h18" />
        </svg>
        <div>
          <b>Встреча путешественников</b>
          <small>Мероприятие · Турпространство «Точка»</small>
        </div>
        <Icon name="arrow" />
      </div>
    </>
  );
}
export function PlaceDetail({
  id,
  s,
}: {
  id: string;
  s: State;
  favorite: (id: string) => void;
}) {
  const p = s.places.find((p) => p.id === id);
  const [registration, setRegistration] = useState(false);
  const continueToForm = useRef(false);
  if (!p) return <Empty title="Место не найдено" />;
  const done = !!s.profile && isVisited(s, id);
  return (
    <>
      <PhotoGallery
        images={placePhotos(p)}
        name={isThematicPlace(p) ? "Иллюстративная обложка · " + p.city : p.name}
      />
      {p.published && (
        <div className="place-status">
          {done ? (
            <StatusBadge icon="check" label="Уже были" />
          ) : (
            <>
              <span className="visit-badge">Ещё не были</span>
              <StatusBadge icon="points" label={String(visitReward)} />
            </>
          )}
        </div>
      )}
      <Title title={p.name} />
      <p>{description(p.description)}</p>
      {!p.published && <p>Место снято с публикации, история посещения сохранена</p>}
      <div className="detail-actions stacked">
        {!done && (
          <Action
            disabled={!p.published}
            onClick={() => (s.profile ? go("/checkin/" + id) : setRegistration(true))}
          >
            Сделать фото
          </Action>
        )}
        {Number.isFinite(p.lat) && Number.isFinite(p.lon) && (
          <a
            className="secondary"
            href={`https://yandex.ru/maps/?pt=${p.lon},${p.lat}&z=16&l=map`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <RegionPin />
            Как добраться?
          </a>
        )}
      </div>
      {registration && (
        <Sheet
          title="Сохраните своё посещение"
          onClose={() => {
            setRegistration(false);
            if (continueToForm.current) go("/register?next=" + encodeURIComponent("/checkin/" + id));
          }}
        >
          {(close) => (
            <>
              <p>
                После регистрации вы сможете делать фото в местах, которые посетили, и получать за это баллы
              </p>
              <Action
                onClick={() => {
                  continueToForm.current = true;
                  close();
                }}
              >
                Стать участником
              </Action>
            </>
          )}
        </Sheet>
      )}
      {p.audioUrl && (
        <a className="text-link" href={p.audioUrl} target="_blank" rel="noreferrer">
          Открыть аудиогид
        </a>
      )}
    </>
  );
}
export function RouteDetail({ id, s, save, favorite }: TravelProps & { id: string }) {
  const currentAction = useRef<HTMLElement>(null);
  const focusCurrent = useRef(false);
  const r = s.routes.find((r) => r.id === id);
  const step = r ? Math.max(0, Math.min(s.steps[r.id] || 0, r.places.length - 1)) : 0;
  function selectStop(index: number) {
    if (!r || index < 0 || index >= r.places.length || index === step) return;
    // A disabled end arrow cannot keep keyboard focus.
    if (index === 0 || index === r.places.length - 1) {
      const arrow = currentAction.current?.querySelector(".stop-arrow:focus-visible");
      if (arrow)
        currentAction.current
          ?.querySelector<HTMLButtonElement>(index ? ".prev" : ".next")
          ?.focus({ preventScroll: true });
    }
    void save({ ...s, steps: { ...s.steps, [r.id]: index } });
  }
  const dragStop = useDrag((direction) => selectStop(step + direction));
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
  const stops = r.places.map((id) => s.places.find((place) => place.id === id));
  const p = stops[step],
    count = r.places.filter((id) => isVisited(visible, id)).length,
    done = routeStatus(visible, r) === "done";
  const hints = r.places.map((id) => isVisited(visible, id)
    ? "Вы уже отметили посещение этого места"
    : "Рассмотрите место поближе и сохраните впечатления");
  return (
    <>
      <PhotoGallery
        images={[
          ...new Set(
            stops.flatMap((place) => place ? placePhotos(place) : []),
          ),
        ]}
        name={r.city}
      >
        <StatusBadge
          icon={done ? "check" : started ? "clock" : "none"}
          label={done ? "Маршрут пройден" : started ? "В процессе" : "Не начат"}
        />
      </PhotoGallery>
      <Title title={r.name} sub={r.name.includes(r.city) ? undefined : r.city} />
      <p>{description(r.description)}</p>
      <div className="route-progress">
        <strong>
          Посещено {count} из {r.places.length}
          {r.places.length === 1 ? "" : " мест"}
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
          onClick={() => {
            focusCurrent.current = true;
            void save({ ...s, steps: { ...s.steps, [r.id]: 0 } });
          }}
        >
          Начать маршрут
          <Icon name="arrow" />
        </Action>
      )}
      {started && p && (
        <section className="current-stop" ref={currentAction}>
          <div className="stop-slider" {...dragStop}>
            <div className="stop-slides" style={{ transform: `translateX(-${step * 100}%)` }}>
              {stops.map((place, i) => (
                <div key={r.places[i]} aria-hidden={i !== step}>
                  {place && <img src={placePhotos(place)[0]} alt={place.name} />}
                </div>
              ))}
            </div>
            {r.places.length > 1 && (
              <>
                <button
                  className="stop-arrow prev"
                  aria-label="Предыдущая точка"
                  disabled={step === 0}
                  onClick={() => selectStop(step - 1)}
                >
                  <Icon name="arrow" />
                </button>
                <button
                  className="stop-arrow next"
                  aria-label="Следующая точка"
                  disabled={step === r.places.length - 1}
                  onClick={() => selectStop(step + 1)}
                >
                  <Icon name="arrow" />
                </button>
                <div className="gallery-dots">
                  {r.places.map((id, i) => (
                    <button
                      key={id}
                      aria-current={step === i || undefined}
                      disabled={step === i}
                      aria-label={`Точка ${i + 1}`}
                      onClick={() => selectStop(i)}
                    >
                      <i />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <small>
            ТОЧКА {step + 1} ИЗ {r.places.length}
          </small>
          <h2 className="stop-lines" aria-live="polite">
            {stops.map((place, i) => place && (
              <span key={place.id} aria-hidden={i !== step}>{place.name}</span>
            ))}
          </h2>
          <div className="stop-lines">
            {[...new Set(hints)].map((text) =>
              text === hints[step]
                ? <p key={text}>{text}</p>
                : <p key={text} aria-hidden="true" className="stop-size">{text}</p>
            )}
          </div>
          <Action onClick={() => go("/place/" + p.id)}>
            Открыть место
            <Icon name="arrow" />
          </Action>
        </section>
      )}
      <Section title="Точки маршрута" />
      <div className="route-stops">
        {stops.map((place, i) => {
          if (!place) return null;
          const { id } = place;
          const visited = isVisited(visible, id);
          const current = started && i === step;
          const content = (
            <>
              <span className="number">{i + 1}</span>
              <div>
                <strong>{place.name}</strong>
                <small>{visited && <span aria-hidden="true">✓ </span>}{visited ? "Уже были" : "Ещё не были"}</small>
              </div>
            </>
          );
          return started ? (
            <button
              key={id}
              className={current ? "stop current" : "stop"}
              aria-current={current ? "step" : undefined}
              disabled={current}
              onClick={() => selectStop(i)}
            >
              {content}
            </button>
          ) : (
            <a key={id} className="stop" href={"#/place/" + id}>
              {content}
            </a>
          );
        })}
      </div>
    </>
  );
}
