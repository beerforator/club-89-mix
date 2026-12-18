import assert from "node:assert/strict";
import {test} from "node:test";
import {mkdir,writeFile} from "node:fs/promises";
import {appStart} from "./local-start.mjs";
const {chromium}=await import(process.env.K89_PLAYWRIGHT_MODULE||"playwright");
const launch=()=>chromium.launch({headless:true,...process.env.K89_CHROME&&{executablePath:process.env.K89_CHROME}});
const dir=process.env.K89_BROWSER_ARTIFACTS;
const settled=p=>p.waitForFunction(()=>!document.documentElement.hasAttribute("data-theme-iris"),null,{timeout:3500});
const theme=p=>p.evaluate(()=>document.documentElement.dataset.theme);
async function start(p){
 await p.addInitScript(()=>{if (!localStorage.getItem("club89-theme-v1")) localStorage.setItem("club89-theme-v1","dark")});
 await p.goto(appStart.href+"#/profile");
 await p.getByRole("radio",{name:"Тёмная тема"}).waitFor();
}
async function snapshot(p,name){const buf=await p.screenshot();if(dir){await mkdir(dir,{recursive:true});await writeFile(dir+'/'+name+'.png',buf)}return buf.toString('base64')}
async function observeFrame(p){return p.evaluate(()=>new Promise((resolve,reject)=>{
 const end=performance.now()+1600;const poll=()=>{const a=document.getAnimations().find(a=>a.animationName==="theme-iris");if(!a){if(performance.now()>end)return reject(Error('No iris animation'));requestAnimationFrame(poll);return}
 a.pause();a.currentTime=Number(a.effect.getTiming().duration)/2;
 const button=document.querySelector('.theme-picker input:checked').getBoundingClientRect(),frame=document.querySelector('.theme-surface').getBoundingClientRect();
 const root=document.documentElement, k=key=>parseFloat(root.style.getPropertyValue(key));const {x,y,width,height}=button;
 resolve({x:x+width/2,y:y+height/2,frame:frame.toJSON(),r:k('--iris-radius'),localX:k('--iris-x'),localY:k('--iris-y'),duration:a.effect.getTiming().duration,dir:a.effect.getTiming().direction,target:a.effect.pseudoElement,animations:document.getAnimations().filter(a=>a.animationName).map(a=>a.animationName)})
 };poll()
}))}
async function compare(p,dark,mid,light,g){
 return p.evaluate(async({dark,mid,light,g})=>{
  const pixels=async src=>{const i=new Image();i.src='data:image/png;base64,'+src;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return ctx.getImageData(0,0,c.width,c.height).data};
  const [d,m,l]=await Promise.all([dark,mid,light].map(pixels));const f=g.frame;
  let near=0,far=0,wrongInside=0,outside=0;
  for(let y=1;y<innerHeight;y+=2)for(let x=1;x<innerWidth;x+=2){let k=4*(y*innerWidth+x);const eq=(a,b,t)=>[0,1,2].every(i=>Math.abs(a[k+i]-b[k+i])<=t);
    if(x<f.left-2||x>f.right+2||y<f.top-2||y>f.bottom+2){if(!eq(d,m,1)||!eq(d,l,1))outside++;continue}
    if(x<f.left+30||x>f.right-30||y<f.top+30||y>f.bottom-30||eq(d,l,20))continue;
    const dist=Math.hypot(x-g.x,y-g.y);if(Math.abs(dist-g.r/2)<8)continue;
    if(dist<g.r/2){near++;if(!eq(m,l,12))wrongInside++}else{far++;if(!eq(m,d,12))wrongInside++}
  }return {near,far,wrongInside,outside};
 },{dark,mid,light,g})
}
test('M075 · both directions reveal actual theme pixels and keep the surrounding UI still',async()=>{
 const browser=await launch();try{
  for(const [width,guest] of [[1100,false],[375,true]]){
   const page=await browser.newPage({viewport:{width,height:850}});await start(page);
   if(guest){await page.evaluate(()=>location.hash='/register');await page.getByRole('button',{name:'Гость',exact:true}).click();await page.evaluate(()=>location.hash='/profile');await page.locator('.intro-sequence.embedded').waitFor()}
   await page.locator('.app-scroll').evaluate(el=>el.scrollTop=30);await page.evaluate(()=>document.fonts.ready);
   const btn=page.getByRole('radio',{name:'Тёмная тема'});await btn.focus();const before=await snapshot(page,width+'-dark');const scroll=await page.locator('.app-scroll').evaluate(e=>e.scrollTop);
   const geometry=await page.locator('.metric.white,.achievement-grid,.photo-grid.preview').evaluateAll(es=>es.map(e=>[e.offsetTop,e.offsetHeight]));
   await btn.press('ArrowLeft');const g=await observeFrame(page);assert.equal(g.dir,'normal');assert.equal(g.duration,580);assert.deepEqual(g.animations,['theme-iris']);assert.ok(Math.abs(g.x-g.frame.x-g.localX)<1&&Math.abs(g.y-g.frame.y-g.localY)<1);
   const mid1=await snapshot(page,width+'-expand');await page.evaluate(()=>document.getAnimations().find(a=>a.animationName==='theme-iris').finish());await settled(page);
   const light=await snapshot(page,width+'-light');
   if(!guest) assert.deepEqual(await page.locator('.metric.white,.achievement-grid,.photo-grid.preview').evaluateAll(es=>es.map(e=>[e.offsetTop,e.offsetHeight])),geometry);
   await page.getByRole('radio',{name:'Светлая тема'}).press('ArrowRight');const rev=await observeFrame(page);assert.equal(rev.dir,'reverse');
   const mid2=await snapshot(page,width+'-shrink');await page.evaluate(()=>document.getAnimations().find(a=>a.animationName==='theme-iris').finish());await settled(page);
   const samples=await Promise.all([compare(page,before,mid1,light,g),compare(page,before,mid2,light,rev)]);console.log(width,JSON.stringify(samples));
   for(const v of samples)assert.ok(v.near>100&&v.far>100&&v.wrongInside/(v.near+v.far)<.02&&v.outside===0,JSON.stringify(v));
   assert.equal(await theme(page),'dark');assert.equal(await page.locator('.app-scroll').evaluate(e=>e.scrollTop),scroll);assert.ok(await btn.evaluate(e=>e===document.activeElement));await page.close()
  }
 }finally{await browser.close()}
});
test('M075 · quick taps, navigation, retry, persistence and instant fallbacks',async()=>{
 const b=await launch();try{
  const p=await b.newPage({viewport:{width:375,height:812}});await start(p);const light=p.getByRole('radio',{name:'Светлая тема'}),dark=p.getByRole('radio',{name:'Тёмная тема'});
  const tap=async control=>{
    const r=await control.boundingBox();
    await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
  };
  await tap(light);await observeFrame(p);await tap(dark);await settled(p);
  assert.equal(await theme(p),'dark');assert.equal(await p.evaluate(()=>localStorage.getItem('club89-theme-v1')),'dark');
  await p.setViewportSize({width:761,height:850});
  for(const delay of [90,160,250]){
    await tap(light);await new Promise(resolve=>setTimeout(resolve,delay));await tap(dark);await settled(p);
    assert.equal(await theme(p),'dark','rapid switch '+delay);
    assert.equal(await p.evaluate(()=>localStorage.getItem('club89-theme-v1')),'dark');
  }
  await p.setViewportSize({width:375,height:812});await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  await light.click();await observeFrame(p);await p.evaluate(()=>location.hash='/regions');await settled(p);assert.equal(await theme(p),'light');await p.reload();await p.locator('[data-screen="/regions"]').waitFor();assert.equal(await theme(p),'light');
  await p.evaluate(()=>location.hash='/profile');await light.waitFor();await p.evaluate(()=>{window.irisCalls=0;const start=document.startViewTransition.bind(document);document.startViewTransition=(cb)=>{window.irisCalls++;return start(cb)}});
  await p.emulateMedia({reducedMotion:'reduce'});await dark.click();assert.equal(await theme(p),'dark');assert.equal(await p.evaluate(()=>window.irisCalls),0);
  await p.evaluate(()=>{const fn=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='club89-theme-v1'){Storage.prototype.setItem=fn;throw Error('test')}fn.call(this,k,v)}});await light.click();await p.getByRole('alert').waitFor();assert.equal(await theme(p),'light');await p.emulateMedia({reducedMotion:'no-preference'});await p.getByRole('button',{name:'Повторить сохранение темы'}).click();assert.equal(await p.evaluate(()=>window.irisCalls),0);
  await p.evaluate(()=>document.startViewTransition=undefined);await dark.click();assert.equal(await theme(p),'dark');await settled(p);
 }finally{await b.close()}
});
