import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir } from 'node:fs/promises';
import { appStart, finishIntro } from './local-start.mjs';

const {chromium} = await import(process.env.K89_PLAYWRIGHT_MODULE || 'playwright');
const artifacts = process.env.K89_BROWSER_ARTIFACTS;
test('M066 · city, year, guide, demo settings, profile and regional score', async () => {
  const browser = await chromium.launch({headless:true,...(process.env.K89_CHROME ? {executablePath:process.env.K89_CHROME} : {})});
  const p = await browser.newPage();
  const jump = async path => { await p.evaluate(x=>location.hash=x,path); await p.locator('[data-screen="'+encodeURI(path)+'"]').waitFor(); };
  const shot = async (el,name) => { if(artifacts){await mkdir(artifacts,{recursive:true});await el.screenshot({path:artifacts+'/'+name+'.png'});} };
  try {
    await p.goto(appStart.href); await finishIntro(p);
    for(const width of [320,375,761]){
      await p.setViewportSize({width,height:850}); await jump('/');
      const dots=p.locator('.capital-dots button'), ys=[];
      for(const dot of await dots.all()){
        await dot.click();
        const row=p.locator('.capital-slide-copy');
        const city=await row.locator('h3').innerText();
        const dims=await row.evaluate(e=>{
          const title=e.querySelector('h3').getBoundingClientRect(),badge=e.querySelector('.capital-year'),b=badge.getBoundingClientRect(),r=e.getBoundingClientRect();
          const needed=title.width+e.querySelector('.capital-year-full').getBoundingClientRect().width+parseFloat(getComputedStyle(e).columnGap)+parseFloat(getComputedStyle(badge).paddingLeft)+parseFloat(getComputedStyle(badge).paddingRight);
          return {separation:b.left-title.right,center:(title.top+title.height/2)-(b.top+b.height/2),end:r.right-b.right,overflow:Math.max(...[document.querySelector('main'),document.querySelector('.app-scroll')].map(el=>el.scrollWidth-el.clientWidth)),short:badge.hasAttribute('data-short'),need:needed>r.width,height:r.height};
        });
        assert.ok(dims.separation>=0 && Math.abs(dims.center+1.5)<0.1 && Math.abs(dims.end)<=1,JSON.stringify({width,city,dims}));
        assert.equal(dims.overflow,0,city+" "+width);assert.equal(dims.short,dims.need);ys.push(dims.height);
        if(city==='Владивосток') await shot(row,'capital-'+width);
        await p.getByRole('link',{name:'Открыть путеводитель',exact:true}).click();
        await p.locator('.region-title').waitFor();
        assert.equal(await p.locator('.region-title').innerText(),city);
        assert.equal(await p.locator('.lead').evaluate(e=>getComputedStyle(e).fontSize),'19px');
        for(const name of ['Маршруты города','Чем заняться']){
          const block=p.locator('.section-title').filter({has:p.getByRole('heading',{name,exact:true})});
          assert.ok(await block.evaluate(e=>{const [a,b]=[...e.children].map(el=>el.getBoundingClientRect());const ico=e.lastElementChild.querySelector('svg').getBoundingClientRect();const middle=r=>r.top+r.height/2;return Math.abs(middle(a)-middle(b))<1&&Math.abs(middle(b)-middle(ico))<1}));
        }
        assert.equal(await p.getByText(/Иллюстрации и количество/).count(),0);await jump('/');
      }
      assert.ok(Math.max(...ys)-Math.min(...ys)<1,JSON.stringify({width,ys}));
      await jump('/region/55');assert.equal(await p.getByText(/Готовые прогулки по связанным/).count(),0);await p.locator('.capital-entry').getByText('Открыть путеводитель').waitFor();
      const knob=async()=>p.locator('.region-knob').evaluate(e=>{const r=e.getBoundingClientRect(),t=e.closest('[role=meter]').getBoundingClientRect();return [r.width,r.height,t.top-r.top,r.bottom-t.bottom,e.textContent,r.left-t.left,t.right-r.right]});
      let k=await knob();assert.deepEqual(k.slice(0,5),[34,34,3,3,'25']);assert.ok(Math.abs(k[5]-k[6])<1);
      await jump('/profile');const vk=p.locator('.profile-vk');
      await shot(vk,'vk-'+width);
      assert.ok(await vk.evaluate(e=>{
        const v=e.querySelector('.profile-vk-mark'),c=e.getBoundingClientRect(),b=v.getBoundingClientRect(),button=e.querySelector('a').getBoundingClientRect();
        const range=document.createRange();range.selectNodeContents(v);const txt=range.getBoundingClientRect();
        const fits=[...e.querySelectorAll('h2,p')].every(el=>{range.selectNodeContents(el);return [...range.getClientRects()].every(r=>r.right<=b.left || r.top>=b.bottom)});
        return Math.hypot(c.right-(b.left+b.width/2),c.top-(b.top+b.height/2))<b.width/2 && txt.right<c.right && txt.top>c.top && button.top>=b.bottom && fits;
      }),'VK at '+width);
      assert.equal(await p.locator('.profile-banner a').count(),0);await jump('/history');await p.locator('main h1').waitFor();
      await jump('/register');await p.getByRole('region',{name:'Настройки демо'}).getByRole('heading',{name:'Настройки демо'}).waitFor();
    }
    await p.getByRole('button',{name:'Участник без прогресса',exact:true}).click();await jump('/region/55');
    assert.deepEqual(await p.locator('.region-knob').evaluate(e=>[e.textContent,e.offsetWidth,e.offsetHeight,e.getBoundingClientRect().left-e.closest('[role=meter]').getBoundingClientRect().left]),['0',34,34,0]);
    await p.setViewportSize({width:1100,height:850});assert.equal(await p.locator('.trainer').count(),0);
    await jump('/register');assert.equal(await p.locator('.trainer').count(),1);await p.locator('main .trainer').waitFor();
    // Add the second Omsk point only to this page's in-memory demo seed.
    await p.route('**/src/local-demo.ts*',async r=>{
      const response=await r.fetch(),src=await response.text();
      const ids='"p1-0", "p2-0"';assert.ok(src.includes(ids));
      await r.fulfill({response,body:src.replace(ids,'"p1-0", "p1-1", "p2-0"')});
    });
    await p.goto(new URL('#/region/55',appStart).href);await p.reload();
    const full=p.locator('.score-track[data-full] .region-knob');await full.waitFor();
    assert.deepEqual(await full.evaluate(e=>{const r=e.getBoundingClientRect(),b=e.closest('[role=meter]').getBoundingClientRect();return [e.textContent,r.width,r.height,r.right-b.right,b.top-r.top,r.bottom-b.bottom]}),['50',34,34,0,3,3]);
  } finally {await browser.close()}
});

test('M067–069 · demo submission, archive redirects, silent viewfinder',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:375,height:812}});
 const jump=async path=>{await p.evaluate(x=>location.hash=x,path);await p.locator('[data-screen="'+path+'"]').waitFor()};
 const btn=name=>p.getByRole('button',{name,exact:true});
 try{
   await p.goto(appStart.href);await finishIntro(p);
   for(const mode of ['Участник без прогресса','Участник с прогрессом']){
     await jump('/register');await btn(mode).click();await jump('/propose');
     assert.ok(await btn('Отправить на модерацию').isDisabled());
     await p.getByLabel('Название').fill('Демо предложение');
     await p.getByLabel('Чем интересно место?').fill('Синтетическое описание места для локальной проверки.');
     await p.getByLabel('Широта').fill('1');await p.getByLabel('Долгота').fill('1');
     await p.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jCUcAAAAASUVORK5CYII=','base64')});
     await p.locator('.upload-preview').waitFor();
     await p.getByLabel('Название').press('Enter');await p.locator('form').evaluate(f=>{if(!f.checkValidity())throw Error('invalid fixture');f.requestSubmit()});
     assert.equal(new URL(p.url()).hash,'#/propose');assert.equal(await p.getByText('Предложение отправлено на рассмотрение').count(),0);
     await jump('/profile');assert.equal(await p.getByText('Демо предложение').count(),0);
   }
   await jump('/rating');assert.equal(await p.locator('main details').count(),0);await p.getByRole('searchbox').fill('нет такого участника');await p.getByText('Участник не найден',{exact:true}).waitFor();await btn('Сбросить поиск').click();await p.locator('.rating-list').waitFor();
   for(let i=0;i<5;i++){
     await jump('/routes');await p.evaluate(i=>location.hash='/material/city-reading-'+i+'?old=1',i);await p.waitForURL(u=>u.hash==='#/');
     await p.goBack();await p.waitForURL(u=>u.hash==='#/routes');
   }
   await jump('/material/city-pdf-2');await p.getByText('Материал пока недоступен',{exact:true}).waitFor();
   await jump('/place/p0-0');await btn('Обновить фото').click();const cam=p.locator('.camera-demo');await cam.waitFor();
   assert.equal(await cam.locator('button:disabled').count(),3);assert.equal(await cam.getByText('Демонстрация камеры').count(),0);
   assert.ok(await cam.evaluate(e=>e.querySelector('.camera-guide').getBoundingClientRect().bottom<e.querySelector('.camera-controls').getBoundingClientRect().top));await btn('Назад').click();await p.locator('[data-screen="/place/p0-0"]').waitFor();
   const plain=new URL(appStart);plain.searchParams.set('demo','off');plain.hash='/register';await p.goto(plain.href);await finishIntro(p);await btn('Заполнить демоданные').click();await p.getByRole('checkbox',{name:/устройстве/}).check();await btn('Сохранить анкету').click();await p.locator('.member-profile').waitFor();await jump('/propose');assert.ok(await btn('Отправить на модерацию').isEnabled());
 }finally{await browser.close()}
});

test('M070 · badges center the icon and label in every context',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});
 const p=await browser.newPage({viewport:{width:320,height:568}});
 try{
  await p.goto(appStart.href);await finishIntro(p);
  for(const path of ['/region/55','/regions','/place/p4-0','/place/p3-0','/route/r1','/routes']){
   await p.evaluate(path=>location.hash=path,path);await p.locator('[data-screen="'+path+'"]').waitFor();
   const badges=p.locator('.reward-badge');if(path==='/routes'){assert.equal(await badges.count(),0);continue}
   assert.ok(await badges.count()>0);
   for(const el of await badges.all()){
    const error=await el.evaluate(e=>{
     const b=e.getBoundingClientRect(),i=e.querySelector('svg').getBoundingClientRect(),t=e.querySelector('.reward-label').getBoundingClientRect();
     const d=[Math.abs((b.top+b.height/2)-(i.top+i.height/2)),Math.abs((b.top+b.height/2)-(t.top+t.height/2)),Math.abs(i.left-b.left-(b.right-t.right))];
     if(e.parentElement.matches('.region-card-cover')){const c=e.parentElement.getBoundingClientRect();d.push(Math.abs(b.top-c.top-12),Math.abs(b.left-c.left-12))}
     return Math.max(...d);
    });assert.ok(error<1,path+' '+error);
   }
  }
 }finally{await browser.close()}
});

test('M073 · earned and partial achievement details from profile and gallery', async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});
  try{
    const page=await browser.newPage();await page.goto(appStart.href);await finishIntro(page);
    for(const path of ['/profile','/achievements']){
      await page.evaluate(x=>location.hash=x,path);await page.locator('[data-screen="'+path+'"]').waitFor();
      for(const [title,earned,target] of [['Первый шаг',true,1],['Исследователь',false,10]]){
        await page.getByRole('button',{name:new RegExp('^'+title+'\\.')}).click();
        const dialog=page.getByRole('dialog');await dialog.waitFor();const text=await dialog.innerText();
        assert.ok(text.includes('Подтвердите посещение мест в '+target+' '));
        assert.doesNotMatch(text,/Регион открывается после|Дополнительные баллы за награду/);
        if(earned){assert.match(text,/Получено · .*2026/);assert.equal(await dialog.locator('progress').count(),0)}
        else{assert.match(text,/5 из 10/);assert.equal(await dialog.locator('progress').getAttribute('value'),'5');assert.match(text,/Осталось открыть 5 регионов/)}
        await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
      }
    }
  }finally{await browser.close()}
});
