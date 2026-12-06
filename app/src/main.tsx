import { RegionCatalog, RegionDetail, Capitals } from "./features/exploration";
import {
  AchievementsScreen,
  RatingScreen,
  PointsScreen,
} from "./features/progress";
import { CityMaterialScreen } from "./features/city-materials";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { addCheckin, emptyProfile, stats, type State } from "./domain";
import { repository } from "./repository";
import { platform } from "./platform";
import { Icon, Title, Action, go } from "./ui";
import {
  Home,
  Catalog,
  City,
  PlaceDetail,
  RouteDetail,
  Saved,
} from "./features/travel";
import { Registration, Checkin, ProposalForm, Admin } from "./features/forms";
import { ProfileScreen, History, Photos, Info } from "./features/profile";
import { Onboarding } from "./features/onboarding";
import "./style.css";
const scrollPositions = new Map<string, number>();
const appScroller = () =>
  document.querySelector<HTMLElement>(".device-preview .app-scroll");
function useHash() {
  const [path, set] = useState(location.hash.slice(1) || "/");
  useEffect(() => {
    let current = location.hash.slice(1) || "/";
    const fn = () => {
      scrollPositions.set(current, appScroller()?.scrollTop ?? window.scrollY);
      const next = location.hash.slice(1) || "/";
      current = next;
      set(next);
    };
    addEventListener("hashchange", fn);
    return () => removeEventListener("hashchange", fn);
  }, []);
  useLayoutEffect(() => {
    const top = scrollPositions.get(path) || 0;
    const scroller = appScroller();
    if (scroller) scroller.scrollTo(0, top);
    else window.scrollTo(0, top);
  }, [path]);
  return path;
}
function App() {
  const [s, set] = useState<State | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [intro, showIntro] = useState(false);
  const path = useHash(),
    base = path.split("?")[0];
  useEffect(() => {
    repository
      .load()
      .then(set)
      .catch((e) => setError(e.message));
    platform.init().catch((e) => setError("VK Bridge: " + e.message));
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  async function save(next: State) {
    try {
      await repository.save(next);
      set(await repository.load());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить");
      throw e;
    }
  }
  const safely = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка операции");
    }
  };
  if (!s)
    return (
      <div className="loading">
        <img src="/images/figma/club89-logo.webp" alt="Клуб 89" />
        <p role={error ? "alert" : "status"}>
          {error || "Готовим путешествие…"}
        </p>
        {error && (
          <Action onClick={() => location.reload()}>Повторить загрузку</Action>
        )}
      </div>
    );
  const favorite = (id: string) =>
    void safely(() =>
      save({
        ...s,
        favorites: s.favorites.includes(id)
          ? s.favorites.filter((x) => x !== id)
          : [...s.favorites, id],
      }),
    );
  const props = { s, save: (n: State) => safely(() => save(n)), favorite };
  let content: React.ReactNode;
  if (base === "/") content = <Home {...props} />;
  else if (base === "/regions") content = <RegionCatalog s={s} />;
  else if (base.startsWith("/region/"))
    content = (
      <RegionDetail key={base} code={base.slice(8)} s={s} favorite={favorite} />
    );
  else if (base === "/capitals") content = <Capitals s={s} />;
  else if (base === "/places" || base === "/routes")
    content = (
      <Catalog
        key={path}
        s={s}
        favorite={favorite}
        kind={base === "/places" ? "places" : "routes"}
      />
    );
  else if (base.startsWith("/city/"))
    content = (
      <City
        key={base}
        name={decodeURIComponent(base.slice(6))}
        s={s}
        favorite={favorite}
      />
    );
  else if (base.startsWith("/place/"))
    content = (
      <PlaceDetail key={base} id={base.slice(7)} s={s} favorite={favorite} />
    );
  else if (base.startsWith("/route/"))
    content = <RouteDetail key={base} id={base.slice(7)} {...props} />;
  else if (base.startsWith("/material/"))
    content = <CityMaterialScreen id={base.slice(10)} s={s} />;
  else if (base === "/saved") content = <Saved {...props} />;
  else if (base === "/profile") content = <ProfileScreen s={s} />;
  else if (base === "/achievements") content = <AchievementsScreen s={s} />;
  else if (base === "/rating") content = <RatingScreen s={s} />;
  else if (base === "/points") content = <PointsScreen s={s} />;
  else if (base === "/history") content = <History s={s} />;
  else if (base === "/photos")
    content = (
      <Photos
        s={s}
        initialPhoto={
          new URLSearchParams(path.split("?")[1]).get("photo") || undefined
        }
      />
    );
  else if (base === "/info") content = <Info onIntro={() => showIntro(true)} />;
  else if (base === "/register")
    content = (
      <Registration
        initial={s.profile || emptyProfile}
        disabled={s.disabledFields}
        onSave={(p) =>
          void safely(async () => {
            await save({ ...s, profile: p });
            setNotice("Анкета сохранена");
            const next = new URLSearchParams(path.split("?")[1]).get("next");
            go(next?.startsWith("/") ? next : "/profile");
          })
        }
      />
    );
  else if (base.startsWith("/checkin/")) {
    const p = s.places.find((p) => p.id === base.slice(9));
    content = p ? (
      <Checkin
        key={p.id}
        place={p}
        done={s.checkins.some((c) => c.placeId === p.id)}
        onSubmit={(photo, coords) =>
          safely(async () => {
            await save(addCheckin(s, p.id, photo, coords));
            setNotice("Посещение засчитано · +25 тестовых баллов");
            go("/profile");
          })
        }
      />
    ) : (
      <Title title="Место не найдено" />
    );
  } else if (base === "/propose")
    content = s.profile ? (
      <ProposalForm
        onSave={(v) =>
          void safely(async () => {
            await save({
              ...s,
              proposals: [
                ...s.proposals,
                {
                  ...v,
                  id: crypto.randomUUID(),
                  status: "pending",
                  reason: "",
                },
              ],
            });
            setNotice("Предложение отправлено в локальную очередь");
            go("/profile");
          })
        }
      />
    ) : (
      <>
        <Title
          title="Поделитесь своим открытием"
          sub="Помогите другим найти особенное место"
        />
        <img
          className="info-photo"
          src="/images/figma/lake.webp"
          alt="Горное озеро"
        />
        <p>
          Для отправки предложения нужна анкета участника. После её заполнения
          вы вернётесь к предложению места.
        </p>
        <Action onClick={() => go("/register?next=/propose")}>
          Заполнить анкету
        </Action>
      </>
    );
  else if (base === "/admin") content = <Admin state={s} save={props.save} />;
  else
    content = (
      <>
        <Title title="Страница не найдена" />
        <Action onClick={() => go("/")}>На главную</Action>
      </>
    );
  const section = base.startsWith("/route")
    ? "/routes"
    : base.startsWith("/region") ||
        base === "/capitals" ||
        base.startsWith("/place") ||
        base.startsWith("/city") ||
        base.startsWith("/material")
      ? "/regions"
      : base === "/"
        ? "/"
        : "/profile";
  return (
    <div
      className={
        "app-frame" + (platform.kind === "local" ? " device-preview" : "")
      }
    >
      <div className="app-scroll">
        <div className="demo-strip">Локальный макет · тестовые данные</div>
        <header className="app-header">
          {base === "/" ? (
            <a href="#/" aria-label="Клуб 89 — главная">
              <img
                className="brand"
                src="/images/figma/club89-logo.webp"
                alt="Клуб 89"
              />
            </a>
          ) : (
            <button
              className="back"
              onClick={() => {
                if (history.length > 1) history.back();
                else go("/");
              }}
            >
              <Icon name="back" />
              Назад
            </button>
          )}
          <a
            className="header-favorite icon-button"
            href="#/saved"
            aria-label="Сохранённое"
          >
            <Icon name="heart" />
            {s.favorites.length > 0 && (
              <span className="counter">{s.favorites.length}</span>
            )}
          </a>
        </header>
        <main id="main-content" className="content">
          {content}
        </main>
        <footer>
          Клуб 89 · {stats(s).points} тестовых баллов
          <br />
          <a href="#/info">О приложении и локальной версии</a>
        </footer>
      </div>
      <nav className="bottom-nav" aria-label="Основная навигация">
        {[
          ["/", "home", "Главная"],
          ["/regions", "places", "Регионы"],
          ["/routes", "routes", "Маршруты"],
          ["/profile", "profile", "Профиль"],
        ].map(([url, icon, label]) => (
          <a
            key={url}
            href={"#" + url}
            aria-current={section === url ? "page" : undefined}
            className={section === url ? "active" : ""}
          >
            <Icon name={icon as "home"} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="toast error-toast" role="alert">
          <span>{error}</span>
          <button
            className="icon-button"
            aria-label="Закрыть ошибку"
            onClick={() => setError("")}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      {(!s.onboarded || intro) && (
        <Onboarding
          onClose={() =>
            void safely(async () => {
              if (!s.onboarded) await save({ ...s, onboarded: true });
              showIntro(false);
            })
          }
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
