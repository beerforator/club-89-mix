import type { State } from "./domain";
import {
  mediaForPhoto,
  savedMediaId,
  markMediaSaved,
  mediaView,
  type MediaRecord,
} from "./media";
const DB = "club89-local-v2";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
      request.result.createObjectStore("media");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(Error("Закройте другие вкладки приложения и повторите"));
  });
}
export async function readStored(): Promise<State | null> {
  const db = await open();
  try {
    const result = await new Promise<{
      state?: State;
      records: Map<string, MediaRecord>;
    }>((resolve, reject) => {
      const tx = db.transaction(["state", "media"], "readonly");
      let state: State | undefined;
      const records = new Map<string, MediaRecord>();
      const request = tx.objectStore("state").get("current");
      request.onsuccess = () => {
        state = request.result;
        for (const c of state?.checkins || []) {
          const id = c.photo.slice(6);
          const media = tx.objectStore("media").get(id);
          media.onsuccess = () => records.set(id, media.result);
        }
      };
      tx.oncomplete = () => resolve({ state, records });
      tx.onabort = () => reject(tx.error || Error("Чтение прервано"));
      tx.onerror = () => reject(tx.error);
    });
    if (!result.state) return null;
    return {
      ...result.state,
      checkins: result.state.checkins.map((c) => {
        const id = c.photo.slice(6),
          record = result.records.get(id);
        if (!record)
          throw Error(
            "Фотография недоступна в хранилище. Исходные данные не сброшены",
          );
        return { ...c, ...mediaView(id, record) };
      }),
    };
  } finally {
    db.close();
  }
}
export async function writeStored(
  state: State,
  legacyBackup?: string,
): Promise<void> {
  const records = new Map<string, MediaRecord>();
  const bindings: [string, string][] = [];
  const snapshot: State = {
    ...state,
    checkins: state.checkins.map((c) => {
      const id = savedMediaId(c.photo) || c.id;
      const record = mediaForPhoto(c.photo);
      if (record) records.set(id, record);
      else if (!savedMediaId(c.photo))
        throw Error("Фотография ещё не подготовлена");
      bindings.push([c.photo, id]);
      const { photoPreview: _preview, photoType: _type, ...rest } = c;
      return { ...rest, photo: "media:" + id };
    }),
  };
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["state", "media"], "readwrite");
      for (const [id, record] of records)
        tx.objectStore("media").put(record, id);
      tx.objectStore("state").put(snapshot, "current");
      if (legacyBackup)
        tx.objectStore("state").put(legacyBackup, "legacy-backup");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || Error("Сохранение прервано"));
      tx.onerror = () => reject(tx.error);
    });
    for (const [url, id] of bindings) markMediaSaved(url, id);
  } finally {
    db.close();
  }
}
