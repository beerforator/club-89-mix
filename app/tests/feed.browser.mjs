import assert from "node:assert/strict";
import { after, test } from "node:test";
import { appStart } from "./local-start.mjs";

const { chromium } = await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.K89_CHROME });
after(() => browser.close());

for (const [width, height] of [[320, 568], [375, 812], [390, 844], [561, 822]]) {
  for (const theme of ["light", "dark"]) {
    test(`Feed, game and theme controls at ${width} in ${theme}`, async () => {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      page.setDefaultTimeout(5000);
      await page.addInitScript(t => localStorage.setItem("club89-theme-v1", t), theme);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      const nav = name => page.locator(".bottom-nav").getByRole("link", { name, exact: true });
      const button = name => page.getByRole("button", { name, exact: true });
      const own = page.locator(".photo-grid button img");
      const shot = async (label) => {
        const clipped = await page.locator(".app-scroll, .bottom-nav a, .feed-post, .task-achievements, .game-art, .theme-picker")
          .evaluateAll(nodes => nodes.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className));
        assert.deepEqual(clipped, []);
        if (process.env.K89_BROWSER_ARTIFACTS) {
          await page.screenshot({ path: `${process.env.K89_BROWSER_ARTIFACTS}/${width}-${theme}-${label}.png` });
        }
      };
      try {
        await page.goto(appStart.href);
        await page.locator(".game-art img").evaluate(img => img.decode());
        await page.locator(".app-scroll").evaluate(el => el.scrollTop = el.scrollHeight);
        await shot("game");
        await nav("Лента").click();
        await page.locator(".feed-post img.photo").first().evaluate(img => img.decode());
        assert.equal(await nav("Лента").getAttribute("aria-current"), "page");
        assert.deepEqual(await page.locator(".feed-tabs button").allTextContents(), ["Все участники", "Мои друзья"]);
        const authors = () => page.locator(".feed-caption h2").allTextContents();
        const everyone = await authors();
        assert.equal(everyone.length, 7);
        assert.ok(!everyone.includes("Константин Константинов"));
        assert.equal(await page.locator(".feed-post img.photo").evaluateAll(items => new Set(items.map(i => i.src)).size), 7);
        assert.equal(await page.locator("#main-content button").count(), 2);
        assert.equal(await page.locator("input, .sort-button, .photo-grid").count(), 0);
        assert.equal(await page.locator(".feed-caption .feed-avatar img").count(), 7);
        assert.match(await page.locator(".feed-caption p").first().textContent(), /Канал Грибоедова/);
        await page.locator(".feed-avatar img").first().evaluate(img => img.decode());
        await shot("feed");
        await button("Мои друзья").click();
        const friends = await authors();
        assert.deepEqual(friends, ["Анна Озёрная", "Михаил Ветров", "Иван Полярный", "Мария Береговая"]);
        assert.ok(friends.every(name => everyone.includes(name)));
        await page.locator(".feed-post").nth(1).locator("img").evaluateAll(images => Promise.all(images.map(i=>i.decode())));
        await shot("friends");
        await button("Все участники").click();
        assert.deepEqual(await authors(), everyone);
        await nav("Профиль").click();
        await page.getByText("Константин Константинов", {exact:true}).waitFor();
        assert.equal(await page.locator(".avatar img").getAttribute("src"), "/images/demo-avatars/self.jpg");
        const picker = await page.locator(".theme-picker").boundingBox();
        assert.equal(picker.width, 64);
        assert.equal(picker.height, 26);
        assert.equal((await page.locator(".theme-picker input").first().boundingBox()).height, 44);
        await page.locator(".avatar img").evaluate(img => img.decode());
        await shot("picker");
        const other = theme === "light" ? "dark" : "light";
        const radio = value => page.locator(`.theme-picker input[value="${value}"]`);
        assert.ok(await radio(theme).isChecked());
        await radio(other).click();
        assert.ok(await radio(other).isChecked());
        assert.equal(await page.locator("html").getAttribute("data-theme"), other);
        await radio(other).press(theme === "light" ? "ArrowLeft" : "ArrowRight");
        assert.ok(await radio(theme).isChecked());
        assert.equal(await page.evaluate(() => localStorage.getItem("club89-theme-v1")), theme);
        await page.locator(".app-scroll").evaluate(el => el.scrollTop = el.scrollHeight);
        await shot("group");
        await page.locator('a[href="#/photos"]').click();
        await own.first().waitFor();
        assert.equal(await own.count(), 21);
        await own.evaluateAll(images => Promise.all(images.map(i => i.decode())));
        await shot("own");
        await own.first().click();
        await page.getByRole("dialog").waitFor();
        await button("Закрыть").click();
        await page.getByRole("dialog").waitFor({state:"detached"});
        await nav("Задания").click();
        await page.locator(".task-achievements").waitFor();
        await page.locator(".app-scroll").evaluate(el => el.scrollTop = el.scrollHeight);
        await shot("badges");
        await page.locator('a[href="#/rating"]').click();
        await page.locator(".rating-row.self .rating-avatar img").waitFor();
        assert.equal(await page.getByText("Вы", {exact: true}).count(), 0);
        await page.locator(".rating-avatar img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
        await shot("people");
        await page.locator(".app-scroll").evaluate(el => el.scrollTop = el.scrollHeight);
        await shot("people-last");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
}

test("Guest, participant without photos and first check-in", async () => {
  const p = await browser.newPage({viewport:{width:375,height:812}});
  p.setDefaultTimeout(5000);
  const open = path => p.goto(appStart.href + "#" + path);
  const click = name => p.getByRole("button", {name,exact:true}).click();
  try {
    for (const mode of ["Гость", "Участник без прогресса"]) {
      await open("/register");
      await click(mode);
      await open("/feed");
      await p.locator(".feed-post").first().waitFor();
      assert.equal(await p.locator(".feed-post").count(), 7);
      await click("Мои друзья");
      if (mode === "Гость") {
        await p.getByRole("button",{name:"Стать участником"}).waitFor();
        assert.equal(await p.locator(".feed-post").count(), 0);
      } else {
        assert.equal(await p.locator(".feed-post").count(), 4);
      }
      await click("Все участники");
    }
    await open("/checkin/p0-0");
    await click("Галерея");
    await click("Фото рядом с местом");
    await click("Подтвердить посещение");
    await click("Продолжить");
    await p.getByRole("dialog").waitFor({state:"detached"});
    await open("/feed");
    await p.locator(".feed-post").first().waitFor();
    assert.equal(await p.locator(".feed-post").count(), 7);
    assert.equal(await p.locator(".feed-avatar[data-person=self], .photo-grid").count(), 0);
    await open("/profile");
    await p.locator('a[href="#/photos"]').click();
    await p.locator(".photo-grid button img").first().waitFor();
    assert.equal(await p.locator(".photo-grid img").count(), 1);
    assert.equal(await p.locator(".photo-grid img").getAttribute("alt"), "Смоленская крепостная стена");
  } finally { await p.close(); }
});
