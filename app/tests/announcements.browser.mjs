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
async function ready(page, path) { await expect(page.locator(".app-frame")).toHaveAttribute("data-screen", path); }
for (const width of [320, 375, 390]) for (const theme of ["dark", "light"]) for (const walk of [false, true]) {
  test(`D005: ${width}px ${theme} ${walk ? "with" : "without"} walk`, async () => {
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : width === 375 ? 812 : 844 }, locale: "ru-RU" });
    await context.addInitScript((theme) => localStorage.setItem("club89-theme-v1", theme), theme);
    const page = await context.newPage(); page.setDefaultTimeout(7000);
    const name = `${width}-${theme}-${walk ? "walk" : "guest"}`, rows = [];
    try {
      if (artifacts) await mkdir(artifacts, { recursive: true });
      await page.goto(ordinaryStart + "#/places"); await finishIntro(page); await expect(page.getByRole("dialog")).toHaveCount(0);
      if (walk) {
        await page.evaluate(async () => {
          const { repository } = await import("/src/repository.ts"); const { emptyProfile } = await import("/src/domain.ts");
          const s = await repository.load(); await repository.save({ ...s, profile: { ...emptyProfile, firstName: "Тест", lastName: "Участник" }, steps: { r0: 0 } });
        });
        await page.reload(); await ready(page, "/regions");
      }
      await page.locator('.bottom-nav a[href="#/"]').click(); await ready(page, "/");
      const count = walk ? 6 : 5; await expect(page.locator(".home-announcement")).toHaveCount(count);
      const strip=page.getByRole("region",{name:"Анонсы"});
      await strip.focus();await expect(strip.locator("a,button,[tabindex]")).toHaveCount(0);
      for(const key of ["ArrowRight","End","ArrowLeft","Home"]){
        await page.keyboard.press(key);await expect(strip).toBeFocused();
        rows.push(await strip.evaluate(e=>e.scrollLeft));
      }
      assert.ok(rows[0]>0 && rows[1]>=rows[0] && rows[2]<rows[1] && rows[3]===0);
      await strip.locator(".home-announcement").first().click();await ready(page,"/");
      for(let i=0;i<5;i++){
        await page.evaluate(i=>location.hash="/material/city-reading-"+i,i);
        await page.waitForURL(u=>u.hash==="#/");await ready(page,"/");await expect(page.locator(".city-reading")).toHaveCount(0);
      }
      // A missing decorative image must retain the reserved space and action.
      const before = await page.locator(".home-game img").boundingBox();
      await page.route("**/game-art.png", (route) => route.abort()); await page.reload(); await ready(page, "/");
      await expect(page.locator(".home-game img")).toHaveCSS("visibility", "hidden");
      const after = await page.locator(".home-game img").evaluate((e) => ({ width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height }));
      assert.equal(after.width, before.width); assert.equal(after.height, before.height);
      await page.getByRole("button", { name: "Об игре", exact: true }).click(); await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: "Закрыть", exact: true }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
      if (artifacts) { await page.screenshot({ path: `${artifacts}/${name}-image-error.png` }); await writeFile(`${artifacts}/${name}.json`, JSON.stringify({ rows, image: after }, null, 2)); }
    } catch (error) { if (artifacts) await page.screenshot({ path: `${artifacts}/${name}-failure.png` }); throw error; }
    finally { await context.close(); }
  });
}
