import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { appStart, dismissRegistrationReward, finishIntro, fillRegistration, ordinaryStart } from "./local-start.mjs";

const { chromium } = await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.K89_CHROME });
after(() => browser.close());

for (const [width, height] of [[320, 568], [375, 812], [390, 844]]) {
  for (const theme of ["light", "dark"]) {
    test(`First registration, FAQ and header at ${width} in ${theme}`, async () => {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((t) => localStorage.setItem("club89-theme-v1", t), theme);
      const button = (name) => page.getByRole("button", { name, exact: true });
      const screen = (name) => page.locator(`[data-screen="${name}"]`).waitFor();
      const proposal = page.locator(".header-proposal");
      const welcome = page.getByRole("dialog", { name: "Добро пожаловать в Клуб 89!" });
      const shot = async (name) => {
        const overflow = await page.locator(".app-header, .app-scroll, .faq-invitation, dialog[open]")
          .evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
        assert.deepEqual(overflow, []);
        if (process.env.K89_BROWSER_ARTIFACTS)
          await page.screenshot({ path: `${process.env.K89_BROWSER_ARTIFACTS}/${width}-${theme}-${name}.png` });
      };
      try {
        await page.goto(ordinaryStart);
        await screen("/onboarding");
        assert.equal(await proposal.count(), 0);
        await finishIntro(page);
        await proposal.click();
        await page.getByRole("dialog", { name: "Предложить место" }).waitFor();
        await shot("proposal-guest");
        await button("Закрыть").click();
        await page.locator("dialog").waitFor({state: "detached"});
        await page.locator('.home-about').click();
        await screen("/info");
        assert.equal(await proposal.count(), 1);
        assert.match(await page.locator(".faq-invitation").innerText(), /топ-100.*шанс выиграть/);
        await shot("guest");
        await page.locator(".faq-invitation button").click();
        await screen("/register");
        assert.equal(await button("Заполнить демоданные").count(), 0);
        await fillRegistration(page);
        await button("Сохранить анкету").click();
        await page.getByText("Нужно согласие").waitFor();
        assert.equal(await welcome.count(), 0);
        await page.getByLabel("Сохранить данные анкеты на этом устройстве").check();
        await button("Сохранить анкету").click();
        await welcome.waitFor();
        await welcome.locator("h2 .brand").evaluate((img) => img.decode());
        assert.equal(await welcome.locator(".welcome-prize .reward-star").count(), 1);
        assert.equal(await welcome.locator(".welcome-prize strong").textContent(), "100");
        assert.equal(await welcome.locator(".welcome-actions button").count(), 1);
        assert.equal(await welcome.locator(".primary").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(101, 81, 220)");
        assert.ok(await welcome.evaluate((d) => d.scrollHeight <= d.clientHeight + 1));
        assert.match(await welcome.innerText(), /100 баллов/);
        assert.deepEqual(await welcome.boundingBox(), await page.locator(".app-scroll").boundingBox());
        assert.equal(await proposal.count(), 0);
        const paragraph = await welcome.locator(".welcome-reward p").last().boundingBox();
        const cta = await welcome.locator(".registration-actions button").boundingBox();
        const spacing = cta.y - paragraph.y - paragraph.height;
        assert.ok(spacing >= 15 && spacing <= 25, "Gap below registration copy " + spacing);
        await shot("welcome");
        if (width === 320) {
          if (theme === "light") await page.goBack();
          else await page.keyboard.press("Escape");
        } else {
          await button("Заработать еще больше баллов").click();
          await screen("/tasks");
          assert.equal(new URL(page.url()).hash, "#/tasks");
          await page.locator('.bottom-nav a[href="#/profile"]').click();
        }
        await welcome.waitFor({ state: "detached" });
        await screen("/profile");
        assert.equal(await proposal.count(), 1);
        assert.equal(await page.locator(".metric, .achievement-grid, .region-progress").count(), 0);
        assert.equal(await page.getByText("Мои места").count(), 0);
        await shot("profile");
        await proposal.click();
        await screen("/propose");
        assert.equal(await proposal.count(), 1);
        await button("Назад").click();
        await screen("/profile");
        await page.getByRole("link", { name: "Моя анкета" }).click();
        await screen("/register");
        assert.equal(await proposal.count(), 0);
        await button("Сохранить анкету").click();
        await screen("/profile");
        assert.equal(await welcome.count(), 0);
        await page.locator('.bottom-nav a[href="#/tasks"]').click();
        await screen("/tasks");
        assert.equal(await page.locator(".metric.white strong").innerText(), "100");
        await page.locator('a[href="#/points"]').click();
        await page.reload();
        await screen("/points");
        assert.equal(await proposal.count(), 1);
        assert.equal(await page.locator(".points-total strong").innerText(), "100");
        assert.equal(await page.locator(".points-list > *").count(), 1);
        assert.equal(await page.locator(".points-list a").count(), 0);
        assert.match(await page.locator(".points-list").innerText(), /Регистрация в Клубе 89/);
        await page.goto(ordinaryStart + "#/info");
        await screen("/info");
        assert.equal(await proposal.count(), 1);
        await shot("member");
        await button("Заработать баллы").click();
        await screen("/tasks");
        assert.equal(await proposal.count(), 1);
        assert.equal(new URL(page.url()).hash, "#/tasks");
        await page.locator('.bottom-nav a[href="#/"]').click();
        await screen("/");
        assert.equal(await proposal.count(), 1);
        await shot("home");
        const gaps = await page.locator(".home > *").evaluateAll((blocks) =>
          blocks.slice(1).map((b, i) => b.getBoundingClientRect().top - blocks[i].getBoundingClientRect().bottom)
        );
        assert.ok(gaps.every((gap) => gap >= 6 && gap <= 16), JSON.stringify(gaps));
        await button("Найди регион").click();
        await page.getByRole("dialog", { name: "Как играть" }).waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await page.close();
      }
    });
  }
}

test("Demo roles and registration with a pending check-in", async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(5000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const proposal = page.locator(".header-proposal");
  try {
    await page.goto(appStart.href + "#/register");
    await button("Иностранный гражданин").click();
    await page.locator('[data-screen="/profile"]').waitFor();
    assert.equal(await proposal.count(), 0);
    await page.locator('.bottom-nav a[href="#/"]').click();
    await proposal.click();
    await button("Заполнить анкету").click();
    await button("Заполнить демоданные").click();
    assert.equal(await page.getByLabel("Вы гражданин РФ?").inputValue(), "false");
    assert.equal(await page.getByLabel("У меня есть регистрация в РФ").isChecked(), false);
    await button("Гость").click();
    await page.goto(appStart.href + "#/place/p0-0");
    await button("Сделать фото").click();
    await button("Стать участником").click();
    await fillRegistration(page);
    await page.getByLabel("Вы гражданин РФ?").selectOption("false");
    await page.getByLabel("У меня есть регистрация в РФ").check();
    await button("Сохранить анкету").click();
    await page.locator(".welcome-reward").waitFor();
    await button("Закрыть").click();
    await page.locator(".camera-demo").waitFor();
    await page.locator("dialog").waitFor({ state: "detached" });
    assert.equal(await proposal.count(), 1);
    await page.goto(appStart.href + "#/tasks");
    assert.equal(await page.locator(".metric.white strong").innerText(), "100");
    await proposal.click();
    await page.getByRole("dialog", {name: "Предложить место"}).waitFor();
    await button("Заполнить анкету").click();
    assert.equal(await page.getByLabel("Вы гражданин РФ?").inputValue(), "false");
    assert.equal(await proposal.count(), 0);
  } finally {
    await page.close();
  }
});

for (const [width, height, theme] of [[320, 568, "light"], [375, 812, "dark"], [561, 822, "light"]]) {
  test(`Guest registration and earned badges at ${width} in ${theme}`, async () => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    await page.addInitScript((t) => localStorage.setItem("club89-theme-v1", t), theme);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const award = page.getByRole("dialog", { name: "Новое достижение!" });
    const shot = async (name) => {
      if (process.env.K89_BROWSER_ARTIFACTS)
        await page.screenshot({ path: `${process.env.K89_BROWSER_ARTIFACTS}/${width}-${theme}-${name}.png` });
    };
    const visit = async (id, replace = false) => {
      await page.goto(appStart.href + "#/checkin/" + id);
      await button("Галерея").click();
      await button("Фото рядом с местом").click();
      await button(replace ? "Обновить фото" : "Подтвердить посещение").click();
      await page.locator(`[data-screen="/place/${id}"]`).waitFor();
    };
    try {
      await page.goto(appStart.href + "#/register");
      await button("Гость").click();
      await page.goto(appStart.href + "#/profile");
      await button("Стать участником").waitFor();
      assert.equal(await page.locator(".profile-form-link").count(), 0);
      const cta = await button("Стать участником").boundingBox();
      const nav = await page.locator(".bottom-nav").boundingBox();
      assert.ok(cta.y + cta.height <= nav.y);
      await shot("guest-profile");
      await button("Экран 2").click();
      await button("Стать участником").click();
      await button("Заполнить демоданные").click();
      assert.equal(await page.getByLabel("Имя", { exact: true }).inputValue(), "Алексей");
      await shot("demo-fill");
      await button("Сохранить анкету").click();
      await page.locator(".welcome-reward").waitFor();
      await button("Закрыть").click();
      await page.locator("dialog").waitFor({ state: "detached" });
      await page.locator(".profile-form-link").waitFor();
      await visit("p0-0");
      await award.waitFor();
      assert.match(await award.innerText(), /Первый шаг/);
      assert.match(await award.innerText(), /\+25 баллов за посещение/);
      await award.locator(".achievement-art img").evaluate((img) => img.decode());
      assert.equal(await award.locator(".reward-star").count(), 1);
      assert.equal(await page.locator(".header-proposal").count(), 0);
      assert.ok(await award.evaluate((d) => d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth));
      await shot("first-award");
      await button("Продолжить").click();
      await award.waitFor({ state: "detached" });
      assert.equal(new URL(page.url()).hash, "#/place/p0-0");
      await visit("p0-0", true);
      await page.getByText("Фото обновлено", { exact: true }).waitFor();
      assert.equal(await award.count(), 0);
      for (const id of ["p0-1", "p1-0", "p2-0", "p3-0"]) {
        await visit(id);
        assert.equal(await award.count(), 0);
      }
      await visit("p4-0");
      await award.waitFor();
      assert.match(await award.innerText(), /Новые горизонты/);
      await award.locator(".achievement-art img").evaluate((img) => img.decode());
      await shot("fifth-award");
      await button("Мои достижения").click();
      await page.locator('[data-screen="/achievements"]').waitFor();
      await page.goBack();
      await page.locator('[data-screen="/place/p4-0"]').waitFor();
      assert.equal(await award.count(), 0);
      await page.goto(appStart.href + "#/points");
      assert.equal(await page.locator(".points-total strong").innerText(), "250");
      assert.equal(await page.locator(".points-list > *").count(), 7);
    } finally {
      await page.close();
    }
  });
}

test("Stored check-ins celebrate only after a successful save and never on reload", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const award = page.getByRole("dialog", { name: "Новое достижение!" });
  try {
    await page.goto(ordinaryStart + "#/register");
    await finishIntro(page);
    await fillRegistration(page);
    await page.getByLabel("Сохранить данные анкеты на этом устройстве").check();
    await button("Сохранить анкету").click();
    await dismissRegistrationReward(page);
    await page.goto(ordinaryStart + "#/checkin/p0-0");
    const photo = fileURLToPath(new URL("../public/images/figma/kamchatka.webp", import.meta.url));
    await page.locator('input[type="file"]').setInputFiles(photo);
    await button("Выбрать удалённую точку").click();
    await button("Подтвердить посещение").click();
    await page.getByText(/До места больше 500 метров/).first().waitFor();
    assert.equal(await award.count(), 0);
    await button("Закрыть ошибку").click();
    await button("Выбрать точку у места").click();
    await button("Подтвердить посещение").click();
    await award.waitFor();
    await page.keyboard.press("Escape");
    await award.waitFor({ state: "detached" });
    await page.locator('[data-screen="/profile"]').waitFor();
    await page.reload();
    await page.locator(".profile-form-link").waitFor();
    assert.equal(await award.count(), 0);
    await page.goto(ordinaryStart + "#/points");
    assert.equal(await page.locator(".points-total strong").innerText(), "125");
  } finally {
    await page.close();
  }
});

test("A guest can return to a pending proposal after closing the welcome screen", async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(5000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  try {
    await page.goto(ordinaryStart);
    await finishIntro(page);
    await button("Предложить место").click();
    await button("Заполнить анкету").click();
    await fillRegistration(page);
    await page.getByLabel("Сохранить данные анкеты на этом устройстве").check();
    await button("Сохранить анкету").click();
    await page.locator(".welcome-reward").waitFor();
    await button("Закрыть").click();
    await page.locator("dialog").waitFor({ state: "detached" });
    await page.locator('[data-screen="/propose"] form').waitFor();
    const name = page.locator("form input").first();
    await name.fill("Тестовое место");
    await button("Предложить место").click();
    assert.equal(await name.inputValue(), "Тестовое место");
    await page.locator('.bottom-nav a[href="#/tasks"]').click();
    assert.equal(await page.locator(".metric.white strong").innerText(), "100");
  } finally {
    await page.close();
  }
});

test("Tasks offer a visit, open both achievement views and keep the global plus available", async () => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(5000);
  const tasks = page.locator('.bottom-nav a[href="#/tasks"]');
  try {
    await page.goto(appStart.href + "#/tasks");
    for (const path of ["/tasks", "/achievements"]) {
      await page.locator(`[data-screen="${path}"]`).waitFor();
      assert.equal(await tasks.getAttribute("aria-current"), "page");
      await page.locator(".achievement-grid button").first().click();
      await page.locator("dialog .achievement-earned").waitFor();
      await page.getByRole("button", { name: "Закрыть", exact: true }).click();
      await page.locator("dialog").waitFor({ state: "detached" });
      if (path === "/tasks") await page.locator('a[href="#/achievements"]').click();
    }
    await page.locator(".header-proposal").click();
    await page.locator('[data-screen="/propose"] form').waitFor();
    await tasks.click();
    await page.locator(".visit-task").click();
    await page.locator(".place-card").first().waitFor();
    assert.equal(await page.locator(".route-card, .region-card").count(), 0);
    await page.locator(".header-proposal").click();
    await page.locator('[data-screen="/propose"] form').waitFor();
    await page.goBack();
    await page.locator(".place-card").first().waitFor();
  } finally {
    await page.close();
  }
});
