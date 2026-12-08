import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir, writeFile} from 'node:fs/promises';
import {appStart, finishIntro} from './local-start.mjs';
const {chromium}=await import(process.env.K89_PLAYWRIGHT_MODULE||'playwright');
const evidence=process.env.K89_BROWSER_ARTIFACTS;

test('M080 · actual wrapping, equal pairs and navigation in all 89 regions',async()=>{
 const browser=await chromium.launch({headless:true,...process.env.K89_CHROME&&{executablePath:process.env.K89_CHROME}});
 try {
  const page=await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce'});
  if(evidence)await mkdir(evidence,{recursive:true});
  await page.goto(appStart.href+'#/regions');await finishIntro(page);const results=[];
  const cards=page.locator('.region-card');
  for(const theme of ['dark','light']){
   if(theme==='light'){
    await page.locator('.bottom-nav a[href="#/profile"]').click();await page.getByRole('button',{name:'Включить светлую тему'}).click();await page.locator('.bottom-nav a[href="#/regions"]').click();
   }
   for(const [width,height] of [[320,568],[375,812],[761,850]]){
    await page.setViewportSize({width,height});await cards.first().waitFor();
    await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const rows=await cards.evaluateAll(es=>es.map(e=>{
     const h=e.querySelector('h2'),t=h.getBoundingClientRect(),r=e.getBoundingClientRect(),cover=e.querySelector('.region-card-cover'),photo=cover.getBoundingClientRect(),pin=e.querySelector('.region-pin').getBoundingClientRect(),range=document.createRange();range.selectNodeContents(h);
     const label=cover.querySelector('.reward-badge')?.getBoundingClientRect();
     return {id:e.dataset.focusId,name:h.innerText,lines:range.getClientRects().length,share:photo.height/r.height,row:r.top,height:r.height,
       bottom:r.bottom-t.bottom,pinError:Math.abs(pin.top+pin.height/2-t.top-t.height/2),clearance:t.top-photo.bottom,
       fits:[...range.getClientRects()].every(l=>l.left>=r.left&&l.right<=r.right+.1&&l.top>=photo.bottom-.5&&l.bottom<=r.bottom),
       label:!label||Math.abs(label.left-photo.left-12)<.5&&Math.abs(label.top-photo.top-12)<.5&&label.bottom<=photo.bottom,
       photoFits:Math.abs(cover.firstElementChild.getBoundingClientRect().height-photo.height)<.5};
    }));
    assert.equal(rows.length,89);const counts={};
    for(const [i,r] of rows.entries()){
     counts[r.lines]=(counts[r.lines]||0)+1;
     const ratio=[0,.75,.67,.60][r.lines];const msg=JSON.stringify({width,theme,...r});
     if(ratio)assert.ok(Math.abs(r.share-ratio)<.01,msg);
     assert.ok(r.fits&&r.photoFits&&r.clearance>=0&&r.label&&r.pinError<.1&&Math.abs(r.bottom-r.clearance)<.1,msg);
     if(i%2)assert.ok(Math.abs(rows[i-1].height-r.height)<.1&&rows[i-1].row===r.row,msg);
    }
    const chosen=rows.reduce((a,b)=>a.lines>=b.lines?a:b);
    const card=page.locator('[data-focus-id="'+chosen.id+'"]');await card.scrollIntoViewIfNeeded();await card.focus();
    if(evidence)await card.screenshot({path:evidence+'/long-'+theme+'-'+width+'.png'});
    const scroll=await page.locator('.app-scroll').evaluate(el=>el.scrollTop);
    await card.press('Enter');await page.locator('[data-screen="/region/'+chosen.id.replace('region-card-','')+'"]').waitFor();await page.goBack();await card.waitFor();
    assert.ok(await card.evaluate(el=>el===document.activeElement));assert.ok(Math.abs(scroll-await page.locator('.app-scroll').evaluate(el=>el.scrollTop))<=1);
    // Check the filtered and reset grids, including a region with two published places.
    const query=page.getByRole('searchbox');await query.fill('Перм');const perm=page.locator('a.region-card[href="#/region/59"]');await perm.click();await page.goBack();await query.waitFor();assert.equal(await query.inputValue(),'Перм');await query.fill('');
    await page.waitForFunction(()=>document.querySelectorAll('.region-card').length===89);
    results.push({width,theme,counts,longest:chosen.name,rows});console.log(width,theme,counts,chosen.name);
   }
  }
  if(evidence)await writeFile(evidence+'/regions.json',JSON.stringify(results,null,2));
 }finally{await browser.close()}
});
