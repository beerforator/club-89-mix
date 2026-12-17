import { type RegionScore, pointsLabel } from "../region-score";
import { Icon } from "../ui";

export function RegionPin() {
  return <svg className="region-pin" width="18" height="22" viewBox="0 0 20 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M10 22S2.5 15 2.5 9a7.5 7.5 0 1 1 15 0c0 6-7.5 13-7.5 13Z" /><circle cx="10" cy="9" r="2.6" />
  </svg>;
}
export function RewardIcon() {
  return <svg className="reward-star" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M10.2 2.6c.4-1.3 2.2-1.3 2.6 0l1.4 4.6a5.4 5.4 0 0 0 3.6 3.6l3.5 1.1a1.3 1.3 0 0 1 0 2.5l-3.5 1.1a5.3 5.3 0 0 0-3.6 3.5l-1.4 3.2a1.4 1.4 0 0 1-2.6 0L9 19a5.5 5.5 0 0 0-3.6-3.5l-3.5-1.1a1.3 1.3 0 0 1 0-2.5l3.5-1.1A5.5 5.5 0 0 0 9 7.2Z"/>
    <path d="m19 0 1.3 3.2L23.5 4.5l-3.2 1.3L19 9l-1.3-3.2-3.2-1.3 3.2-1.3Z"/>
  </svg>;
}
export function StatusBadge({icon, label}: {icon: "check" | "points" | "clock" | "none"; label: string}) {
  return <span className="reward-badge">
    {icon === "check" && <svg className="reward-check" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="m2.2 8 3.9 3.9 7.7-7.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>}
    {icon === "points" && <RewardIcon />}
    {icon === "clock" && <Icon name="clock" />}
    <span className="reward-label">{label}</span>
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
