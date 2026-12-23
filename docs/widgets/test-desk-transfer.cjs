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
    const title='Studio review',archived='Archived source';
    const body='Approve the café swatches.\n\nSend the **final proof** — RM45.';
    const note=title+'\n'+body;
    const verifyTitle=async (selector,name)=>{
      const heading=q(selector),field=q('#pg-title'),editor=q('#pg-input');
      await editor.locator('.cm-line').first().waitFor();
      const label=await field.isVisible()?await field.inputValue():await heading.isVisible()?await heading.innerText():'';
      const visible=label+'\n'+await editor.innerText();
      assert.equal(visible.split(/Studio[ _]review/i).length-1,1,name+' should show one title');
      assert.match(visible,/Approve the café swatches\./);
      assert.match(visible,/final proof/);
      await shot('transfer-'+name);
    };
    await capture(note);
    await nav('[data-notes]');
    await pick(title);
    await verifyTitle('.nb-reader > h2','original');
    const started=page.waitForEvent('download');
    await hit('[data-nb-save]');
    const file=await started,filename=file.suggestedFilename();
    assert.match(filename,/^Studio[ _]review\.md$/i);
    const buffer=require('node:fs').readFileSync(await file.path());
    const markdown=buffer.toString('utf8').replace(/\r\n/g,'\n');
    assert.equal(markdown.split(title).length-1,1,'Download should contain one title');
    assert.ok(markdown.includes(body),'Download should keep paragraph breaks, formatting and Unicode');

    // Rename the original before import so deduplication of filenames cannot obscure the title count.
    await hit('[data-nb-view=markdown]');
    assert.equal(await q('.nb-source').textContent(),note,'Export should leave the original untouched');
    await hit('[data-nb-view=read]');
    await hit('[data-nb-edit]');
    await q('.pg-editor [name=title]').fill(archived);
    await hit('.pg-editor [type=submit]');
    await q('.pg-editor').waitFor({state:'hidden'});
    await saved();
    await hit('[data-preferences]');
    await hit('[data-import-pages]');
    await q('#page-files').setInputFiles({name:filename,mimeType:'text/markdown',buffer});
    await q('#page-files').waitFor({state:'hidden'});
    await saved();
    await verifyTitle('.pg-identity h1','page');
    await hit('.pg-bar [data-notes]');
    await verifyTitle('.nb-reader > h2','read');
    const checkBody=async()=>{
      await hit('[data-nb-view=markdown]');
      const text=(await q('.nb-source').textContent()).replace(/\r\n/g,'\n');
      assert.ok(text.includes(body),'Import should retain the formatted paragraphs');
      await hit('[data-nb-view=read]');
      await q('#pg-input').waitFor();
    };
    await checkBody();
    await page.reload();
    await q('#cc-modules').waitFor({state:'attached'});
    await nav('[data-notes]');
    await pick(/Studio[ _]review/i);
    await verifyTitle('.nb-reader > h2','reloaded');
    await checkBody();
    await pick(archived);
    await hit('[data-nb-view=markdown]');
    assert.equal(await q('.nb-source').textContent(),note,'The renamed source must remain intact');
    // Repeat with an identically named page present. Never replace the earlier import.
    await hit('[data-nb-view=read]');
    await hit('[data-preferences]');await hit('[data-import-pages]');
    await q('#page-files').setInputFiles({name:filename,mimeType:'text/markdown',buffer});
    await q('#page-files').waitFor({state:'hidden'});await saved();
    await verifyTitle('.pg-identity h1','second-import');
    const copies=await page.evaluate(()=>Object.values(document.querySelector('#bk-centre').centre.current.pages)
      .filter(pg=>/^Studio[ _]review/i.test(pg.title)).map(pg=>[pg.title,pg.note]));
    assert.equal(copies.length,2);
    assert.notEqual(copies[0][0],copies[1][0]);
    for(const [,text] of copies)assert.ok(text.includes(body));
    // A heading that cannot fit the page name must remain in full, and .txt is literal.
    const long='Studio brief for the final December window display and delivery';
    const literal='# Instructions\n\nPrint on A4 paper.';
    const full='# '+long+'\n\nUse green ribbon.';
    await hit('[data-preferences]');await hit('[data-import-pages]');
    await q('#page-files').setInputFiles([
      {name:long+'.md',mimeType:'text/markdown',buffer:Buffer.from(full)},
      {name:'Instructions.txt',mimeType:'text/plain',buffer:Buffer.from(literal)}
    ]);
    await q('#page-files').waitFor({state:'hidden'});await saved();
    const imported=await page.evaluate(()=>Object.values(document.querySelector('#bk-centre').centre.current.pages).map(pg=>pg.note));
    assert.ok(imported.includes(full)&&imported.includes(literal));
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Single Markdown download, title count, page import, Read, preserved formatting and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
