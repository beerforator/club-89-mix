import { finishIntro, ordinaryStart, fillRegistration, dismissRegistrationReward } from "./local-start.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, test } from "node:test";
const modulePath = process.env.K89_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath || "playwright");
const { expect } = await import(modulePath ? modulePath.replace(/index\.mjs$/, "test.mjs") : "playwright/test");
const browser = await chromium.launch({ headless: true, ...(process.env.K89_CHROME ? { executablePath: process.env.K89_CHROME } : {}) });
after(() => browser.close());
const  out = process.env.K89_BROWSER_ARTIFACTS;
const image = new URL("../public/images/figma/autumn-house.webp", import.meta.url).pathname;
const capitals = [["Смоленск",2026],["Омск",2025],["Пермь",2025],["Владивосток",2024],["Москва",2024]];
async function ready(p, path) { await expect(p.locator(".app-frame")).toHaveAttribute("data-screen", encodeURI(path)); }
async function jump(p, path) { await p.evaluate((path) => { location.hash = path; }, path); await ready(p, path.split("?")[0]); }
async function back(p, path) { await p.goBack(); await ready(p, path); }
async function state(p) { return p.evaluate(async () => { const {repository}=await import("/src/repository.ts"); const s=await repository.load(); return {steps:s.steps,checkins:s.checkins.map(({photo,photoPreview,...c})=>c),ledger:s.pointLedger,favorites:s.favorites}; }); }
async function capture(p, name) { if(out) await p.screenshot({path:`${out}/${name}.png`}); }
async function layout(p) {
  assert.ok(await p.evaluate(() => { const s=document.querySelector(".app-scroll");return s.scrollWidth<=s.clientWidth && document.documentElement.scrollWidth<=innerWidth; }));
}
async function focusBox(p) {
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const g=await p.evaluate(()=>{const t=document.activeElement,r=t.getBoundingClientRect(),s=document.querySelector(".app-scroll").getBoundingClientRect(),n=document.querySelector(".bottom-nav").getBoundingClientRect(),m=t.closest(".capital-slide-media")?.getBoundingClientRect();const css=getComputedStyle(t),o=parseFloat(css.outlineWidth)+parseFloat(css.outlineOffset),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},outline:o,clip:{left:Math.max(s.left,m?.left??0),right:Math.min(s.right,m?.right??innerWidth),top:Math.max(s.top,m?.top??0),bottom:Math.min(s.bottom,n.top,m?.bottom??innerHeight)},hit:t===hit||t.contains(hit)};});
  assert.ok(g.hit && g.rect.left-g.outline>=g.clip.left && g.rect.right+g.outline<=g.clip.right && g.rect.top-g.outline>=g.clip.top && g.rect.bottom+g.outline<=g.clip.bottom,JSON.stringify(g));return g;
}
async function swipe(p, forward) {
  const box=await p.locator(".capital-slide-media").boundingBox();
  const cdp=await p.context().newCDPSession(p),y=box.y+box.height*.32,x1=box.x+box.width*(forward?.8:.2),x2=box.x+box.width*(forward?.2:.8);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:x1,y}]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x2,y}]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();
}
async function confirmVisit(p, id) {
  await jump(p,"/place/"+id);await p.getByRole("button",{name:"Сделать фото",exact:true}).click();await ready(p,"/checkin/"+id);
  await p.locator('input[type="file"]').setInputFiles(image);await p.getByRole("button",{name:"Выбрать точку у места",exact:true}).click();
  await p.getByRole("button",{name:"Подтвердить посещение",exact:true}).click();await ready(p,"/profile");
}
for(const width of [320,375,390]) for(const theme of ["dark","light"]) test(`Package 4–5: ${width}px ${theme}`,async()=>{
  const c=await browser.newContext({viewport:{width,height:width===320?568:width===375?812:844},hasTouch:true,locale:"ru-RU",timezoneId:"Europe/Moscow"});
  await c.addInitScript(theme=>{localStorage.setItem("club89-theme-v1",theme);sessionStorage.setItem("club89-filters-routes",JSON.stringify({query:"нет совпадений",city:"Пермь",source:"нет",status:"done"}));},theme);
  const p=await c.newPage();p.setDefaultTimeout(7000);const name=`${width}-${theme}`,checks=[],focus=[];
  try{
    if(out)await mkdir(out,{recursive:true});
    await p.goto(ordinaryStart+"#/routes?city=Пермь&source=нет");await finishIntro(p);await expect(p.getByRole("dialog")).toHaveCount(0);
    await ready(p,"/routes");await expect(p.locator(".walk-feed .route-card")).toHaveCount(6);await expect(p.locator('main input[type="search"], main .filter-button, main .segmented')).toHaveCount(0);await layout(p);await capture(p,name+"-walks");
    await p.locator('.bottom-nav a[href="#/"]').click();await ready(p,"/");
    for(let i=0;i<capitals.length;i++){
      const [city,year]=capitals[i];await p.getByRole("button",{name:`Показать ${city}, ${year}`,exact:true}).click();
      await expect(p.locator(".capital-slide-copy h3")).toHaveText(city);await expect(p.locator(".capital-slide-copy>span,.capital-photo-year")).toContainText(String(year));await layout(p);
      const link=p.getByRole("link",{name:"Открыть путеводитель",exact:true});await link.focus();await p.keyboard.press("Enter");await ready(p,"/city/"+city);
      if(i===2) await capture(p,name+"-guide");
      await expect(p.locator(`a[href="#/route/r${i}"]`)).toHaveCount(1);
      await expect(p.getByRole("heading",{name:"Чем заняться"})).toBeVisible();
      await p.locator(`a.place-card-link[href="#/place/p${i}-0"]`).click();await ready(p,`/place/p${i}-0`);await back(p,"/city/"+city);await back(p,"/");
      await expect(p.locator(".capital-slide-copy h3")).toHaveText(city);await expect(p.getByRole("button",{name:`Показать ${city}, ${year}`,exact:true})).toHaveAttribute("aria-current","true");
    }
    await p.getByRole("button",{name:"Показать Смоленск, 2026",exact:true}).click();
    await p.locator(".capital-slide-media").scrollIntoViewIfNeeded();await swipe(p,true);await expect(p.locator(".capital-slide-copy h3")).toHaveText("Омск");await swipe(p,false);await expect(p.locator(".capital-slide-copy h3")).toHaveText("Смоленск");
    for(const [city,year] of [...capitals].reverse()){
      const dot=p.getByRole("button",{name:`Показать ${city}, ${year}`});await dot.focus();await p.keyboard.press("Enter");await expect(dot).toHaveAttribute("aria-current","true");
    }
    checks.push("five exact city/year pairs, direct guides/own IDs/materials, return to selected slide, touch swipes and keyboard boundaries");
    await p.route("**/images/city-0.webp",r=>r.abort());await p.reload();await ready(p,"/");await expect(p.getByText("Фото пока недоступно",{exact:true})).toBeVisible();
    await p.getByRole("link",{name:"Открыть путеводитель",exact:true}).click();await ready(p,"/city/Смоленск");await back(p,"/");await p.unroute("**/images/city-0.webp");
    await jump(p,"/route/r0");let before=await state(p);await expect(p.getByRole("button",{name:"Начать маршрут",exact:true})).toBeVisible();await expect(p.locator(".current-stop")).toHaveCount(0);
    await p.locator('.route-stops a[href="#/place/p0-1"]').click();await ready(p,"/place/p0-1");await back(p,"/route/r0");assert.deepEqual(await state(p),before);
    await p.getByRole("button",{name:"Начать маршрут",exact:true}).click();await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 1 ИЗ 2");
    await p.getByRole("button",{name:"Следующая",exact:true}).click();await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 2 ИЗ 2");
    await p.getByRole("button",{name:"Открыть место",exact:true}).click();await ready(p,"/place/p0-1");await back(p,"/route/r0");await p.reload();await ready(p,"/route/r0");await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 2 ИЗ 2");
    assert.equal((await state(p)).steps.r0,1);assert.equal((await state(p)).checkins.length,0);await p.locator(".current-stop").scrollIntoViewIfNeeded();await capture(p,name+"-step2");
    await jump(p,"/route/club-r0");await p.getByRole("button",{name:"Начать маршрут",exact:true}).click();await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 1 ИЗ 1");await expect(p.getByRole("button",{name:"Предыдущая",exact:true})).toBeDisabled();await expect(p.getByRole("button",{name:"Следующая",exact:true})).toBeDisabled();
    checks.push("six walks ignore URL/session conditions; point browsing does not start; explicit step survives back/reload; single-point boundaries");
    await p.evaluate(async()=>{
      const {repository}=await import("/src/repository.ts"),{emptyProfile}=await import("/src/domain.ts"),{preparePhoto}=await import("/src/media.ts");const s=await repository.load();
      const photo=await preparePhoto(new File([await(await fetch("/images/figma/autumn-house.webp")).blob()],"synthetic.webp",{type:"image/webp"}));
      s.profile={...emptyProfile,firstName:"Тест",lastName:"Участник",birthDate:"1995-06-15",region:"Москва",phone:"+79990000000",email:"test@example.com",inn:"500100732259",snils:"11223344595",consent:true};
      s.steps={};s.checkins=[{id:"previous-visit",placeId:"p0-1",date:"2024-01-03T12:00:00Z",photo,points:17}];s.routes.push({...s.routes[0],id:"shared-walk",name:"Синтетическая общая прогулка"});s.favorites=["p0-1"];await repository.save(s);
    });
    await p.reload();await jump(p,"/route/r0");await expect(p.locator(".route-progress strong")).toHaveText("Посещено 1 из 2 мест");await expect(p.getByRole("button",{name:"Начать маршрут",exact:true})).toBeVisible();await expect(p.locator(".current-stop")).toHaveCount(0);assert.equal((await state(p)).steps.r0,undefined);
    await p.getByRole("button",{name:"Начать маршрут",exact:true}).click();await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 1 ИЗ 2");
    await confirmVisit(p,"p0-0");const saved=await state(p);assert.equal(saved.checkins.length,2);assert.equal(saved.ledger.length,2);assert.equal(saved.ledger.reduce((n,e)=>n+e.amount,0),42);assert.deepEqual(saved.favorites,["p0-1"]);
    await jump(p,"/route/r0");await expect(p.locator(".route-progress strong")).toHaveText("Маршрут пройден");await expect(p.getByRole("button",{name:"Начать маршрут",exact:true})).toHaveCount(0);
    await jump(p,"/route/shared-walk");await expect(p.locator(".route-progress strong")).toHaveText("Маршрут пройден");await expect(p.locator(".current-stop")).toHaveCount(0);
    await jump(p,"/place/p0-1");await expect(p.locator(".detail-actions > *")).toHaveText(["Как добраться?"]);await p.reload();assert.deepEqual(await state(p),saved);
    await confirmVisit(p,"club-arkhangelskoye");await jump(p,"/route/club-r0");await expect(p.locator(".route-progress strong")).toHaveText("Маршрут пройден");await expect(p.getByRole("button",{name:"Начать маршрут",exact:true})).toHaveCount(0);
    const final=await state(p);assert.equal(final.checkins.length,3);assert.equal(final.ledger.reduce((n,e)=>n+e.amount,0),67);await capture(p,name+"-single-complete");
    checks.push("old out-of-order visit before start, shared IDs complete both walks, old 17+new 25=42 once, single old/unstarted completion, photo/history/steps retained");
    if(out)await writeFile(`${out}/${name}.json`,JSON.stringify({checks,focus,final},null,2));
  }catch(error){await capture(p,name+"-failure");throw error;}finally{await c.close();}
});

test("Walk errors and retry preserve start, photo and a single award",async()=>{
  const c=await browser.newContext({viewport:{width:375,height:812},locale:"ru-RU"}),p=await c.newPage();p.setDefaultTimeout(7000);
  try{
    await p.goto(ordinaryStart+"#/place/p0-0");await finishIntro(p);await expect(p.getByRole("dialog")).toHaveCount(0);
    await p.getByRole("button",{name:"Сделать фото",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Стать участником"}).click();await ready(p,"/register");await back(p,"/place/p0-0");
    await p.getByRole("button",{name:"Сделать фото",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Стать участником"}).click();await fillRegistration(p);await p.getByLabel("Сохранить данные анкеты на этом устройстве").check();await p.getByRole("button",{name:"Сохранить анкету",exact:true}).click();await dismissRegistrationReward(p);await ready(p,"/checkin/p0-0");
    await p.locator('input[type="file"]').setInputFiles({name:"bad.txt",mimeType:"text/plain",buffer:Buffer.from("synthetic invalid file")});await expect(p.getByRole("alert")).toContainText("JPG");await expect(p.getByRole("button",{name:"Подтвердить посещение",exact:true})).toBeDisabled();
    await p.locator('input[type="file"]').setInputFiles(image);
    await p.evaluate(async()=>{const {platform}=await import("/src/platform.ts");platform.location=async()=>{throw Error("Синтетический отказ геопозиции")};});
    await p.getByRole("button",{name:"Определить мою геопозицию",exact:true}).click();await expect(p.getByRole("alert")).toContainText("отказ геопозиции");
    await p.getByRole("button",{name:"Выбрать удалённую точку",exact:true}).click();await p.getByRole("button",{name:"Подтвердить посещение",exact:true}).click();await expect(p.getByRole("alert").last()).toContainText("500");assert.equal((await state(p)).checkins.length,0);
    await p.getByRole("button",{name:"Закрыть ошибку",exact:true}).click();await p.getByRole("button",{name:"Выбрать точку у места",exact:true}).click();
    await p.evaluate(()=>{const original=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...args){if(args[1]==="readwrite"){IDBDatabase.prototype.transaction=original;throw Error("synthetic write refusal")};return original.apply(this,args)};});
    await p.getByRole("button",{name:"Подтвердить посещение",exact:true}).click();await expect(p.getByRole("alert").last()).toContainText("Не удалось сохранить");assert.equal((await state(p)).checkins.length,0);await expect(p.locator(".upload-preview")).toBeVisible();
    await p.getByRole("button",{name:"Закрыть ошибку",exact:true}).click();await p.getByRole("button",{name:"Подтвердить посещение",exact:true}).click();await ready(p,"/profile");const saved=await state(p);assert.equal(saved.checkins.length,1);assert.deepEqual(saved.ledger.map(e=>e.amount),[100,25]);
    await jump(p,"/route/r0");await p.evaluate(()=>{const original=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...args){if(args[1]==="readwrite"){IDBDatabase.prototype.transaction=original;throw Error("synthetic start refusal")};return original.apply(this,args)};});
    await p.getByRole("button",{name:"Начать маршрут",exact:true}).click();await expect(p.getByRole("alert")).toContainText("Не удалось сохранить");assert.equal((await state(p)).steps.r0,undefined);
    await p.getByRole("button",{name:"Закрыть ошибку",exact:true}).click();await p.getByRole("button",{name:"Начать маршрут",exact:true}).click();await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 1 ИЗ 2");assert.equal((await state(p)).checkins.length,1);
    if(out)await writeFile(`${out}/errors.json`,JSON.stringify({guestCancelNext:"pass",badPhoto:"pass",deniedGeo:"pass",radius:"pass",writeRetry:"pass",startRetry:"pass",checkins:1,ledgerEntries:2},null,2));
  }catch(error){await capture(p,"errors-failure");throw error;}finally{await c.close();}
});
