import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { appStart } from "./local-start.mjs";
const { chromium } = await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");
const live = appStart.hostname === "club-89-mix.onrender.com";
const invite = live ? (await readFile(new URL("../../analysis/club89-review-link.txt",import.meta.url),"utf8")).trim()
  : appStart.origin+"/#/?review="+"a".repeat(48);
const capture = async (p,name)=>{
  if(process.env.K89_BROWSER_ARTIFACTS) await p.screenshot({path:process.env.K89_BROWSER_ARTIFACTS+"/"+(live?"live":"dev")+"-"+name+".png"});
};
test("Private invitation, two independent authors, anchors, export and deletion",async()=>{
  const b=await chromium.launch({executablePath:process.env.K89_CHROME});
  const p=await b.newPage({viewport:{width:561,height:822}});
  const q=await b.newPage({viewport:{width:320,height:568}});
  const errors=[];
  for(const page of [p,q]){
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
  }
  const button=(page,name)=>page.getByRole("button",{name,exact:true});
  const click=(page,name)=>button(page,name).click();
  const open=async page=>{await click(page,"Комментарии");await page.locator(".review-panel").waitFor()};
  const panel=p.locator(".review-panel");
  const body="Проверка привязки "+Date.now();
  const article = page => page.locator(".review-panel article").filter({hasText:body});
  try {
    await p.goto(appStart.origin+"/");
    await p.locator(".app-header").waitFor();
    assert.equal(await button(p,"Комментарии").count(),0);
    await p.addInitScript(()=>localStorage.setItem("club89-theme-v1","light"));
    await p.goto(invite);
    // A direct invite can also be opened from an existing tab.
    await p.locator(".review-trigger").waitFor();
    assert.ok(p.url() === invite, "Direct invitation must remain shareable");
    await p.locator('.bottom-nav a[href="#/regions"]').click();
    await p.locator('[data-screen="/regions"]').waitFor();
    const shared=p.url();
    assert.ok(shared.includes("#/regions?review="));
    await q.goto(shared);
    await q.locator('[data-screen="/regions"] .review-trigger').waitFor();
    await q.reload();
    await q.locator('[data-screen="/regions"] .review-trigger').waitFor();
    await q.locator('.bottom-nav a[href="#/"]').click();
    await q.locator('[data-screen="/"] .review-trigger').waitFor();
    await p.goBack();
    await p.locator('[data-screen="/"] .review-trigger').waitFor();
    assert.ok(p.url() === invite && q.url() === invite, "Both tabs can still share the invitation");
    await capture(p,"home");
    await open(p);
    await click(p,"Указать на экране");
    await capture(p,"choose");
    await p.locator(".home-explore a").click();
    assert.equal(await p.locator(".app-frame").getAttribute("data-screen"),"/");
    await panel.locator("input").fill("Проверка интерфейса");
    await panel.locator("textarea").fill(body);
    await capture(p,"write");
    await click(p,"Отправить");
    await article(p).waitFor({timeout:92000});
    await capture(p,"list");
    await open(q);
    await article(q).waitFor({timeout:92000});
    assert.equal(await article(q).getByText("Удалить",{exact:true}).count(),0);
    await capture(q,"phone");
    await article(p).getByText("Изменить",{exact:true}).click();
    await panel.locator("textarea").fill(body+" (изменено)");
    await click(p,"Сохранить");
    await article(p).getByText(body+" (изменено)",{exact:true}).waitFor();
    await click(q,"Обновить");
    await article(q).getByText(body+" (изменено)",{exact:true}).waitFor();
    await article(q).locator(".review-link").click();
    await q.locator(".home-explore a.review-target").waitFor();
    await capture(q,"target");
    const download = p.waitForEvent("download");
    await click(p,"Скачать все");
    const json=await readFile(await (await download).path(),"utf8");
    assert(!json.includes("review=") && JSON.parse(json).some(n=>n.body===body+" (изменено)"));
    await article(p).getByText("Удалить",{exact:true}).click();
    await click(p,"Удалить");
    await article(p).waitFor({state:"detached"});
    await click(q,"К списку");
    await article(q).waitFor({state:"detached"});
    await click(p,"Закрыть комментарии");
    await p.locator(".bottom-nav a[href='#/regions']").click();
    await click(p,"Фильтры");
    await p.locator(".sheet .review-trigger").waitFor();
    await p.locator(".sheet").evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    await capture(p,"filters");
    await open(p);
    await click(p,"Указать на экране");
    await p.locator(".sheet h2").click();
    await panel.locator("textarea").waitFor();
    await click(p,"Отмена");
    await click(p,"Закрыть комментарии");
    assert.equal(await p.locator(".sheet[open]").count(),1);
    await click(p,"Закрыть");
    await p.locator(".sheet[open]").waitFor({state:"detached"});
    await p.locator('.bottom-nav a[href="#/tasks"]').click();
    await p.locator('.visit-task').click();
    await p.locator('[data-screen="/regions"] .review-trigger').waitFor();
    assert.ok(p.url().includes("#/regions?kind=places&review="));
    await p.reload();
    await p.locator('[data-screen="/regions"] .review-trigger').waitFor();
    await p.locator(".place-card-link").first().waitFor();
    await p.goto(appStart.origin+"/#/register");
    await click(p,"Гость");
    await click(p,"Заполнить демоданные");
    await click(p,"Сохранить анкету");
    await p.locator(".sheet .welcome-prize").waitFor();
    await p.locator(".sheet .review-trigger").waitFor();
    assert.ok(p.url().includes("#/profile?review="));
    await click(p,"Заработать еще больше баллов");
    await p.locator('[data-screen="/tasks"] .review-trigger').waitFor();
    assert.ok(p.url().includes("#/tasks?review="));
    assert.deepEqual(errors,[]);
  } catch(e) {
    await capture(p,"error");
    await capture(q,"error2");
    console.error(errors, await p.locator(".review-panel [role=alert]").allTextContents());
    throw e;
  } finally {
    // Remove only our temporary test comment if a later assertion failed.
    try {
      if (await article(p).count()) {
        await article(p).getByText("Удалить",{exact:true}).click();
        await click(p,"Удалить");
        await article(p).waitFor({state:"detached"});
      }
    } finally { await b.close(); }
  }
});
