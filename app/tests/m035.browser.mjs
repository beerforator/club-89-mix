import { finishIntro, appStart, ordinaryStart } from "./local-start.mjs";
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {after,test} from 'node:test';
const mod=process.env.K89_PLAYWRIGHT_MODULE;
const {chromium}=await import(mod||'playwright');const {expect}=await import(mod?mod.replace(/index\.mjs$/,'test.mjs'):'playwright/test');
const out=process.env.K89_BROWSER_ARTIFACTS;
const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});after(()=>browser.close());
async function ready(p,path){await expect(p.locator('.app-frame')).toHaveAttribute('data-screen',encodeURI(path))}
async function jump(p,path){await p.evaluate(path=>{location.hash=path},path);await ready(p,path.startsWith('/places')?'/regions':path.split('?')[0])}
async function capture(p,name){if(out)await p.screenshot({path:`${out}/${name}.png`})}
async function photos(p,selector){const data=await p.locator(selector).evaluateAll(async imgs=>{for(const i of imgs)i.loading='eager';await Promise.all(imgs.map(i=>i.decode()));return imgs.map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0}))});assert.ok(data.length&&data.every(x=>x.ok));return data}
async function state(p){return p.evaluate(async()=>{const {repository}=await import('/src/repository.ts');const s=await repository.load();return{visits:s.checkins.map(({photo,photoPreview,...c})=>c),ledger:s.pointLedger,favorites:s.favorites,steps:s.steps}})}
async function smallRegionCount(p) {
  const counter=p.locator('.region-count');
  await expect(counter).toHaveText('3');
  assert.ok(await counter.evaluate(e=>{
    const r=e.getBoundingClientRect(), fill=e.parentElement.getBoundingClientRect(), limit=e.closest('.region-track').querySelector('b').getBoundingClientRect();
    const caption=e.closest('.home-results')?.querySelector('div > span') ?? e.closest('.region-progress').querySelector('p');
    return Math.abs(r.width-r.height)<1 && Math.abs(r.x-fill.x)<1 && Math.abs(r.bottom-fill.bottom-3)<1 && Math.abs(fill.top-r.top-3)<1 && limit.left-r.right>=8 && r.top-caption.getBoundingClientRect().bottom>=8;
  }));
}
for(const [width,theme] of [[320,'dark'],[375,'light'],[390,'dark']])test(`M035 key scenarios ${width}px ${theme}`,async()=>{
 const c=await browser.newContext({viewport:{width,height:width===320?568:width===375?812:844},locale:'ru-RU'});await c.addInitScript(theme=>localStorage.setItem('club89-theme-v1',theme),theme);const p=await c.newPage();p.setDefaultTimeout(7000);const name=`${width}-${theme}`,errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  if(out)await mkdir(out,{recursive:true});await p.goto(ordinaryStart+'#/regions');await finishIntro(p);await expect(p.getByRole('dialog')).toHaveCount(0);await ready(p,'/regions');await expect(p.locator('footer')).toHaveCount(0);await expect(p.locator('.region-card')).toHaveCount(89);const regionImages=await photos(p,'.region-card img');
  const geometry=await p.locator('.region-card').evaluateAll(cards=>cards.map(c=>{const r=c.getBoundingClientRect(),i=c.querySelector('.region-card-cover').getBoundingClientRect(),t=c.querySelector('h2').getBoundingClientRect(),copy=c.querySelector('.region-card-copy').getBoundingClientRect();return{ratio:i.height/r.height,lines:Math.round(t.height/parseFloat(getComputedStyle(c.querySelector('h2')).lineHeight)),titleFits:t.bottom<=copy.bottom&&t.right<=copy.right}}));assert.ok(geometry.every(g=>(g.lines>3||Math.abs(g.ratio-[0,.75,.67,.6][g.lines])<.01)&&g.titleFits),JSON.stringify(geometry));await capture(p,name+'-regions');
  await p.getByRole('button',{name:'Фильтры',exact:true}).click();const panel=p.locator('#catalog-filters'),city=panel.getByRole('combobox',{name:'Город',exact:true}),youth=panel.getByRole('checkbox',{name:'Молодёжные столицы России',exact:true});await expect(city).toHaveCount(1);await city.selectOption({label:'Красногорск'});await youth.check();await expect(city).toHaveValue('');await expect(city.locator('option')).toHaveCount(6);await city.selectOption({label:'Пермь'});await expect(panel.getByRole('button',{name:'Показать результаты · 2',exact:true})).toBeVisible();await youth.uncheck();await expect(city).toHaveValue('Пермь');await youth.check();await expect(city).toHaveValue('Пермь');await panel.getByRole('button',{name:'Показать результаты · 2',exact:true}).click();await expect(p.locator('.place-card-link')).toHaveCount(2);await photos(p,'.place-card img');await capture(p,name+'-perm');
  await p.locator('.place-card-link').first().focus();await p.keyboard.press('Enter');await ready(p,'/place/p2-0');await photos(p,'.detail-gallery img');await p.goBack();await ready(p,'/regions');assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('data-focus-id')),'place-card-p2-0');
  await jump(p,'/places?source='+encodeURIComponent('Молодёжные столицы'));await expect(p.locator('.place-card-link')).toHaveCount(10);const placeImages=await photos(p,'.place-card img');await jump(p,'/places?source='+encodeURIComponent('Клуб 89'));await expect(p.locator('.place-card-link')).toHaveCount(1);await photos(p,'.place-card img');
  await jump(p,'/profile');await expect(p.getByRole('button',{name:'Стать участником',exact:true})).toBeVisible();await p.getByRole('button',{name:'Экран 2',exact:true}).click();await expect(p.getByRole('button',{name:'Экран 2'})).toHaveAttribute('aria-current','step');
  await p.evaluate(async()=>{const {repository}=await import('/src/repository.ts'),{emptyProfile}=await import('/src/domain.ts'),{preparePhoto}=await import('/src/media.ts');const photo=await preparePhoto(new File([await(await fetch('/images/covers/sea.webp')).blob()],'synthetic.webp',{type:'image/webp'}));const s=await repository.load();s.profile={...emptyProfile,firstName:'Тестовый',lastName:'Участник',birthDate:'1995-06-15',region:'Москва',phone:'+79990000000',email:'test@example.com',inn:'500100732259',snils:'11223344595',consent:true};s.checkins=['p0-0','p1-0','p2-0'].map((id,i)=>({id:'synthetic-'+i,placeId:id,photo,date:'2024-01-01T12:00:00Z',points:i?25:17}));s.favorites=['p2-0'];s.steps={r2:1};await repository.save(s)});await p.reload();await ready(p,'/profile');const before=await state(p);await expect(p.locator('.member-profile')).toHaveCount(1);await expect(p.locator('.profile-route-total')).toHaveCount(0);await expect(p.locator('.achievement-cell')).toHaveCount(3);await expect(p.locator('.photo-grid img')).toHaveCount(3);await photos(p,'.photo-grid img');await expect(p.locator('.profile-metrics a[href="#/rating"] strong')).toContainText('№');await expect(p.getByRole('link',{name:'Подписаться',exact:false})).toHaveAttribute('href','https://vk.ru/tripclub89');await expect(p.getByRole('link',{name:'Подписаться',exact:false})).toHaveAttribute('rel','noopener noreferrer');
  const profile=await p.locator('.member-profile').evaluate(e=>({avatar:e.querySelector('.avatar').getBoundingClientRect().width,metrics:[...e.querySelectorAll('.metric')].map(m=>m.getBoundingClientRect().height),bannerText:getComputedStyle(e.querySelector('.profile-banner p')).color,links:[...e.querySelectorAll('.section-title a')].map(a=>getComputedStyle(a).color),names:[...e.querySelectorAll('.achievement-name')].map(a=>({name:a.textContent,width:a.getBoundingClientRect().width,available:a.parentElement.clientWidth}))}));assert.ok(profile.avatar<=44&&profile.metrics.every(h=>h<=84));assert.equal(profile.bannerText,'rgb(36, 52, 54)');assert.ok(profile.names.every(n=>n.width<=n.available));const banner=await p.locator('.profile-banner').evaluate(b=>{const r=b.getBoundingClientRect(),copy=b.querySelector('p').getBoundingClientRect();return {width:r.width,height:r.height,textFits:copy.bottom<=r.bottom&&copy.right<=r.right}});assert.ok(Math.abs(banner.height/banner.width-.34)<.015&&banner.textFits,JSON.stringify(banner));profile.banner=banner;await smallRegionCount(p);await capture(p,name+'-profile-top');await p.locator('.profile-banner').scrollIntoViewIfNeeded();await capture(p,name+'-profile-bottom');
  await p.locator('.metric[href="#/points"]').focus();await p.keyboard.press('Enter');await ready(p,'/points');await expect(p.locator('main')).not.toContainText('Каждое начисление');await expect(p.locator('main')).not.toContainText('За первое посещение места начисляется 25');await p.goBack();await ready(p,'/profile');
  await jump(p,'/');await expect(p.locator('.home-results')).toHaveCount(1);await smallRegionCount(p);await expect(p.locator('.home-results a,.home-prizes,footer')).toHaveCount(0);await expect(p.getByRole('link',{name:'Узнать о проекте'})).toHaveCount(1);
  for(const label of ['Смоленск, 2026','Омск, 2025','Пермь, 2025','Владивосток, 2024','Москва, 2024']){await p.getByRole('button',{name:'Показать '+label,exact:true}).click();await photos(p,'.capital-slide-media > img');const dots=await p.locator('.capital-dots span').evaluateAll(d=>d.map(s=>{const r=s.getBoundingClientRect(),css=getComputedStyle(s);return{w:r.width,h:r.height,shadow:css.boxShadow}}));assert.ok(dots.every(d=>d.w===8&&d.h===8&&d.shadow==='none'));if(label.startsWith('Омск')){const crop=await p.locator('.capital-slide-media').evaluate(e=>{const r=e.getBoundingClientRect(),i=e.querySelector('img'),b=i.getBoundingClientRect();return{hiddenRows:(b.bottom-r.bottom)/(b.height/i.naturalHeight)}});assert.ok(crop.hiddenRows>=2,JSON.stringify(crop));await capture(p,name+'-omsk')}}
  await jump(p,'/route/r2');await expect(p.locator('main')).not.toContainText('Просмотр места не начинает');await expect(p.locator('main')).not.toContainText('Уже посещённые места учитываются');await expect(p.locator('.current-stop>small')).toHaveText('ТОЧКА 2 ИЗ 2');assert.deepEqual(await state(p),before);assert.deepEqual(errors,[]);
  if(out)await writeFile(`${out}/${name}.json`,JSON.stringify({profile,geometry,regionImages,placeImages,state:before,checks:['16 annotations + M036/M038','all 89 regions and 11 places use loaded local images','single city field switches without a hidden restriction; Perm=2','participant profile and guest entry; safe VK href only','five slides and two cropped source rows; no footer/rewards; no history mutation']},null,2));
 }catch(error){await capture(p,name+'-failure');throw error}finally{await c.close()}
});

for(const [width,theme] of [[320,'dark'],[375,'light'],[390,'dark']])test('M043 region scores '+width+' '+theme,async()=>{
  const c=await browser.newContext({viewport:{width,height:width===320?568:812}});
  await c.addInitScript(t=>localStorage.setItem('club89-theme-v1',t),theme);
  const p=await c.newPage();
  const detail=code=>jump(p,'/region/'+code);
  const meter=p.getByRole('meter'), badges=p.locator('.region-place-card .reward-badge');
  async function visits(ids) {
    await p.evaluate(async ids=>{
      const {repository}=await import('/src/repository.ts'),{emptyProfile}=await import('/src/domain.ts');
      const s=await repository.load();
      s.profile={...emptyProfile,firstName:'Демо',lastName:'Участник'};
      const {preparePhoto}=await import('/src/media.ts');
      const photo=await preparePhoto(new File([await (await fetch('/images/covers/river.webp')).blob()],'synthetic.webp',{type:'image/webp'}));
      s.checkins=ids.map(id=>({id,placeId:id,date:'2024-01-01',points:25,photo}));
      await repository.save(s);
    },ids); await p.reload(); await expect(p.locator('.app-frame')).toHaveCount(1);
  }
  async function catalog(code,text) {
    await jump(p,'/regions?reset=1');const badge=p.locator('[data-focus-id="region-card-'+code+'"] .reward-badge');
    if(text)await expect(badge).toContainText(text);else await expect(badge).toHaveCount(0);
    return badge;
  }
  try {
    await p.goto(ordinaryStart+'#/region/59');await finishIntro(p);
    await expect(meter).toHaveAttribute('aria-valuenow','0');await expect(badges).toHaveCount(2);await expect(badges.first()).toContainText('25');
    await visits([]);await expect(meter).toHaveAttribute('aria-valuenow','0');await expect(meter).toHaveAttribute('aria-valuemax','50');
    await detail('50');await expect(meter).toHaveAttribute('aria-valuemax','25');await expect(meter).toHaveAttribute('aria-valuenow','0');await catalog('59','');
    await visits(['p2-0']);const partial=await catalog('59','25/50');
    const box=await partial.evaluate(b=>{const r=b.getBoundingClientRect(),parent=b.parentElement.getBoundingClientRect();return r.x>=parent.x&&r.right<=parent.right&&r.bottom<=parent.bottom&&getComputedStyle(b).backgroundColor==='rgb(255, 255, 255)'});
    assert.ok(box);await partial.scrollIntoViewIfNeeded();await capture(p,'region-score-card-'+width);
    await detail('59');await expect(p.locator('.region-title + .region-meter')).toHaveCount(1);await expect(meter).toHaveAttribute('aria-valuenow','25');await expect(meter).toHaveAttribute('aria-valuemax','50');
    await expect(badges.filter({hasText:'Выполнено'})).toHaveCount(1);await expect(badges.filter({hasText:'25'})).toHaveCount(1);
    assert.match(await meter.locator('.score-fill').evaluate(e=>getComputedStyle(e).backgroundImage),/repeating-linear-gradient/);
    await meter.scrollIntoViewIfNeeded();await capture(p,'region-score-detail-'+width);await badges.last().scrollIntoViewIfNeeded();await capture(p,'region-place-badges-'+width);
    await visits(['p2-0','p2-1','club-arkhangelskoye']);await catalog('59','Выполнено');await catalog('50','Выполнено');
    await detail('59');await expect(meter).toHaveAttribute('aria-valuenow','50');await expect(badges.filter({hasText:'Выполнено'})).toHaveCount(2);
    await detail('50');await expect(meter).toHaveAttribute('aria-valuenow','25');await expect(meter).toHaveAttribute('aria-valuemax','25');
    assert.ok(await meter.evaluate(e=>{const b=e.getBoundingClientRect(),f=e.querySelector('.score-fill').getBoundingClientRect(),n=e.querySelector('.region-knob').getBoundingClientRect(),m=e.querySelector('.region-maximum');return Math.abs(b.right-f.right)<1 && Math.abs(b.left-f.left)<1 && !m && Math.abs(n.right-b.right)<1}));
    await detail('01');await expect(meter).toHaveCount(0);await expect(p.locator('.region-meter')).toContainText('Нет доступных мест');
    await jump(p,'/places?city='+encodeURIComponent('Пермь'));await expect(p.locator('.place-card .reward-badge').filter({hasText:'Выполнено'})).toHaveCount(2);
  }finally{await c.close()}
});
