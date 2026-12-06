import { RegionSelect } from "./region-select";
import { findRegion } from "../regions";
import { CheckinPhoto } from "./checkin-photo";
import { useState } from "react";
import { cities } from "../data";
import {
  emptyProfile,
  validateProfile,
  distanceMeters,
  stats,
  type State,
  type Place,
  type Profile,
} from "../domain";
import { platform } from "../platform";
import { csvCell, download } from "../repository";
import { Action } from "../ui";
export function Registration({
  initial,
  disabled,
  onSave,
}: {
  initial: Profile;
  disabled: string[];
  onSave: (p: Profile) => void;
}) {
  const [p, set] = useState({ ...initial }),
    [errors, err] = useState<Record<string, string>>({});
  const fields: [keyof Profile, string, string][] = [
    ["firstName", "Имя", "text"],
    ["lastName", "Фамилия", "text"],
    ["patronymic", "Отчество, если есть", "text"],
    ["birthDate", "Дата рождения", "date"],
    ["region", "Регион проживания", "text"],
    ["phone", "Телефон", "tel"],
    ["email", "Email", "email"],
    ["inn", "ИНН", "text"],
    ["snils", "СНИЛС", "text"],
  ];
  const update = (key: keyof Profile, value: unknown) =>
    set({ ...p, [key]: value });
  return (
    <>
      <div className="page-title">
        <h1>Анкета участника</h1>
        <p>Для участия и сохранения вашего прогресса</p>
      </div>
      <div className="info">
        Это локальная проверка сценария. Используйте только вымышленные данные.
        Поля иностранного участника — предварительный вариант до ответа
        заказчика.
      </div>
      <div className="detail-actions">
        <Action
          secondary
          onClick={() =>
            platform
              .user()
              .then((u) => set({ ...p, ...u }))
              .catch((e) => err({ form: e.message }))
          }
        >
          Подставить имя из {platform.kind === "local" ? "демо-аккаунта" : "VK"}
        </Action>
        <Action
          secondary
          onClick={() =>
            set({
              ...emptyProfile,
              firstName: "Алексей",
              lastName: "Тестовый",
              birthDate: "1995-06-15",
              region: "Москва",
              phone: "+79990000000",
              email: "test@example.com",
              inn: "500100732259",
              snils: "11223344595",
              consent: true,
            })
          }
        >
          Заполнить тестовый пример
        </Action>
      </div>
      <form
        className="paper form"
        onSubmit={(e) => {
          e.preventDefault();
          const es = validateProfile(p, disabled);
          err(es);
          if (!Object.keys(es).length)
            onSave({ ...p, region: findRegion(p.region)?.name || p.region });
        }}
      >
        <label>
          Вы гражданин РФ?
          <select
            value={String(p.citizen)}
            onChange={(e) => update("citizen", e.target.value === "true")}
          >
            <option value="true">Да</option>
            <option value="false">Нет</option>
          </select>
        </label>
        {!p.citizen && (
          <>
            <p>
              Зарегистрироваться могут иностранные граждане, зарегистрированные
              в РФ. Способ подтверждения ещё согласуется.
            </p>
            <label className="check">
              <input
                type="checkbox"
                checked={p.resident}
                onChange={(e) => update("resident", e.target.checked)}
              />
              У меня есть регистрация в РФ (тестовый сценарий)
            </label>
            {errors.resident && (
              <small className="error">{errors.resident}</small>
            )}
          </>
        )}
        {fields
          .filter(
            ([k]) =>
              !disabled.includes(k) &&
              (p.citizen || !["inn", "snils"].includes(k)),
          )
          .map(([key, label, type]) =>
            key === "region" ? (
              <RegionSelect
                key={key}
                value={p.region}
                onChange={(value) => update("region", value)}
                required={p.citizen}
                error={errors.region}
              />
            ) : (
              <label key={key}>
                {label}
                <input
                  type={type}
                  value={String(p[key])}
                  onChange={(e) => update(key, e.target.value)}
                  aria-invalid={!!errors[key]}
                />
                {errors[key] && <small className="error">{errors[key]}</small>}
              </label>
            ),
          )}
        <label className="check">
          <input
            type="checkbox"
            checked={p.consent}
            onChange={(e) => update("consent", e.target.checked)}
          />
          Согласен сохранить вымышленные данные в этом браузере для проверки
          сценария. Рабочие документы согласия будут предоставлены заказчиком.
        </label>
        {errors.consent && <small className="error">{errors.consent}</small>}
        {errors.form && <p className="error">{errors.form}</p>}
        <button className="primary" type="submit">
          Сохранить анкету
        </button>
      </form>
    </>
  );
}
function PhotoInput({ onChange }: { onChange: (data: string) => void }) {
  const [error, setError] = useState("");
  return (
    <label>
      Фотография (до 1 МБ)
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
            f.size > 1024 * 1024
          ) {
            setError("Выберите JPG, PNG или WebP размером до 1 МБ");
            return;
          }
          setError("");
          const r = new FileReader();
          r.onload = () => onChange(String(r.result));
          r.readAsDataURL(f);
        }}
      />
      {error && <small className="error">{error}</small>}
    </label>
  );
}
export function Checkin({
  place,
  done,
  onSubmit,
}: {
  place: Place;
  done: boolean;
  onSubmit: (
    photo: string,
    coords: { lat: number; lon: number },
  ) => Promise<void>;
}) {
  const [photo, setPhoto] = useState(""),
    [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [mock, setMock] = useState(false);
  return (
    <>
      <div className="page-title">
        <h1>Я здесь!</h1>
        <p>{place.name}</p>
      </div>
      <section className="paper form">
        <div className="info">
          Радиус проверки — 500 м. Координаты мест демонстрационные. Для
          проверки сценария можно выбрать тестовую позицию. EXIF прошлых
          фотографий пока не проверяется.
        </div>
        <Action
          secondary
          onClick={() => {
            setBusy(true);
            setCoords(null);
            platform
              .location()
              .then((p) => {
                setCoords(p);
                setMock(false);
                setError("");
              })
              .catch((e) => setError(e.message))
              .finally(() => setBusy(false));
          }}
          disabled={busy}
        >
          Определить мою геопозицию
        </Action>
        {platform.kind === "local" && (
          <div className="detail-actions">
            <button
              onClick={() => {
                setCoords({ lat: place.lat, lon: place.lon });
                setMock(true);
              }}
            >
              Тест: рядом с местом
            </button>
            <button
              onClick={() => {
                setCoords({ lat: place.lat + 0.02, lon: place.lon });
                setMock(true);
              }}
            >
              Тест: слишком далеко
            </button>
          </div>
        )}
        {coords && (
          <p>
            {mock ? "Тестовая позиция" : "Позиция устройства"} ·{" "}
            {Math.round(distanceMeters(coords, place))} м до места
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <CheckinPhoto onChange={setPhoto} />
        {photo && (
          <img className="upload-preview" src={photo} alt="Фото посещения" />
        )}
        <Action
          disabled={!photo || !coords || busy || done}
          onClick={async () => {
            if (!coords) return;
            setBusy(true);
            try {
              await onSubmit(photo, coords);
            } finally {
              setBusy(false);
            }
          }}
        >
          {done ? "Уже засчитано" : "Подтвердить посещение"}
        </Action>
      </section>
    </>
  );
}
export function ProposalForm({
  onSave,
}: {
  onSave: (
    v: Omit<State["proposals"][number], "id" | "status" | "reason">,
  ) => void;
}) {
  const [photo, setPhoto] = useState(""),
    [error, setError] = useState("");
  return (
    <>
      <div className="page-title">
        <h1>Место, о котором стоит узнать</h1>
        <p>Поделитесь своей находкой</p>
      </div>
      <form
        className="paper form"
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const lat = Number(d.get("lat")),
            lon = Number(d.get("lon"));
          if (!photo || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
            setError("Добавьте фото и корректные координаты");
            return;
          }
          onSave({
            name: String(d.get("name")).trim(),
            city: String(d.get("city")),
            description: String(d.get("description")).trim(),
            lat,
            lon,
            photo,
          });
        }}
      >
        <label>
          Название
          <input name="name" required minLength={3} />
        </label>
        <label>
          Город
          <select name="city">
            {cities.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Чем интересно место?
          <textarea name="description" required minLength={15} />
        </label>
        <div className="two-cols">
          <label>
            Широта
            <input
              name="lat"
              type="number"
              step="any"
              required
              min="-90"
              max="90"
            />
          </label>
          <label>
            Долгота
            <input
              name="lon"
              type="number"
              step="any"
              required
              min="-180"
              max="180"
            />
          </label>
        </div>
        <PhotoInput onChange={setPhoto} />
        {photo && (
          <img
            className="upload-preview"
            src={photo}
            alt="Предложенное место"
          />
        )}
        {error && <p className="error">{error}</p>}
        <button className="primary" type="submit">
          Отправить на модерацию
        </button>
      </form>
    </>
  );
}
export function Admin({
  state: s,
  save,
}: {
  state: State;
  save: (v: State) => Promise<void>;
}) {
  const [reason, setReason] = useState(""),
    [tab, setTab] = useState("moderation");
  const st = stats(s);
  const fields = [
    "firstName",
    "lastName",
    "birthDate",
    "region",
    "phone",
    "email",
    "inn",
    "snils",
  ];
  return (
    <>
      <div className="page-title">
        <h1>Локальная админка</h1>
        <p>Стенд для проверки контента, модерации и выгрузки</p>
      </div>
      <div className="info">
        Переключение роли доступно только для демонстрации. Это не настоящая
        авторизация администратора; в рабочем приложении права проверяет сервер.
      </div>
      <div className="detail-actions">
        {[
          ["moderation", "Модерация"],
          ["content", "Контент"],
          ["users", "Участники"],
          ["settings", "Анкета"],
        ].map(([k, l]) => (
          <Action key={k} secondary={tab !== k} onClick={() => setTab(k)}>
            {l}
          </Action>
        ))}
      </div>
      {tab === "moderation" && (
        <>
          <label>
            Комментарий модератора
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Причина отклонения"
            />
          </label>
          {s.proposals
            .filter((p) => p.status === "pending")
            .map((p) => (
              <section className="paper" key={p.id}>
                <h2>{p.name}</h2>
                <p>
                  {p.city} · {p.description}
                </p>
                <img
                  className="upload-preview"
                  src={p.photo}
                  alt="Фото предложения"
                />
                <div className="detail-actions">
                  <Action
                    onClick={() =>
                      save({
                        ...s,
                        proposals: s.proposals.map((x) =>
                          x.id === p.id ? { ...x, status: "approved" } : x,
                        ),
                        places: [
                          ...s.places,
                          {
                            id: "ugc-" + p.id,
                            name: p.name,
                            city: p.city,
                            region:
                              cities.find((c) => c.name === p.city)?.region ||
                              p.city,
                            category: "От участника",
                            description: p.description,
                            image: p.photo,
                            lat: p.lat,
                            lon: p.lon,
                            published: true,
                            source: "Участник К89",
                          },
                        ],
                      })
                    }
                  >
                    Опубликовать
                  </Action>
                  <Action
                    secondary
                    disabled={!reason.trim()}
                    onClick={() =>
                      save({
                        ...s,
                        proposals: s.proposals.map((x) =>
                          x.id === p.id
                            ? { ...x, status: "rejected", reason }
                            : x,
                        ),
                      })
                    }
                  >
                    Отклонить с причиной
                  </Action>
                </div>
              </section>
            ))}
          {!s.proposals.some((p) => p.status === "pending") && (
            <div className="empty">Новых предложений нет.</div>
          )}
        </>
      )}
      {tab === "content" &&
        s.places.map((p) => (
          <section className="paper" key={p.id}>
            <label>
              Название
              <input
                defaultValue={p.name}
                onBlur={(e) => {
                  if (e.target.value.trim())
                    void save({
                      ...s,
                      places: s.places.map((x) =>
                        x.id === p.id
                          ? { ...x, name: e.target.value.trim() }
                          : x,
                      ),
                    });
                }}
              />
            </label>
            <label>
              Описание
              <textarea
                defaultValue={p.description}
                onBlur={(e) =>
                  void save({
                    ...s,
                    places: s.places.map((x) =>
                      x.id === p.id ? { ...x, description: e.target.value } : x,
                    ),
                  })
                }
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={p.published}
                onChange={(e) =>
                  save({
                    ...s,
                    places: s.places.map((x) =>
                      x.id === p.id ? { ...x, published: e.target.checked } : x,
                    ),
                  })
                }
              />
              Опубликовано
            </label>
          </section>
        ))}
      {tab === "users" && (
        <>
          <div className="paper">
            <h2>
              {s.profile
                ? s.profile.firstName + " " + s.profile.lastName
                : "Участник пока не зарегистрирован"}
            </h2>
            <p>
              {st.points} баллов · {st.regions} регионов · {st.places} мест ·{" "}
              {st.routes} маршрутов
            </p>
            <Action
              disabled={!s.profile}
              onClick={() => {
                const p = s.profile!;
                const rows = [
                  [
                    "Имя",
                    "Фамилия",
                    "Отчество",
                    "Дата рождения",
                    "Гражданин РФ",
                    "Регион",
                    "Телефон",
                    "Email",
                    "ИНН",
                    "СНИЛС",
                    "Открыто регионов",
                    "Выполнено заданий",
                    "Накоплено баллов",
                    "Потрачено баллов",
                    "Посещено мест",
                    "Пройдено маршрутов",
                  ],
                  [
                    p.firstName,
                    p.lastName,
                    p.patronymic,
                    p.birthDate,
                    p.citizen ? "Да" : "Нет",
                    p.region,
                    p.phone,
                    p.email,
                    p.inn,
                    p.snils,
                    st.regions,
                    0,
                    st.points,
                    0,
                    st.places,
                    st.routes,
                  ],
                ];
                download(
                  "club89-demo-participants.csv",
                  rows.map((r) => r.map(csvCell).join(";")).join("\r\n"),
                );
              }}
            >
              Выгрузить CSV
            </Action>
          </div>
          {s.checkins.map((c) => (
            <div className="paper" key={c.id}>
              <strong>{s.places.find((p) => p.id === c.placeId)?.name}</strong>
              <p>
                {new Date(c.date).toLocaleString("ru-RU")} · +{c.points}
              </p>
              <img
                className="upload-preview"
                src={c.photo}
                alt="Подтверждение посещения"
              />
            </div>
          ))}
        </>
      )}
      {tab === "settings" && (
        <section className="paper">
          <h2>Поля анкеты</h2>
          <p>
            Снимите отметку, чтобы исключить поле из формы. Существующие
            значения не удаляются. Для реального сервера это правило требуется
            согласовать.
          </p>
          {fields.map((k) => (
            <label className="check" key={k}>
              <input
                type="checkbox"
                checked={!s.disabledFields.includes(k)}
                onChange={(e) =>
                  save({
                    ...s,
                    disabledFields: e.target.checked
                      ? s.disabledFields.filter((x) => x !== k)
                      : [...s.disabledFields, k],
                  })
                }
              />
              {
                (
                  {
                    firstName: "Имя",
                    lastName: "Фамилия",
                    birthDate: "Дата рождения",
                    region: "Регион",
                    phone: "Телефон",
                    email: "Email",
                    inn: "ИНН",
                    snils: "СНИЛС",
                  } as Record<string, string>
                )[k]
              }
            </label>
          ))}
        </section>
      )}
    </>
  );
}
