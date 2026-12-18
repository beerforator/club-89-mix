import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir} from 'node:fs/promises';
import {appStart, ordinaryStart} from './local-start.mjs';
const {chromium}=await import(process.env.K89_PLAYWRIGHT_MODULE||'playwright');
test('M076 · standalone intro uses the available height on first entry and replay',async()=>{
 const browser=await chromium.launch({headless:true,...process.env.K89_CHROME&&{executablePath:process.env.K89_CHROME}});
 try {
  for(const [width,height] of [[761,850],[390,844],[320,568]]){
   const p=await browser.newPage({viewport:{width,height}});await p.goto(ordinaryStart+'#/register');
   for(const pass of ['first','replay']){
    if(pass==='replay'){
      await p.goto(appStart.href+'#/register');
      await p.locator('main .trainer').getByRole('button',{name:'Посмотреть знакомство'}).click();
    }
    const seq=p.locator('.intro-sequence:not(.embedded)');await seq.waitFor();const samples=[];
    for(let i=1;i<=4;i++){
     await seq.getByRole('button',{name:'Экран '+i,exact:true}).click();
     assert.equal(await p.locator('.header-proposal').count(),0);
     const g=await seq.evaluate(async e=>{
      const img=e.querySelector('img');await img.decode();const s=e.closest('.app-scroll'),t=e.querySelector('.intro-copy > [aria-hidden="false"]'),card=e.querySelector('.intro-panel').getBoundingClientRect(),r=img.getBoundingClientRect(),a=e.querySelector('.primary').getBoundingClientRect(),dot=e.querySelector('.intro-dots i').getBoundingClientRect(),box=s.getBoundingClientRect(),txt=t.getBoundingClientRect();
      return {button:a.top-box.top+s.scrollTop,dots:dot.top-box.top+s.scrollTop,scroll:s.scrollHeight-s.clientHeight,tail:s.scrollHeight-(dot.bottom-box.top+s.scrollTop),textFits:txt.bottom<=card.bottom+1&&txt.top>=r.bottom-1,imageError:Math.abs(r.height-r.width*img.naturalHeight/img.naturalWidth)};
     });
     assert.ok(g.tail>=28 && g.tail<=36 && g.textFits&&g.imageError<1,JSON.stringify({width,height,pass,i,g}));samples.push(g);
     if(i===2&&pass==='replay'&&process.env.K89_BROWSER_ARTIFACTS){const d=process.env.K89_BROWSER_ARTIFACTS;await mkdir(d,{recursive:true});await p.screenshot({path:d+'/intro-'+width+'.png'})}
    }
    for(const prop of ['button','dots'])assert.ok(Math.max(...samples.map(g=>g[prop]))-Math.min(...samples.map(g=>g[prop]))<=1);
    if(height>=800)assert.ok(samples.every(g=>g.scroll<=1));console.log(width,pass,JSON.stringify(samples[1]));
    await seq.getByRole('button',{name:'В путь!'}).click();await p.locator('[data-screen="/register"]').waitFor();
   }await p.close();
  }
 }finally{await browser.close()}
});
