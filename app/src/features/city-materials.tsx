import {
  cityMaterials,
  materialsForCity,
  materialText,
} from "../city-materials";
import type { State } from "../domain";
import { Title, Empty, Action, Icon, Section, go } from "../ui";
import { download } from "../repository";
export function CityMaterials({ city }: { city: string }) {
  const materials = materialsForCity(city);
  return (
    <section className="city-materials">
      <Section title="Путеводитель и материалы" />
      {!materials.length && <Empty title="Материалы ещё готовятся" />}
      {materials.map((m) =>
        m.status === "available" ? (
          <a className="material-card" href={"#/material/" + m.id} key={m.id}>
            <span className="tag">Читать · подборка</span>
            <h3>{m.title}</h3>
            <p>Места и идеи из исходного прототипа</p>
            <span className="material-action">
              Открыть материал <Icon name="arrow" />
            </span>
          </a>
        ) : (
          <div className="material-pending" key={m.id}>
            <h3>{m.title}</h3>
            <p>
              Документ пока не добавлен. Сейчас можно прочитать подборку выше.
            </p>
          </div>
        ),
      )}
    </section>
  );
}
export function CityMaterialScreen({ id, s }: { id: string; s: State }) {
  const m = cityMaterials.find((m) => m.id === id);
  if (!m || m.status !== "available")
    return (
      <Empty
        title="Материал пока недоступен"
        action={
          <Action
            onClick={() => go(m ? "/city/" + encodeURIComponent(m.city) : "/")}
          >
            Вернуться
          </Action>
        }
      >
        Документ ещё не добавлен или ссылка устарела.
      </Empty>
    );
  return (
    <article className="city-reading">
      <a className="text-link" href={"#/city/" + encodeURIComponent(m.city)}>
        К подборке города
      </a>
      <Title title={m.title} sub="Идеи для самостоятельной прогулки" />
      <p className="material-disclosure">
        Подборка из демонстрационного HTML-прототипа. Полный путеводитель ещё
        ожидается.
      </p>
      {m.sections.map((section) => {
        const place = s.places.find(
          (p) => p.name === section.title && p.city === m.city && p.published,
        );
        return (
          <section className="reading-section" key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.text}</p>
            {place && (
              <a className="text-link" href={"#/place/" + place.id}>
                Посмотреть место <Icon name="arrow" />
              </a>
            )}
          </section>
        );
      })}
      <Action
        secondary
        onClick={() =>
          download(m.id + ".txt", materialText(m), "text/plain;charset=utf-8")
        }
      >
        Скачать текст подборки
      </Action>
      <p className="muted">
        Источник: {m.source}. Чтение не начисляет баллы и не отмечает посещения.
      </p>
    </article>
  );
}
