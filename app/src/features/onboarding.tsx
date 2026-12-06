import { useState } from "react";
import { Action, Sheet } from "../ui";
const slides = [
  [
    "Добро пожаловать в Клуб 89",
    "Открывайте Россию через места, маршруты и личные впечатления.",
    "northern-lights",
  ],
  [
    "Новые регионы — новые истории",
    "Посещайте интересные места и наблюдайте за своим прогрессом.",
    "kamchatka",
  ],
  [
    "Город раскрывается на прогулке",
    "Выбирайте маршрут и переходите от точки к точке в удобном темпе.",
    "moscow",
  ],
  [
    "Пять городов для вдохновения",
    "Откройте подборки молодёжных столиц на главной и в общих каталогах.",
    "autumn-house",
  ],
  [
    "У каждого открытия — свой кадр",
    "Подтвердите посещение фотографией и геопозицией.",
    "traveler",
  ],
  [
    "Собирайте свою историю",
    "Сохраняйте планы, возвращайтесь к маршрутам и делитесь находками.",
    "lake",
  ],
  [
    "Начните с любопытства",
    "Исследуйте приложение без анкеты. Заполнить её можно перед первым участием.",
    "camp",
  ],
];
export function Onboarding({ onClose }: { onClose: () => void }) {
  const [step, set] = useState(0);
  return (
    <Sheet title="Знакомство с Клубом 89" onClose={onClose}>
      <div className="onboarding">
        <button className="skip" onClick={onClose}>
          Пропустить знакомство
        </button>
        <div className="intro-art">
          <img src={"/images/figma/" + slides[step][2] + ".webp"} alt="" />
          <img
            className="intro-logo"
            src="/images/figma/club89-logo.webp"
            alt="Клуб 89"
          />
        </div>
        <small>
          {step + 1} / {slides.length}
        </small>
        <h2>{slides[step][0]}</h2>
        <p>{slides[step][1]}</p>
        <div className="dots">
          {slides.map((_, i) => (
            <button
              aria-label={"Экран " + (i + 1)}
              aria-current={i === step ? "step" : undefined}
              key={i}
              className={i === step ? "selected" : ""}
              onClick={() => set(i)}
            />
          ))}
        </div>
        <Action
          onClick={() => (step < slides.length - 1 ? set(step + 1) : onClose())}
        >
          {step < slides.length - 1 ? "Дальше" : "В путь!"}
        </Action>
      </div>
    </Sheet>
  );
}
