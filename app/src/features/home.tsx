import {useDrag} from "./drag";
import { useLayoutEffect, useRef, useState } from "react";
import { CapitalCarousel } from "./capital-carousel";
import { RewardIcon } from "./region-score";
import gameMap from "./game-map.svg";
import { cities } from "../data";
import { stats, type State } from "../domain";
import { emptyFilters, filterRoutes, routeStatus } from "../catalog";
import { Action, Icon, RegionProgress, Sheet } from "../ui";

let readingScroll = 0;
export function Home({ s }: { s: State }) {
  const drag=useDrag();
  const [rules, showRules] = useState(false);
  const readings = useRef<HTMLDivElement>(null);
  const active = filterRoutes(s, emptyFilters).find((r) => Object.hasOwn(s.steps, r.id) && routeStatus(s, r) !== "done");
  useLayoutEffect(() => { if (readings.current) readings.current.scrollLeft = readingScroll; }, []);
  return <div className="home">
    <section className="home-results">
      <div><span>Посещено регионов</span></div>
      <RegionProgress count={s.profile ? stats(s).regions : 0} />
    </section>
    <div className="home-announcements" ref={readings} {...drag} role="region" aria-label="Анонсы" tabIndex={0}
      onScroll={e=>{readingScroll=e.currentTarget.scrollLeft}}
      onKeyDown={e=>{
        const strip=e.currentTarget, card=strip.firstElementChild;
        if(!card || !["ArrowRight","ArrowLeft","Home","End"].includes(e.key)) return;
        e.preventDefault();
        const step=card.getBoundingClientRect().width + parseFloat(getComputedStyle(strip).columnGap);
        strip.scrollLeft=e.key==="Home"?0:e.key==="End"?strip.scrollWidth:strip.scrollLeft+(e.key==="ArrowRight"?step:-step);
      }}>
      {active && <div className="home-announcement mint"><span>Продолжить прогулку<br />{active.name}</span></div>}
      {cities.map((c,i)=><div key={c.name} className={"home-announcement "+["yellow","cyan","peach","lavender"][i%4]}><span>Идеи для прогулки: {c.name}</span></div>)}
    </div>
    <section className="home-explore">
      <h2>Регионы<br />России</h2>
      <img src="/images/figma/kamchatka.webp" alt="" />
      <a className="primary" href="#/regions">Исследовать<Icon name="arrow" /></a>
    </section>
    <CapitalCarousel />
    <section className="home-game">
      <h2>Проверим, как хорошо ты знаешь регионы России?</h2>
      <div className="game-art">
        <span className="task-reward"><RewardIcon />+100 баллов</span>
        <img src={gameMap} alt="" width="168" height="132" />
      </div>
      <Action onClick={() => showRules(true)}>Найди регион<Icon name="arrow" /></Action>
    </section>
    <a className="home-about" href="#/info">Узнать о проекте<Icon name="arrow" /></a>
    {rules && <Sheet title="Как играть" onClose={() => showRules(false)}>
      <ol className="game-rules">
        <li>Выберите на карте указанный регион</li>
        <li>Нажмите «Подтвердить выбор»</li>
        <li>При ошибке попробуйте ещё раз</li>
      </ol>
      <button className="primary" disabled>Играть</button>
    </Sheet>}
  </div>;
}
