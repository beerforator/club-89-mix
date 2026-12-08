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
function Badge({ a, large = false, preview = false }: { a: Achievement; large?: boolean; preview?: boolean }) {
  const image = preview ? `/images/achievements/profile/shield-${a.target}.svg` : a.image;
  return (
    <span
      className={`achievement-art ${large ? "large" : ""} ${a.earned ? "earned" : "locked"}`}
    >
      <img src={image} alt="" width="111" height="111" />
      {!a.earned && a.current>0 && <img className="achievement-color" style={{clipPath:`inset(${100-100*a.current/a.target}% 0 0)`}} src={image} alt=""/>}
      {a.earned && (
        <span className="achievement-check" aria-label="Получено">
          {preview ? <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="m3 10 4.5 4.5L17 5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg> : "✓"}
        </span>
      )}
    </span>
  );
}
function AchievementGrid({
  items,
  onSelect,
  preview = false,
}: {
  preview?: boolean;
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
          <Badge a={a} preview={preview} />
          <span className="achievement-name">{a.name}</span>
          {!preview && <span className="achievement-count">
            {a.earned ? "Получено" : `Ещё ${a.target-a.current} ${regionWord(a.target-a.current)}`}
          </span>}
          {!preview && !a.earned && (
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
      <Section title="Мои достижения" link="/achievements" label="Смотреть все" />
      <AchievementGrid preview items={all.slice(0, 3)} onSelect={select} />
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
    </>
  );
}
export function PointsScreen({ s }: { s: State }) {
  const entries = pointEntries(s).slice().reverse();
  return (
    <>
      <Title title="История баллов" />
      <div className="points-total">
        <span>Всего заработано</span>
        <strong>{totalPoints(s)}</strong>
        <small>баллов</small>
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
    </>
  );
}
