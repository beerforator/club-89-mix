import { finishIntro, ordinaryStart } from "./local-start.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, test } from "node:test";
const modulePath=process.env.K89_PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath||"playwright");
const {expect}=await import(modulePath?modulePath.replace(/index\.mjs$/,"test.mjs"):"playwright/test");
const out=process.env.K89_BROWSER_ARTIFACTS;
const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});after(()=>browser.close());
async function ready(p,path){await expect(p.locator(".app-frame")).toHaveAttribute("data-screen",encodeURI(path));}
async function focusBox(p){
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const g=await p.evaluate(()=>{
    const t=document.activeElement,r=t.getBoundingClientRect(),s=document.querySelector(".app-scroll").getBoundingClientRect(),n=document.querySelector(".bottom-nav").getBoundingClientRect();
    const css=getComputedStyle(t),frame=getComputedStyle(t,"::after"),overlay=t.matches(".route-card-link")&&frame.content!=="none";
    const o=overlay?0:Math.max(0,parseFloat(css.outlineWidth)+parseFloat(css.outlineOffset)),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {id:t.getAttribute("data-focus-id"),href:t.getAttribute("href"),rect:{top:r.top,bottom:r.bottom,left:r.left,right:r.right},outline:overlay?"overlay":css.outlineStyle,outlineWidth:overlay?parseFloat(frame.borderTopWidth):parseFloat(css.outlineWidth),overlayZ:overlay?Number(frame.zIndex):null,offset:parseFloat(css.outlineOffset),extra:o,clip:{top:s.top,bottom:Math.min(s.bottom,n.top),left:s.left,right:s.right},hit:t===hit||t.contains(hit),visible:t.matches(":focus-visible"),scrollTop:document.querySelector(".app-scroll").scrollTop};
  });
  assert.ok(g.hit&&g.visible&&g.outlineWidth>=2&&g.outline!=="none",JSON.stringify(g));if(g.outline==="overlay")assert.ok(g.overlayZ>=1);
  assert.ok(g.rect.top-g.extra>=g.clip.top&&g.rect.bottom+g.extra<=g.clip.bottom&&g.rect.left-g.extra>=g.clip.left&&g.rect.right+g.extra<=g.clip.right,JSON.stringify(g));return g;
}
async function startAndLast(p,rows){
  const start=p.getByRole("button",{name:"Начать маршрут",exact:true});await start.focus();await p.keyboard.press("Enter");
  const open=p.getByRole("button",{name:"Открыть место",exact:true});await expect(open).toBeFocused();rows.push({phase:"after-start",...await focusBox(p)});
  const next=p.getByRole("button",{name:"Следующая",exact:true});await p.keyboard.press("Tab");await expect(next).toBeFocused();await p.keyboard.press("Enter");
  await expect(next).toBeDisabled();await expect(open).toBeFocused();rows.push({phase:"after-last",...await focusBox(p)});
  const previous=p.getByRole("button",{name:"Предыдущая",exact:true});await p.keyboard.press("Tab");await expect(previous).toBeFocused();await p.keyboard.press("Enter");
  await expect(previous).toBeDisabled();await expect(open).toBeFocused();rows.push({phase:"after-first",...await focusBox(p)});
  await p.keyboard.press("Tab");await expect(next).toBeFocused();await p.keyboard.press("Enter");await expect(open).toBeFocused();
}
for(const width of [320,375,390])for(const theme of ["dark","light"])test(`D007: ${width}px ${theme}`,async()=>{
  const c=await browser.newContext({viewport:{width,height:width===320?568:width===375?812:844},locale:"ru-RU"});await c.addInitScript(theme=>localStorage.setItem("club89-theme-v1",theme),theme);
  const p=await c.newPage();p.setDefaultTimeout(7000);const name=`${width}-${theme}`,rows=[];
  try{
    if(out)await mkdir(out,{recursive:true});await p.goto(ordinaryStart+"#/routes?city=Пермь");await finishIntro(p);await expect(p.getByRole("dialog")).toHaveCount(0);await ready(p,"/routes");
    await expect(p.locator('.walk-feed a[href^="#/route/"]')).toHaveCount(6);await p.locator(".app-scroll").evaluate(e=>e.scrollTo(0,0));await p.locator(".app-header .back").focus();
    const ids=["r0","r1","r2","r3","r4","club-r0"];
    for(const id of ids){await p.keyboard.press("Tab");const g=await focusBox(p);assert.equal(g.id,"walk-card-"+id);rows.push({phase:"feed-forward",...g});}
    for(const id of ids.slice(0,-1).reverse()){await p.keyboard.press("Shift+Tab");const g=await focusBox(p);assert.equal(g.id,"walk-card-"+id);rows.push({phase:"feed-backward",...g});}
    await p.keyboard.press("Tab");await p.keyboard.press("Tab");const before=await focusBox(p);assert.equal(before.id,"walk-card-r2");await p.keyboard.press("Enter");await ready(p,"/route/r2");
    await p.goBack();await ready(p,"/routes");let g=await focusBox(p);assert.equal(g.id,"walk-card-r2");rows.push({phase:"feed-return-before-start",...g});
    await p.keyboard.press("Enter");await ready(p,"/route/r2");
    await startAndLast(p,rows);await p.goBack();await ready(p,"/routes");g=await focusBox(p);assert.equal(g.id,"walk-card-r2");assert.ok(Math.abs(g.scrollTop-before.scrollTop)<=1);rows.push({phase:"feed-return-status-changed",...g});
    if(out)await p.screenshot({path:`${out}/${name}-feed.png`});await p.keyboard.press("Tab");assert.equal((await focusBox(p)).id,"walk-card-r3");
    await p.evaluate(()=>{location.hash="/city/"+encodeURIComponent("Владивосток")});await ready(p,"/city/Владивосток");await expect(p.locator('a[href="#/route/r3"]')).toHaveCount(1);
    await p.locator(".app-header .back").focus();for(let i=0;i<8;i++){await p.keyboard.press("Tab");if(await p.evaluate(()=>document.activeElement.matches(".route-card-link")))break;}
    g=await focusBox(p);assert.equal(g.id,"walk-card-r3");rows.push({phase:"guide-card",...g});
    await p.keyboard.press("Tab");assert.notEqual(await p.evaluate(()=>document.activeElement.getAttribute("data-focus-id")),"walk-card-r3");
    await p.keyboard.press("Shift+Tab");g=await focusBox(p);assert.equal(g.id,"walk-card-r3");rows.push({phase:"guide-backward",...g});
    await p.keyboard.press("Enter");await ready(p,"/route/r3");await startAndLast(p,rows);
    await p.goBack();await ready(p,"/city/Владивосток");g=await focusBox(p);assert.equal(g.id,"walk-card-r3");rows.push({phase:"guide-return-status-changed",...g});if(out)await p.screenshot({path:`${out}/${name}-guide.png`});
    await p.evaluate(()=>{location.hash="/route/club-r0"});await ready(p,"/route/club-r0");const start=p.getByRole("button",{name:"Начать маршрут",exact:true});await start.focus();await p.keyboard.press("Enter");await expect(p.getByRole("button",{name:"Открыть место",exact:true})).toBeFocused();rows.push({phase:"single-start",...await focusBox(p)});
    const data=await p.evaluate(async()=>{const {repository}=await import("/src/repository.ts");const s=await repository.load();return {steps:s.steps,checkins:s.checkins.length,ledger:s.pointLedger.length}});assert.deepEqual(data,{steps:{r2:1,r3:1,"club-r0":0},checkins:0,ledger:0});
    if(out)await writeFile(`${out}/${name}.json`,JSON.stringify({rows,data},null,2));
  }catch(error){if(out)await p.screenshot({path:`${out}/${name}-failure.png`});throw error;}finally{await c.close();}
});
