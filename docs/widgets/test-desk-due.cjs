'use strict';
// Run in a fresh workspace. WK=1 exercises the touch UI in WebKit.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
(async()=>{
  const touch=process.env.WK==='1',engine=touch?webkit:chromium;
  const browser=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const viewport={width:touch?375:1440,height:touch?812:1120};
    const page=await browser.newPage({offline:true,hasTouch:touch,viewport,reducedMotion:'reduce',timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected request '+r.url())});
    page.setDefaultTimeout(10000);
    // Just past midnight on a Tuesday in Kuala Lumpur. Tomorrow is in the same week.
    await page.clock.setFixedTime(new Date('2026-12-21T16:30:00Z'));
    const today='2026-12-22',tomorrow='2026-12-23',person='Hana Dataran',request='Meranti quote';
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const next=q('article[data-widget=next]'),agenda=q('article[data-widget=week] .cmn-cal-agenda');
    const all=q('#cc-body'),match=/Hana Dataran|Meranti quote/;
    const summary=scope=>scope.getByRole('button').filter({hasText:match});
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    const home=async()=>{
      if(await q('[data-wh-back]').isVisible())await hit('[data-wh-back]');
      if(!await next.isVisible())await nav('[data-desk]');
      await next.waitFor();
    };
    const check=async(scope,name)=>{
      await summary(scope).first().waitFor({timeout:3500}).catch(()=>{});
      assert.equal(await summary(scope).count(),1,name+' should show one follow-up. Saw '+(await scope.innerText()).slice(0,180));
    };
    const noDuplicate=async()=>assert.equal(await q('#bk-centre').evaluate(el=>el.centre.current.rows.length),0,
      'Showing a follow-up in an overview should not create a second task');
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,'due-'+engine.name()+'-'+name+'.png'),fullPage:true,animations:'disabled'});
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    await hit('[data-library]');await hit('[data-pick=followups]');await hit('[data-commit]');
    await q('[data-fu-person]').fill(person);
    await q('[data-fu-what]').fill(request);
    assert.equal(await q('[data-fu-date]').inputValue(),today);
    await hit('[data-fu-save]');await q('[data-fu-state=today]').waitFor();
    await check(next,'Up next');
    await check(agenda,'Today in Planner');
    assert.doesNotMatch(await agenda.innerText(),/Nothing scheduled/);
    await noDuplicate();await saved();await shot('today');
    await page.reload();
    await check(next,'Up next after reload');
    await check(agenda,'Planner after reload');
    await nav('[data-module="-1"]');
    await check(all,'All work');
    assert.doesNotMatch(await all.innerText(),/No work here yet/);
    await shot('all-work');
    const search=q('#life-search');
    await search.fill('Dataran');
    assert.doesNotMatch(await all.innerText(),/No matching work/);
    await search.fill('Unrelated');
    assert.equal(await summary(all).count(),0);
    await search.fill('');
    await check(all,'Cleared search');
    await press(summary(all));
    await q('[data-fu-state=today]').waitFor();
    assert.match(await q('[data-fu-state=today]').innerText(),/Meranti quote/);
    await home();
    // Rescheduling from the original widget must update both dates without a refresh.
    await hit('[data-fu-later]');
    await q('[data-fu-state=upcoming]').waitFor();
    assert.equal(await q('[data-fu-state=upcoming] time').getAttribute('datetime'),tomorrow);
    assert.doesNotMatch(await agenda.innerText(),match);
    await hit('[data-cmn-date="'+tomorrow+'"]');
    await check(agenda,'Tomorrow in Planner');
    await press(summary(agenda));
    await q('[data-fu-state=upcoming]').waitFor();
    await hit('[data-fu-done]');await saved();await home();
    assert.doesNotMatch(await next.innerText(),match);
    await hit('[data-cmn-date="'+tomorrow+'"]');
    assert.doesNotMatch(await agenda.innerText(),match);
    await noDuplicate();
    await page.reload();await next.waitFor();
    await hit('[data-fu-closed]');
    assert.match(await q('[data-fu-state=closed]').innerText(),match);
    await noDuplicate();
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'follow-ups in Up next, Planner and All work, source navigation, rescheduling, completion and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
