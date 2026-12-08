import type { DemoMode } from "../local-demo";
export function Trainer({mode,select,intro}:{mode:DemoMode;select:(v:DemoMode)=>void;intro:()=>void}){
  return <section className="trainer" aria-label="Настройки демо"><h2>Настройки демо</h2><button onClick={intro}>Посмотреть знакомство</button>{([["guest","Гость"],["blank","Участник без прогресса"],["filled","Участник с прогрессом"],["foreign","Иностранный гражданин"]] as const).map(([id,label])=><button key={id} aria-label={label} aria-pressed={mode===id} onClick={()=>select(id)}>{label}</button>)}</section>;
}
export function CameraDemo(){
  return <section className="camera-demo" aria-label="Имитация камеры"><div className="camera-guide" aria-hidden="true"><i/><i/><i/><i/></div>
    <div className="camera-controls">
      <button disabled aria-label="Галерея"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="5" width="24" height="22" rx="4"/><circle cx="21" cy="12" r="2"/><path d="m5 24 8-10 7 8 4-4 4 5"/></svg></button>
      <button className="camera-shutter" disabled aria-label="Затвор"/>
      <button disabled aria-label="Сменить камеру"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 14a10 10 0 0 1 17-6l3 3m-1-7 1 7-7-1M26 18a10 10 0 0 1-17 6l-3-3m1 7-1-7 7 1"/></svg></button>
    </div></section>
}
