'use strict';
// Fresh workspace. WK=1 exercises touch WebKit, SCREENSHOTS=/path records the results.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
(async()=>{
  const touch=process.env.WK==='1',engine=touch?webkit:chromium;
  const browser=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const page=await browser.newPage({offline:true,hasTouch:touch,reducedMotion:'reduce',
      viewport:touch?{width:375,height:812}:{width:1366,height:820},timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(11000);
    await page.clock.setFixedTime(new Date('2026-12-22T10:15:00+08:00'));
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    const capture=async text=>{
      await nav('[data-open-capture]');
      await q('[data-qc-text]').fill(text);
      await hit('[data-qc-save]');
      await q('[data-qc-text]').waitFor({state:'hidden'});
      await saved();
    };
    const pick=async title=>{
      const entry=page.locator('.nb-list [data-nb-pick]').filter({hasText:title}).first();
      await press(entry);
      await q('.nb-reader #pg-input .cm-line').waitFor();
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    const next='[data-widget=next] [data-item]';
    await q('[data-widget=next]').waitFor();
    if(touch)await page.setViewportSize({width:320,height:568});
    const source='Saturday planning',job='Contact Leah',date='2026-12-24';
    await capture(source+'\n'+job);
    await nav('[data-notes]');
    await pick(source);
    await hit('[data-turn-task]:visible');
    const title=q('[data-turn-title]'),due=q('[data-turn-date]'),save=q('[data-turn-save]');
    await title.fill(job);
    await due.fill(date);
    await due.fill('');
    await title.focus();
    assert.equal(await due.inputValue(),'');
    if(await save.isEnabled())await press(save);
    // A cleared due date must not silently become today. The same form should
    // stay open with the original user-entered title until a valid date is set.
    assert.ok(await due.isVisible(),'Keep the form open with an empty date');
    assert.equal(await due.inputValue(),'');
    assert.equal(await title.inputValue(),job);
    const blocked=await due.evaluate(el=>!el.validity.valid||el.getAttribute('aria-invalid')==='true');
    const message=await q('[data-turn-status]').innerText();
    assert.ok(blocked||/date|when|schedule|day/i.test(message)||!await save.isEnabled(),'The missing date should block submission');
    await shot('date-empty');
    await due.fill(date);
    await press(save);
    await title.waitFor({state:'hidden'});
    await saved();
    await nav('[data-desk]');
    await q(next).waitFor();
    await page.reload();
    await q(next).waitFor();
    assert.equal(await page.locator(next).count(),1,'Clearing the date must not leave a second task due today');
    assert.ok((await q(next).innerText()).includes(job));
    await hit(next);
    await q('#cc-edit [name=date]').waitFor();
    assert.equal(await q('#cc-edit [name=date]').inputValue(),date);
    assert.equal(await q('#cc-edit [name=title]').inputValue(),job);
    await shot('date-saved');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Cleared conversion date stays unsaved, valid replacement creates exactly one task and persists');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
