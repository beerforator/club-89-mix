import { useState, type ReactNode } from "react";
import { stats, type State } from "../domain";
import { visitReward } from "../region-score";
import {
  achievements,
  leaderboard,
  defaultRating,
  type RatingFilters,
  pointEntries,
  registrationReward,
  totalPoints,
  type RankedParticipant,
} from "../progress";
import { Action, Empty, Icon, RegionProgress, Section, Sheet, Title, go, plural } from "../ui";

import { SortButton } from "./sort-button";
import { RewardIcon } from "./region-score";

type Achievement = ReturnType<typeof achievements>[number];
const regionWord = (n: number) => plural(n, ["регион", "региона", "регионов"]);
function dateLabel(date: string | null) {
  return date && Number.isFinite(Date.parse(date))
    ? new Date(date)
        .toLocaleDateString("ru-RU", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Europe/Moscow",
        })
        .replace(/\sг\.$/, "")
    : "Дата не сохранилась";
}
function Badge({
  a,
  large = false,
  preview = false,
}: {
  a: Achievement;
  large?: boolean;
  preview?: boolean;
}) {
  const image = `/images/achievements/profile/shield-${a.target}.svg`;
  return (
    <span className={`achievement-art ${large ? "large" : ""} ${a.earned ? "earned" : "locked"}`}>
      <img src={image} alt="" width="111" height="111" />
      {!a.earned && a.current > 0 && (
        <img
          className="achievement-color"
          style={{ clipPath: `inset(${100 - (100 * a.current) / a.target}% 0 0)` }}
          src={image}
          alt=""
        />
      )}
      {a.earned && (
        <span className="achievement-check" aria-label="Получено">
          {preview ? (
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path
                d="m3 10 4.5 4.5L17 5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            "✓"
          )}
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
          {!preview && (
            <span className="achievement-count">
              {a.earned ? "Получено" : `Ещё ${a.target - a.current} ${regionWord(a.target - a.current)}`}
            </span>
          )}
          {!preview && !a.earned && (
            <progress value={a.current} max={a.target} aria-label={`Прогресс: ${a.name}`} />
          )}
        </button>
      ))}
    </div>
  );
}
function AchievementDetails({ a, onClose }: { a: Achievement; onClose: () => void }) {
  return (
    <Sheet title={a.name} onClose={onClose}>
      <div className="achievement-detail">
        <Badge a={a} large />
        <p>
          Подтвердите посещение мест в {a.target} {a.target === 1 ? "регионе" : "разных регионах"}
        </p>
        {a.earned ? (
          <p className="achievement-earned">Получено · {dateLabel(a.earnedAt)}</p>
        ) : (
          <>
            <progress value={a.current} max={a.target} aria-label="Прогресс достижения" />
            <b>
              {a.current} из {a.target}
            </b>
            <p className="muted">
              Осталось открыть {a.target - a.current} {regionWord(a.target - a.current)}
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
export function RegistrationReward({ onClose, proposalButton }: { onClose: () => void; proposalButton: ReactNode }) {
  function open(path: string) {
    onClose();
    go(path);
  }
  return (
    <Sheet fullScreen title="Добро пожаловать в Клуб 89!" onClose={onClose}>
      {proposalButton}
      <div className="achievement-detail welcome-reward">
        <span className="achievement-art earned" aria-hidden="true">
          <svg viewBox="0 0 104 111" fill="none">
            <defs>
              <clipPath id="welcome-shield">
                <path d="M11 0h82q11 0 11 11v48a52 52 0 1 1-104 0V11Q0 0 11 0Z" />
              </clipPath>
            </defs>
            <g clipPath="url(#welcome-shield)">
              <path fill="#323078" d="M0 0h104v111H0z" />
              <circle fill="#ffce98" cx="74" cy="64" r="14" />
              <path fill="#ad9bff" d="M0 68 26 46 51 71 61 62 82 80 104 54v57H0Z" />
              <path fill="#7360e7" d="m0 57 28 25 17-16 20 16 27-16 12 10v35H0Z" />
              <path fill="#95e6df" d="M0 72q16 13 53 18t45 21H0Z" />
              <path fill="#413799" d="M20 111q12-13 36-15t48-16v31Z" />
            </g>
          </svg>
          <b>+{registrationReward}</b>
          <span className="achievement-check">✓</span>
        </span>
        <p>Ты уже на шаг ближе к большому путешествию! За регистрацию мы начислили тебе первые {registrationReward} баллов</p>
        <p>Открывай новые места и маршруты, выполняй задания, поднимайся в рейтинге и войди в топ-100, чтобы получить шанс выиграть путешествие по России</p>
      </div>
      <div className="welcome-actions">
        <Action onClick={() => open("/regions")}>Открыть Россию по-новому</Action>
        <Action secondary onClick={() => open("/tasks")}>Заработать баллы</Action>
      </div>
    </Sheet>
  );
}
export function TasksScreen({ s }: { s: State }) {
  const progress = s.profile && stats(s);
  const rank = s.profile && leaderboard(s).find((p) => p.self)?.rank;
  return (
    <div className="tasks">
      <Title title="Задания" />
      {progress ? (
        <>
          <RegionProgress count={progress.regions} />
          <div className="task-metrics">
            <a className="metric white" href="#/points">
              <span>Заработано баллов</span>
              <strong>{progress.points}</strong>
              <Icon name="arrow" />
            </a>
            <a className="metric lavender" href="#/rating">
              <span>Место в рейтинге</span>
              <strong>№{rank ?? "—"}</strong>
              <Icon name="arrow" />
            </a>
          </div>
        </>
      ) : (
        <section className="guest-card">
          <p>Заполните анкету, чтобы получить первые {registrationReward} баллов и сохранять прогресс</p>
          <Action onClick={() => go("/register?next=/tasks")}>Заполнить анкету</Action>
        </section>
      )}
      <a className="visit-task" href="#/regions?kind=places">
        <span className="task-reward"><RewardIcon />+{visitReward} баллов</span>
        <h2>Посетить новое место</h2>
        <p>Выберите место и подтвердите посещение фотографией</p>
        <span className="task-link">Выбрать место<Icon name="arrow" /></span>
      </a>
      {s.profile ? <AchievementPreview s={s} /> : (
        <a className="home-about" href="#/rating">Рейтинг<Icon name="arrow" /></a>
      )}
    </div>
  );
}
function AchievementPreview({ s }: { s: State }) {
  const [selected, select] = useState<Achievement | null>(null);
  const all = achievements(s);
  return (
    <>
      <Section title="Мои достижения" link="/achievements" label="Смотреть все" />
      <AchievementGrid preview items={all.slice(0, 3)} onSelect={select} />
      {selected && <AchievementDetails a={selected} onClose={() => select(null)} />}
    </>
  );
}
export function AchievementsScreen({ s }: { s: State }) {
  const [tab, setTab] = useState("all"),
    [selected, select] = useState<Achievement | null>(null);
  const all = achievements(s),
    earned = all.filter((a) => a.earned);
  const items = tab === "earned" ? earned : tab === "available" ? all.filter((a) => !a.earned) : all;
  return (
    <>
      <Title title="Мои достижения" sub={`Получено ${earned.length} из ${all.length}`} />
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
          title={tab === "earned" ? "Первый шаг впереди" : "Все награды получены"}
          action={tab === "earned" ? <Action onClick={() => go("/places")}>Выбрать место</Action> : undefined}
        >
          {tab === "earned"
            ? "Посетите место и подтвердите его фотографией — здесь появится первая награда"
            : "Вы открыли все региональные достижения"}
        </Empty>
      )}
      {selected && <AchievementDetails a={selected} onClose={() => select(null)} />}
    </>
  );
}
const sortLabels = { points: "По баллам", challenges: "По числу вызовов", regions: "По числу регионов" };
const initialList = { query: "", sort: defaultRating.sort };

function Participant({ p, sort }: { p: RankedParticipant; sort: RatingFilters["sort"] }) {
  const regions = `${p.regions} ${regionWord(p.regions)}`;
  const points = `${p.points} ${plural(p.points, ["балл", "балла", "баллов"])}`;
  const challenges = `${p.challenges} ${plural(p.challenges, ["вызов", "вызова", "вызовов"])}`;
  const summary = sort === "points" ? [points, regions] : [sort === "regions" ? regions : challenges, points];
  return (
    <div
      className={`rating-row ${p.self ? "self" : ""}`}
      aria-label={`${p.name}${p.self ? ", это вы" : ""}, место ${p.rank}, ${summary.join(", ")}`}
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
        <span>{summary.join(" · ")}</span>
      </div>
      <span className={`rating-rank rank-${p.rank}`}>{p.rank}</span>
    </div>
  );
}
export function RatingScreen({ s }: { s: State }) {
  const [scope, setScope] = useState<RatingFilters["scope"]>(defaultRating.scope);
  const [lists, setLists] = useState({ all: initialList, friends: initialList });
  const { query, sort } = lists[scope];
  const update = (patch: Partial<typeof initialList>) =>
    setLists((current) => ({ ...current, [scope]: { ...current[scope], ...patch } }));
  const all = leaderboard(s, { scope, sort }),
    self = all.find((p) => p.self);
  const filtered = all.filter((p) =>
    p.name.toLocaleLowerCase("ru").includes(query.trim().toLocaleLowerCase("ru")),
  );
  return (
    <>
      <Title title="Рейтинг" />
      <div className="photo-tabs rating-tabs" role="group" aria-label="Участники">
        <button aria-pressed={scope === "all"} onClick={() => setScope("all")}>Общий рейтинг</button>
        <button aria-pressed={scope === "friends"} onClick={() => setScope("friends")}>Среди друзей</button>
      </div>
      <div className="search-row">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Найти участника"
            placeholder="Найти участника"
            value={query}
            onChange={(e) => update({ query: e.target.value })}
          />
        </label>
      </div>
      {!self && (
        <div className="guest-card">
          <p>
            {scope === "friends"
              ? "Заполните анкету, чтобы увидеть рейтинг среди друзей"
              : "Заполните анкету, чтобы участвовать в рейтинге"}
          </p>
          <Action onClick={() => go("/register?next=/rating")}>Стать участником</Action>
        </div>
      )}
      {(self || scope === "all") && (
        <>
          <div className="section-title rating-heading">
            <h2>{sortLabels[sort]}</h2>
            <SortButton options={sortLabels} value={sort} onSelect={(sort) => update({ sort })} />
          </div>
          {filtered.length ? (
            <div className="rating-list">
              {filtered.map((p) => (
                <Participant key={p.id} p={p} sort={sort} />
              ))}
            </div>
          ) : (
            <Empty
              title="Участник не найден"
              action={
                <Action secondary onClick={() => update({ query: "" })}>
                  Сбросить поиск
                </Action>
              }
            >
              Попробуйте другое имя
            </Empty>
          )}
        </>
      )}
    </>
  );
}
export function PointsScreen({ s }: { s: State }) {
  const entries = pointEntries(s).slice().reverse();
  const total = totalPoints(s);
  return (
    <>
      <Title title="История баллов" />
      <div className="points-total">
        <span>Всего заработано</span>
        <div>
          <strong>{total}</strong> {plural(total, ["балл", "балла", "баллов"])}
        </div>
        <RewardIcon />
      </div>
      {entries.length ? (
        <div className="points-list">
          {entries.map((entry) => {
            const content = <>
              <div>
                <b>{entry.label}</b>
                {entry.kind === "checkin" && <span>Подтверждённое посещение</span>}
                <small>{dateLabel(entry.date)}</small>
              </div>
              <strong>
                {entry.amount > 0 ? "+" : ""}
                {entry.amount}
              </strong>
            </>;
            return entry.kind === "checkin"
              ? <a key={entry.id} href={`#/place/${entry.placeId}`}>{content}</a>
              : <div key={entry.id}>{content}</div>;
          })}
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
