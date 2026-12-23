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
    const source='Friday standup',job='Review Indigo launch with Nala',detail='Take the fabric swatches.';
    const title=q('[data-turn-title]'),lines=q('[data-turn-line]'),due=q('[data-turn-date]');
    const openTask=async()=>{
      await hit('[data-turn-task]:visible');
      await title.waitFor();
      const options=await lines.locator('option').allTextContents();
      const index=options.findIndex(l=>l.includes('Review'));
      if(index>=0)await lines.selectOption({index});
      assert.equal(await title.inputValue(),job,'Task title must use the visible link label');
      assert.doesNotMatch(options.join(' '),/\[\[|page-[a-f0-9]{32}/i,'Line chooser must also show readable text');
      await due.fill('2026-12-22');
    };
    await capture('Indigo launch\nBudget RM35k');
    await capture(source+'\n- [ ] Review [[Indigo launch]] with Nala');
    await nav('[data-notes]');
    await pick(source);
    await openTask();
    await hit('[data-turn-cancel]');
    await pick('Indigo launch');
    await hit('[data-nb-edit]');
    await q('.pg-editor [name=title]').fill('Indigo proposal');
    await hit('.pg-editor [type=submit]');
    await saved();
    await pick(source);
    // The destination's stable ID should remain in the Markdown, never its task title.
    await hit('[data-nb-view=markdown]');
    assert.match(await q('.nb-source').innerText(),/\[\[page\/page-[a-f0-9]{32}\|Indigo launch\]\]/i);
    await hit('[data-nb-view=read]');
    await openTask();
    await shot('origin-title');
    await hit('[data-turn-save]');
    await title.waitFor({state:'hidden'});
    await saved();
    await nav('[data-desk]');
    const onlyOne=async()=>{
      await q(next).waitFor();
      assert.equal(await page.locator(next).count(),1,'Only one open task should exist');
      assert.ok((await q(next).innerText()).includes(job));
      assert.doesNotMatch(await q('#cc-body').innerText(),/\[\[page\/|page-[a-f0-9]{32}/i);
    };
    const note=q('#cc-edit [name=note]'),button=q('#cc-edit [data-page-open]');
    const edit=async()=>{
      await onlyOne();
      await hit(next);
      await button.waitFor();
      assert.ok((await button.innerText()).includes(source));
      assert.equal(await q('#cc-edit [name=title]').inputValue(),job);
      if(!await note.isVisible()&&await q('#cc-edit .cc-more:not([open])>summary').isVisible())await hit('#cc-edit .cc-more>summary');
      if(!await note.isVisible()&&await q('#cc-edit .cc-raw:not([open])>summary').isVisible())await hit('#cc-edit .cc-raw>summary');
      await note.waitFor();
    };
    await edit();
    assert.doesNotMatch(await note.inputValue(),/\[\[page\/|page-[a-f0-9]{32}/i,'Source metadata must stay outside editable notes');
    await note.fill(detail);
    await hit('#cc-edit [data-apply]');
    await q('#cc-edit').waitFor({state:'hidden'});
    await saved();
    await page.reload();
    await edit();
    assert.equal(await note.inputValue(),detail);
    await shot('origin-after-edit');
    await press(button);
    await q('#pg-input .cm-line').waitFor();
    assert.match(await q('#pg-input').innerText(),/Friday standup/);
    await nav('[data-notes]');
    await pick(source);
    await openTask();
    await hit('[data-turn-save]');
    await q('[data-turn-status]').waitFor();
    assert.match(await q('[data-turn-status]').innerText(),/already open/i);
    await shot('origin-duplicate');
    await hit('[data-turn-cancel]');
    await nav('[data-desk]');
    await onlyOne();
    await page.reload();
    await onlyOne();
    await shot('origin-single');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Plain and pinned link labels, task notes, source navigation and duplicate protection after reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
