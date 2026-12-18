import assert from "node:assert/strict";
import { test } from "node:test";
import { appStart } from "./local-start.mjs";
const {chromium}=await import(process.env.K89_PLAYWRIGHT_MODULE || "playwright");
test("A cold registration can render the brand with every photo request blocked", async()=>{
  const b=await chromium.launch({executablePath:process.env.K89_CHROME});
  const p=await b.newPage();
  p.setDefaultTimeout(6000);
  try {
    await p.route("**/images/**",r=>r.abort());
    await p.goto(appStart.origin+"/#/register");
    const click=name=>p.getByRole("button",{name,exact:true}).click();
    await click("Гость");
    await click("Заполнить демоданные");
    const time=Date.now();
    await click("Сохранить анкету");
    const logo=p.locator("dialog h2 img");
    await logo.evaluate(el=>el.decode());
    console.log("Welcome, ms",Date.now()-time);
    assert.ok(await logo.evaluate(el=>el.src.startsWith("data:") && !!el.naturalWidth));
    assert.equal(await p.locator(".welcome-prize strong").innerText(),"100");
  } finally { await b.close(); }
});
test("Local photo retries are bounded, first retry recovers, permanent error shows fallback",async()=>{
  const b=await chromium.launch({executablePath:process.env.K89_CHROME});
  try {
    for (const permanent of [false,true]) {
      const p=await b.newPage();
      p.setDefaultTimeout(6000);
      let retry=0;
      await p.route("**/images/city-0.webp*",r=>{
        if(r.request().url().endsWith("?retry=1")){
          retry++;
          if (!permanent) return r.continue();
        }
        return r.abort();
      });
      await p.goto(appStart.origin);
      if (permanent) await p.locator(".capital-image-error").waitFor();
      else await p.waitForFunction(()=>document.querySelector(".capital-slide-media img")?.naturalWidth>0);
      assert.equal(retry,1);
      await p.close();
    }
  } finally {await b.close();}
});
