import { AchievementPreview } from "./progress";
import { leaderboard } from "../progress";
import { useState } from "react";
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
  const ownRank = leaderboard(s).find((p) => p.self)?.rank;
  const st = stats(s),
    name = s.profile
      ? [s.profile.firstName, s.profile.lastName].filter(Boolean).join(" ")
      : "Ваши открытия впереди";
  return (
    <>
      <div className="profile-heading">
        <h1>Профиль</h1>
        <a
          className="icon-button"
          aria-label="Редактировать анкету"
          href="#/register"
        >
          <Icon name="settings" />
        </a>
      </div>
      <div className="profile-person">
        <div className="avatar">
          {s.profile ? (
            s.profile.firstName.slice(0, 1)
          ) : (
            <Icon name="profile" />
          )}
        </div>
        <div>
          <h2>{name}</h2>
          <p>
            {s.profile ? "Участник Клуба 89" : "Добро пожаловать в Клуб 89"}
          </p>
        </div>
      </div>
      {!s.profile && (
        <div className="guest-card">
          <p>
            Планируйте путешествия без регистрации. Для подтверждения посещений
            заполните анкету.
          </p>
          <Action onClick={() => go("/register")}>Стать участником</Action>
        </div>
      )}
      <RegionProgress count={st.regions} />
      <div className="profile-metrics">
        <a className="metric white" href="#/points">
          <span>
            Заработано
            <br />
            баллов
          </span>
          <strong>{st.points}</strong>
          <Icon name="arrow" />
        </a>
        <a className="metric lavender" href="#/rating">
          <span>
            Место в
            <br />
            рейтинге
          </span>
          <strong>{ownRank ?? "—"}</strong>
          <Icon name="arrow" />
        </a>
      </div>
      <div className="profile-route-total">
        <Icon name="places" />
        <span>Посещено мест</span>
        <strong>{st.places}</strong>
      </div>
      <div className="profile-route-total">
        <Icon name="routes" />
        <span>Пройдено маршрутов</span>
        <strong>{st.routes}</strong>
      </div>
      <AchievementPreview s={s} />
      <Section title="Мои фотографии" link="/photos" />
      <div className="photo-grid preview">
        {s.checkins
          .slice(-3)
          .reverse()
          .map((c) => (
            <a key={c.id} href={"#/photos?photo=" + c.id}>
              <img
                src={c.photoPreview || c.photo}
                alt={
                  s.places.find((p) => p.id === c.placeId)?.name ||
                  "Фото посещения"
                }
              />
            </a>
          ))}
        {!s.checkins.length && (
          <div className="photo-empty">
            <Icon name="camera" />
            <p>
              Здесь появятся фотографии
              <br />
              из ваших путешествий
            </p>
          </div>
        )}
      </div>
      <div className="menu-list">
        {[
          ["/saved", "heart", "Сохранённое", "Ваши планы"],
          [
            "/history",
            "places",
            "История путешествий",
            `${st.places} ${plural(st.places, ["место", "места", "мест"])} · ${st.regions} ${plural(st.regions, ["регион", "региона", "регионов"])}`,
          ],
          [
            "/register",
            "profile",
            "Анкета участника",
            s.profile ? "Редактировать данные" : "Заполнить анкету",
          ],
          ["/info", "settings", "О приложении", "Ответы на вопросы"],
        ].map(([url, icon, label, sub]) => (
          <a key={url} href={"#" + url}>
            <Icon name={icon as "heart"} />
            <div>
              <b>{label}</b>
              <span>{sub}</span>
            </div>
            <Icon name="arrow" />
          </a>
        ))}
      </div>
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
    </>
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
export function Photos({
  s,
  initialPhoto,
}: {
  s: State;
  initialPhoto?: string;
}) {
  const [region, setRegion] = useState(""),
    [photo, showPhoto] = useState(initialPhoto || "");
  const chosen = s.checkins.find((c) => c.id === photo),
    place = chosen && s.places.find((p) => p.id === chosen.placeId),
    regions = [
      ...new Set(
        s.checkins
          .map((c) => s.places.find((p) => p.id === c.placeId)?.region)
          .filter((r): r is string => !!r),
      ),
    ];
  return (
    <>
      <Title title="Мои фото" />
      <label className="photo-region">
        Регион
        <select value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">Все регионы</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <div className="photo-grid">
        {s.checkins
          .filter(
            (c) =>
              !region ||
              s.places.find((p) => p.id === c.placeId)?.region === region,
          )
          .slice()
          .reverse()
          .map((c) => (
            <button key={c.id} onClick={() => showPhoto(c.id)}>
              <img
                src={c.photoPreview || c.photo}
                alt={
                  s.places.find((p) => p.id === c.placeId)?.name ||
                  "Фото посещения"
                }
              />
            </button>
          ))}
      </div>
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
            className="gallery-full"
            src={chosen.photo}
            alt={place?.name || "Фото посещения"}
          />
          <p className="muted">
            {place?.city} · {new Date(chosen.date).toLocaleDateString("ru-RU")}
          </p>
          <a
            className="primary"
            download={`club89-${chosen.id}.${chosen.photoType === "image/webp" || chosen.photo.startsWith("data:image/webp") ? "webp" : chosen.photoType === "image/png" || chosen.photo.startsWith("data:image/png") ? "png" : "jpg"}`}
            href={chosen.photo}
          >
            Скачать фотографию
          </a>
          <a
            className="secondary"
            href={"#/place/" + chosen.placeId}
            onClick={() => showPhoto("")}
          >
            Открыть место
          </a>
        </Sheet>
      )}
    </>
  );
}
export function Info({ onIntro }: { onIntro: () => void }) {
  return (
    <>
      <Title title="О Клубе 89" sub="Всё начинается с любопытства" />
      <img
        className="info-photo"
        src="/images/figma/camp.webp"
        alt="Путешественники у горного озера"
      />
      <p className="lead">
        Путешествуйте по России, открывайте места и собирайте свою историю.
      </p>
      <Section title="Частые вопросы" />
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
          "На главной — подборки городов. Их места и маршруты также доступны в общих каталогах и сохраняются в общий профиль.",
        ],
        [
          "Это уже рабочее приложение?",
          "Сейчас это локальный макет: авторизация имитируется, данные остаются в браузере. Баллы тестовые: 25 за первое посещение. Регион пока открывается по первому посещению; окончательные правила согласуются. VK, сервер, настоящая модерация и импорт ещё не подключены.",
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
      <Action secondary onClick={onIntro}>
        Посмотреть знакомство с приложением
      </Action>
      <a className="service-link" href="#/admin">
        Локальная админка для проверки сценариев
        <Icon name="arrow" />
      </a>
    </>
  );
}
