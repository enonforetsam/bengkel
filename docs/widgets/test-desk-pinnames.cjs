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
    const showRail=async()=>{if(!await q('#cc-modules').isVisible())await hit('#toggle')};
    const projects=[
      {folder:'Acorn cafe',body:'Check the catering order.'},
      {folder:'Maple cafe',body:'Finalise the menu artwork.'}
    ];
    for(const item of projects){
      await nav('[data-folder-new]');
      await q('.pg-editor [name=title]').fill(item.folder);
      await hit('.pg-editor [type=submit]');
      await hit('.headline [data-page-new]');
      await q('#pg-title').fill('Launch plan');
      await q('#pg-title').press('Enter');
      await page.keyboard.insertText(item.body);
      await page.keyboard.press('Escape');
      await saved();
      item.id=await q('h1 [data-page-edit]').getAttribute('data-page-edit');
      await showRail();
      const row=q('#cc-modules [data-rail-id="'+item.id+'"]');
      if(!touch)await row.hover();
      await press(row.locator('[data-rail-more]'));
      await hit('[data-rail-action=pin]');
      await saved();
    }
    await nav('[data-desk]');
    const rail=page.locator('#cc-modules .rail-pins');
    const pin=id=>rail.locator('[data-open-pin][data-rail-page="'+id+'"]');
    const check=async()=>{
      await showRail();
      for(const {id,folder} of projects){
        const link=pin(id);
        await link.waitFor();
        const name=await link.innerText(),tip=await link.getAttribute('title');
        assert.match(name,/Launch plan/);
        assert.match(tip,/Launch plan/);
        assert.ok(name.includes(folder),folder+' must be visible in the pin');
        assert.ok(tip.includes(folder),folder+' must be visible in the tooltip');
        const accessible=rail.getByRole('button',{name:new RegExp('(?=.*Launch plan)(?=.*'+folder+')')});
        assert.equal(await link.and(accessible).count(),1,'Accessible pin name must include its project');
      }
    };
    await check();
    await shot('pin-project-names');
    if(touch)await hit('#toggle');
    await page.reload();
    await q('[data-widget=next]').waitFor();
    await check();
    for(const {id,body} of projects){
      await showRail();
      await press(pin(id));
      await q('#pg-input .cm-line').first().waitFor();
      assert.equal(await q('h1 [data-page-edit]').getAttribute('data-page-edit'),id);
      assert.equal((await q('#pg-input').innerText()).trim(),body);
    }
    await shot('pin-project-destination');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Same-name page pins show their folders, expose accessible names and tooltips, and open the correct pages after reload');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
