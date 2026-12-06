import { useId, useState } from "react";
import { findRegion, searchRegions } from "../regions";
export function RegionSelect({
  value,
  onChange,
  error,
  required = false,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  required?: boolean;
}) {
  const [query, setQuery] = useState("");
  const id = useId();
  const current = findRegion(value);
  const options = searchRegions(query);
  return (
    <div className="region-select">
      <label htmlFor={id + "-search"}>Найти регион</label>
      <input
        id={id + "-search"}
        type="search"
        placeholder="Название или код региона"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <label htmlFor={id}>
        Регион проживания{required ? " *" : " (необязательно)"}
      </label>
      <select
        id={id}
        value={current?.name || value}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? id + "-error" : undefined}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{required ? "Выберите регион" : "Не указан"}</option>
        {value && !current && (
          <option value={value}>{value} — прежнее значение</option>
        )}
        {current && !options.some((r) => r.code === current.code) && (
          <option value={current.name}>{current.name} — выбран</option>
        )}
        {options.map((r) => (
          <option key={r.code} value={r.name}>
            {r.name}
          </option>
        ))}
      </select>
      {!options.length && (
        <small role="status">Ничего не найдено. Измените запрос.</small>
      )}
      {value && !current && (
        <small>
          Прежнее значение сохранено. Для обновления анкеты выберите регион из
          списка.
        </small>
      )}
      {error && (
        <small id={id + "-error"} className="error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
