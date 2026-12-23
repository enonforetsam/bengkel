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
    await create('Kopi','Sizing pending.');
    await create('Trays','Design pending.');
    await create('Pending invoice','Awaiting a receipt.');
    await nav('[data-notes]');
    const search=q('#nb-search'),titles=page.locator('.nb-list [data-nb-pick] b');
    const results=async names=>{
      assert.equal(await search.inputValue(),'pending');
      assert.deepEqual((await titles.allTextContents()).sort(),names.slice().sort());
    };
    await search.fill('pending');
    await pick('Kopi');
    await results(['Kopi','Trays','Pending invoice']);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText('Sizing approved.');
    await page.keyboard.press('Escape');
    await saved();
    await pick('Trays');
    await results(['Trays','Pending invoice']);
    await shot('filter-body');

    // Titles are indexed as well. Leaving a renamed note must update the
    // filtered list without clearing the query or selecting the wrong page.
    await pick('Pending invoice');
    await q('.nb-reader #pg-title').fill('Paid invoice');
    await q('.nb-reader #pg-title').press('Enter');
    await saved();
    await pick('Trays');
    await results(['Trays']);
    await shot('filter-title');
    await search.fill('');
    await pick('Kopi');
    assert.equal((await q('.nb-reader #pg-input').innerText()).trim(),'Sizing approved.');
    await pick('Paid invoice');
    assert.equal((await q('.nb-reader #pg-input').innerText()).trim(),'Awaiting a receipt.');
    await search.fill('pending');
    await results(['Trays']);
    await page.reload();
    await nav('[data-notes]');
    await search.fill('pending');
    await pick('Trays');
    await results(['Trays']);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'live All notes filter after body and title edits, navigation, repeated query and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
