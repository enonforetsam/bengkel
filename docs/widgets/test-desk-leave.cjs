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
    await q('[data-widget=next]').waitFor();
    const pages=page.locator('#cc-modules .pg-row [data-page-open]');
    const before=await pages.allTextContents();
    const task='Draft founder talk';
    const title=q('#cc-edit [name=title]');
    await press(page.getByRole('button',{name:'Add task',exact:true}));
    await title.fill(task);
    const prompts=[];
    page.on('dialog',async dialog=>{
      prompts.push({type:dialog.type(),message:dialog.message()});
      await dialog.dismiss();
    });
    // New page must not save a page until navigation is actually accepted.
    for(let n=1;n<=2;n++){
      await nav('[data-page-new=""]');
      assert.equal(prompts.length,n);
      assert.equal(prompts[n-1].type,'confirm');
      assert.match(prompts[n-1].message,/unsaved|discard|lose/i);
      if(touch&&await q('#cc-modules').isVisible())await hit('#toggle');
      await title.waitFor();
      assert.equal(await title.inputValue(),task);
      assert.deepEqual(await pages.allTextContents(),before);
    }
    await shot('leave-stayed');
    await press(page.getByRole('button',{name:'Save item',exact:true}));
    await q('#cc-edit').waitFor({state:'hidden'});
    await saved();
    await page.reload();
    await q('[data-widget=next] [data-item]').waitFor();
    assert.equal(await page.locator('[data-widget=next] [data-item]').count(),1);
    assert.match(await q('[data-widget=next]').innerText(),/Draft founder talk/);
    assert.deepEqual(await pages.allTextContents(),before,'Cancelled navigation must not leave blank pages');
    await shot('leave-reloaded');
    await nav('[data-notes]');
    assert.doesNotMatch(await q('.nb-list').innerText(),/Untitled/);
    await nav('[data-page-new=""]');
    await q('#pg-title').fill('Founder briefing');
    await q('#pg-title').press('Enter');
    assert.equal(await pages.count(),before.length+1,'A deliberate New page should create one page');
    assert.equal(prompts.length,2);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Cancel two New page attempts, preserve task, save, no orphan notes after reload, create one page deliberately');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
