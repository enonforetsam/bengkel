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
    const context=await browser.newContext({offline:true,hasTouch:touch,reducedMotion:'reduce',
      viewport:touch?{width:375,height:812}:{width:1366,height:820},timezoneId:'Asia/Kuala_Lumpur'});
    const page=await context.newPage(); const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(13000);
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
    page.on('dialog',async d=>{console.log('PROMPT',d.type(),d.message());await d.dismiss()});
    await page.clock.setFixedTime(new Date('2026-12-22T10:00:00+08:00'));
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');

    const wait=ms=>page.waitForTimeout(ms),log=console.log,vis=s=>q(s).isVisible(),txt=async(s='#cc-body')=>(await q(s).innerText()).replace(/\n/g,' / ').slice(0,525),fill=async(s,v)=>q(s).fill(v),taptext=async(s,name)=>press(page.locator(s).filter({hasText:name}).first()),btn=n=>press(page.getByRole('button',{name:n,exact:true}).first()),next='[data-widget=next] [data-item]',body='#pg-input .cm-line',nt='[data-nb-pick]',task='#cc-edit',field=n=>q(task+' [name='+n+']'),capbox='[data-qc-text]',turn='[data-turn-task]:visible',turntitle='[data-turn-title]',date='2026-12-22',later='2026-12-24';
    const capture=async t=>{await nav('[data-open-capture]');await fill(capbox,t);await hit('[data-qc-save]');await q(capbox).waitFor({state:'hidden'});await saved()},
    pick=async n=>{await taptext(nt,n);await q(body).waitFor()},notes=async n=>{await nav('[data-notes]');if(n)await pick(n)},
    saveTask=async()=>{await hit('#cc-edit [data-apply]');await q(task).waitFor({state:'hidden'});await saved()},
    taskDetails=async()=>{if(!await field('note').isVisible())await hit('#cc-edit .cc-more>summary')},
    addWidgets=async(...names)=>{await hit('[data-library]');for(let n of names)await hit('[data-pick='+n+']');await hit('[data-commit]');await saved()},
    search=async t=>{await nav('[data-open-search]');await fill('[data-us-query]',t);await wait(470);log('search',t,await txt('dialog[open]'))},
    close=async()=>{await page.keyboard.press('Escape');await wait(180)},
    desk=async()=>{await nav('[data-desk]');await q('[data-widget=next]').waitFor()},
    reload=async()=>{await saved();await page.reload();await q('#cc-body').waitFor();await wait(330)},
    makeTask=async (t,d=date)=>{await hit(turn);await fill(turntitle,t);await fill('[data-turn-date]',d);await hit('[data-turn-save]');await wait(260);await saved()},
    block=async (n,d)=>{if(!await vis('[data-tb-name]'))await hit('[data-tb-new]');for(let [k,v] of Object.entries({name:n,date:d,start:'10:00',end:'11:00'}))await fill('[data-tb-'+k+']',v);await hit('[data-tb-save]');await saved()},
    more=async()=>{if(!await vis('#cc-modules'))await hit('#toggle')};
    await q('[data-widget=next]').waitFor();
    await saved();
    const backup=async()=>{
      await hit('[data-preferences]');await hit('[data-life-data]');
      const event=page.waitForEvent('download');await hit('[data-life-backup]');
      const bytes=readFileSync(await(await event).path());await close();
      return JSON.parse(bytes);
    };
    const job='Send samples to Lena';
    await capture('Launch week\n- [ ] Send samples to Lena\n- [ ] Call printer');await notes('Launch week');
    const choose=async()=>{await hit(turn);await q('[data-turn-line]').selectOption({index:1});assert.equal(await q(turntitle).inputValue(),job);await hit('[data-turn-save]');await wait(220);await saved()};
    await choose();await desk();await hit(next);await field('date').fill(later);await saveTask();await notes('Launch week');await choose();
    assert.match(await txt('[data-turn-status]'),/already open/i);await shot('repeat-line');await hit('[data-turn-cancel]');
    let accept=false;const prompts=[];
    page.removeAllListeners('dialog');page.on('dialog',async d=>{prompts.push(d.message());await (accept?d.accept():d.dismiss())});
    const box='[data-page-task]',check=async()=>{await hit(box);await wait(475);await saved()};
    await check();assert.deepEqual(prompts.length,1);assert.ok(prompts[0].includes(job));assert.equal(await q(box).isChecked(),true);
    await desk();assert.equal(await page.locator(next).count(),1);await notes('Launch week');await check();assert.equal(await q(box).isChecked(),false);
    accept=true;await check();assert.equal(prompts.length,2);assert.equal(await q(box).isChecked(),true);await shot('checked-source');
    await reload();await desk();assert.equal(await page.locator(next).count(),0);await shot('checked-desk');
    const rows=(await backup()).config.rows;assert.equal(rows.length,1);assert.equal(rows[0].date,later);assert.equal(rows[0].stage,2);
    await notes('Launch week');assert.equal(await q(box).isChecked(),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),"Rescheduled note task deduplicated, checkbox completion optional and persistent");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
