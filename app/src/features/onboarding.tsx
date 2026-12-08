import {useState} from "react";
import {useDrag} from "./drag";
const steps=[
 ["Открывай новые захватывающие регионы и получай баллы за посещение достопримечательностей!","Выбирай места и сохраняй фотографии из своих путешествий."],
 ["Собирай баллы, посещая новые места!","Для получения баллов посещай достопримечательности и сохраняй фотографии в приложении."],
 ["Проходи интересные тематические маршруты","Знакомься с местами и событиями в регионах с новой стороны и планируй свою следующую поездку."],
 ["Путешествуй по России с ТурКлубом 89","Сохраняй фотографии и достижения. Открывай новые места и собирай свою историю путешествий."],
];
export function Onboarding({onClose,embedded=false}:{onClose:()=>void;embedded?:boolean}){
 const [i,set]=useState(0);
 const drag=useDrag(d=>set(n=>Math.max(0,Math.min(3,n+d))));
 return <section className={"intro-sequence"+(embedded?" embedded":"")} aria-label="Знакомство с Клубом 89" aria-roledescription="карусель">
 <div className="intro-panel" {...drag}><div className="intro-art-frame"><img className="intro-illustration" src={`/images/onboarding/step-${i+1}.webp`} alt="" draggable={false}/>{i===2&&<span className="intro-route-label">Маршрут начат ✓</span>}</div>{embedded ? <div aria-live="polite"><h2>{steps[i][0]}</h2><p>{steps[i][1]}</p></div> :
 <div className="intro-copy" aria-live="polite">{steps.map(([title,text],j)=><div key={title} aria-hidden={j!==i}><h2>{title}</h2><p>{text}</p></div>)}</div>}</div>
 <button className="primary" onClick={()=>i<3?set(i+1):onClose()}>{i<3?"Далее":"В путь!"}</button>
 <div className="intro-dots">{steps.map((_,j)=><button key={j} aria-label={"Экран "+(j+1)} aria-current={j===i?"step":undefined} onClick={()=>set(j)}><i/></button>)}</div></section>
}
