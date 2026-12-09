import {useDrag} from "./drag";
import { useState } from "react";
import { cities } from "../data";
import { Icon } from "../ui";

let selectedCapital = 0;
export function CapitalCarousel() {
  const [index, setIndex] = useState(() => Math.min(selectedCapital, Math.max(0, cities.length - 1)));
  const [failedImage, setFailedImage] = useState("");
  const [slide, setSlide] = useState<{ from: number; loading: boolean } | null>(null);
  const drag=useDrag(d=>select(index+d));
  if (!cities.length) return <section className="home-capitals"><p>Путеводителей пока нет</p></section>;
  const city = cities[index];
  const select = (value: number) => {
    const target = Math.max(0, Math.min(value, cities.length - 1));
    if (target === index) return;
    const animate = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
    const from = slide?.loading ? slide.from : index;
    setSlide(animate && from !== target && failedImage !== cities[from].image
      ? { from, loading: true } : null);
    setFailedImage("");
    selectedCapital = target;
    setIndex(target);
  };
  return <section className="home-capitals capital-slider" aria-label="Молодёжные столицы России" aria-roledescription="карусель">
    <h2>Молодёжные столицы России</h2>
    <div className="capital-slide-media" {...drag}
      data-direction={slide ? (index > slide.from ? "next" : "previous") : undefined}
      data-loading={slide?.loading || undefined}>
      {slide && <span key={slide.from} className="capital-outgoing" aria-hidden="true"
        style={{ backgroundImage: `url("${cities[slide.from].image}")` }} />}
      <img key={city.image} src={city.image} alt="" draggable={false}
        style={{ visibility: failedImage === city.image ? "hidden" : undefined }}
        onLoad={() => setSlide(current => current && { ...current, loading: false })}
        onAnimationEnd={() => setSlide(null)}
        onError={() => { setFailedImage(city.image); setSlide(null); }} />
      {failedImage === city.image && <span className="capital-image-error">Фото пока недоступно</span>}
      <span className="capital-photo-year">Молодёжная столица {city.year}</span>
      <div className="capital-dots" aria-label="Выбрать город">
        {cities.map((c, i) => <button key={c.name} aria-label={`Показать ${c.name}, ${c.year}`} aria-current={i === index ? "true" : undefined} onClick={() => select(i)}><span /></button>)}
      </div>
    </div>
    <div className="capital-slide-copy" aria-live="polite" aria-atomic="true">
      <h3 key={city.name}>{city.name}</h3><div className="capital-subtitles">{cities.map(c => <p key={c.name} aria-hidden={c.name !== city.name}>{c.subtitle}</p>)}</div>
    </div>
    <a className="primary" href={"#/city/" + encodeURIComponent(city.name)}>Открыть путеводитель<Icon name="arrow" /></a>
  </section>;
}
