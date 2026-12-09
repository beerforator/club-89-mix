import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finishIntro,appStart} from './local-start.mjs';
const {chromium}=await import(process.env.K89_PLAYWRIGHT_MODULE||'playwright');
const lum=rgb=>rgb.match(/\d+/g).slice(0,3).map(x=>Number(x)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
test('M078 · neutral surfaces, readable copy and independent controls',async()=>{
 const b=await chromium.launch({headless:true,...process.env.K89_CHROME&&{executablePath:process.env.K89_CHROME}});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await p.goto(appStart.href);await finishIntro(p);
  const jump=async x=>{await p.evaluate(x=>location.hash=x,x);await p.locator('[data-screen="'+encodeURI(x)+'"]').waitFor()};
  const bg=s=>p.locator(s).first().evaluate(e=>getComputedStyle(e).backgroundColor);
  const copies=async (card,text)=>{const a=await bg(card),ink=await p.locator(text).first().evaluate(e=>getComputedStyle(e).color);assert.ok(contrast(a,ink)>=4.5,[card,text,a,ink].join(' '));return contrast(a,ink)};
  const checks=[];
  for(const mode of ['dark','light']){
   if(mode==='light'){await jump('/profile');await p.getByRole('button',{name:'Включить светлую тему'}).click();await jump('/')}
   const neutral=mode==='light'?'rgb(231, 234, 242)':'rgb(48, 49, 44)',panel=mode==='light'?'rgb(255, 255, 255)':'rgb(48, 49, 44)';
   for(const sel of ['.home-game','.home-explore','.home-about']) {assert.equal(await bg(sel),neutral);checks.push(await copies(sel,sel==='.home-about'?sel:sel+' h2'))}
   assert.equal(await bg('.bottom-nav'),panel);assert.notEqual(await bg('.home-announcement'),neutral);assert.equal(await bg('.capital-photo-year'),'rgb(255, 255, 255)');
   assert.equal(await bg('.home-game .primary'),mode==='light'?'rgb(101, 81, 220)':'rgb(222, 240, 128)');
   await jump('/routes');assert.equal(await bg('.route-card'),neutral);checks.push(await copies('.route-card','.route-count'));
   await jump('/regions');assert.equal(await bg('.region-card'),neutral);assert.equal(await bg('.region-card .reward-badge'),'rgb(255, 255, 255)');
   await jump('/region/55');assert.equal(await bg('.collection-link'),neutral);assert.equal(await bg('.place-card'),neutral);checks.push(await copies('.collection-link','.collection-link h2'));await jump('/profile');
   assert.equal(await bg('.metric.white'),mode==='dark'?'rgb(255, 255, 255)':neutral);assert.notEqual(await bg('.metric.lavender'),neutral);assert.equal(await bg('.profile-vk-mark'),'rgb(255, 255, 255)');
   await jump('/info');assert.equal(await bg('.faq'),neutral);await p.locator('.faq summary').first().click();checks.push(await copies('.faq','.faq p'));
   await jump('/');
  }
  console.log('Lowest measured text contrast',Math.min(...checks).toFixed(2));
 }finally{await b.close()}
});
