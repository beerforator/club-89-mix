import {useDrag} from "./drag";
import {Onboarding} from "./onboarding";
import {RegionPin} from "./region-score";
import { AchievementPreview } from "./progress";
import { leaderboard } from "../progress";
import { ThemeButton } from "../theme";
import { useRef, useState } from "react";
import { stats, type State } from "../domain";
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
export function ProfileScreen({ s }: { s: State }) {
  if (!s.profile) return <><div className="profile-heading"><h1>Профиль</h1><div className="profile-heading-actions"><ThemeButton/><a className="icon-button" href="#/register" aria-label="Настройки"><Icon name="settings"/></a></div></div>
    <Action onClick={()=>go("/register")}>Стать участником</Action>
    <Onboarding embedded onClose={()=>go("/register")}/>
  </>;
  const ownRank = leaderboard(s).find((p) => p.self)?.rank;
  const st = stats(s),
    name = [s.profile.firstName, s.profile.lastName].filter(Boolean).join(" ");
  return (
    <div className="member-profile">
      <div className="profile-heading">
        <h1>Профиль</h1>
        <div className="profile-heading-actions">
          <ThemeButton />
          <a className="icon-button" aria-label="Редактировать анкету" href="#/register"><Icon name="settings" /></a>
        </div>
      </div>
      <div className="profile-person">
        <div className="avatar">{s.profile.firstName.slice(0,1)}</div>
        <h2>{name}</h2>
      </div>
      <RegionProgress count={st.regions} />
      <div className="profile-metrics">
        <a className="metric white" href="#/points"><span>Заработано баллов</span><strong>{st.points}</strong></a>
        <a className="metric lavender" href="#/rating"><span>Место в рейтинге</span><strong>№{ownRank ?? "—"}</strong><Icon name="arrow" /></a>
      </div>
      <AchievementPreview s={s} />
      {s.checkins.length ? <>
      <Section title="Мои фотографии" link="/photos" label="Смотреть все" />
      <div className="photo-grid preview">
        {s.checkins.slice(-3).reverse().map((c) => <a key={c.id} href={"#/photos?photo="+c.id}><img src={c.photoPreview || c.photo} alt={s.places.find((p)=>p.id===c.placeId)?.name || "Фото посещения"} /></a>)}
        {Array.from({length:Math.max(0,3-s.checkins.length)},(_,i)=><div className="profile-photo-placeholder" key={i} aria-label="Фото посещения пока нет"><Icon name="camera" /></div>)}
      </div>
      </> : <>
        <Section title="Мои фото" />
        <div className="profile-photos-empty">
          <div><p>У вас пока нет фото</p><small>Откройте место и нажмите «Сделать фото»</small></div>
          <svg width="70" height="58" viewBox="0 0 70 58" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M8 13h10c3 0 4-1 6-4l2-3c1-2 3-3 6-3h10c3 0 5 1 6 3l2 3c2 3 3 4 6 4h6a6 6 0 0 1 6 6v30a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V19a6 6 0 0 1 6-6Z"/><circle cx="36" cy="32" r="12"/><circle cx="36" cy="32" r="9"/><rect x="30" y="7" width="12" height="5" rx="2"/><circle cx="58" cy="43" r="2"/>
          </svg>
        </div>
      </>}
      <section className="profile-banner"><h2>Открывайте новые места</h2><p>Выбирайте, куда отправиться в следующую поездку.</p></section>
      <section className="profile-vk"><span className="profile-vk-mark" aria-hidden="true">VK</span><div className="profile-vk-copy"><h2>Наша группа ВКонтакте</h2><p>Подпишитесь и следите за новостями.</p></div><a className="primary" href="https://vk.ru/tripclub89" target="_blank" rel="noopener noreferrer">Подписаться<Icon name="arrow" /></a></section>
      <Section title="Мои предложения" />
      {s.proposals.length ? (
        s.proposals.map((p) => (
          <div className="proposal-status" key={p.id}>
            <strong>{p.name}</strong>
            <span className={"status-" + p.status}>
              {
                {
                  pending: "На модерации",
                  approved: "Опубликовано",
                  rejected: "Отклонено",
                }[p.status]
              }
            </span>
            {p.reason && <p>{p.reason}</p>}
          </div>
        ))
      ) : (
        <p className="muted">Поделитесь местом, которое стоит увидеть</p>
      )}
      <Action secondary onClick={() => go("/propose")}>
        <Icon name="plus" />
        Предложить место
      </Action>
      <a className="home-about" href="#/info">Узнать о приложении<Icon name="arrow"/></a>
    </div>
  );
}
export function History({ s }: { s: State }) {
  return (
    <>
      <Title
        title="История путешествий"
        sub="Все ваши открытия в одном месте"
      />
      {s.checkins.length ? (
        <div className="history-list">
          {s.checkins
            .slice()
            .reverse()
            .map((c) => {
              const p = s.places.find((p) => p.id === c.placeId);
              return (
                <a href={"#/place/" + c.placeId} key={c.id}>
                  <img src={c.photoPreview || c.photo} alt="" />
                  <div>
                    <small>
                      {new Date(c.date).toLocaleDateString("ru-RU", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </small>
                    <b>{p?.name || "Место из архива"}</b>
                    <span>{p?.city}</span>
                  </div>
                  <strong>+{c.points}</strong>
                </a>
              );
            })}
        </div>
      ) : (
        <Empty
          title="Первое открытие ещё впереди"
          action={<Action onClick={() => go("/places")}>Выбрать место</Action>}
        >
          Подтвердите посещение места, чтобы начать свою историю
        </Empty>
      )}
    </>
  );
}
function PhotoRow({grouped,children}:{grouped:boolean;children:React.ReactNode}){
 const drag=useDrag();return <div className={grouped?"photo-grid horizontal-photos":"photo-grid"} {...(grouped?drag:{})}>{children}</div>;
}
export function Photos({
  s,
  initialPhoto,
}: {
  s: State;
  initialPhoto?: string;
}) {
  const [grouped,group]=useState(false),[photo,showPhoto]=useState(initialPhoto||"");
  const chosen=s.profile && s.checkins.find(c=>c.id===photo),place=chosen&&s.places.find(p=>p.id===chosen.placeId);
  const photos=s.profile?[...s.checkins].reverse():[];
  const placeOf=(id:string)=>s.places.find(p=>p.id===id);
  const regions=grouped?[...new Set(photos.map(c=>placeOf(c.placeId)?.region || "Без региона"))]:[""];
  return (<><Title title="Мои фото"/><div className="photo-tabs">{["Все","По регионам"].map((label,i)=><button key={label} aria-label={label} aria-pressed={grouped===!!i} onClick={()=>group(!!i)}>{label}</button>)}</div>
  {regions.map(r=><section key={r}>{grouped&&<h2 className="photo-heading"><RegionPin/>{r}</h2>}<PhotoRow grouped={grouped}>{photos.filter(c=>!grouped||(placeOf(c.placeId)?.region||"Без региона")===r).map(c=><button key={c.id} onClick={()=>showPhoto(c.id)}><img src={c.photoPreview||c.photo} alt={placeOf(c.placeId)?.name||"Фото посещения"}/></button>)}</PhotoRow></section>)}
      {!s.checkins.length && (
        <Empty
          title="У каждого открытия — свой кадр"
          action={
            <Action onClick={() => go("/places")}>
              Отправиться за впечатлениями
            </Action>
          }
        >
          Добавьте фотографию при подтверждении посещения
        </Empty>
      )}
      {chosen && (
        <Sheet
          title={place?.name || "Фото посещения"}
          onClose={() => showPhoto("")}
        >
          <img
            className="gallery-full photo-viewer-image"
            src={chosen.photo}
            alt={place?.name || "Фото посещения"}
          />
          <h3 className="photo-heading"><RegionPin/>{place?.name || "Фото посещения"}</h3>
          {["Добавить в историю","Поделиться на стене","Скачать фото"].map((l,i)=><button disabled className={i?"secondary":"primary"} key={l}>{l}</button>)}
        </Sheet>
      )}
    </>
  );
}
export function Info(){return <>
      <img className="brand" src="/images/figma/club89-logo.webp" alt="Клуб 89"/><Title title="ЧАВО"/>
      {[
        [
          "Нужна ли регистрация?",
          "Места, города и маршруты доступны сразу. Анкета нужна, когда вы захотите отметить посещение или предложить своё место.",
        ],
        [
          "Как отметить посещение?",
          "Откройте карточку места, добавьте фотографию и разрешите определить геопозицию. Для подтверждения нужно быть не дальше 500 метров от места.",
        ],
        [
          "Как работают маршруты?",
          "Переходите между точками в удобном темпе. Приложение запоминает вашу остановку. Просмотр точки не считается её посещением. Одно и то же посещение учитывается во всех связанных маршрутах без повторного начисления баллов.",
        ],
        [
          "Где искать молодёжные столицы?",
          "Откройте гид на главной. Посещения учитываются в профиле.",
        ],
        [
          "Как начисляются баллы?",
          "За первое подтверждённое посещение места начисляется 25 баллов. История начислений доступна в профиле. Одно посещение учитывается во всех связанных маршрутах без повторного начисления.",
        ],
      ].map(([q, a]) => (
        <details className="faq" key={q}>
          <summary>
            {q}
            <Icon name="arrow" />
          </summary>
          <p>{a}</p>
        </details>
      ))}
      <section className="paper"><h2>Поддержка</h2><p>В чате сообщества можно задать вопрос о приложении.</p><button className="primary" disabled>Чат поддержки</button></section>
    </>;
}
