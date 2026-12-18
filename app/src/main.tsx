import clubLogo from "./club89-logo.webp?inline";
import { retryImage, warmImages } from "./images";
import { previousInvitation, reviewHash, splitInvitation } from "./review/invitation";
import { visitReward } from "./region-score";
import {Trainer,CameraDemo} from "./features/trainer";
import { RegionCatalog, RegionDetail } from "./features/exploration";
import {
  AchievementsScreen,
  RatingScreen,
  PointsScreen,
  RewardScreen,
  TasksScreen,
} from "./features/progress";
import { saveProfile, unlockedByVisit, type Achievement } from "./progress";
import { CityMaterialScreen } from "./features/city-materials";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { addCheckin, emptyProfile, type State } from "./domain";
import { repository } from "./repository";
import { platform } from "./platform";
import { LocalDemo, allowLocalDemo } from "./local-demo";
import { ThemeProvider } from "./theme";
import { Home } from "./features/home";
import { Feed } from "./features/feed";
import { Icon, Title, Action, Sheet, go } from "./ui";
import {
  City,
  PlaceDetail,
  RouteDetail,
} from "./features/travel";
import { Registration, Checkin, ProposalForm } from "./features/forms";
import { ProfileScreen, Photos, Info } from "./features/profile";
import { Onboarding } from "./features/onboarding";
import "./style.css";
const Review = React.lazy(() => import("./review/Review").catch(() => ({
  default: () => <div className="toast" role="alert">Не удалось открыть комментарии. Обновите страницу</div>
})));
const scrollPositions = new Map<string, number>();
const focusPositions = new Map<string, string>();
const focusKey = (element: Element) => element.hasAttribute("data-focus-id")
  ? "id|" + element.getAttribute("data-focus-id")
  : [element.tagName, element.getAttribute("href"), element.getAttribute("aria-label"), element.textContent].join("|");
function resolvePath(path: string) {
  if (/^\/material\/city-reading-[0-4]\/?$/.test(path.split("?")[0])) {
    return "/";
  }
  const [base, query] = path.split("?");
  if (base === "/routes" || base === "/places") {
    const params = new URLSearchParams(query);
    params.set("kind", base.slice(1));
    return "/regions?" + params;
  }
  if (path.split("?")[0] === "/saved") {
    return "/regions";
  }
  return path;
}
function readRoute(previous?: string) {
  const raw = location.hash.slice(1) || "/";
  const split = splitInvitation(raw);
  const path = resolvePath(split.path);
  const reviewToken = platform.kind === "local" &&
    (import.meta.env.DEV || location.hostname === "club-89-mix.onrender.com")
    ? split.token ?? previous ?? previousInvitation() : undefined;
  const hash = reviewToken ? reviewHash(path, reviewToken) : "#" + path;
  if (hash !== "#" + raw) history.replaceState(history.state, "", hash);
  return { path, reviewToken };
}
const appScroller = () =>
  document.querySelector<HTMLElement>(".device-preview .app-scroll");
function useHash() {
  const [route, set] = useState(() => readRoute());
  const {path} = route;
  useEffect(() => {
    let current = route;
    const fn = () => {
      scrollPositions.set(current.path, appScroller()?.scrollTop ?? window.scrollY);
      if (document.activeElement) focusPositions.set(current.path, focusKey(document.activeElement));
      const next = readRoute(current.reviewToken);
      if (next.path === "/regions?reset=1" && !history.state?.k89Catalog) {
        scrollPositions.delete(next.path);
        focusPositions.delete(next.path);
      }
      current = next;
      set(next);
    };
    addEventListener("hashchange", fn);
    return () => removeEventListener("hashchange", fn);
  }, []);
  useLayoutEffect(() => {
    const key = focusPositions.get(path);
    const target = key && Array.from(document.querySelectorAll<HTMLElement>("a, button, input, select, textarea, summary")).find((element) => focusKey(element) === key);
    if (target) target.focus({ preventScroll: true });
    const top = scrollPositions.get(path) || 0;
    const scroller = appScroller();
    if (scroller) scroller.scrollTo(0, top);
    else window.scrollTo(0, top);
  }, [path]);
  return route;
}
function App() {
  const [demo] = useState(() => allowLocalDemo(import.meta.env.DEV, platform.kind, location.hostname)
    && new URLSearchParams(location.search).get("demo") !== "off" ? new LocalDemo() : null);
  const [s, set] = useState<State | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [reward, setReward] = useState<{ path: string; achievement?: Achievement } | null>(null),
    [proposalPrompt, setProposalPrompt] = useState(false),
    [intro, showIntro] = useState(false);
  const { path, reviewToken } = useHash(),
    base = path.split("?")[0];
  useEffect(() => {
    if (s) return warmImages(!!demo, !s.onboarded || intro);
  }, [demo, s?.onboarded, intro]);
  useEffect(() => {
    repository
      .load()
      .then((loaded) => { if (!demo?.active) {
        const next=demo ? demo.start(loaded,location.search):loaded;
        set(next);
      } })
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
      if (demo) {
        if(!demo.active && s) demo.select(s.profile?"participant":"guest",s);
        set(demo.write(next));
        setError("");
        return;
      }
      await repository.save(next);
      const loaded = await repository.load();
      set(loaded);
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
        <img src={clubLogo} alt="Клуб 89" />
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
  const saveVisit = async (next: State, destination: string) => {
    await save(next);
    const achievement = unlockedByVisit(s, next);
    if (achievement) {
      setNotice("");
      setReward({ path: destination, achievement });
    } else {
      setNotice(next.checkins.length === s.checkins.length
        ? "Фото обновлено" : `Посещение засчитано · +${visitReward} баллов`);
    }
    go(destination);
  };
  const role=demo?.mode ?? (s.profile?(s.checkins.length?"filled":"blank"):"guest");
  const trainer=demo && <Trainer mode={role} intro={()=>showIntro(true)} select={mode=>{set(demo.select(mode,s));if(mode==="foreign")go("/profile");showIntro(false);setError("");setNotice("");scrollPositions.clear();focusPositions.clear()}}/>;
  let content: React.ReactNode;
  if (base === "/") content = <Home {...props} />;
  else if (base === "/regions") content = <RegionCatalog key={path} path={path} s={s} favorite={favorite} />;
  else if (base.startsWith("/region/"))
    content = (
      <RegionDetail key={base} code={base.slice(8)} s={s} favorite={favorite} />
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
  else if (base === "/profile") content = <ProfileScreen s={s} foreign={role === "foreign"} demo={!!demo?.active} />;
  else if (base === "/feed") content = <Feed s={s} />;
  else if (base === "/tasks") content = <TasksScreen s={s} />;
  else if (base === "/achievements") content = <AchievementsScreen s={s} />;
  else if (base === "/rating") content = <RatingScreen s={s} demo={!!demo?.active} />;
  else if (base === "/points") content = <PointsScreen s={s} />;
  else if (base === "/photos")
    content = (
      <Photos
        s={s}
        initialPhoto={
          new URLSearchParams(path.split("?")[1]).get("photo") || undefined
        }
      />
    );
  else if (base === "/info") content = <Info registered={!!s.profile} />;
  else if (base === "/register")
    content = (
      <>{trainer}<Registration key={role} demo={!!demo}
        initial={s.profile || (role === "foreign" ? { ...emptyProfile, citizen: false } : emptyProfile)}
        disabled={s.disabledFields}
        onSave={(p) =>
          void safely(async () => {
            const { state, registered } = saveProfile(s, p);
            await save(state);
            const next = new URLSearchParams(path.split("?")[1]).get("next");
            const destination = next?.startsWith("/") ? next : "/profile";
            if (registered) setReward({ path: destination });
            else setNotice("Анкета сохранена");
            go(destination);
          })
        }
      />
      </>
    );
  else if (base.startsWith("/checkin/")) {
    const p = s.places.find((p) => p.id === base.slice(9));
    content = !p || !p.published ? <Title title="Место недоступно"/> : !s.profile ? <Action onClick={()=>go("/register?next="+encodeURIComponent(base))}>Заполнить анкету</Action> : demo ? <CameraDemo key={p.id} place={p} visited={s.checkins.some(c=>c.placeId===p.id)} onConfirm={async photo=>{
      const previous = s.checkins.find(c=>c.placeId===p.id);
      const checkins = previous
        ? s.checkins.map(c=>c===previous ? {...c,photo,photoPreview:photo} : c)
        : [...s.checkins,{id:crypto.randomUUID(),placeId:p.id,date:new Date().toISOString(),photo,points:visitReward}];
      await saveVisit({ ...s, checkins }, "/place/" + p.id);
    }}/> : (
      <Checkin
        key={p.id}
        place={p}
        done={s.checkins.some((c) => c.placeId === p.id)}
        onSubmit={(photo, coords) =>
          safely(() => saveVisit(addCheckin(s, p.id, photo, coords), "/profile"))
        }
      />
    );
  } else if (base === "/propose")
    content = s.profile ? (
      <ProposalForm demo={!!demo}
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
            setNotice("Предложение отправлено на рассмотрение");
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
          Заполните анкету, чтобы вернуться к предложению места
        </p>
        <Action onClick={() => go("/register?next=/propose")}>
          Заполнить анкету
        </Action>
      </>
    );
  else
    content = (
      <>
        <Title title="Страница не найдена" />
        <Action onClick={() => go("/")}>На главную</Action>
      </>
    );
  const section = base === "/" || base === "/feed" ? base :
    ["/tasks", "/achievements", "/points", "/rating"].includes(base) ? "/tasks" :
    ["/route/", "/region", "/place/", "/city/", "/material/"].some(prefix => base.startsWith(prefix))
      ? "/regions" : "/profile";
  const onboarding=!s.onboarded||intro;
  const showingReward = reward?.path === path;
  const showProposal = !onboarding && !showingReward && base !== "/register" && !(base === "/profile" && !s.profile);
  const finishIntro = async () => {
    if (!s.onboarded) await save({ ...s, onboarded: true });
    showIntro(false);
  };
  const propose = () => {
    if (!s.profile?.citizen) {
      setProposalPrompt(true);
      return;
    }
    if (base === "/propose") {
      document.querySelector<HTMLInputElement>("#main-content form input")?.focus();
    } else go("/propose");
  };
  const proposalButton = (
    <button type="button" className="header-proposal" aria-label="Предложить место"
      aria-haspopup={s.profile?.citizen ? undefined : "dialog"} onClick={propose}>
      <Icon name="plus" />
    </button>
  );
  return (
    <div
      data-screen={onboarding?"/onboarding":base}
      className={
        "app-frame" + (platform.kind === "local" ? " device-preview" : "")
      }
    >
      <div className="theme-surface">
      <div className="app-scroll">
        <header className="app-header">
          {onboarding || base === "/" ? (
            <a href="#/" aria-label="Клуб 89 — главная">
              <img
                className="brand"
                src={onboarding ? "/images/onboarding/logo.webp" : clubLogo}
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
          {reviewToken && <span className="review-slot" style={{marginLeft:"auto"}} />}
          {showProposal && proposalButton}
        </header>
        <main id="main-content" className="content">
          {onboarding ? <Onboarding onClose={() => void safely(finishIntro)}/> : content}
        </main>
      </div>
      {!onboarding && base !== "/register" && !(demo && base.startsWith("/checkin/")) && <nav className="bottom-nav" aria-label="Основная навигация">
        {([
          ["/", "home", "Главная"],
          ["/regions", "places", "Регионы"],
          ["/feed", "feed", "Лента"],
          ["/tasks", "tasks", "Задания"],
          ["/profile", "profile", "Профиль"],
        ] as const).map(([url, icon, label]) => (
          <a
            key={url}
            href={"#" + url}
            aria-current={section === url ? "page" : undefined}
            className={section === url ? "active" : ""}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </a>
        ))}
      </nav>}
      {showingReward && <RewardScreen achievement={reward.achievement} onClose={() => setReward(null)} />}
      {reviewToken && <React.Suspense fallback={null}>
        <Review token={reviewToken} page={onboarding?"/onboarding":base} role={role}/>
      </React.Suspense>}
      {proposalPrompt && (
        <Sheet title="Предложить место" onClose={() => setProposalPrompt(false)}>
          <p>Чтобы предложить место, заполните анкету участника</p>
          <Action onClick={() => {
            setProposalPrompt(false);
            go("/register?next=/propose");
          }}>Заполнить анкету</Action>
        </Sheet>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="toast error-toast" role="alert">
          <span>{error.replace(/\.$/, "")}</span>
          <button
            className="icon-button"
            aria-label="Закрыть ошибку"
            onClick={() => setError("")}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      </div>
    </div>
  );
}
document.addEventListener("error", retryImage, true);
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider><App /></ThemeProvider>
  </React.StrictMode>,
);
