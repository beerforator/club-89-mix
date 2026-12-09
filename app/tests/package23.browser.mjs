import { finishIntro, ordinaryStart } from "./local-start.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, test } from "node:test";
const modulePath = process.env.K89_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath || "playwright");
const { expect } = await import(modulePath ? modulePath.replace(/index\.mjs$/, "test.mjs") : "playwright/test");

const artifacts = process.env.K89_BROWSER_ARTIFACTS;
const browser = await chromium.launch({ headless: true, ...(process.env.K89_CHROME ? { executablePath: process.env.K89_CHROME } : {}) });
after(() => browser.close());

async function ready(page, path) {
  await expect(page.locator(".app-frame")).toHaveAttribute("data-screen", encodeURI(path === "/places" ? "/regions" : path));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}
async function jump(page, path) { await page.evaluate((path) => { location.hash = path; }, path); await ready(page, path.split("?")[0]); }
async function back(page, path) { await page.locator(".app-header .back").click(); await ready(page, path); }
async function shoot(page, name) { if (artifacts) await page.screenshot({ path: `${artifacts}/${name}.png` }); }
async function snapshot(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open("club89-local-v2", 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    try { return await new Promise((resolve, reject) => { const r = db.transaction("state").objectStore("state").get("current"); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }); }
    finally { db.close(); }
  });
}
async function seedParticipant(page) {
  await page.evaluate(async () => {
    const { repository } = await import("/src/repository.ts");
    const { emptyProfile } = await import("/src/domain.ts");
    const { preparePhoto } = await import("/src/media.ts");
    const s = await repository.load();
    const image = await (await fetch("/images/figma/autumn-house.webp")).blob();
    const photo = await preparePhoto(new File([image], "synthetic-landscape.webp", { type: "image/webp" }));
    s.profile = { ...emptyProfile, firstName: "Тестовый", lastName: "УчастникДляПроверкиДлинногоИмени", birthDate: "1995-06-15", region: "Москва", phone: "+79990000000", email: "test@example.com", inn: "500100732259", snils: "11223344595", consent: true };
    s.favorites = [s.routes[0].id, s.places[0].id];
    s.steps[s.routes[0].id] = 0;
    s.checkins = [{ id: "synthetic-package23", placeId: s.places[0].id, date: "2024-01-03T12:00:00Z", photo, points: 17 }];
    await repository.save(s);
  });
}
async function audit(page, theme) {
  const result = await page.evaluate(() => {
    const scroll = document.querySelector(".app-scroll");
    const style = getComputedStyle(document.querySelector(".app-frame"));
    const input = document.querySelector("input:not([type=checkbox]):not([type=radio])");
    const label = document.querySelector(".points-total small");
    const luminance = (color) => color.match(/[\d.]+/g).slice(0, 3).map(Number).map((n) => { const v = n / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
    const inks = label && [luminance(getComputedStyle(label).color), luminance(getComputedStyle(label.parentElement).backgroundColor)];
    return { screen: document.querySelector(".app-frame").dataset.screen, theme: document.documentElement.dataset.theme, background: style.backgroundColor, text: style.color, balanceLabelContrast: inks && (Math.max(...inks) + .05) / (Math.min(...inks) + .05), input: input && { background: getComputedStyle(input).backgroundColor, color: getComputedStyle(input).color }, overflow: [scroll.scrollWidth, scroll.clientWidth], outside: [document.documentElement.scrollWidth, innerWidth], favorites: document.querySelectorAll('button.save, [aria-label*="Сохранить место"], [aria-label*="Сохранить маршрут"], a[href="#/saved"]').length };
  });
  assert.equal(result.theme, theme);
  assert.equal(result.background, theme === "light" ? "rgb(247, 248, 251)" : "rgb(72, 72, 72)");
  assert.equal(result.text, theme === "light" ? "rgb(28, 35, 64)" : "rgb(255, 255, 255)");
  assert.ok(result.overflow[0] <= result.overflow[1], JSON.stringify(result));
  assert.ok(result.outside[0] <= result.outside[1]);
  assert.equal(result.favorites, 0);
  if (result.balanceLabelContrast !== null) assert.ok(result.balanceLabelContrast >= 4.5);
  return result;
}
async function keyboardMember(page) {
  await page.locator(".app-scroll").evaluate((element) => element.scrollTo(0, 0));
  await page.locator(".app-header .back").focus();
  const measured = [];
  let photoLink = false, thumbnail = false, metrics = 0;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const g = await page.evaluate(() => {
      const target = document.activeElement;
      if (!document.querySelector("main").contains(target)) return null;
      const r = target.getBoundingClientRect(), s = document.querySelector(".app-scroll").getBoundingClientRect(), n = document.querySelector(".bottom-nav").getBoundingClientRect();
      const css = getComputedStyle(target), outline = parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset);
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { href: target.getAttribute("href"), name: target.getAttribute("aria-label") || target.textContent.trim(), top: r.top, bottom: r.bottom, safeTop: s.top, safeBottom: Math.min(n.top, s.bottom), outline, hit: target === hit || target.contains(hit), metric: target.matches(".metric") };
    });
    if (!g) {
      if (measured.length && await page.evaluate(() => !!document.activeElement?.closest(".bottom-nav"))) break;
      continue;
    }
    assert.ok(g.top - g.outline >= g.safeTop && g.bottom + g.outline <= g.safeBottom, JSON.stringify(g));
    assert.ok(g.hit, JSON.stringify(g));
    measured.push(g);
    if (g.href === "#/photos") photoLink = true;
    if (g.href?.startsWith("#/photos?photo=")) thumbnail = true;
    if (g.metric) metrics++;
  }
  assert.ok(photoLink && thumbnail && metrics === 2, JSON.stringify(measured));
  // Return through the same targets, using Shift+Tab with no test scrolling.
  for (let i = 0; i < measured.length; i++) {
    await page.keyboard.press("Shift+Tab");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.ok(await page.evaluate(() => {
      const t = document.activeElement, r = t.getBoundingClientRect(), s = document.querySelector(".app-scroll").getBoundingClientRect(), n = document.querySelector(".bottom-nav").getBoundingClientRect();
      const style = getComputedStyle(t), o = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return r.top - o >= s.top && r.bottom + o <= n.top && (t === hit || t.contains(hit));
    }));
  }
  return measured;
}

for (const width of [320, 375, 390]) for (const theme of ["dark", "light"]) {
  test(`Package 2–3: ${width}px ${theme}`, async () => {
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : width === 375 ? 812 : 844 }, locale: "ru-RU", timezoneId: "Europe/Moscow" });
    const page = await context.newPage(); page.setDefaultTimeout(7000);
    const prefix = `${width}-${theme}`; const checks = [];
    try {
      if (artifacts) await mkdir(artifacts, { recursive: true });
      await page.goto(ordinaryStart + "#/places");
      await finishIntro(page);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.locator('.bottom-nav a[href="#/profile"]').click(); await ready(page, "/profile");
      await expect(page.getByRole("button", { name: "Включить светлую тему" })).toBeVisible();
      if (theme === "light") await page.getByRole("button", { name: "Включить светлую тему" }).click();
      await page.reload(); await ready(page, "/profile");
      await audit(page, theme);
      await page.locator('.bottom-nav a[href="#/"]').click(); await ready(page, "/");
      await expect(page.locator("h1")).toHaveCount(0);
      await expect(page.locator(".home-announcement")).toHaveCount(5);
      await expect(page.locator(".home-results .region-progress")).toHaveAttribute("aria-label", "Посещено регионов: 0 из 89");
      assert.deepEqual(await page.locator(".home > *").evaluateAll((nodes) => nodes.map((n) => n.className)), ["home-announcements", "home-explore", "home-capitals capital-slider", "home-game", "home-about"]);
      await audit(page, theme); await shoot(page, prefix + "-home-guest-top");

      const strip=page.getByRole("region",{name:"Анонсы"});await strip.focus();await page.keyboard.press("End");
      assert.ok(await strip.evaluate(e=>e.scrollLeft>0));await strip.locator(".home-announcement").last().click();
      await ready(page,"/");await expect(strip.locator("a,button")).toHaveCount(0);
      await page.locator('.home-explore a[href="#/regions"]').click(); await ready(page, "/regions"); await back(page, "/");
      await page.locator('.home-capitals a').click(); await ready(page, "/city/Смоленск"); await back(page, "/");
      checks.push("guest home: static announcements, keyboard scrolling, regions and capitals");

      const game = page.getByRole("button", { name: "Об игре", exact: true });
      await game.click(); await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page.getByRole("dialog").locator("li")).toHaveCount(3);
      await expect(page.getByRole("dialog").getByRole("button", { name: "Играть" })).toBeDisabled();
      await audit(page, theme); await shoot(page, prefix + "-game-rules");
      await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(game).toBeFocused();
      await game.click(); await expect(page.getByRole("dialog")).toBeVisible(); await page.goBack();
      await expect(page.getByRole("dialog")).toHaveCount(0); await ready(page, "/"); await expect(game).toBeFocused();
      await game.click(); await page.getByRole("button", { name: "Закрыть", exact: true }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.locator(".home-about").click(); await ready(page, "/info"); await back(page, "/"); await expect(page.locator(".home-about")).toBeFocused();
      await shoot(page, prefix + "-home-bottom");
      checks.push("rules: Escape/back/close, restored focus; project return; no prizes on home");

      await seedParticipant(page); await page.reload(); await ready(page, "/"); const before = await snapshot(page);
      await expect(page.locator(".home-results a")).toHaveCount(0);
      await expect(page.locator(".home-results .region-progress")).toHaveAttribute("aria-label", "Посещено регионов: 1 из 89");
      await expect(page.locator(".home-announcement").first()).toContainText("Продолжить прогулку");
      await jump(page, "/profile"); await page.locator('.metric[href="#/rating"]').click(); await ready(page, "/rating"); await back(page, "/profile"); await jump(page, "/");
      await page.locator(".app-scroll").evaluate((e) => e.scrollTop = 0); await shoot(page, prefix + "-home-member-top");
      await jump(page, "/info");
      await page.evaluate(() => { location.hash = "/saved"; }); await ready(page, "/regions"); await expect(page).toHaveURL(ordinaryStart + "#/regions");
      await back(page, "/info");
      await page.goto(ordinaryStart + "#/saved"); await ready(page, "/regions");
      assert.deepEqual(await snapshot(page), before);
      checks.push("participant home totals/active walk; rank opens from profile; /saved replaces URL without history loop or data loss");

      const routes = ["/", "/regions", "/region/77", "/places", "/routes", "/city/Смоленск", "/place/p0-0", "/route/r0", "/material/city-pdf-2", "/profile", "/points", "/rating", "/achievements", "/photos", "/history", "/info", "/register", "/propose", "/admin", "/checkin/p0-0"];
      const audits = {};
      for (const route of routes) { await jump(page, route); audits[route] = await audit(page, theme); }
      await jump(page, "/profile"); const focus = await keyboardMember(page);
      await page.locator(".app-scroll").evaluate((e) => e.scrollTop = 0); await shoot(page, prefix + "-profile-member");
      await page.locator(".achievement-cell").first().click(); await expect(page.getByRole("dialog")).toBeVisible(); await audit(page, theme); await shoot(page, prefix + "-achievement");
      await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
      await jump(page, "/");
      await page.locator('.bottom-nav a[href="#/profile"]').click(); await ready(page, "/profile");
      await page.locator(".achievement-cell").nth(1).click();
      await page.getByRole("dialog").getByRole("button", { name: "Выбрать место", exact: true }).click();
      await ready(page, "/places"); await back(page, "/profile"); await back(page, "/");
      await jump(page,"/info");await page.locator(".faq summary").first().click();
      await expect(page.locator(".faq").first()).toHaveAttribute("open","");
      await expect(page.getByRole("button",{name:"Чат поддержки"})).toBeDisabled();
      assert.deepEqual(await snapshot(page), before);
      checks.push("20 routes: theme/surfaces/no overflow/no favorite UI; D19 forward/back; FAQ and disabled support; data unchanged");
      if (artifacts) await writeFile(`${artifacts}/${prefix}-results.json`, JSON.stringify({ checks, audits, focus }, null, 2));
    } catch (error) { await shoot(page, prefix + "-failure"); throw error; }
    finally { await context.close(); }
  });
}

test("theme storage failure keeps session choice and retries the same control", async () => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } }); const page = await context.newPage();
  try {
    await page.goto(ordinaryStart + "#/profile"); await finishIntro(page); await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.evaluate(() => { const original = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key === "club89-theme-v1") { Storage.prototype.setItem = original; throw Error("synthetic storage failure"); } return original.call(this, key, value); }; });
    await page.getByRole("button", { name: "Включить светлую тему" }).click();
    await expect(page.getByRole("alert")).toHaveText("Не удалось сохранить тему");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
    await page.getByRole("button", { name: "Повторить сохранение темы" }).click(); await expect(page.getByRole("alert")).toHaveCount(0);
    await page.reload(); await ready(page, "/profile"); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
    assert.equal((await snapshot(page)).profile, null);
  } finally { await context.close(); }
});
