import {mkdir} from "node:fs/promises";
import { test,after } from 'node:test';
import assert from 'node:assert/strict';
import { appStart,ordinaryStart,finishIntro, fillRegistration, dismissRegistrationReward } from './local-start.mjs';
const mod=process.env.K89_PLAYWRIGHT_MODULE;
const {chromium}=await import(mod||'playwright'),{expect}=await import(mod?mod.replace(/index\.mjs$/,'test.mjs'):'playwright/test');
const browser=await chromium.launch({headless:true,...(process.env.K89_CHROME?{executablePath:process.env.K89_CHROME}:{})});after(()=>browser.close());
test('M051 · roles, introductory page, galleries, simulated camera and no persistent changes',async()=>{
 const ctx=await browser.newContext({viewport:{width:1100,height:900}}),p=await ctx.newPage();
 const screen=path=>expect(p.locator('.app-frame')).toHaveAttribute('data-screen',encodeURI(path));
 const jump=async path=>{await p.evaluate(path=>location.hash=path,path);await screen(path)};
 const button=name=>p.getByRole('button',{name,exact:true});
 const snapshot=()=>p.evaluate(async()=>{const s=await(await import('/src/repository.ts')).repository.load();return JSON.stringify([s.profile,s.checkins,s.pointLedger,s.steps,s.onboarded])});
 const drag=async locator=>{await locator.scrollIntoViewIfNeeded();const r=await locator.boundingBox();await p.mouse.move(r.x+r.width*.8,r.y+r.height*.45);await p.mouse.down();await p.mouse.move(r.x+r.width*.2,r.y+r.height*.45,{steps:8});await p.mouse.up()};
 const shot=async name=>{if(process.env.K89_BROWSER_ARTIFACTS){await mkdir(process.env.K89_BROWSER_ARTIFACTS,{recursive:true});await p.screenshot({path:process.env.K89_BROWSER_ARTIFACTS+'/'+name+'.png'})}};
 try{
 await p.goto(appStart.href);await screen('/onboarding');const before=await snapshot();
 for(let i=1;i<=4;i++){await button('Экран '+i).click();await p.locator('.intro-illustration').evaluate(img=>img.decode())}
 await button('Экран 1').click();await shot('intro');await drag(p.locator('.intro-illustration'));await expect(button('Экран 2')).toHaveAttribute('aria-current','step');await finishIntro(p);
 await screen('/');await drag(p.locator('.capital-slide-media img'));await expect(p.locator('.capital-slide-copy h3')).toHaveText('Омск');await drag(p.locator('.home-announcements'));await screen('/');assert.ok(await p.locator('.home-announcements').evaluate(e=>e.scrollLeft>0));
 await button('Об игре').click();await expect(button('Играть')).toBeDisabled();await button('Закрыть').click();
 await jump('/place/p0-0');
 await expect(p.locator('.detail-actions > *')).toHaveCount(1);
 await expect(p.locator('.detail-actions a')).toHaveText('Как добраться?');
 await jump('/place/p3-0');
 await button('Сделать фото').click();await screen('/checkin/p3-0');await shot('camera');await expect(p.getByText('Демонстрация камеры',{exact:true})).toHaveCount(0);await expect(p.locator('.camera-demo button:enabled:not([aria-label="Галерея"]),input[type=file],.bottom-nav')).toHaveCount(0);
 await button('Назад').click();await screen('/place/p3-0');assert.equal(await snapshot(),before);
 await p.setViewportSize({width:390,height:844});
 await jump('/');const game=button('Об игре');await game.evaluate(b=>b.scrollIntoView({block:'center'}));assert.ok(await game.evaluate(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.right-24,r.top+r.height/2)) && getComputedStyle(b.previousElementSibling).pointerEvents==='none'}));await game.locator('svg').click();await expect(button('Играть')).toBeDisabled();await button('Закрыть').click();
 for(const dot of await p.locator('.capital-dots button').all()){await dot.click();assert.ok(await p.locator('.capital-slide-copy').evaluate(e=>{const r=e.getBoundingClientRect();if(!e.querySelector('span'))return !!document.querySelector('.capital-photo-year');return Math.abs(e.querySelector('span').getBoundingClientRect().right-r.right)<1&&Math.abs(e.querySelector('h3').getBoundingClientRect().left-r.left)<1}))}
 await jump('/route/r1');const height=()=>p.locator('.current-stop').evaluate(e=>e.getBoundingClientRect().height),h=await height();await button('Предыдущая').click();assert.equal(await height(),h);await button('Следующая').click();assert.equal(await height(),h);
 await jump('/city/Пермь');await expect(p.locator('.activity-heading')).toContainText('Все активности');await expect(p.locator('.activity-demo svg').first()).toBeVisible();
 await jump('/region/59');await expect(p.locator('.capital-entry img')).toHaveAttribute('src','/images/city-2.webp');assert.ok(await p.locator('.capital-entry').evaluate(el=>getComputedStyle(el.querySelector('h2')).color!==getComputedStyle(el).backgroundColor));
 await jump('/profile');assert.ok(await p.locator('.achievement-color').first().evaluate(el=>getComputedStyle(el).opacity==='1' && getComputedStyle(el).filter==='none' && getComputedStyle(el).clipPath.includes('50%')));await shot('progress');
 await jump('/photos');await button('По регионам').click();await expect(p.locator('.photo-heading')).toHaveCount(5);await drag(p.locator('.horizontal-photos button').first());await expect(p.getByRole('dialog')).toHaveCount(0);await p.locator('.photo-grid button').first().click();await expect(p.locator('dialog button:disabled')).toHaveCount(3);await expect(p.locator('dialog .photo-heading svg')).toBeVisible();await shot('viewer');await button('Закрыть').click();
 await p.setViewportSize({width:1100,height:900});await jump('/info');await expect(p.locator('main .trainer')).toHaveCount(0);await p.locator('.faq summary').first().click();await expect(button('Чат поддержки')).toBeDisabled();await shot('faq');await jump('/register');await button('Участник без прогресса').click();await jump('/profile');await expect(p.locator('.metric.white strong')).toHaveText('0');
 await jump('/register');await button('Иностранный гражданин').click();await screen('/profile');await expect(p.locator('main')).not.toContainText(/иностранному гражданину|Условия участия уточняются/i);await expect(p.locator('.member-profile')).toHaveCount(0);
 await p.setViewportSize({width:390,height:844});for(let n=1;n<=4;n++){await button('Экран '+n).click();const sizes=await p.locator('.intro-illustration').evaluate(async img=>{await img.decode();const a=img.getBoundingClientRect(),b=img.closest('.intro-panel').getBoundingClientRect();return [Math.abs(a.width-b.width),Math.abs(a.height-a.width*img.naturalHeight/img.naturalWidth)]});assert.ok(sizes.every(d=>d<1))}await shot('foreign');await p.getByRole('link',{name:'Настройки'}).click();await screen('/register');await expect(p.locator('main .trainer')).toBeVisible();await button('Гость').click();await expect(p.getByRole('combobox',{name:'Регион',exact:true})).toHaveCount(1);await expect(p.locator('datalist option')).toHaveCount(89);
 await fillRegistration(p);await expect(p.getByText('Сохранить данные анкеты на этом устройстве')).toHaveCount(0);await button('Сохранить анкету').click();await dismissRegistrationReward(p);await screen('/profile');assert.equal(await snapshot(),before);
 await p.reload();await screen('/profile');await expect(p.locator('.metric.white strong')).toHaveText('150');await p.goto(ordinaryStart+'#/register');await finishIntro(p);await screen('/register');await expect(p.locator('.trainer')).toHaveCount(0);const consent=p.getByRole('checkbox',{name:/устройстве/});await expect(consent).not.toBeChecked();
 await fillRegistration(p);await consent.check();await button('Сохранить анкету').click();await dismissRegistrationReward(p);await screen('/profile');const saved=await snapshot();
 await p.goto(appStart.href+'#/register');await p.locator('main .trainer').getByRole('button',{name:'Участник с прогрессом'}).click();await jump('/profile');await expect(p.locator('.metric.white strong')).toHaveText('150');assert.equal(await snapshot(),saved);await p.reload();await expect(p.locator('.metric.white strong')).toHaveText('100');
 }finally{await ctx.close()}
});
