'use strict';
// Offline, fresh desk. Set WK=1 for a touch WebKit profile.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
(async()=>{
  const touch=process.env.WK==='1',engine=touch?webkit:chromium;
  const browser=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const page=await browser.newPage({offline:true,hasTouch:touch,reducedMotion:'reduce',timezoneId:'Asia/Kuala_Lumpur',
      viewport:touch?{width:390,height:844}:{width:1320,height:875}});
    page.setDefaultTimeout(11000);
    await page.clock.setFixedTime(new Date('2026-12-22T09:15:00+08:00'));
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    await nav('[data-page-new=""]');
    await q('#pg-title').fill('Launch plan');
    await q('#pg-title').press('Enter');
    const id=await q('h1 [data-page-edit]').getAttribute('data-page-edit');
    const row='#cc-modules [data-rail-id="'+id+'"]';
    await hit('[data-library]');
    await hit('[data-pick=followups]');
    await hit('[data-commit]');
    const add=async(person,what)=>{
      await q('[data-fu-person]').fill(person);
      await q('[data-fu-what]').fill(what);
      await hit('[data-fu-save]');
      await q('[data-fu-state=today]').waitFor();
    };
    await add('Asha','Send the invite');
    await hit('[data-fu-done]');
    await hit('[data-fu-new]');
    await add('Malik','Approve Acorn catering');
    const checkWork=async()=>{
      const list=page.locator('.pg-records [data-fu-go]');
      await list.first().waitFor();
      assert.equal(await list.count(),1);
      assert.match(await list.innerText(),/Malik/);
      assert.match(await list.innerText(),/Approve Acorn catering/);
      assert.doesNotMatch(await q('.pg-records').innerText(),/Asha/);
      assert.match(await q('.pg-records h2').innerText(),/1 open item/);
    };
    await nav('[data-module="-1"]');
    await checkWork();
    const remove=async()=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      if(!touch)await q(row).hover();
      await hit(row+' [data-rail-more]');
      await hit('[data-rail-action="delete"]');
      await q('[data-page-delete]').waitFor();
    };
    await remove();
    await shot('retain-warning');
    const warning=await q('dialog[open]').innerText();
    assert.match(warning,/follow[-\s]?up/i);
    assert.match(warning,/move|keep|stay|preserv|retain|relocat|command centre/i);
    await press(q('dialog[open]').getByRole('button',{name:'Cancel'}));
    assert.equal(await page.locator(row).count(),1);
    await checkWork();
    await remove();
    await hit('[data-page-delete]');
    await saved();
    assert.equal(await page.locator(row).count(),0);
    if(touch&&await q('#cc-modules').isVisible())await hit('#toggle');
    await checkWork();
    await shot('retain-all-work');
    await hit('.pg-records [data-fu-go]');
    await q('[data-fu-state=today]').waitFor();
    assert.match(await q('[data-fu-state=today]').innerText(),/Malik/);
    await nav('[data-desk]');
    await saved();
    await page.reload();
    await q('[data-widget=next]').waitFor();
    assert.equal(await page.locator(row).count(),0);
    assert.match(await q('[data-fu-state=today]').innerText(),/Malik/);
    await nav('[data-module="-1"]');
    await checkWork();
    for(const [name,state] of [['Malik','today'],['Asha','closed']]){
      await nav('[data-open-search]');
      await q('[data-us-query]').fill(name);
      const results=page.locator('[data-us-result]');
      await results.first().waitFor();
      assert.equal(await results.count(),1);
      await press(results);
      const target=q('[data-fu-state="'+state+'"]');
      await target.waitFor();
      assert.ok((await target.innerText()).includes(name));
    }
    await shot('retain-reloaded');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Page deletion and cancel, active and completed follow-ups, All work, dashboard, navigation, search and reload');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
