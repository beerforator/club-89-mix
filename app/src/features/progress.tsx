import { useState } from "react";
import type { State } from "../domain";
import {
  achievements,
  leaderboard,
  pointEntries,
  totalPoints,
  type RankedParticipant,
} from "../progress";
import { Action, Empty, Icon, Section, Sheet, Title, go, plural } from "../ui";

type Achievement = ReturnType<typeof achievements>[number];
const regionWord = (n: number) => plural(n, ["регион", "региона", "регионов"]);
function dateLabel(date: string | null) {
  return date && Number.isFinite(Date.parse(date))
    ? new Date(date).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Europe/Moscow",
      })
    : "Дата не сохранилась";
}
function Badge({ a, large = false }: { a: Achievement; large?: boolean }) {
  return (
    <span
      className={`achievement-art ${large ? "large" : ""} ${a.earned ? "earned" : "locked"}`}
    >
      <img src={a.image} alt="" width="111" height="111" />
      {a.earned && (
        <span className="achievement-check" aria-label="Получено">
          ✓
        </span>
      )}
    </span>
  );
}
function AchievementGrid({
  items,
  onSelect,
}: {
  items: Achievement[];
  onSelect: (a: Achievement) => void;
}) {
  return (
    <div className="achievement-grid">
      {items.map((a) => (
        <button
          className="achievement-cell"
          key={a.id}
          onClick={() => onSelect(a)}
          aria-label={`${a.name}. ${a.earned ? "Получено" : `${a.current} из ${a.target} регионов`}`}
        >
          <Badge a={a} />
          <span className="achievement-name">{a.name}</span>
          <span className="achievement-count">
            {a.earned ? "Получено" : `${a.current} / ${a.target}`}
          </span>
          {!a.earned && (
            <progress
              value={a.current}
              max={a.target}
              aria-label={`Прогресс: ${a.name}`}
            />
          )}
        </button>
      ))}
    </div>
  );
}
function AchievementDetails({
  a,
  onClose,
}: {
  a: Achievement;
  onClose: () => void;
}) {
  return (
    <Sheet title={a.name} onClose={onClose}>
      <div className="achievement-detail">
        <Badge a={a} large />
        <p>
          Подтвердите посещение мест в {a.target}{" "}
          {a.target === 1 ? "регионе" : "разных регионах"}.
        </p>
        {a.earned ? (
          <p className="achievement-earned">
            Получено · {dateLabel(a.earnedAt)}
          </p>
        ) : (
          <>
            <progress
              value={a.current}
              max={a.target}
              aria-label="Прогресс достижения"
            />
            <b>
              {a.current} из {a.target}
            </b>
            <p className="muted">
              Осталось открыть {a.target - a.current}{" "}
              {regionWord(a.target - a.current)}
            </p>
          </>
        )}
        <small className="muted">
          В макете регион открывается после первого чекина. Дополнительные баллы
          за награду не начисляются.
        </small>
      </div>
      {!a.earned && (
        <Action
          onClick={() => {
            onClose();
            go("/places");
          }}
        >
          Выбрать место
        </Action>
      )}
    </Sheet>
  );
}
export function AchievementPreview({ s }: { s: State }) {
  const [selected, select] = useState<Achievement | null>(null);
  const all = achievements(s);
  return (
    <>
      <Section title="Мои достижения" link="/achievements" />
      <AchievementGrid items={all.slice(0, 3)} onSelect={select} />
      {selected && (
        <AchievementDetails a={selected} onClose={() => select(null)} />
      )}
    </>
  );
}
export function AchievementsScreen({ s }: { s: State }) {
  const [tab, setTab] = useState("all"),
    [selected, select] = useState<Achievement | null>(null);
  const all = achievements(s),
    earned = all.filter((a) => a.earned);
  const items =
    tab === "earned"
      ? earned
      : tab === "available"
        ? all.filter((a) => !a.earned)
        : all;
  return (
    <>
      <Title
        title="Мои достижения"
        sub={`Получено ${earned.length} из ${all.length}`}
      />
      <div className="segmented achievement-tabs" aria-label="Достижения">
        {[
          ["all", "Все"],
          ["earned", "Получено"],
          ["available", "Доступно"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "selected" : ""}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {items.length ? (
        <AchievementGrid items={items} onSelect={select} />
      ) : (
        <Empty
          title={
            tab === "earned" ? "Первый шаг впереди" : "Все награды получены"
          }
          action={
            tab === "earned" ? (
              <Action onClick={() => go("/places")}>Выбрать место</Action>
            ) : undefined
          }
        >
          {tab === "earned"
            ? "Посетите место и подтвердите его фотографией — здесь появится первая награда"
            : "Вы открыли все региональные достижения"}
        </Empty>
      )}
      <p className="muted progress-note">
        Условия региональных наград — демонстрационные. Награды за задания
        добавим вместе с самими заданиями.
      </p>
      {selected && (
        <AchievementDetails a={selected} onClose={() => select(null)} />
      )}
    </>
  );
}
function Participant({ p }: { p: RankedParticipant }) {
  return (
    <div
      className={`rating-row ${p.self ? "self" : ""}`}
      aria-label={`${p.name}${p.self ? ", это вы" : ""}. Место ${p.rank}, ${p.points} баллов`}
    >
      <span className="rating-avatar" aria-hidden="true">
        {p.name
          .split(" ")
          .map((n) => n[0])
          .slice(0, 2)
          .join("")}
      </span>
      <div className="rating-person">
        <b>
          {p.name}
          {p.self && <span className="self-label">Вы</span>}
        </b>
        <span>
          {p.regions} {regionWord(p.regions)} · {p.points}{" "}
          {plural(p.points, ["балл", "балла", "баллов"])}
        </span>
      </div>
      <span className={`rating-rank rank-${p.rank}`}>{p.rank}</span>
    </div>
  );
}
export function RatingScreen({ s }: { s: State }) {
  const [query, setQuery] = useState("");
  const all = leaderboard(s),
    self = all.find((p) => p.self);
  const filtered = all.filter((p) =>
    p.name
      .toLocaleLowerCase("ru")
      .includes(query.trim().toLocaleLowerCase("ru")),
  );
  return (
    <>
      <Title title="Рейтинг" sub="По заработанным баллам" />
      <p className="muted progress-note">
        Участники вымышленные. Ваши баллы — из истории этого макета.
      </p>
      <label className="search">
        <Icon name="search" />
        <input
          type="search"
          aria-label="Найти участника"
          placeholder="Найти участника"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {self ? (
        <section className="rating-own" aria-label="Ваше место">
          <h2>Ваше место</h2>
          <Participant p={self} />
        </section>
      ) : (
        <div className="guest-card">
          <p>Заполните анкету, чтобы участвовать в рейтинге.</p>
          <Action onClick={() => go("/register?next=/rating")}>
            Стать участником
          </Action>
        </div>
      )}
      <Section title="Общий рейтинг" />
      {filtered.length ? (
        <div className="rating-list">
          {filtered.map((p) => (
            <Participant key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <Empty
          title="Участник не найден"
          action={
            <Action secondary onClick={() => setQuery("")}>
              Сбросить поиск
            </Action>
          }
        >
          Попробуйте другое имя
        </Empty>
      )}
      <details className="rating-rules">
        <summary>Как считается рейтинг</summary>
        <p>
          Баллы за всё время, без сезонного сброса. При равной сумме участники
          делят место: 1, 2, 2, 4. Поиск не меняет позиции. Это тестовые правила
          до согласования с заказчиком.
        </p>
      </details>
    </>
  );
}
export function PointsScreen({ s }: { s: State }) {
  const entries = pointEntries(s).slice().reverse();
  return (
    <>
      <Title title="История баллов" sub="Каждое начисление и его основание" />
      <div className="points-total">
        <span>Всего заработано</span>
        <strong>{totalPoints(s)}</strong>
        <small>тестовых баллов</small>
      </div>
      {entries.length ? (
        <div className="points-list">
          {entries.map((entry) => (
            <a key={entry.id} href={`#/place/${entry.placeId}`}>
              <div>
                <b>{entry.label}</b>
                <span>Подтверждённое посещение</span>
                <small>{dateLabel(entry.date)}</small>
              </div>
              <strong>
                {entry.amount > 0 ? "+" : ""}
                {entry.amount}
              </strong>
            </a>
          ))}
        </div>
      ) : (
        <Empty
          title="Пока нет начислений"
          action={<Action onClick={() => go("/places")}>Выбрать место</Action>}
        >
          Подтвердите первое посещение, чтобы получить баллы
        </Empty>
      )}
      <p className="muted progress-note">
        В локальном макете — 25 баллов за новое посещение. Прежние начисления
        сохранены без пересчёта.
      </p>
    </>
  );
}
