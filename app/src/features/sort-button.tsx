import { Icon20Check, Icon20SortOutline } from "@vkontakte/icons";
import { useRef, useState } from "react";
import { platform } from "../platform";
import { Sheet } from "../ui";

type Position = Awaited<ReturnType<typeof platform.location>>;

export function SortButton<T extends string>({
  options, value, onSelect, label = "Сортировка", hints, locationOption,
}: {
  options: Partial<Record<T, string>>;
  value: T;
  onSelect: (value: T, position?: Position) => void;
  label?: string;
  hints?: Partial<Record<T, string>>;
  locationOption?: T;
}) {
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef<{ key: T; position?: Position } | null>(null);

  async function choose(key: T, close: () => void) {
    const selection: { key: T; position?: Position } = { key };
    pending.current = selection;
    setError(false);
    if (key === locationOption) {
      setLocating(true);
      try {
        const position = await platform.location();
        if (!Number.isFinite(position.lat) || !Number.isFinite(position.lon) ||
            Math.abs(position.lat) > 90 || Math.abs(position.lon) > 180) throw Error();
        selection.position = position;
      } catch {
        if (pending.current === selection) {
          pending.current = null;
          setError(true);
          setLocating(false);
        }
        return;
      }
    }
    if (pending.current === selection) close();
  }

  return (
    <>
      <button
        className="sort-button"
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label === "Сортировка" ? label : "Сортировка, " + label}
        onClick={() => setOpen(true)}
      >
        <Icon20SortOutline />{label}
      </button>
      {open && (
        <Sheet
          title="Сортировка"
          onClose={() => {
            const selection = pending.current;
            pending.current = null;
            setOpen(false);
            setError(false);
            setLocating(false);
            // Commit only after the sheet releases its temporary history entry.
            if (selection && (selection.key !== locationOption || selection.position))
              onSelect(selection.key, selection.position);
          }}
        >
          {(close) => (
            <div className="sort-options">
              {(Object.keys(options) as T[]).map((key) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={value === key}
                  disabled={locating && key === locationOption}
                  onClick={() => void choose(key, close)}
                >
                  <span>
                    {options[key]}
                    {hints?.[key] && <small>{hints[key]}</small>}
                  </span>
                  {value === key && <Icon20Check />}
                </button>
              ))}
              {locating && <p role="status">Определяем местоположение…</p>}
              {error && <p role="alert">Не удалось определить местоположение. Проверьте доступ к геолокации или выберите другой порядок</p>}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
