import assert from "node:assert/strict";
import { test, after } from "node:test";
import { appStart } from "./local-start.mjs";
const { chromium } = await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.K89_CHROME });
after(() => browser.close());

for (const [width, height] of [[320, 568], [375, 812], [390, 844], [562, 837]])
  for (const theme of ["light", "dark"]) {
    test(`Regions, stops and ranking at ${width} in ${theme}`, async () => {
      const p = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(5000);
      await p.addInitScript((t) => localStorage.setItem("club89-theme-v1", t), theme);
      const button = (name) => p.getByRole("button", { name, exact: true });
      const panel = p.getByRole("dialog");
      const stopLayout = async () => {
        const rows = await p.locator(".route-stops .stop").evaluateAll((stops) =>
          stops.map((stop) => {
            const rect = stop.getBoundingClientRect();
            const first = stop.querySelector("strong").getBoundingClientRect();
            const last = stop.querySelector("small").getBoundingClientRect();
            return {
              top: rect.top + stop.closest(".app-scroll").scrollTop,
              height: rect.height,
              paddingDifference: Math.abs((first.top - rect.top) - (rect.bottom - last.bottom)),
            };
          }),
        );
        assert.equal(rows.length, 2);
        assert.equal(rows[0].height, rows[1].height);
        for (const row of rows) assert.ok(row.paddingDifference < 1, "Visible text must be vertically centered");
        return rows;
      };
      const checkReset = async (option) => {
        const primary = panel.locator(".primary");
        const reset = panel.getByRole("button", { name: "Сбросить всё" });
        const before = await primary.boundingBox();
        await button(option).click();
        const box = await reset.boundingBox();
        assert.ok(box.y + box.height <= before.y);
        assert.deepEqual(await primary.boundingBox(), before);
        await reset.click();
        assert.equal(await reset.count(), 0);
        assert.deepEqual(await primary.boundingBox(), before);
        await button(option).click();
      };
      const apply = async (name) => {
        await button(name).click();
        await panel.waitFor({ state: "detached" });
        assert.ok(await p.locator(".filter-button:focus").count());
      };
      const closeSort = async (choice) => {
        await panel.getByRole("button", {name: choice, exact: true}).click();
        await panel.waitFor({state:"detached"});
        assert.equal(await p.locator(".sort-button:focus").count(), 1);
      };
      const checkTabs = async () => {
        const boxes = await p.locator(".photo-tabs button").evaluateAll((buttons) =>
          buttons.map((b) => b.getBoundingClientRect().toJSON()));
        assert.equal(boxes[1].left - boxes[0].right, 8);
        assert.equal(boxes[0].width, boxes[1].width);
      };
      const fit = async () => {
        const overflow = await p
          .locator(".app-scroll, dialog[open], .filter-choices, .rating-row, .route-card, .catalog-sort-row, .rating-heading, .photo-tabs")
          .evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
        assert.deepEqual(overflow, []);
      };
      const screenshot = async (name) => {
        if (process.env.K89_BROWSER_ARTIFACTS)
          await p.screenshot({ path: `${process.env.K89_BROWSER_ARTIFACTS}/${width}-${theme}-${name}.png` });
      };
      try {
        await p.goto(appStart.href);
        await p.locator(".home-explore .primary").click();
        await p.locator(".region-grid").waitFor();
        assert.deepEqual(await p.locator(".bottom-nav a").allTextContents(), [
          "Главная",
          "Регионы",
          "Задания",
          "Профиль",
        ]);
        assert.equal(await p.locator(".region-card").count(), 89);
        const regionBadge = (code) => p.locator(`[data-focus-id="region-card-${code}"] .reward-badge`);
        assert.equal(await regionBadge("25").innerText(), "0/50");
        assert.equal(await regionBadge("55").innerText(), "25/50");
        assert.equal(await regionBadge("50").innerText(), "Выполнено");
        assert.equal(await regionBadge("01").count(), 0);
        const search = p.getByRole("searchbox");
        const regionSort = p.locator(".catalog-sort-row .sort-button");
        const headings = p.locator(".catalog-region-heading");
        assert.deepEqual(await headings.allTextContents(), ["89 регионов"]);
        await screenshot("regions");
        await regionSort.click();
        await screenshot("region-options");
        await closeSort("По алфавиту");
        assert.equal(await p.locator(".region-card h2").first().innerText(), "Алтайский край");
        await regionSort.click();
        await p.keyboard.press("Escape");
        await panel.waitFor({state: "detached"});
        assert.equal(await regionSort.innerText(), "По алфавиту");
        await regionSort.click();
        await closeSort("По умолчанию");
        await search.fill("моск");
        assert.equal(await p.locator('[href="#/place/p4-0"] .reward-badge').innerText(), "Уже были");
        assert.equal(await p.locator('[href="#/place/p4-1"] .reward-badge').innerText(), "25");
        assert.deepEqual(await headings.allTextContents(), ["Маршруты", "Места", "Регионы"]);
        const styles = await headings.evaluateAll((items) => items.map((el) => {
          const { color, fontSize, fontWeight } = getComputedStyle(el);
          return [color, fontSize, fontWeight];
        }));
        assert.deepEqual(styles, [styles[0], styles[0], styles[0]]);
        await regionSort.first().click();
        await closeSort("Больше точек");
        assert.deepEqual(await regionSort.allTextContents(), ["Больше точек", "Сортировка", "Сортировка"]);
        await screenshot("moscow");
        await regionSort.first().click();
        await closeSort("По умолчанию");
        await search.fill("Пермь");
        assert.equal(await button("Сбросить всё").count(), 0);
        await button("Фильтры").click();
        assert.equal(await button("Сбросить всё").count(), 0);
        const choices = panel.locator(".filter-choices button");
        assert.deepEqual(await choices.allTextContents(), ["Все", "Места", "Маршруты"]);
        const widths = await choices.evaluateAll((items) => items.map((el) => el.getBoundingClientRect().width));
        assert.ok(Math.max(...widths) - Math.min(...widths) < 1);
        assert.ok(await choices.evaluateAll((items) => items.every((el) => el.scrollWidth <= el.clientWidth)));
        await checkReset("Маршруты");
        await fit();
        await screenshot("filter");
        await p.keyboard.press("Escape");
        await panel.waitFor({ state: "detached" });
        assert.equal(await search.inputValue(), "Пермь");
        await search.fill("");
        assert.equal(await p.locator(".region-card").count(), 89);
        await button("Фильтры").click();
        const region = panel.locator("select").nth(0);
        const city = panel.locator("select").nth(1);
        await region.selectOption("Республика Башкортостан");
        await fit();
        await screenshot("long-region");
        await panel.getByRole("button", {name: "Скрыть окно"}).click({position: {x: 40, y: 12}});
        await panel.waitFor({state: "detached"});
        assert.equal(await p.locator(".region-card").count(), 89);
        assert.equal(await p.locator(".filter-button:focus").count(), 1);
        await button("Фильтры").click();
        assert.equal(await region.inputValue(), "");
        await region.selectOption("Омская область");
        await city.selectOption("Омск");
        for (const kind of ["Места", "Все", "Маршруты"]) {
          await button(kind).click();
          assert.equal(await region.inputValue(), "Омская область");
          assert.deepEqual(await city.locator("option").allTextContents(), ["Все города", "Омск"]);
          assert.equal(await city.inputValue(), "Омск");
        }
        await panel.getByRole("checkbox").check();
        await region.selectOption("Республика Татарстан");
        assert.equal(await panel.getByRole("checkbox").count(), 0);
        assert.ok(await button("Маршруты").isDisabled());
        assert.equal(await button("Все").getAttribute("aria-pressed"), "true");
        assert.deepEqual(await city.locator("option").allTextContents(), ["Все города", "Казань"]);
        assert.equal(await city.inputValue(), "");
        await screenshot("no-routes");
        await apply("Показать результаты");
        assert.equal(await p.locator(".place-card").count(), 1);
        await button("Фильтры").click();
        assert.equal(await region.inputValue(), "Республика Татарстан");
        await region.selectOption("Московская область");
        assert.ok(await button("Маршруты").isEnabled());
        assert.equal(await panel.getByRole("checkbox").count(), 0);
        await panel.getByRole("button", { name: "Сбросить всё" }).click();
        await button("Маршруты").click();
        await apply("Показать результаты");
        assert.equal(await p.locator(".walk-feed .route-card").count(), 6);
        assert.equal(await p.locator(".place-card,.region-card").count(), 0);
        await fit();
        await search.fill("город искусства");
        const card = p.locator('[data-focus-id="walk-card-r2"]');
        assert.equal(await p.locator(".route-card").count(), 1);
        assert.equal(await card.getByRole("progressbar").getAttribute("aria-valuenow"), "1");
        await card.press("Enter");
        const status = p.locator('[data-screen^="/route/"] .reward-badge');
        assert.equal(await status.innerText(), "Не начат");
        assert.equal(await p.locator(".route-stops .icon").count(), 0);
        assert.equal(await status.locator("svg").count(), 0);
        const here = p.locator('.stop.current[aria-current="step"]:disabled');
        assert.equal(await here.count(), 0);
        await button("Начать маршрут").click();
        const next = button("Следующая точка"),
          prev = button("Предыдущая точка");
        await next.waitFor();
        assert.equal(await p.locator(".route-stops .icon").count(), 0);
        assert.equal(await p.locator(".stop-arrow").count(), 2);
        assert.equal(await status.innerText(), "В процессе");
        assert.equal(await status.locator(".reward-star").count(), 0);
        assert.equal(await status.locator(".icon svg").count(), 1);
        const clock = await status.locator(".icon svg").innerHTML();
        assert.equal(await here.count(), 1);
        assert.equal(await p.getByText("Вы сейчас здесь").count(), 0);
        assert.equal(await p.locator(".stop:first-child:disabled").count(), 1);
        assert.match(await here.locator("small").innerText(), /Уже были/);
        assert.equal(await p.locator(".header-proposal").count(), 1);
        const firstLayout = await stopLayout();
        assert.ok(await prev.isDisabled());
        await next.click();
        await p.locator(".stop-arrow.next:disabled").waitFor();
        assert.match(await p.locator(".current-stop h2").innerText(), /Набережная Камы/);
        assert.equal(await here.count(), 1);
        assert.ok(await p.locator(".stop:first-child").isEnabled());
        assert.match(await here.locator("small").innerText(), /Ещё не были/);
        assert.equal(await p.locator(".stop:nth-child(2):disabled").count(), 1);
        assert.deepEqual(await stopLayout(), firstLayout);
        await fit();
        await screenshot("stop");
        await prev.click();
        await p.locator(".stop-arrow.prev:disabled").waitFor();
        const box = await p.locator(".stop-slider").boundingBox();
        await p.mouse.move(box.x + box.width * 0.7, box.y + 40);
        await p.mouse.down();
        await p.mouse.move(box.x + box.width * 0.3, box.y + 40, { steps: 6 });
        await p.mouse.up();
        await p.locator(".stop-arrow.next:disabled").waitFor();
        assert.deepEqual(await stopLayout(), firstLayout);
        await p.goBack();
        await card.waitFor();
        assert.equal(await search.inputValue(), "город искусства");
        assert.equal(await p.locator(":focus").getAttribute("data-focus-id"), "walk-card-r2");
        await search.fill("несуществующая прогулка");
        await p.locator(".empty").waitFor();
        await button("Сбросить всё").click();
        assert.equal(await p.locator(".region-card").count(), 89);
        assert.equal(await button("Сбросить всё").count(), 0);
        await p.locator('.bottom-nav a[href="#/profile"]').click();
        await p.locator(".profile-form-link").waitFor();
        await screenshot("demo-profile");
        await p.locator('a[href="#/photos"]').click();
        await button("По регионам").click();
        await checkTabs();
        await fit();
        await screenshot("photos");
        assert.equal(await p.locator(".member-profile .metric, .member-profile .achievement-grid").count(), 0);
        await p.locator('.bottom-nav a[href="#/tasks"]').click();
        await p.locator(".tasks .achievement-grid").waitFor();
        await screenshot("tasks");
        assert.equal(await p.locator(".tasks .metric.white strong").innerText(), "525");
        assert.equal(await p.locator(".tasks .region-count").innerText(), "20");
        assert.equal(await p.locator('.tasks a[href="#/achievements"]').count(), 1);
        await fit();
        await p.locator('a[href="#/rating"]').click();
        await p.locator(".rating-list").waitFor();
        assert.equal(await p.locator(".rating-row").count(), 9);
        assert.equal(await p.locator(".bottom-nav a.active").innerText(), "Задания");
        assert.deepEqual(await p.locator(".rating-tabs button").allTextContents(), ["Общий рейтинг", "Среди друзей"]);
        await button("Среди друзей").click();
        assert.equal(await p.locator(".rating-row").count(), 5);
        await checkTabs();
        assert.equal(await p.locator(".filter-button").count(), 0);
        assert.equal(await p.getByText(/Ваше место/).count(), 0);
        assert.equal((await p.locator(".search").boundingBox()).width,
          (await p.locator(".rating-tabs").boundingBox()).width);
        await button("Сортировка").click();
        assert.equal(await panel.locator("button[aria-pressed=true]").innerText(), "По баллам");
        await screenshot("rating-options");
        await panel.getByRole("button", {name: "Скрыть окно"}).press("Enter");
        await panel.waitFor({state: "detached"});
        assert.equal(await p.locator(".sort-button:focus").count(), 1);
        await button("Сортировка").click();
        await closeSort("По числу вызовов");
        assert.equal(await p.locator(".rating-row").count(), 5);
        assert.equal(await p.locator(".rating-row.self .rating-rank").innerText(), "2");
        await fit();
        await screenshot("friends");
        await search.fill("демо");
        assert.equal(await p.locator(".rating-row").count(), 1);
        assert.equal(await p.locator(".rating-rank").innerText(), "2");
        await button("Общий рейтинг").click();
        assert.equal(await search.inputValue(), "");
        assert.equal(await p.locator(".rating-row").count(), 9);
        assert.equal(await p.locator(".rating-row.self .rating-rank").innerText(), "1");
        await button("Среди друзей").click();
        assert.equal(await search.inputValue(), "демо");
        assert.equal(await p.locator(".rating-rank").innerText(), "2");
        await search.fill("");
        await button("Сортировка").click();
        await closeSort("По числу регионов");
        await screenshot("rating-regions");
        await fit();
        assert.equal(await p.locator(".rating-row.self .rating-rank").innerText(), "1");
        await button("Сортировка").click();
        await closeSort("По баллам");
        assert.equal(await p.locator(".rating-row").count(), 5);
        await button("Общий рейтинг").click();
        assert.equal(await p.locator(".rating-row").count(), 9);
        await p.goto(appStart.href + "#/city/" + encodeURIComponent("Пермь"));
        const duration = p.locator(".city-walk .walk-meta");
        assert.equal(await duration.locator("svg").innerHTML(), clock);
        await duration.scrollIntoViewIfNeeded();
        await screenshot("clock");
        await p.locator(".city-walk .route-card-link").click();
        await p.locator('[data-screen="/route/r2"]').waitFor();
        assert.equal(await status.innerText(), "В процессе");
        await status.scrollIntoViewIfNeeded();
        await screenshot("in-progress");
        await p.goto(appStart.href + "#/route/r0");
        await p.locator('[data-screen="/route/r0"] .reward-check').waitFor();
        assert.equal(await status.innerText(), "Маршрут пройден");
        assert.equal(await status.locator(".reward-star, .icon").count(), 0);
        const wrappedLayout = await stopLayout();
        await p.locator(".stop").first().click();
        await p.locator(".stop:first-child.current").waitFor();
        assert.deepEqual(await stopLayout(), wrappedLayout);
        await screenshot("wrapped");
        await p.goto(appStart.href + "#/route/r1");
        await p.locator('[data-screen="/route/r1"] .stop.current').waitFor();
        await p.locator(".route-stops").scrollIntoViewIfNeeded();
        const omskLayout = await stopLayout();
        await screenshot("omsk");
        await p.locator(".stop").first().click();
        await p.locator(".stop:first-child.current").waitFor();
        assert.deepEqual(await stopLayout(), omskLayout);
        await screenshot("omsk-first");
        await p.goto(appStart.href + "#/register");
        await button("Гость").click();
        await p.goto(appStart.href + "#/regions?reset=1");
        assert.equal(await regionBadge("50").innerText(), "0/25");
        assert.equal(await regionBadge("55").innerText(), "0/50");
        await screenshot("guest-region-rewards");
        await p.goto(appStart.href + "#/regions?kind=places");
        await p.locator(".place-card").first().waitFor();
        assert.equal(await p.locator(".place-card .reward-star").count(), await p.locator(".place-card").count());
        await screenshot("guest-place-rewards");
        assert.deepEqual(errors, []);
      } catch (e) {
        await screenshot("failure");
        throw e;
      } finally {
        await p.close();
      }
    });
  }

test("Catalog sorting uses the selected list, remembers Back and handles denied location", async () => {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    geolocation: { latitude: 54.984, longitude: 73.367 },
    permissions: ["geolocation"],
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  const panel = p.getByRole("dialog", {name: "Сортировка"});
  const sort = p.locator(".catalog-sort-row .sort-button");
  const choose = async (name) => {
    await sort.click();
    await panel.getByRole("button", { name }).click();
    await panel.waitFor({ state: "detached" });
  };
  const shot = async (name) => {
    if (process.env.K89_BROWSER_ARTIFACTS)
      await p.screenshot({path: process.env.K89_BROWSER_ARTIFACTS + "/" + name + ".png"});
  };
  try {
    await p.goto(appStart.href + "#/regions");
    const firstRegion = p.locator(".region-card").first();
    await choose("По баллам");
    assert.equal(await firstRegion.getAttribute("href"), "#/region/25");
    await choose("Ближе ко мне");
    assert.equal(await firstRegion.getAttribute("href"), "#/region/55");
    await firstRegion.click();
    await p.locator('[data-screen="/region/55"]').waitFor();
    await p.goBack();
    assert.equal(await firstRegion.getAttribute("href"), "#/region/55");
    assert.equal(await sort.innerText(), "Ближе ко мне");
    const filter = p.getByRole("button", {name: "Фильтры"});
    const selectKind = async (kind) => {
      await filter.click();
      const filters = p.getByRole("dialog", {name:"Фильтры"});
      await filters.getByRole("button", {name:kind, exact:true}).click();
      await filters.getByRole("button", {name:"Показать результаты"}).click();
      await filters.waitFor({state:"detached"});
    };
    await selectKind("Места");
    assert.deepEqual(await p.locator(".catalog-region-heading").allTextContents(), ["Места"]);
    const firstPlace = p.locator(".place-card-link").first();
    await choose("По баллам");
    assert.equal(await firstPlace.getAttribute("href"), "#/place/p1-1");
    await shot("places-points");
    await choose("Ближе ко мне");
    assert.equal(await firstPlace.getAttribute("href"), "#/place/p1-0");
    await selectKind("Маршруты");
    assert.deepEqual(await p.locator(".catalog-region-heading").allTextContents(), ["Маршруты"]);
    const firstRoute = p.locator(".route-card-link").first();
    await choose("Ближе ко мне");
    assert.equal(await firstRoute.getAttribute("href"), "#/route/r1");
    await choose("По баллам");
    assert.equal(await firstRoute.getAttribute("href"), "#/route/r3");
    await shot("routes-points");
    await selectKind("Все");
    await p.getByRole("searchbox").fill("Омск");
    assert.deepEqual(await sort.allTextContents(), ["По баллам", "Ближе ко мне", "Ближе ко мне"]);
    await p.getByRole("searchbox").fill("");
    await p.context().clearPermissions();
    await p.context().grantPermissions([]);
    await sort.click();
    await panel.getByRole("button", {name:"Ближе ко мне"}).click();
    await panel.getByRole("alert").waitFor();
    assert.equal(await firstRegion.getAttribute("href"), "#/region/55");
    await shot("geo-denied");
    await panel.getByRole("button", {name:"Больше мест"}).click();
    await panel.waitFor({state:"detached"});
    assert.equal(await sort.innerText(), "Больше мест");
    assert.equal(await p.locator(".region-card").count(), 89);
  } finally {
    await p.close();
  }
});
