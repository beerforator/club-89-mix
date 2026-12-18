import { RegionSelect } from "./region-select";
import { findRegion } from "../regions";
import { CheckinPhoto } from "./checkin-photo";
import { useRef, useState } from "react";
import { cities } from "../data";
import {
  validateProfile,
  distanceMeters,
  type State,
  type Place,
  type Profile,
} from "../domain";
import { platform } from "../platform";
import { demoRegistration } from "../local-demo";
import { isMapLink, proposalAccept, proposalPhoto } from "../proposal";
import { Action } from "../ui";
export function Registration({
  demo = false,
  initial,
  disabled,
  onSave,
}: {
  demo?: boolean;
  initial: Profile;
  disabled: string[];
  onSave: (p: Profile) => void;
}) {
  const [p, set] = useState({ ...initial }),
    [errors, err] = useState<Record<string, string>>({});
  const fields: [keyof Profile, string, string][] = [
    ["lastName", "Фамилия", "text"],
    ["firstName", "Имя", "text"],
    ["patronymic", "Отчество, если есть", "text"],
    ["birthDate", "Дата рождения", "date"],
    ["region", "Регион проживания", "text"],
    ["phone", "Телефон", "tel"],
    ["email", "Email", "email"],
    ["inn", "ИНН", "text"],
    ["snils", "СНИЛС", "text"],
  ];
  const [loadingName, setLoadingName] = useState(false);
  const visibleField = (key: string) =>
    !disabled.includes(key) && (p.citizen || !["inn", "snils"].includes(key));
  function fillDemo() {
    const values = Object.entries(demoRegistration).filter(([key]) => visibleField(key));
    set({ ...p, ...Object.fromEntries(values) });
    err({});
  }
  const update = (key: keyof Profile, value: unknown) => {
    set({ ...p, [key]: value });
    err({ ...errors, [key]: "" });
  };
  async function fillName() {
    setLoadingName(true);
    try {
      const user = await platform.user();
      set((current) => ({
        ...current,
        ...(!disabled.includes("firstName") && { firstName: user.firstName }),
        ...(!disabled.includes("lastName") && { lastName: user.lastName }),
      }));
      err((current) => ({ ...current, firstName: "", lastName: "", vk: "" }));
    } catch {
      err((current) => ({ ...current, vk: "Не удалось получить данные из VK, заполните поля вручную" }));
    } finally {
      setLoadingName(false);
    }
  }
  const renderFields = (keys: (keyof Profile)[]) =>
    fields
      .filter(([k]) => keys.includes(k) && visibleField(k))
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
      );
  return (
    <>
      <div className="page-title">
        <h1>Анкета участника</h1>
        <p>Для участия и сохранения вашего прогресса</p>
      </div>
      {demo && (
        <Action secondary disabled={loadingName} onClick={fillDemo}>
          Заполнить демоданные
        </Action>
      )}
      <form
        className="paper form registration"
        onSubmit={(e) => {
          e.preventDefault();
          const es = validateProfile(p, disabled);
          if (demo) delete es.consent;
          err(es);
          if (!Object.keys(es).length) onSave({ ...p, region: findRegion(p.region)?.name || p.region });
        }}
      >
        {(!disabled.includes("firstName") || !disabled.includes("lastName")) && (
          <button type="button" className="vk-fill" disabled={loadingName} onClick={fillName}>
            {loadingName ? "Загружаем…" : "Заполнить имя и фамилию из VK"}
          </button>
        )}
        {errors.vk && (
          <small role="alert" className="error">
            {errors.vk}
          </small>
        )}
        {renderFields(["lastName", "firstName", "patronymic", "birthDate", "region"])}
        {(!disabled.includes("phone") || !disabled.includes("email")) && <hr />}
        {renderFields(["phone", "email"])}
        <hr />
        <label>
          Вы гражданин РФ?
          <select value={String(p.citizen)} onChange={(e) => update("citizen", e.target.value === "true")}>
            <option value="true">Да</option>
            <option value="false">Нет</option>
          </select>
        </label>
        {!p.citizen && (
          <>
            <p>Для участия иностранным гражданам нужна регистрация в РФ</p>
            <label className="check">
              <input
                type="checkbox"
                checked={p.resident}
                onChange={(e) => update("resident", e.target.checked)}
              />
              У меня есть регистрация в РФ
            </label>
            {errors.resident && <small className="error">{errors.resident}</small>}
          </>
        )}
        {renderFields(["inn", "snils"])}
        {!demo && (
          <label className="check">
            <input
              type="checkbox"
              checked={p.consent}
              onChange={(e) => update("consent", e.target.checked)}
            />
            Сохранить данные анкеты на этом устройстве
          </label>
        )}
        {errors.consent && <small className="error">{errors.consent}</small>}
        {errors.form && <p className="error">{errors.form}</p>}
        <button className="primary" type="submit">
          Сохранить анкету
        </button>
      </form>
    </>
  );
}
export function Checkin({
  place,
  done,
  onSubmit,
}: {
  place: Place;
  done: boolean;
  onSubmit: (photo: string, coords: { lat: number; lon: number }) => Promise<void>;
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
          Для подтверждения посещения нужна фотография и позиция в пределах 500 метров от места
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
              Выбрать точку у места
            </button>
            <button
              onClick={() => {
                setCoords({ lat: place.lat + 0.02, lon: place.lon });
                setMock(true);
              }}
            >
              Выбрать удалённую точку
            </button>
          </div>
        )}
        {coords && (
          <p>
            {mock ? "Позиция задана вручную" : "Позиция устройства"} ·{" "}
            {Math.round(distanceMeters(coords, place))} м до места
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <CheckinPhoto onChange={setPhoto} />
        {photo && <img className="upload-preview" src={photo} alt="Фото посещения" />}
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
  demo = false,
}: {
  demo?: boolean;
  onSave: (
    v: Pick<State["proposals"][number], "name" | "city" | "description" | "photo"> & { mapUrl: string },
  ) => void;
}) {
  const [photo, setPhoto] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const upload = useRef(0);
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
          if (demo) return;
          const d = new FormData(e.currentTarget);
          const name = String(d.get("name")).trim(),
            city = String(d.get("city")).trim();
          const description = String(d.get("description")).trim(),
            mapUrl = String(d.get("mapUrl")).trim();
          if (busy || !photo || !city || name.length < 3 || description.length < 15 || !isMapLink(mapUrl)) {
            setError("Проверьте все поля и добавьте фото");
            return;
          }
          onSave({ name, city, description, mapUrl, photo });
        }}
      >
        <label>
          Название
          <input name="name" required minLength={3} />
        </label>
        <label>
          Город
          <select name="city" required defaultValue="">
            <option value="" disabled>
              Выберите город
            </option>
            {cities.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Чем интересно место?
          <textarea name="description" required minLength={15} />
        </label>
        <label>
          Ссылка на место в Яндекс Картах
          <input
            name="mapUrl"
            type="url"
            required
            inputMode="url"
            onChange={(e) =>
              e.target.setCustomValidity(
                !e.target.value || isMapLink(e.target.value) ? "" : "Вставьте ссылку на Яндекс Карты",
              )
            }
          />
        </label>
        <label>
          Фотография
          <input
            type="file"
            required
            accept={proposalAccept}
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              const id = ++upload.current;
              setPhoto("");
              setError("");
              setBusy(!!file);
              if (!file) return;
              try {
                const data = await proposalPhoto(file);
                if (id === upload.current) setPhoto(data);
              } catch (error) {
                if (id === upload.current) {
                  input.value = "";
                  setError(error instanceof Error ? error.message : "Не удалось загрузить фото");
                }
              } finally {
                if (id === upload.current) setBusy(false);
              }
            }}
          />
          {busy && <small role="status">Готовим фотографию…</small>}
        </label>
        {photo && <img className="upload-preview" src={photo} alt="Предложенное место" />}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" type="submit" disabled={demo || busy}>
          Отправить на модерацию
        </button>
      </form>
    </>
  );
}
