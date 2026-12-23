'use strict';
// An empty, offline workshop. WK=1 uses a touch WebKit page.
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
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(12000);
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
    const create=async(title,body)=>{
      await nav('[data-page-new]');
      await q('#pg-title').fill(title);
      await q('#pg-title').press('Enter');
      await page.keyboard.insertText(body);
      await page.keyboard.press('Escape');
      await saved();
    };
    const pick=async title=>{
      await press(page.locator('.nb-list [data-nb-pick]').getByText(title,{exact:true}).first());
      await q('.nb-reader #pg-input').waitFor();
      assert.equal(await q('.nb-reader #pg-title').inputValue(),title);
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    await q('article[data-widget=next]').waitFor();
    const original='Original contract for the cafe',source='Packing list';
    const fence='```\n[[Maple]]\n```';
    await create('Maple',original);
    await create(source,'Ask [[Maple]] for a quote. Contact [[Maple|the owner]].\n\n'+fence);
    await nav('[data-notes]');
    const follow=async title=>{
      await pick(source);
      const related=page.locator('.nb-reader .nb-related');
      assert.equal(await related.count(),1,'Both mentions should reach the same page');
      assert.ok((await related.innerText()).includes(title));
      await press(related);
      assert.equal(await q('.nb-reader #pg-title').inputValue(),title);
      assert.equal((await q('.nb-reader #pg-input').innerText()).trim(),original);
      assert.ok((await q('.nb-reader .nb-relations').innerText()).includes(source));
    };
    await follow('Maple');
    await hit('[data-nb-edit]');
    await q('.pg-editor [name=title]').fill('Maple Cafe');
    await hit('.pg-editor [type=submit]');
    await follow('Maple Cafe');
    await create('Maple','Unrelated supplier in another city');
    await nav('[data-notes]');
    await follow('Maple Cafe');

    // A fresh hand-typed link must also survive clicking another note
    // straight out of the title field, with no Enter or intervening blur.
    await create('Purchase order','Order from [[Maple Cafe]].');
    await nav('[data-notes]');
    await pick('Maple Cafe');
    await q('.nb-reader #pg-title').fill('Juniper Cafe');
    await pick('Purchase order');
    await saved();
    const fresh=page.locator('.nb-reader .nb-related');
    assert.equal(await fresh.count(),1,'Inline rename must preserve newly typed links on navigation');
    await press(fresh);
    assert.equal(await q('.nb-reader #pg-title').inputValue(),'Juniper Cafe');
    await follow('Juniper Cafe');
    await page.reload();
    await nav('[data-notes]');
    await follow('Juniper Cafe');
    await shot('rename-destination');
    await pick('Purchase order');
    assert.equal(await fresh.count(),1,'The inline rename must persist after reload');
    assert.ok((await fresh.innerText()).includes('Juniper Cafe'));
    await pick(source);
    await hit('[data-nb-view=markdown]');
    const raw=await q('.nb-source').textContent();
    assert.ok(raw.includes('|the owner]]'),'A custom label is not the note title');
    assert.ok(raw.includes(fence),'Leave code examples unchanged');
    await hit('[data-nb-view=read]');
    await q('.nb-reader .nb-related').waitFor();
    await shot('rename-source');
    await pick('Maple');
    assert.equal(await page.locator('.nb-reader .nb-related').count(),0,'No backlink for an unrelated page');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'settings and inline rename, old title reuse, original link and backlink, label, fence and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
