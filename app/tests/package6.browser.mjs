import { finishIntro, ordinaryStart, fillRegistration, dismissRegistrationReward } from "./local-start.mjs";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {after,test} from "node:test";
const modulePath=process.env.K89_PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath||"playwright");
const {expect}=await import(modulePath?modulePath.replace(/index\.mjs$/,"test.mjs"):"playwright/test");
const out=process.env.K89_BROWSER_ARTIFACTS;
const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});after(()=>browser.close());
async function ready(p,path){await expect(p.locator(".app-frame")).toHaveAttribute("data-screen",encodeURI(path));}
async function jump(p,path){await expect(p.locator(".app-frame")).toBeVisible();await p.evaluate(path=>{location.hash=path},path);await ready(p,path.startsWith("/places")?"/regions":path.split("?")[0]);}
async function back(p,path){await p.goBack();await ready(p,path);}
async function capture(p,name){if(out)await p.screenshot({path:`${out}/${name}.png`});}
async function focusBox(p){
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const g=await p.evaluate(()=>{
    const t=document.activeElement,ring=t.closest(".search")||t,r=ring.getBoundingClientRect(),s=document.querySelector(".app-scroll").getBoundingClientRect(),n=document.querySelector(".bottom-nav").getBoundingClientRect();
    const css=getComputedStyle(ring),frame=getComputedStyle(t,"::after"),overlay=t.matches(".place-card-link,.region-card,.route-card-link")&&frame.content!=="none",shadow=css.outlineStyle==="none"&&css.boxShadow!=="none";
    const o=overlay||shadow?0:Math.max(0,parseFloat(css.outlineWidth)+parseFloat(css.outlineOffset)),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return{id:t.getAttribute("data-focus-id"),rect:{top:r.top,bottom:r.bottom,left:r.left,right:r.right},outline:overlay?"overlay":shadow?"shadow":css.outlineStyle,width:overlay?parseFloat(frame.borderTopWidth):shadow?2:parseFloat(css.outlineWidth),extra:o,clip:{top:s.top,bottom:Math.min(s.bottom,n.top),left:s.left,right:s.right},hit:t===hit||t.contains(hit),visible:t.matches(":focus-visible"),scrollTop:document.querySelector(".app-scroll").scrollTop};
  });
  assert.ok(g.hit&&g.visible&&g.width>=2&&g.outline!=="none",JSON.stringify(g));assert.ok(g.rect.top-g.extra>=g.clip.top&&g.rect.bottom+g.extra<=g.clip.bottom&&g.rect.left-g.extra>=g.clip.left&&g.rect.right+g.extra<=g.clip.right,JSON.stringify(g));return g;
}
async function tabTo(p,selector,reverse=false){for(let i=0;i<35;i++){await p.keyboard.press(reverse?"Shift+Tab":"Tab");if(await p.evaluate(selector=>document.activeElement.matches(selector),selector))return focusBox(p);}throw Error("Tab target absent: "+selector);}
async function layout(p){assert.ok(await p.evaluate(()=>document.querySelector(".app-scroll").scrollWidth<=document.querySelector(".app-scroll").clientWidth&&document.documentElement.scrollWidth<=innerWidth));}
const image=new URL("../public/images/figma/autumn-house.webp",import.meta.url).pathname;
for(const width of [320,375,390])for(const theme of ["dark","light"])test(`Stage 6: ${width}px ${theme}`,async()=>{
 const c=await browser.newContext({viewport:{width,height:width===320?568:width===375?812:844},locale:"ru-RU",hasTouch:true});
 await c.addInitScript(theme=>{localStorage.setItem("club89-theme-v1",theme);sessionStorage.setItem("club89-region-browser",JSON.stringify({query:"нет",status:"opened",withPlaces:true}));sessionStorage.setItem("club89-filters-places",JSON.stringify({city:"нет",status:"done"}));},theme);
 const p=await c.newPage();p.setDefaultTimeout(6500);const runtimeErrors=[];p.on("pageerror",e=>runtimeErrors.push(e.message));const name=`${width}-${theme}`,rows=[],checks=[];
 try{
  if(out)await mkdir(out,{recursive:true});await p.goto(ordinaryStart+"#/regions");await finishIntro(p);await expect(p.getByRole("dialog")).toHaveCount(0);await ready(p,"/regions");
  await expect(p.locator(".region-grid>.region-card")).toHaveCount(89);await expect(p.locator("main .segmented,main .region-toggle,main .region-progress")).toHaveCount(0);await expect(p.locator("main h1")).toHaveCount(1);await layout(p);await capture(p,name+"-regions");
  await p.locator(".app-header .back").focus();rows.push({phase:"search",...await tabTo(p,'input[type="search"]')});await p.keyboard.press("Tab");await expect(p.getByRole("button",{name:"Фильтры",exact:true})).toBeFocused();rows.push({phase:"filter-button",...await focusBox(p)});
  for(let i=0;i<6;i++){await p.keyboard.press("Tab");rows.push({phase:"region-forward",...await focusBox(p)});}for(let i=0;i<5;i++){await p.keyboard.press("Shift+Tab");rows.push({phase:"region-backward",...await focusBox(p)});}
  await p.getByRole("button",{name:"Фильтры",exact:true}).click();await expect(p.getByRole("button",{name:"Показать 89 регионов",exact:true})).toBeVisible();await p.getByRole("button",{name:"Показать 89 регионов",exact:true}).focus();await capture(p,name+"-d009-default-panel");await p.getByRole("button",{name:"Показать 89 регионов",exact:true}).click();
  const query=p.getByRole("searchbox",{name:"Поиск региона, города или места"});
  const hint=await query.evaluate(e=>{const c=document.createElement("canvas").getContext("2d");c.font=getComputedStyle(e).font;return{width:c.measureText(e.placeholder).width,available:e.clientWidth}});assert.ok(hint.width+16<=hint.available,JSON.stringify(hint));
  await query.fill("Адыгея");await expect(p.locator(".place-grid,.catalog-sort-row:has(+ .place-grid)")).toHaveCount(0);await query.focus();const adygea=await tabTo(p,".region-card");await p.keyboard.press("Enter");await ready(p,"/region/01");await back(p,"/regions");await expect(query).toHaveValue("Адыгея");const restoredRegion=await focusBox(p);assert.equal(restoredRegion.id,"region-card-01");assert.ok(Math.abs(restoredRegion.scrollTop-adygea.scrollTop)<=1);rows.push({phase:"d009-region-back",...restoredRegion});await p.locator(".region-card").click();await ready(p,"/region/01");await p.getByRole("button",{name:"Выбрать другой регион",exact:true}).click();await ready(p,"/regions");await expect(query).toHaveValue("");await expect(p.locator(".region-card")).toHaveCount(89);assert.equal(await p.locator(".app-scroll").evaluate(e=>e.scrollTop),0);
  await query.fill("нетсовпадений");await expect(p.locator(".place-grid,.catalog-sort-row:has(+ .place-grid)")).toHaveCount(0);await expect(p.getByRole("button",{name:"Сбросить всё",exact:true})).toHaveCount(1);await p.getByRole("button",{name:"Сбросить всё",exact:true}).click();await expect(p.locator(".region-card")).toHaveCount(89);
  await query.fill("Пермь");await p.locator('.region-card[href="#/region/59"]').click();await ready(p,"/region/59");await p.locator(".app-header .back").click();await ready(p,"/regions");await expect(query).toHaveValue("Пермь");await p.locator('.region-card[href="#/region/59"]').click();await ready(p,"/region/59");await jump(p,"/regions?reset=1");await ready(p,"/regions");await expect(query).toHaveValue("");await expect(p.locator(".region-card")).toHaveCount(89);assert.equal(await p.locator(".app-scroll").evaluate(e=>e.scrollTop),0);await capture(p,name+"-d009-reset");
  checks.push("D009: default/reset action says 89, empty group hidden, one empty reset, explicit all-regions starts at top while ordinary back retains Adygea, full 320px placeholder");
await query.fill("Архангельское");await expect(p.locator(".place-grid .place-card-link")).toHaveCount(1);await expect(p.locator(".catalog-sort-row:has(+ .place-grid) h2")).toHaveText("Места");await expect(p.locator(".place-card .card-foot")).toHaveCount(0);
  await query.focus();rows.push({phase:"museum-card",...await tabTo(p,'.place-card-link')});await capture(p,name+"-museum-search");await p.keyboard.press("Enter");await ready(p,"/place/club-arkhangelskoye");await expect(p.locator(".detail-gallery img")).toHaveAttribute("src","/images/figma/arkhangelskoye.webp");await expect(p.locator(".detail-gallery + .reward-badge")).toContainText("25");await back(p,"/regions");await expect(query).toHaveValue("Архангельское");rows.push({phase:"museum-return",...await focusBox(p)});
  await query.fill("Пермь");await expect(p.locator(".place-card-link")).toHaveCount(2);await expect(p.locator(".catalog-guide")).toHaveCount(0);await expect(p.locator(".place-card img")).toHaveCount(2);await capture(p,name+"-perm-search");
  await p.getByRole("button",{name:"Фильтры",exact:true}).click();const panel=p.locator("#catalog-filters");await p.getByRole("button",{name:"Фильтры",exact:true}).focus();
  for(const label of ["Регион","Город","Тематика"]){await p.keyboard.press("Tab");await expect(panel.getByLabel(label,{exact:true})).toBeFocused();rows.push({phase:"filter-"+label,...await focusBox(p)});}
  await p.keyboard.press("Tab");await expect(panel.getByLabel("Молодёжные столицы России",{exact:true})).toBeFocused();await p.keyboard.press("Space");rows.push({phase:"filter-membership",...await focusBox(p)});
  for(let i=0;i<2;i++)await p.keyboard.press("Shift+Tab");await expect(panel.getByLabel("Город",{exact:true})).toBeFocused();rows.push({phase:"filter-guide-city",...await focusBox(p)});await p.keyboard.press("Escape");await expect(p.getByRole("button",{name:"Фильтры",exact:true})).toBeFocused();await p.keyboard.press("Space");await panel.getByLabel("Город",{exact:true}).selectOption({label:"Пермь"});await expect(panel.getByRole("button",{name:"Показать результаты · 2",exact:true})).toBeVisible();
  await panel.getByLabel("Тематика",{exact:true}).selectOption({label:"Архитектура"});await expect(panel.getByRole("button",{name:"Показать результаты · 1",exact:true})).toBeVisible();await capture(p,name+"-filters");
  await panel.getByLabel("Регион",{exact:true}).selectOption({label:"Московская область"});await expect(panel.getByRole("button",{name:"Показать результаты · 0",exact:true})).toBeVisible();await panel.getByRole("button",{name:"Показать результаты · 0",exact:true}).click();await expect(p.getByRole("heading",{name:"Ничего не найдено",exact:true})).toBeVisible();await capture(p,name+"-empty");
  await p.getByRole("button",{name:"Снять условие: Московская область",exact:true}).click();await expect(p.locator(".place-card-link")).toHaveCount(1);await p.getByRole("button",{name:"Снять условие: Архитектура",exact:true}).click();await expect(p.locator(".place-card-link")).toHaveCount(2);
  await p.locator(".active-conditions").getByRole("button",{name:"Сбросить всё",exact:true}).click();await expect(p.locator(".region-card")).toHaveCount(89);await expect(query).toHaveValue("");
  await p.getByRole("button",{name:"Фильтры",exact:true}).click();await panel.getByLabel("Молодёжные столицы России",{exact:true}).check();await expect(panel.getByRole("button",{name:"Показать результаты · 10",exact:true})).toBeVisible();await panel.getByRole("button",{name:"Сбросить всё",exact:true}).click();await expect(panel.getByRole("button",{name:"Показать 89 регионов",exact:true})).toBeVisible();await panel.getByLabel("Город",{exact:true}).selectOption({label:"Пермь"});await panel.getByRole("button",{name:"Показать результаты · 2",exact:true}).click();await expect(p.locator(".place-card-link")).toHaveCount(2);
  checks.push("89 filled-first regions; direct museum and Perm results; independent geography/theme/guide intersection, counts 10/2/1/0, individual clear/full reset");
  await p.evaluate(()=>sessionStorage.setItem("club89-unified-catalog-v1",JSON.stringify({query:"нет",city:"Москва",category:"нет"})));await jump(p,"/places?city=Пермь&source="+encodeURIComponent("Молодёжные столицы"));await expect(p.locator(".place-card-link")).toHaveCount(2);assert.ok(p.url().includes("#/regions?city="));await expect(query).toHaveValue("");
  await query.fill("Набережная");await query.focus();rows.push({phase:"perm-target",...await tabTo(p,'.place-card-link')});await p.keyboard.press("Enter");await ready(p,"/place/p2-1");await expect(p.locator(".detail-gallery img")).toHaveCount(1);await expect(p.getByRole("button",{name:"Следующее фото",exact:true})).toHaveCount(0);await capture(p,name+"-neutral-detail");await back(p,"/regions");await expect(query).toHaveValue("Набережная");rows.push({phase:"perm-return",...await focusBox(p)});await p.reload();await expect(query).toHaveValue("Набережная");await expect(p.locator(".place-card-link")).toHaveCount(1);
  await jump(p,"/city/Пермь");await expect(p.locator('.place-card-link[href="#/place/p2-1"]')).toHaveCount(1);await p.locator('a[href^="#/places?"]').click();await ready(p,"/regions");await expect(p.locator(".place-card-link")).toHaveCount(2);await expect(query).toHaveValue("");await back(p,"/city/Пермь");
  await jump(p,"/region/59");await expect(p.locator('.place-card-link[href="#/place/p2-1"]')).toHaveCount(1);await expect(p.locator(".detail-gallery img")).toHaveAttribute("src","/images/city-2.webp");await expect(p.getByRole("button",{name:"Следующее фото",exact:true})).toHaveCount(0);await capture(p,name+"-region-detail");
  await jump(p,"/region/89");await expect(p.getByRole("heading",{name:"В этом регионе пока нет мест",exact:true})).toBeVisible();await expect(p.locator(".detail-gallery img")).toHaveCount(1);
  await jump(p,"/places?region="+encodeURIComponent("Московская область"));await expect(p.locator(".place-card-link")).toHaveCount(1);await jump(p,"/places?city=Москва");await expect(p.locator(".place-card-link")).toHaveCount(2);assert.deepEqual(await p.locator(".place-card-link").evaluateAll(a=>a.map(x=>x.getAttribute("href"))),["#/place/p4-0","#/place/p4-1"]);
  checks.push("legacy URLs outrank memory; edited history entry survives return/reload; guide/region/catalog use same IDs; Moscow differs from oblast; no fake object photos or unavailable pagination");
  await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts"),{emptyProfile}=await import("/src/domain.ts");const s=await repository.load();s.profile={...emptyProfile,firstName:"Тест",lastName:"Участник",birthDate:"1995-06-15",region:"Москва",phone:"+79990000000",email:"test@example.com",inn:"500100732259",snils:"11223344595",consent:true};s.checkins=[{id:"old-visit",placeId:"p2-1",photo:"data:image/png;base64,AA",date:"2024-01-01T12:00:00Z",points:17}];s.favorites=["p2-1"];s.steps={r2:1};await repository.save(s)});await p.reload();await ready(p,"/regions");await jump(p,"/places?city=Пермь");await expect(p.locator('.place-card-link[href="#/place/p2-1"]')).toContainText("Выполнено");
  await query.focus();rows.push({phase:"participant-target",...await tabTo(p,'.place-card-link[href="#/place/p2-1"]')});const before=await focusBox(p);await p.keyboard.press("Enter");await ready(p,"/place/p2-1");await expect(p.locator(".detail-actions > *")).toHaveText(["Как добраться?"]);await back(p,"/regions");let g=await focusBox(p);assert.equal(g.id,"place-card-p2-1");assert.ok(Math.abs(g.scrollTop-before.scrollTop)<=1);rows.push({phase:"participant-return",...g});await capture(p,name+"-participant");
  await jump(p,"/route/r2");await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 2 ИЗ 2");await p.getByRole("button",{name:"Открыть место",exact:true}).click();await ready(p,"/place/p2-1");await back(p,"/route/r2");await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 2 ИЗ 2");
  await jump(p,"/history");await p.locator('a[href="#/place/p2-1"]').first().click();await ready(p,"/place/p2-1");await back(p,"/history");
  const data=await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();return{steps:s.steps,favorites:s.favorites,visits:s.checkins.length,ledger:s.pointLedger.map(x=>x.amount)}});assert.deepEqual(data,{steps:{r2:1},favorites:["p2-1"],visits:1,ledger:[17]});await layout(p);assert.deepEqual(runtimeErrors,[]);
  checks.push("participant status/detail/history retained; focus and scroll by ID; no data removal or repeated award");
  if(out)await writeFile(`${out}/${name}.json`,JSON.stringify({rows,checks,data},null,2));
 }catch(error){await capture(p,name+"-failure");throw error}finally{await c.close()}
});

test("Catalogue errors, media fallback and synthetic multi-photo gallery",async()=>{
 const c=await browser.newContext({viewport:{width:320,height:568},locale:"ru-RU",hasTouch:true}),p=await c.newPage();p.setDefaultTimeout(6500);
 try{
  await p.route("**/images/figma/arkhangelskoye.webp",route=>route.abort());
  await p.goto(ordinaryStart+"#/places?query="+encodeURIComponent("Архангельское"));await finishIntro(p);await expect(p.getByRole("dialog")).toHaveCount(0);await ready(p,"/regions");
  await expect(p.locator(".place-card .no-photo")).toHaveCount(1);await p.locator(".place-card-link").click();await ready(p,"/place/club-arkhangelskoye");await expect(p.locator(".detail-gallery .no-photo")).toHaveCount(1);await p.getByRole("button",{name:"Сделать фото",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Стать участником"}).click();await ready(p,"/register");await back(p,"/place/club-arkhangelskoye");
  await p.getByRole("button",{name:"Сделать фото",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Стать участником"}).click();await fillRegistration(p);await p.getByLabel("Сохранить данные анкеты на этом устройстве").check();await p.getByRole("button",{name:"Сохранить анкету",exact:true}).click();await dismissRegistrationReward(p);await ready(p,"/checkin/club-arkhangelskoye");
  await p.locator('input[type="file"]').setInputFiles(image);await p.getByRole("button",{name:"Выбрать точку у места",exact:true}).click();
  await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const save=repository.save;repository.save=async()=>{throw Error("Синтетический отказ записи")};window.k89Restore=()=>{repository.save=save};});
  await p.getByRole("button",{name:"Подтвердить посещение",exact:true}).click();await expect(p.getByRole("alert")).toContainText("Синтетический отказ");await expect(p.locator('img[alt="Фото посещения"]')).toHaveCount(1);
  await p.evaluate(()=>window.k89Restore());await p.getByRole("button",{name:"Закрыть ошибку"}).click();await p.getByRole("button",{name:"Подтвердить посещение",exact:true}).click();await ready(p,"/profile");await jump(p,"/places?query="+encodeURIComponent("Архангельское"));await expect(p.locator(".place-card-link")).toContainText("Уже были");
  await p.getByRole("searchbox").focus();await tabTo(p,".place-card-link");await p.keyboard.press("Enter");await ready(p,"/place/club-arkhangelskoye");await expect(p.locator(".detail-actions > *")).toHaveText(["Как добраться?"]);await back(p,"/regions");assert.equal((await focusBox(p)).id,"place-card-club-arkhangelskoye");await capture(p,"errors-photo-fallback");
  const saved=await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();return{visits:s.checkins.length,ledger:s.pointLedger.map(x=>x.amount)}});assert.deepEqual(saved,{visits:1,ledger:[100,25]});
  await p.unroute("**/images/figma/arkhangelskoye.webp");
  await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();s.places.push({...s.places.at(-1),id:"synthetic-gallery",name:"Синтетический кадр",image:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#6551dc"/></svg>')});await repository.save(s)});await p.reload();await jump(p,"/region/50");const dots=p.locator(".gallery-dots button");await expect(dots).toHaveCount(2);await dots.nth(1).focus();await p.keyboard.press("Enter");await expect(dots.nth(1)).toHaveAttribute("aria-current","true");
  const media=await p.locator(".detail-gallery>.photo").boundingBox(),cdp=await c.newCDPSession(p);await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:media.x+media.width*.8,y:media.y+media.height*.5}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:media.x+media.width*.2,y:media.y+media.height*.5}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();await expect(dots.first()).toHaveAttribute("aria-current","true");
  await p.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(this===sessionStorage)throw Error("synthetic memory failure");return original.call(this,key,value)}});await jump(p,"/places?city=Пермь");await expect(p.locator(".place-card-link")).toHaveCount(2);await p.getByRole("searchbox").fill("ворота");await expect(p.locator(".place-card-link")).toHaveCount(1);await layout(p);
  if(out)await writeFile(`${out}/errors.json`,JSON.stringify({saved,checks:["broken image preserves actions and frame","registration cancellation/next retained","save failure preserves photo, retry awards once","synthetic-only two-photo gallery wraps by keyboard","unavailable session memory does not block filtering"]},null,2));
 }catch(error){await capture(p,"errors-failure");throw error}finally{await c.close()}
});

test("M045 · place detail reward before and after a visit",async()=>{
  const ctx=await browser.newContext({viewport:{width:375,height:812},locale:"ru-RU"});
  const p=await ctx.newPage(),id="club-arkhangelskoye",path="/place/"+id;
  const badge=p.locator(".place-status .reward-badge");
  try {
    if(out)await mkdir(out,{recursive:true});
    await p.goto(ordinaryStart+"#"+path);
    await finishIntro(p);
    await expect(badge).toContainText("25"); await expect(badge.locator(".reward-star")).toHaveCount(1);
    const fits=()=>badge.evaluate(b=>{
      const row=b.parentElement,photo=row.previousElementSibling.getBoundingClientRect(),r=b.getBoundingClientRect(),title=row.nextElementSibling.querySelector("h1").getBoundingClientRect();
      return getComputedStyle(b).position==="static" && getComputedStyle(b).backgroundColor==="rgb(255, 255, 255)" && photo.bottom<=r.top && r.bottom<=title.top && Math.abs(b.previousElementSibling ? r.right-title.right : r.left-title.left)<1;
    });
    assert.ok(await fits());await expect(p.locator(".context-links")).toHaveCount(0);await capture(p,"guest");
    await p.getByRole("button",{name:"Сделать фото"}).click();await p.getByRole("dialog").getByRole("button",{name:"Стать участником"}).click();await ready(p,"/register");
    await fillRegistration(p);await p.getByLabel("Сохранить данные анкеты на этом устройстве").check();await p.getByRole("button",{name:"Сохранить анкету"}).click();await dismissRegistrationReward(p);
    await ready(p,"/checkin/"+id);await p.locator("input[type=file]").setInputFiles(image);
    await p.getByRole("button",{name:"Выбрать точку у места"}).click();await p.getByRole("button",{name:"Подтвердить посещение"}).click();
    await ready(p,"/profile");await jump(p,path);await expect(badge).toContainText("Уже были");await expect(badge.locator(".reward-check")).toHaveCount(1);
    await expect(p.locator(".detail-actions > *")).toHaveText(["Как добраться?"]);
    await p.reload();await ready(p,path);assert.ok(await fits());await capture(p,"visited");
    await p.evaluate(async id=>{
      const {repository}=await import("/src/repository.ts");const s=await repository.load();
      if(s.checkins.length!==1||s.pointLedger.length!==2||s.pointLedger[0].amount!==100||s.pointLedger[1].amount!==25)throw Error("Некорректный зачёт");
      s.places.find(p=>p.id===id).published=false;await repository.save(s);
    },id);
    await p.reload();await ready(p,path);await expect(badge).toHaveCount(0);await expect(p.locator(".source-note")).toHaveCount(0);
    await expect(p.locator(".detail-actions > *")).toHaveText(["Как добраться?"]);
  } finally {await ctx.close();}
});
