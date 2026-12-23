'use strict';
// Fresh offline workshop. Set WK=1 for touch WebKit and SCREENSHOTS for evidence.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
const touch=process.env.WK==='1',engine=touch?webkit:chromium;
(async()=>{
  const browser=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const page=await browser.newPage({offline:true,hasTouch:touch,reducedMotion:'reduce',
      timezoneId:'Asia/Kuala_Lumpur',viewport:touch?{width:375,height:720}:{width:1366,height:820}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    await page.clock.setFixedTime(new Date('2026-12-22T10:15:00+08:00'));
    await page.goto(url);
    await hit('#welcome [data-start-theme=bloom]');
    await q('article[data-widget=next]').waitFor();

    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    // Exercise editing an existing task, where the previous screen pushed Save below the fold.
    const form=q('#cc-edit'),field=name=>form.locator('[name="'+name+'"]');
    const save=form.getByRole('button',{name:/^Save(?: item| task)?$/i});
    const visible=async item=>item.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
        el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    await page.setViewportSize({width:375,height:720});
    const task='Send the new pitch',update=task+' on Friday';
    const open=()=>press(page.getByRole('article',{name:'Up next'}).getByRole('button',{name:/Send the new pitch/}));
    await press(page.getByRole('button',{name:'Add task',exact:true}));
    await field('title').fill(task);
    await press(save);await form.waitFor({state:'hidden'});await saved();
    await open();await field('title').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await shot('edit-375');
    assert.equal(await field('title').inputValue(),task);
    for(const item of [field('title'),field('date'),save]){
      assert.ok(await visible(item),'Edit title, date and Save must be usable without scrolling at 375px');
    }
    await field('title').fill(update);
    await press(save);await form.waitFor({state:'hidden'});await saved();
    await page.setViewportSize({width:320,height:568});
    await page.reload();await open();await field('title').waitFor();
    assert.equal(await field('title').inputValue(),update);
    await shot('edit-320');
    assert.ok(await visible(save),'Save should be usable without scrolling at 320px');
    await press(save);await form.waitFor({state:'hidden'});await saved();

    // Opening the same capture from Read should never render a second copy of its title.
    await page.setViewportSize(touch?{width:375,height:720}:{width:1366,height:820});
    const title='Lily new deck',line='Send PDF before Friday',raw=title+'\n'+line;
    await nav('[data-open-capture]');
    await q('[data-qc-text]').fill(raw);await hit('[data-qc-save]');
    await q('[data-qc-text]').waitFor({state:'hidden'});await saved();
    await nav('[data-notes]');
    await press(page.locator('.nb-list [data-nb-pick]').filter({hasText:title}));
    const checkTitle=async selector=>{
      await q('#pg-input .cm-line').waitFor();
      const heading=q(selector),field=q('#pg-title');
      const name=await field.isVisible()?await field.inputValue():await heading.isVisible()?await heading.innerText():'';
      const text=await q('#pg-input').innerText();
      assert.equal((name+'\n'+text).split(title).length-1,1,selector+' must show the title once');
      assert.ok(text.includes(line));
    };
    await checkTitle('.nb-reader > h2');
    await hit('.nb-reader [data-page-open]');
    await q('.pg-identity').waitFor();
    await shot('capture-page');
    await checkTitle('.pg-identity h1');
    await hit('.pg-bar [data-notes]');
    await q('.nb-reader').waitFor();
    await shot('capture-read');
    await checkTitle('.nb-reader > h2');
    await hit('[data-nb-view=markdown]');
    assert.equal(await q('.nb-source').textContent(),raw);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Existing task edit and save at 375px and 320px, capture title in Read and Open page, original Markdown');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
