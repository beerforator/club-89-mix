import clubLogo from "../club89-logo.webp?inline";
import {useDrag} from "./drag";
import {Onboarding} from "./onboarding";
import {RegionPin, RewardIcon} from "./region-score";
import { registrationReward } from "../progress";
import { ThemePicker } from "../theme";
import { useRef, useState } from "react";
import type { State } from "../domain";
import {
  Action,
  Avatar,
  Empty,
  Icon,
  Section,
  Sheet,
  Title,
  go,
} from "../ui";
export function ProfileScreen({ s, foreign = false, demo = false }: { s: State; foreign?: boolean; demo?: boolean }) {
  const heading = <div className="profile-heading"><h1>Профиль</h1><ThemePicker /></div>;
  const form = (
    <a className="profile-form-link" href="#/register">
      <Icon name="form" />Моя анкета<Icon name="arrow" />
    </a>
  );
  if (!s.profile) return <>{heading}{foreign && form}<Onboarding embedded onClose={() => go("/register")} /></>;
  const name = [s.profile.firstName, s.profile.lastName].filter(Boolean).join(" ");
  return (
    <div className="member-profile">
      {heading}
      <div className="profile-person">
        <Avatar className="avatar" person={demo ? "self" : undefined} />
        <h2>{name}</h2>
      </div>
      {form}
      {s.proposals.length > 0 && <Section title="Мои места" />}
      {s.proposals.map((p) => (
        <div className="proposal-status" key={p.id}>
          <strong>{p.name}</strong>
          <span className={"status-" + p.status}>
            {{ pending: "На модерации", approved: "Опубликовано", rejected: "Отклонено" }[p.status]}
          </span>
          {p.reason && <p>{p.reason}</p>}
        </div>
      ))}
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
      <section className="profile-vk"><span className="profile-vk-mark" aria-hidden="true">VK</span><div className="profile-vk-copy"><h2>Наша группа ВКонтакте</h2><p>Подпишитесь и следите за новостями</p></div><a className="primary" href="https://vk.ru/tripclub89" target="_blank" rel="noopener noreferrer">Подписаться<Icon name="arrow" /></a></section>
      <a className="home-about" href="#/info">Узнать о приложении<Icon name="arrow"/></a>
    </div>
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
  const [grouped,group]=useState(false);
  return <>
    <Title title="Мои фото"/>
    <div className="photo-tabs">{["Все","По регионам"].map((label,i)=><button key={label} aria-label={label} aria-pressed={grouped===!!i} onClick={()=>group(!!i)}>{label}</button>)}</div>
    <PhotoCollection s={s} grouped={grouped} initialPhoto={initialPhoto} />
  </>;
}
export function PhotoCollection({ s, grouped = false, initialPhoto }: {
  s: State;
  grouped?: boolean;
  initialPhoto?: string;
}) {
  const [photo,showPhoto]=useState(initialPhoto||"");
  const chosen=s.profile && s.checkins.find(c=>c.id===photo),place=chosen&&s.places.find(p=>p.id===chosen.placeId);
  const photos=s.profile?[...s.checkins].reverse():[];
  const placeOf=(id:string)=>s.places.find(p=>p.id===id);
  const regions=grouped?[...new Set(photos.map(c=>placeOf(c.placeId)?.region || "Без региона"))]:[""];
  return (<>
  {regions.map(r=><section key={r}>{grouped&&<h2 className="photo-heading"><RegionPin/>{r}</h2>}<PhotoRow grouped={grouped}>{photos.filter(c=>!grouped||(placeOf(c.placeId)?.region||"Без региона")===r).map(c=><button key={c.id} onClick={()=>showPhoto(c.id)}><img src={c.photoPreview||c.photo} alt={placeOf(c.placeId)?.name||"Фото посещения"}/></button>)}</PhotoRow></section>)}
      {!photos.length && (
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
export function Info({ registered }: { registered: boolean }) {
  return <>
      <img className="brand" src={clubLogo} alt="Клуб 89"/><Title title="Частые вопросы"/>
      <section className="faq-invitation">
        {!registered && <p>Начните исследовать города, открывать новые места и знакомиться с маршрутами уже сейчас!</p>}
        <p>{registered
          ? "Выполняйте задания и поднимайтесь в рейтинге"
          : `Получите первые ${registrationReward} баллов за регистрацию, выполняйте задания и поднимайтесь в рейтинге`}</p>
        <p><strong>Войдите в топ-100 участников, чтобы получить шанс выиграть путешествие по России</strong></p>
        {registered ? (
          <Action onClick={() => go("/tasks")}>Заработать баллы</Action>
        ) : (
          <Action onClick={() => go("/register")}>
            Заполнить анкету
            <span className="registration-bonus"><RewardIcon />+{registrationReward}</span>
          </Action>
        )}
      </section>
      {[
        [
          "Нужна ли регистрация?",
          "Смотреть места, города и маршруты можно без регистрации, а для отметки посещения или предложения места нужна анкета",
        ],
        [
          "Как отметить посещение?",
          "В карточке места добавьте фотографию и разрешите определить геопозицию, находясь в пределах 500 метров от точки",
        ],
        [
          "Как работают маршруты?",
          "В фильтрах раздела «Регионы» выберите «Маршруты» и начните прогулку\nПриложение запомнит вашу остановку, а для зачёта посещения понадобится фото",
        ],
        [
          "Где искать молодёжные столицы?",
          "Откройте путеводитель на главной или выберите «Молодёжные столицы России» в фильтрах раздела «Регионы»",
        ],
        [
          "Как начисляются баллы?",
          `За регистрацию начисляем ${registrationReward} баллов\nПервое подтверждённое посещение приносит 25 баллов и засчитывается сразу во всех связанных маршрутах\nИстория начислений доступна в профиле`,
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
      <section className="paper"><h2>Поддержка</h2><p>В чате сообщества можно задать вопрос о приложении</p><button className="primary" disabled>Чат поддержки</button></section>
    </>;
}
