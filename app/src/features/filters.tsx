import { useRef, useState, type ReactNode, type Ref } from "react";
import { Action, Icon, Sheet } from "../ui";

// Changes stay in the sheet until Apply. Commit after Sheet pops its temporary
// history entry so Back restores the correct filters on the underlying page.
export function Filters<T extends object>({
  value,
  defaults,
  active,
  onApply,
  children,
  trigger,
  label = "Применить",
}: {
  value: T;
  defaults: T;
  active: (value: T) => boolean;
  onApply: (value: T) => void;
  children: (draft: T, update: (patch: Partial<T>) => void) => ReactNode;
  trigger?: Ref<HTMLButtonElement>;
  label?: string;
}) {
  const [draft, setDraft] = useState<T | null>(null);
  const pending = useRef<T | null>(null);
  return (
    <>
      <button
        ref={trigger}
        className={"icon-button filter-button" + (active(value) ? " has-filters" : "")}
        aria-label="Фильтры"
        aria-haspopup="dialog"
        aria-expanded={!!draft}
        onClick={() => setDraft(value)}
      >
        <Icon name="filter" />
      </button>
      {draft && (
        <Sheet
          title="Фильтры"
          onClose={() => {
            if (pending.current) onApply(pending.current);
            pending.current = null;
            setDraft(null);
          }}
        >
          {(close) => (
            <div className="form filter-options">
              {children(draft, (patch) => setDraft({ ...draft, ...patch }))}
              <div className="filter-actions">
                {active(draft) && (
                  <button
                    className="text-link"
                    onClick={(event) => {
                      event.currentTarget.parentElement
                        ?.querySelector<HTMLButtonElement>(".primary")
                        ?.focus();
                      setDraft(defaults);
                    }}
                  >
                    Сбросить всё
                  </button>
                )}
                <Action
                  onClick={() => {
                    pending.current = draft;
                    close();
                  }}
                >
                  {label}
                </Action>
              </div>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

export function Choices<T extends string>({
  label,
  options,
  value,
  select,
  disabled,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  select: (value: T) => void;
  disabled?: T;
}) {
  return (
    <div role="group" aria-label={label} className="segmented filter-choices">
      {(Object.keys(options) as T[]).map((id) => (
        <button
          key={id}
          className={value === id ? "selected" : ""}
          aria-pressed={value === id}
          disabled={id === disabled}
          onClick={() => select(id)}
        >
          {options[id]}
        </button>
      ))}
    </div>
  );
}
