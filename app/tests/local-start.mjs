// Earlier browser scenarios exercise a fresh, writable local profile.
export const appStart = new URL(process.env.K89_APP_URL || "http://127.0.0.1:5189");
const normal = new URL(appStart);
normal.searchParams.set("demo", "off");
export const ordinaryStart = normal.href;
export async function finishIntro(p) {
  const screen=p.locator('[data-screen="/onboarding"]');
  await screen.getByRole('button',{name:'Экран 4',exact:true}).click();
  await screen.getByRole('button',{name:'В путь!',exact:true}).click();
}

export async function dismissRegistrationReward(page) {
  const welcome = page.getByRole("dialog", { name: "Добро пожаловать в Клуб 89!" });
  await welcome.getByRole("button", { name: "Закрыть" }).click();
  await welcome.waitFor({ state: "detached" });
}

// Populate the local test profile through the same inputs a participant uses.
export async function fillRegistration(page) {
  const form = page.locator("form.registration");
  await form.getByLabel("Фамилия", { exact: true }).fill("Путешественник");
  await form.getByLabel("Имя", { exact: true }).fill("Алексей");
  await form.getByLabel("Дата рождения").fill("1995-06-15");
  await form.getByLabel("Регион", { exact: true }).fill("Москва");
  await form.getByLabel("Телефон").fill("+79990000000");
  await form.getByLabel("Email").fill("test@example.com");
  await form.getByLabel("ИНН").fill("500100732259");
  await form.getByLabel("СНИЛС").fill("11223344595");
}
