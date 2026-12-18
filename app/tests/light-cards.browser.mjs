import { after, test } from "node:test";
import assert from "node:assert/strict";
import { appStart } from "./local-start.mjs";

const { chromium } = await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.K89_CHROME });
after(() => browser.close());

function luminance(rgb) {
  return rgb.match(/\d+/g).slice(0, 3)
    .map((v) => Number(v) / 255)
    .map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
}

for (const theme of ["light", "dark"]) {
  test(`Card surfaces, text contrast and selection in ${theme} mode`, async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    await page.addInitScript((t) => localStorage.setItem("club89-theme-v1", t), theme);
    const light = theme === "light";
    const white = "rgb(255, 255, 255)";
    const panel = light ? white : "rgb(48, 49, 44)";
    const accent = light ? "rgb(101, 81, 220)" : "rgb(222, 240, 128)";
    const visit = async (path) => {
      await page.goto(appStart.href + "#" + encodeURI(path));
      await page.locator(`[data-screen="${encodeURI(path.split("?")[0])}"]`).waitFor();
    };
    const style = (selector) => page.locator(selector).first().evaluate((el) => {
      const c = getComputedStyle(el);
      return { bg: c.backgroundColor, ink: c.color, border: c.borderTop, shadow: c.boxShadow };
    });
    try {
      await visit("/points");
      const reference = await style(".points-list > *");
      assert.equal(reference.bg, panel);
      const line = "rgb(232, 234, 242)";
      if (light) assert.equal(reference.border, "1px solid " + line);
      const card = async (selector, text = selector) => {
        const c = await style(selector);
        assert.equal(c.bg, reference.bg, selector);
        if (light) {
          assert.ok(c.border === reference.border || c.shadow.includes(line + " 0px 0px 0px 1px"), selector);
        } else {
          assert.ok(!c.shadow.includes(line), selector);
        }
        const fg = luminance((await style(text)).ink), bg = luminance(c.bg);
        const ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
        assert.ok(ratio >= 4.5, `${text} contrast ${ratio.toFixed(2)}`);
      };

      await visit("/");
      await card(".home-game", ".home-game h2");
      await card(".home-explore", ".home-explore h2");
      await card(".capital-slider", ".capital-slide-copy p");
      await card(".home-about");
      assert.equal((await style(".bottom-nav")).bg, panel);
      assert.notEqual((await style(".home-announcement")).bg, panel);
      assert.equal((await style(".capital-photo-year")).bg, white);
      const primary = await style(".home-game .primary");
      assert.equal(primary.bg, accent);
      const plus = await style(".header-proposal .icon");
      assert.equal(plus.bg, accent);
      assert.equal(plus.ink, primary.ink);

      await visit("/regions?reset=1");
      await card(".region-card");
      assert.equal((await style(".region-card .reward-badge")).bg, panel);
      await visit("/region/55");
      await card(".region-meter");
      await card(".collection-link", ".collection-link h2");
      await card(".place-card", ".place-card h3");
      await card(".route-card", ".route-count");
      await visit("/city/Омск");
      await card(".city-walk", ".route-count");
      await card(".activity-demo", ".activity-demo small");
      await visit("/route/r1");
      await card(".current-stop", ".current-stop p");
      await card(".stop:not(.current)", ".stop:not(.current) small");
      assert.equal((await style(".stop.current")).border, "1px solid " + accent);

      await visit("/tasks");
      await card(".visit-task", ".visit-task p");
      await card(".task-achievements", ".achievement-name");
      await visit("/feed");
      assert.equal((await style(".feed-caption h2")).ink, white);
      assert.equal((await style(".feed-caption p")).ink, white);
      assert.equal(await page.locator(".feed-post header, .feed-pin").count(), 0);
      await visit("/tasks");
      if (light) await card(".metric.white");
      else assert.equal((await style(".metric.white")).bg, white);
      assert.notEqual((await style(".metric.lavender")).bg, panel);
      await visit("/rating");
      await card(".rating-row:not(.self)", ".rating-row:not(.self) b");
      assert.notEqual((await style(".rating-row.self")).bg, panel);
      assert.notEqual((await style(".rank-4")).bg, panel);
      assert.equal((await style('.rating-tabs [aria-pressed="true"]')).bg, accent);

      await visit("/profile");
      await card(".profile-form-link");
      const vk = await style(".profile-vk");
      assert.notEqual(vk.bg, panel);
      assert.notEqual(vk.bg, accent);
      const ink = luminance((await style(".profile-vk p")).ink), bg = luminance(vk.bg);
      assert.ok((Math.max(ink,bg)+.05)/(Math.min(ink,bg)+.05) >= 4.5);
      assert.notEqual((await style(".profile-vk-mark")).bg, panel);
      await visit("/info");
      await page.locator(".faq summary").first().click();
      await card(".faq[open]", ".faq[open] p");
      await card(".paper", ".paper p");
      await visit("/propose");
      await card(".paper.form");
      await visit("/register");
      await card(".registration");
      await page.getByRole("button", { name: "Гость", exact: true }).click();
      await visit("/profile");
      await card(".intro-panel", ".intro-panel p");
      await visit("/tasks");
      await card(".guest-card", ".guest-card p");
    } finally {
      await page.close();
    }
  });
}
