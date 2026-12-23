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
    const input=q('[data-us-query]'),status=q('[data-us-status]'),result=q('[data-us-result]');
    const find=async term=>{
      await nav('[data-open-search]');
      await input.fill(term);
      await result.waitFor();
      assert.equal(await page.locator('[data-us-result]:visible').count(),1);
      assert.doesNotMatch(await result.innerText(),/\[\[page\/|page-[a-f0-9]{32}/i);
    };
    const activate=async()=>{
      if(touch)await press(result);else await input.press('Enter');
      await input.waitFor({state:'hidden'});
    };
    const field=name=>q('#cc-edit [name='+name+']');
    const checkTask=async(title,stage,due)=>{
      assert.match(await status.innerText(),/\b1 task\b/i,'A task must not be counted as a note');
      const line=await result.innerText();
      assert.ok(line.includes(title));
      assert.ok(line.toLowerCase().includes(stage.toLowerCase()),'Expected '+stage+' in '+line);
      assert.match(line,due);
      await activate();
      await field('title').waitFor();
      assert.equal(await field('title').inputValue(),title);
      assert.equal(await field('stage').locator('option:checked').innerText(),stage);
    };
    const save=async()=>{
      await press(page.getByRole('button',{name:'Save item',exact:true}));
      await q('#cc-edit').waitFor({state:'hidden'});
      await saved();
    };
    const today=/today|22\s+dec|dec\w*\s+22|12-22/i,sunday=/27\s+dec|dec\w*\s+27|12-27/i;
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    const invoice='Invoice Northwind';
    await press(page.getByRole('button',{name:'Add task',exact:true}));
    await field('title').fill(invoice);
    await save();
    await find('Northwind');
    await shot('task-result');
    await checkTask(invoice,'To do',today);
    await shot('task-editor');
    if(!await field('stage').isVisible())await hit('#cc-edit .cc-more > summary');
    await field('stage').selectOption({label:'In progress'});
    await field('date').fill('2026-12-27');
    await save();
    await page.reload();
    await q('article[data-widget=next]').waitFor();
    await find('Northwind');
    await checkTask(invoice,'In progress',sunday);
    assert.equal(await field('date').inputValue(),'2026-12-27');
    await save();

    // The same search should still open captured text in the notebook.
    await nav('[data-open-capture]');
    await q('[data-qc-text]').fill('Meranti launch\nChoose satin varnish for the cartons.');
    await hit('[data-qc-save]');
    await q('[data-qc-text]').waitFor({state:'hidden'});
    await saved();
    await find('varnish');
    assert.match(await status.innerText(),/\b1 note\b/i);
    await activate();
    const body=q('.nb-reader #pg-input');
    assert.match(await body.innerText(),/satin varnish/);
    const job='Approve letterpress proof';
    await hit('[data-turn-task]:visible');
    await q('[data-turn-title]').fill(job);
    await q('[data-turn-date]').fill('2026-12-27');
    await hit('[data-turn-save]');
    await q('[data-turn-title]').waitFor({state:'hidden'});
    await saved();
    await find('letterpress');
    await shot('linked-task-result');
    await checkTask(job,'To do',sunday);
    const source=q('#cc-edit [data-page-open]');
    assert.ok(await source.isVisible());
    assert.doesNotMatch(await q('#cc-edit').innerText(),/\[\[page\//);
    await shot('task-linked-editor');
    if(!await field('stage').isVisible())await hit('#cc-edit .cc-more > summary');
    await field('stage').selectOption({label:'Done'});
    await save();
    await nav('[data-notes]');
    await press(page.locator('.nb-list [data-nb-pick]').filter({hasText:job}));
    await hit('.nb-reader .nb-wiki');
    assert.match(await body.innerText(),/satin varnish/,'Editing the task must preserve its source link');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Task search, editor, due date, status, persistence, original page and source link');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
