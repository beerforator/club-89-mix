import "fake-indexeddb/auto";
import { it, expect, beforeEach, vi } from "vitest";
import { writeStored, readStored } from "./storage";
import { initialState } from "./data";
import { validatePhotoFile } from "./media";
const photo = "data:image/png;base64,aGVsbG8=";
beforeEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const r = indexedDB.deleteDatabase("club89-local-v2");
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
  });
});
it("migrates original bytes, keeps progress and restores Blob URLs across reads", async () => {
  const s = initialState();
  s.favorites = ["p0-0"];
  s.steps.r0 = 1;
  s.checkins = [
    { id: "one", placeId: "p0-0", date: "2026-12-06", photo, points: 25 },
  ];
  await writeStored(s, JSON.stringify(s));
  const loaded = (await readStored())!;
  expect(loaded.favorites).toEqual(s.favorites);
  expect(loaded.steps.r0).toBe(1);
  expect(loaded.checkins[0].photo).toMatch(/^blob:/);
  expect(loaded.checkins[0].photoType).toBe("image/png");
  expect(await (await fetch(loaded.checkins[0].photo)).text()).toBe("hello");
  await writeStored({ ...loaded, favorites: [] });
  expect((await readStored())!.checkins[0].points).toBe(25);
});
it("rejects unknown photo references without replacing the saved state", async () => {
  const s = initialState();
  await writeStored(s);
  const bad = {
    ...s,
    checkins: [
      {
        id: "bad",
        placeId: "p0-0",
        date: "today",
        photo: "blob:missing",
        points: 25,
      },
    ],
  };
  await expect(writeStored(bad)).rejects.toThrow();
  expect((await readStored())!.checkins).toEqual([]);
});
it("allows photos above the former 1 MB limit but rejects unsupported, empty and oversized files", () => {
  expect(() =>
    validatePhotoFile(
      new Blob([new Uint8Array(2 * 1024 * 1024)], { type: "image/jpeg" }),
    ),
  ).not.toThrow();
  expect(() =>
    validatePhotoFile(new Blob(["x"], { type: "text/plain" })),
  ).toThrow();
  expect(() =>
    validatePhotoFile(new Blob([], { type: "image/png" })),
  ).toThrow();
  expect(() =>
    validatePhotoFile(
      new Blob([new Uint8Array(21 * 1024 * 1024)], { type: "image/png" }),
    ),
  ).toThrow();
});

it("rolls back the transaction on storage failure and keeps the previous snapshot", async () => {
  const s = initialState();
  await writeStored(s);
  const original = IDBObjectStore.prototype.put;
  const spy = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey,
    ) {
      if (this.name === "state" && key === "current") this.transaction.abort();
      return original.call(this, value, key);
    });
  try {
    await expect(writeStored({ ...s, favorites: ["new"] })).rejects.toThrow();
  } finally {
    spy.mockRestore();
  }
  expect((await readStored())!.favorites).toEqual(s.favorites);
});
it("migrates legacy localStorage once, then uses IndexedDB without resetting history", async () => {
  const map = new Map<string, string>();
  const s = initialState();
  s.steps.r0 = 1;
  map.set("club89-local-v1", JSON.stringify(s));
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => map.get(k) || null,
    removeItem: (k: string) => map.delete(k),
  });
  try {
    const { repository } = await import("./repository");
    const migrated = await repository.load();
    expect(migrated.steps.r0).toBe(1);
    expect(map.has("club89-local-v1")).toBe(false);
    await repository.save({ ...migrated, favorites: ["p0-0"] });
    expect((await repository.load()).favorites).toEqual(["p0-0"]);
  } finally {
    vi.unstubAllGlobals();
  }
});
