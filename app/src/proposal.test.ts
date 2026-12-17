import { expect, it } from "vitest";
import { isMapLink, photoLimit, proposalPhoto } from "./proposal";

it("accepts Yandex Maps place links and share links only", () => {
  for (const url of [
    "https://yandex.ru/maps/-/demo",
    "https://yandex.com/maps/org/test/123",
    "https://ya.ru/maps/?pt=32,54",
    "https://maps.yandex.ru/?ll=32,54",
  ])
    expect(isMapLink(url)).toBe(true);
  for (const url of [
    "",
    "32,54",
    "https://yandex.ru/",
    "https://example.org/maps/",
    "https://yandex.ru.example.org/maps/",
    "https://yandex.ru@other.example/maps/",
  ])
    expect(isMapLink(url)).toBe(false);
});

it("rejects non-photo uploads before decoding", async () => {
  expect(photoLimit).toBe(15 * 1024 * 1024);
  await expect(proposalPhoto(new File(["text"], "file.txt", { type: "text/plain" }))).rejects.toThrow(
    "Выберите",
  );
});
