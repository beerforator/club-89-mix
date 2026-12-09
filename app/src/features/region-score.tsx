import { type RegionScore, pointsLabel } from "../region-score";

export function RegionPin() {
  return <svg className="region-pin" width="18" height="22" viewBox="0 0 20 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M10 22S2.5 15 2.5 9a7.5 7.5 0 1 1 15 0c0 6-7.5 13-7.5 13Z" /><circle cx="10" cy="9" r="2.6" />
  </svg>;
}
export function RewardBadge({done, label}: {done:boolean; label?:string}) {
  return <span className="reward-badge">
    <svg className={done ? "reward-check" : "reward-star"} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      {done ? <path d="m2.2 8 3.9 3.9 7.7-7.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /> : <>
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.2"/>
        <path fill="currentColor" d="m8 3.5 1.4 2.9 3.2.5-2.3 2.2.5 3.2L8 10.8l-2.8 1.5.5-3.2-2.3-2.2 3.2-.5Z"/>
      </>}
    </svg>
    <span className="reward-label">{label ?? "Выполнено"}</span>
  </span>;
}
export function RegionMeter({score}: {score:RegionScore}) {
  const {earned,maximum,available} = score;
  const fraction = maximum > 0 ? Math.min(1,Math.max(0,earned/maximum)) : 0;
  return <section className="region-meter" aria-label="Баллы региона">
    <p>Ваше количество баллов</p>
    <div className="score-track" data-full={fraction === 1 || undefined} role={maximum > 0 ? "meter" : undefined} aria-label={maximum > 0 ? "Ваше количество баллов" : undefined} {...(maximum > 0 && {"aria-valuemin":0, "aria-valuemax":maximum, "aria-valuenow":earned, "aria-valuetext":pointsLabel(earned)+" из "+maximum})}>
      {fraction > 0 && <div className="score-fill" style={{width:fraction*100+"%"}} />}
      <div className="score-track-inner"><span className="region-knob" style={{left:fraction*100+"%"}}>{earned}</span></div>
      {maximum > 0 && fraction < 1 && <span className="region-maximum">{maximum}</span>}
    </div>
    {!available && <small>Нет доступных мест</small>}
  </section>;
}
