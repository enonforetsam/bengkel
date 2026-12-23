'use strict';
// Fresh workspace. WK=1 exercises touch WebKit, SCREENSHOTS=/path records the results.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {readFileSync}=require('node:fs');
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
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');

    const ready=async()=>q('[data-widget=next]').waitFor();
    await ready();
    const field=q('[data-qc-text]');
    const open=async()=>{
      if(!await field.isVisible())await nav('[data-open-capture]');
      await field.waitFor();
    };
    const refresh=async()=>{await page.reload();await ready();await open()};
    const text='Studio draft 🪴\n\nCall Sarah before 10\n- [ ] Bring samples  ';
    await open();
    await field.fill(text);
    await refresh();
    assert.equal(await field.inputValue(),text,'An interrupted capture should return after reload');
    await shot('draft-recovered');
    await page.keyboard.press('Escape');
    await field.waitFor({state:'hidden'});await refresh();
    assert.equal(await field.inputValue(),text);
    await hit('[data-qc-save]');await field.waitFor({state:'hidden'});await saved();
    await refresh();
    assert.equal(await field.inputValue(),'','Saved text must not linger as a new draft');
    await field.fill('A discarded capture');await hit('[data-qc-cancel]');
    await field.waitFor({state:'hidden'});await refresh();
    assert.equal(await field.inputValue(),'','Cancel discards unfinished text');
    await hit('[data-qc-cancel]');await nav('[data-notes]');
    const notes=await page.evaluate(()=>Object.values(document.querySelector('#bk-centre').centre.current.pages)
      .map(x=>x.note));
    assert.equal(notes.filter(x=>x===text).length,1);
    assert.ok(!notes.includes('A discarded capture'));
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Recover interrupted capture, Escape, persist exactly once, clear on save or explicit cancel');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
