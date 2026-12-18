import { finishIntro, ordinaryStart } from "./local-start.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { test } from "node:test";

// Run against the local dev server. Playwright may be supplied by the host app.
const { chromium } = await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");

const artifacts = process.env.K89_BROWSER_ARTIFACTS;

async function focusedGeometry(page, expected) {
  // Let native focus scrolling and the new slide's layout finish; never scroll
  // the target in the test, which would mask D002-1.
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  const geometry = await page.evaluate(() => {
    const button = document.activeElement;
    const rect = button.getBoundingClientRect();
    const scroller = document.querySelector(".app-scroll").getBoundingClientRect();
    const menu = document.querySelector(".bottom-nav").getBoundingClientRect();
    const style = getComputedStyle(button);
    const outline = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return {
      name: button.getAttribute("aria-label") || button.textContent.trim(),
      focusVisible: button.matches(":focus-visible"),
      rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
      outline,
      safe: { top: scroller.top, bottom: Math.min(scroller.bottom, menu.top), left: scroller.left, right: scroller.right },
      centerHitsButton: hit === button || button.contains(hit),
      scrollTop: document.querySelector(".app-scroll").scrollTop,
    };
  });
  assert.equal(geometry.name, expected);
  assert.ok(geometry.focusVisible, "keyboard focus outline must be visible");
  assert.ok(geometry.rect.top - geometry.outline >= geometry.safe.top, JSON.stringify(geometry));
  assert.ok(geometry.rect.bottom + geometry.outline <= geometry.safe.bottom, JSON.stringify(geometry));
  assert.ok(geometry.rect.left - geometry.outline >= geometry.safe.left, JSON.stringify(geometry));
  assert.ok(geometry.rect.right + geometry.outline <= geometry.safe.right, JSON.stringify(geometry));
  assert.ok(geometry.centerHitsButton, JSON.stringify(geometry));
  return geometry;
}

for (const width of [320, 375, 390]) {
  for (const images of [true, false]) {
    for (const theme of ["dark", "light"]) {
    test(`D002-1: ${width}px, ${theme}, images ${images ? "on" : "off"}`, async () => {
      const browser = await chromium.launch({
        headless: true,
        ...(process.env.K89_CHROME ? { executablePath: process.env.K89_CHROME } : {}),
      });
      const context = await browser.newContext({
        viewport: { width, height: width === 320 ? 568 : width === 375 ? 812 : 844 },
        locale: "ru-RU",
        timezoneId: "Europe/Moscow",
      });
      await context.addInitScript((theme) => localStorage.setItem("club89-theme-v1", theme), theme);
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      const measurements = [];
      const prefix = `${width}-${theme}-${images ? "images" : "no-images"}`;
      try {
        if (artifacts) await mkdir(artifacts, { recursive: true });
        if (!images) await page.route("**/images/onboarding/*", (route) => route.abort());
        await page.goto(ordinaryStart + "#/places");
        await finishIntro(page);
        await page.locator(".bottom-nav a[href='#/profile']").click();
        await page.locator(".intro-sequence.embedded").waitFor();
        const bounds = [];
        for (const slide of [2, 3, 4, 1]) {
          await page.getByRole("button", {name:"Экран "+slide, exact:true}).click();
          bounds.push(await page.locator(".intro-sequence.embedded").evaluate(section =>
            [".intro-panel", ".primary", ".intro-dots"].map(selector => {
              const b = section.querySelector(selector).getBoundingClientRect();
              return [b.width, b.height, b.left, b.top-section.getBoundingClientRect().top];
            })));
        }
        for (const box of bounds) assert.deepEqual(box, bounds[0]);
        const carouselUrl = page.url();
        const historyLength = await page.evaluate(() => history.length);
        await page.locator(".app-scroll").evaluate((element) => element.scrollTo(0, 0));
        await page.locator(".app-header .back").focus();
        assert.equal(await page.locator(".app-scroll").evaluate((element) => element.scrollTop), 0);
        assert.equal(await page.locator(".header-proposal").count(), 0);
        const themeName = theme === "dark" ? "Тёмная тема" : "Светлая тема";
        const steps = [
          ["Tab",themeName,1],["Tab","Стать участником",1],
          ...[1,2,3,4].map(n=>["Tab","Экран "+n,1]),["Shift+Tab","Экран 3",1],["Space","Экран 3",3]
        ];
        for (let i = 0; i < steps.length; i++) {
          const [key, name, slide] = steps[i];
          await page.keyboard.press(key);
          const geometry = await focusedGeometry(page, name);
          assert.equal(await page.locator(".intro-dots [aria-current]").getAttribute("aria-label"),"Экран "+slide);
          assert.equal(page.url(), carouselUrl);
          assert.equal(await page.evaluate(() => history.length), historyLength);
          measurements.push({ step: i + 1, key, slide, ...geometry });
          if (artifacts && [0, 2, 3, 8].includes(i)) {
            await page.screenshot({ path: `${artifacts}/${prefix}-step${i + 1}.png` });
          }
        }
        assert.ok(await page.evaluate(() => {
          const scroller = document.querySelector(".app-scroll");
          return scroller.scrollWidth <= scroller.clientWidth && document.documentElement.scrollWidth <= innerWidth;
        }));
      } catch (error) {
        if (artifacts) {
          await page.screenshot({ path: `${artifacts}/${prefix}-failure.png` });
        }
        throw error;
      } finally {
        if (artifacts) await writeFile(`${artifacts}/${prefix}.json`, JSON.stringify(measurements, null, 2));
        await browser.close();
      }
    });
  }
}
}
