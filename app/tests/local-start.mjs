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
