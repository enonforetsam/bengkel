'use strict';
// Run with a build directory. WK=1 enables touch WebKit. SCREENSHOTS points at an existing folder.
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
      viewport:touch?{width:375,height:812}:{width:1366,height:875},timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(12000);
    await page.clock.setFixedTime(new Date('2026-12-22T10:15:00+08:00'));
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    await hit('[data-library]');
    await hit('[data-pick=checklist]');
    await hit('[data-commit]');
    const list=q('article[data-widget=checklist]'),rows=list.locator('[data-common-row]');
    const items=['Confirm hotel bookings','Send transport to airport','Contact Maria for the gate code'];
    const add=q('[data-common-entry]');
    for(const text of items){
      await add.fill(text);
      await hit('[data-common-add]');
    }
    await press(rows.nth(1).locator('[data-common-check]'));
    await saved();
    const verify=async()=>{
      await list.waitFor();
      assert.equal(await rows.count(),3);
      for(const [index,text] of items.entries()){
        const row=rows.nth(index);
        assert.equal(await row.locator('[data-common-label]').inputValue(),text,'Preserve row order');
        assert.equal(await row.locator('[data-common-check]').isChecked(),index===1,'Preserve completion');
      }
      const progress=list.locator('progress');
      assert.equal(await progress.getAttribute('value'),'1');
      assert.equal(await progress.getAttribute('max'),'3');
    };
    await verify();
    await press(rows.nth(1).locator('[data-common-remove]'));
    assert.equal(await rows.count(),2);
    assert.equal(await rows.nth(1).locator('[data-common-label]').inputValue(),items[2]);
    const undo=page.getByRole('button',{name:/\bundo\b/i}).first();
    await undo.waitFor({timeout:3500});
    await list.scrollIntoViewIfNeeded();
    await shot('checklist-removed');
    await press(undo);
    await verify();
    await saved();
    await page.reload();
    await verify();
    await list.scrollIntoViewIfNeeded();
    await shot('checklist-restored');
    await press(rows.nth(1).locator('[data-common-remove]'));
    await hit('[data-common-entry]');
    await q('[data-common-entry]').fill('Photograph the receipt');
    await hit('[data-common-add]');
    await press(undo);
    assert.equal(await rows.count(),4);
    assert.equal(await rows.nth(1).locator('[data-common-label]').inputValue(),items[1]);
    assert.equal(await rows.nth(3).locator('[data-common-label]').inputValue(),'Photograph the receipt');
    assert.equal(await rows.nth(1).locator('[data-common-check]').isChecked(),true);
    assert.equal(await undo.count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Checklist undo restores middle row, original text, completion, progress and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
