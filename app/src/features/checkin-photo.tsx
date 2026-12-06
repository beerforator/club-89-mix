import { useEffect, useRef, useState } from "react";
import { preparePhoto, releasePending } from "../media";
export function CheckinPhoto({
  onChange,
}: {
  onChange: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const current = useRef(""),
    generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
      releasePending(current.current);
    },
    [],
  );
  return (
    <label>
      Фотография (JPG, PNG или WebP, до 20 МБ)
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const ticket = ++generation.current;
          releasePending(current.current);
          current.current = "";
          onChange("");
          setBusy(true);
          setError("");
          try {
            const url = await preparePhoto(file);
            if (ticket !== generation.current) {
              releasePending(url);
              return;
            }
            current.current = url;
            onChange(url);
          } catch (e) {
            if (ticket === generation.current)
              setError(
                e instanceof Error ? e.message : "Не удалось загрузить фото",
              );
          } finally {
            if (ticket === generation.current) setBusy(false);
          }
        }}
      />
      {busy && <small role="status">Готовим фотографию…</small>}
      {error && (
        <small role="alert" className="error">
          {error}
        </small>
      )}
    </label>
  );
}
