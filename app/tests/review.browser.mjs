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
  const card = (page, text=body) => page.locator(".review-card").filter({hasText:text});
  const message = (page,text) => page.locator(".review-bubble").filter({hasText:text});
  const discuss = async (page,text=body)=>{
    await card(page,text).locator("button").click();
    await message(page,text).waitFor();
  };
  const edit = (page,text) => message(page,text).getByRole("button",{name:"Изменить"}).click();
  const remove = async (page,text)=>{
    await edit(page,text);
    await click(page,"Удалить");
    await click(page,"Удалить");
  };
  const answer = page => page.getByRole("textbox",{name:"Ответ"});
  const reply = async (page,text)=>{
    await answer(page).fill(text);
    await click(page,"Отправить ответ");
    await message(page,text).waitFor();
    assert.equal(await answer(page).inputValue(),"");
  };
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
    await card(p).waitFor({timeout:92000});
    await capture(p,"list");
    await open(q);
    await card(q).waitFor({timeout:92000});
    assert.doesNotMatch(await card(q).innerText(),/·| px|Светлая|С прогрессом/);
    await capture(q,"phone");
    await discuss(p);
    await edit(p,body);
    await panel.locator("textarea").fill(body+" (изменено)");
    await click(p,"Сохранить");
    await message(p,body+" (изменено)").waitFor();
    await click(q,"Обновить");
    await discuss(q,body+" (изменено)");
    assert.equal(await button(q,"Изменить").count(),0);
    await click(q,"Показать на экране");
    await q.locator(".home-explore a.review-target").waitFor();
    await capture(q,"target");
    await click(q,"К обсуждению");
    await message(q,body).waitFor();
    if (!live) {
      await q.getByRole("textbox",{name:"Ваше имя"}).fill("Илья");
      await reply(q,"Можем сдвинуть кнопку выше?");
      await message(p,"Можем сдвинуть кнопку выше?").waitFor();
      await answer(q).fill("Черновик уточнения");
      await reply(p,"Да, под текст");
      await message(q,"Да, под текст").waitFor();
      assert.equal(await answer(q).inputValue(),"Черновик уточнения");
      await capture(p,"conversation");
      await capture(q,"conversation-phone");
      await edit(q,"Можем сдвинуть кнопку выше?");
      await q.locator(".review-editor textarea").fill("Поднимем кнопку выше");
      await click(q,"Сохранить");
      await message(p,"Поднимем кнопку выше").waitFor();
      assert.equal(await answer(q).inputValue(),"Черновик уточнения");
      await click(q,"К списку");
      await card(q).getByLabel("Ответов: 2").waitFor();
      await click(q,"Указать на экране");
      await q.locator(".home-explore a").click();
      const different="Ещё одна правка "+Date.now();
      await q.locator(".review-editor textarea").fill(different);
      await click(q,"Отправить");
      await discuss(q,different);
      assert.equal(await q.locator(".review-log article").count(),1);
      assert.equal(await answer(q).inputValue(),"");
      await remove(q,different);
      await card(q,different).waitFor({state:"detached"});
      await discuss(q);
      assert.equal(await answer(q).inputValue(),"Черновик уточнения");
      await reply(q,"Принято");
      await message(p,"Принято").waitFor();
      await q.reload();
      await open(q);
      await discuss(q);
      assert.deepEqual(await q.locator(".review-bubble strong").allTextContents(),["Проверка интерфейса","Илья","Проверка интерфейса","Илья"]);
      await remove(q,"Принято");
      await message(p,"Принято").waitFor({state:"detached"});
    }
    await click(p,"К списку");
    const download = p.waitForEvent("download");
    await click(p,"Скачать все");
    const json=await readFile(await (await download).path(),"utf8");
    const note = JSON.parse(json).find(n=>n.body===body+" (изменено)");
    assert(!json.includes("review=") && note && !("mine" in note));
    if (!live) {
      assert.deepEqual(note.replies.map(r=>r.body),["Поднимем кнопку выше","Да, под текст"]);
      assert(note.replies.every(r=>!("mine" in r) && !("owner" in r)));
      await remove(q,"Поднимем кнопку выше");
    }
    await discuss(p);
    if (!live) {
      await message(p,"Поднимем кнопку выше").waitFor({state:"detached"});
      await remove(p,"Да, под текст");
      await message(p,"Да, под текст").waitFor({state:"detached"});
    }
    await remove(p,body);
    await panel.getByText("Указать на экране").waitFor();
    await card(p).waitFor({state:"detached"});
    await click(q,"К списку");
    await card(q).waitFor({state:"detached"});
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
      if (await card(p).count()) await discuss(p);
      if (await message(p,body).count()) await remove(p,body);
    } finally { await b.close(); }
  }
});

test("Long comments and replies on phones", {skip:live}, async()=>{
  const b=await chromium.launch({executablePath:process.env.K89_CHROME});
  const page=await b.newPage({viewport:{width:375,height:812}});
  page.setDefaultTimeout(8000);
  const click=async name=>page.getByRole("button",{name,exact:true}).click();
  const key=crypto.randomUUID();
  const text=("Хочется видеть кнопку сразу под текстом. Сейчас на небольшом экране приходится прокручивать страницу.\n".repeat(110).slice(0,10000-key.length)+key);
  const card=page.locator(".review-card").filter({hasText:key});
  const checkWidth=async()=>{
    const overflow=await page.locator(".review-panel, .review-card button, .review-log, .review-bubble, .review-compose")
      .evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className));
    assert.deepEqual(overflow,[]);
  };
  try {
    await page.addInitScript(()=>localStorage.setItem("club89-theme-v1","dark"));
    await page.goto(invite);
    await click("Комментарии");
    await click("Указать на экране");
    await page.locator(".home-explore a").click();
    await page.getByLabel("Ваше имя").fill("Марина");
    await page.locator(".review-editor textarea").fill(text);
    await click("Отправить");
    const preview=card.locator(".review-preview");
    await preview.waitFor();
    assert.ok(await preview.evaluate(el=>el.scrollHeight>el.clientHeight && el.clientHeight<=3*parseFloat(getComputedStyle(el).lineHeight)+1));
    await checkWidth();
    await capture(page,"long-list");
    await card.locator("button").click();
    const log=page.locator(".review-log");
    await log.waitFor();
    assert.equal(await log.locator("article p").first().textContent(),text);
    assert.equal(await log.evaluate(el=>el.scrollTop),0);
    await capture(page,"long-thread");
    const field=page.getByRole("textbox",{name:"Ответ"});
    await field.fill("   ");
    assert.ok(await page.getByRole("button",{name:"Отправить ответ"}).isDisabled());
    const longReply="А".repeat(9999)+"Я";
    await field.fill(longReply);
    await page.setViewportSize({width:320,height:568});
    await checkWidth();
    await click("Отправить ответ");
    const last=log.locator("article p").nth(1);
    await last.waitFor();
    assert.equal(await last.textContent(),longReply);
    assert.ok(await log.evaluate(el=>el.scrollTop>0 && el.scrollHeight-el.clientHeight-el.scrollTop<3));
    await log.evaluate(el=>el.scrollTop=0);
    await click("К последнему ответу");
    assert.ok(await log.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop<3));
    await checkWidth();
    await page.setViewportSize({width:390,height:844});
    await checkWidth();
    await log.locator("article").first().getByRole("button",{name:"Изменить"}).click();
    await click("Удалить");
    await click("Удалить");
    await log.getByText("Комментарий удалён").waitFor();
    assert.equal(await log.locator("article p").textContent(),longReply);
    await log.getByRole("button",{name:"Изменить"}).click();
    await click("Удалить");
    await click("Удалить");
    await page.getByRole("button",{name:"Указать на экране"}).waitFor();
    await card.waitFor({state:"detached"});
  }finally{await b.close();}
});
