import { finishIntro, ordinaryStart } from "./local-start.mjs";
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {after,test} from "node:test";
const modulePath=process.env.K89_PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath||"playwright");
const {expect}=await import(modulePath?modulePath.replace(/index\.mjs$/,"test.mjs"):"playwright/test");
const out=process.env.K89_BROWSER_ARTIFACTS;
const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});after(()=>browser.close());
async function ready(p){await expect(p.locator(".app-frame")).toHaveAttribute("data-screen","/route/r0")}
async function snapshot(p){return p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();return {profile:!!s.profile,checkins:s.checkins.map(({photo,photoPreview,...v})=>v),ledger:s.pointLedger,favorites:s.favorites,steps:s.steps}})}
async function participant(p,enabled){await p.evaluate(async(enabled)=>{const {repository}=await import("/src/repository.ts"),{emptyProfile}=await import("/src/domain.ts");const s=await repository.load();s.profile=enabled?{...emptyProfile,firstName:"Тест",lastName:"Участник",birthDate:"1995-06-15",region:"Москва",phone:"+79990000000",email:"test@example.com",inn:"500100732259",snils:"11223344595",consent:true}:null;await repository.save(s)},enabled);await p.reload();await ready(p)}
async function capture(p,name){if(out)await p.screenshot({path:`${out}/${name}.png`})}
for(const [width,theme] of [[320,"light"],[375,"dark"]])test(`M033 guest/participant ${width}px ${theme}`,async()=>{
 const c=await browser.newContext({viewport:{width,height:width===320?568:812},locale:"ru-RU"});await c.addInitScript(theme=>localStorage.setItem("club89-theme-v1",theme),theme);
 const p=await c.newPage();p.setDefaultTimeout(6000);const name=`${width}-${theme}`;
 try{
  if(out)await mkdir(out,{recursive:true});await p.goto(ordinaryStart+"#/route/r0");await finishIntro(p);await expect(p.getByRole("dialog")).toHaveCount(0);await ready(p);
  await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();s.checkins=[{id:"legacy-visit",placeId:"p0-0",photo:"data:image/png;base64,AA",date:"2024-01-01T12:00:00Z",points:17}];s.favorites=["p0-0"];s.steps={r0:0};await repository.save(s)});
  await participant(p,true);await expect(p.locator(".route-progress strong")).toHaveText("Посещено 1 из 2 мест");await expect(p.locator(".current-stop p:not(.stop-size)")).toHaveText("Вы уже отметили посещение этого места");await expect(p.locator(".route-stops .visited")).toHaveCount(1);const original=await snapshot(p);
  await participant(p,false);await expect(p.locator(".route-progress strong")).toHaveText("Посещено 0 из 2 мест");await expect(p.locator(".current-stop p:not(.stop-size)")).toHaveText("Рассмотрите место поближе и сохраните впечатления");await expect(p.locator(".route-stops .visited")).toHaveCount(0);await expect(p.locator(".route-stops")).not.toContainText("Посещение засчитано");await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 1 ИЗ 2");await capture(p,name+"-guest");
  const next=p.getByRole("button",{name:"Следующая",exact:true});await next.focus();await p.keyboard.press("Enter");await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 2 ИЗ 2");await expect(p.getByRole("button",{name:"Открыть место",exact:true})).toBeFocused();
  assert.deepEqual(await snapshot(p),{...original,profile:false,steps:{r0:1}});await p.reload();await ready(p);await expect(p.locator(".current-stop>small")).toHaveText("ТОЧКА 2 ИЗ 2");await expect(p.locator(".route-progress strong")).toHaveText("Посещено 0 из 2 мест");
  await participant(p,true);await expect(p.locator(".route-progress strong")).toHaveText("Посещено 1 из 2 мест");await expect(p.locator(".route-stops .visited")).toHaveCount(1);assert.deepEqual(await snapshot(p),{...original,steps:{r0:1}});await capture(p,name+"-participant");
  await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();s.checkins.push({...s.checkins[0],id:"second-visit",placeId:"p0-1",points:25});s.steps={};s.profile=null;await repository.save(s)});await p.reload();await ready(p);
  await expect(p.locator(".route-progress strong")).toHaveText("Посещено 0 из 2 мест");await expect(p.getByRole("button",{name:"Начать маршрут",exact:true})).toBeVisible();await expect(p.locator(".route-stops .visited")).toHaveCount(0);const complete=await snapshot(p);
  await p.getByRole("button",{name:"Начать маршрут",exact:true}).focus();await p.keyboard.press("Enter");await expect(p.getByRole("button",{name:"Открыть место",exact:true})).toBeFocused();assert.deepEqual(await snapshot(p),{...complete,steps:{r0:0}});
  await participant(p,true);await expect(p.locator(".route-progress strong")).toHaveText("Маршрут пройден");await expect(p.getByRole("button",{name:"Начать маршрут",exact:true})).toHaveCount(0);await expect(p.locator(".route-stops .visited")).toHaveCount(2);const final=await snapshot(p);assert.deepEqual(final,{...complete,profile:true,steps:{r0:0}});assert.equal(final.ledger.reduce((n,v)=>n+v.amount,0),42);
  if(out)await writeFile(`${out}/${name}.json`,JSON.stringify({original,final,checks:["old visits and dependent status hidden for guest","saved step remains available after reload","participant regains original visits","guest start/step saves original checkins, ledger and favorites unchanged; no extra award"]},null,2));
 }catch(error){await capture(p,name+"-failure");throw error}finally{await c.close()}
});
