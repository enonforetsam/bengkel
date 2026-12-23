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
    await addWidgets('blocks');await block('Send demo to Indigo',later);
    const today=async()=>{await hit('[data-tb-today]');await saved();assert.equal(await vis('[data-tb-id]'),false)};
    const verify=async name=>{
      await q('[data-tb-id]').waitFor();assert.match(await txt('[data-tb-id]'),/Indigo/);
      assert.equal(await q('.tb-date').getAttribute('datetime'),later);
      await shot(name);
    };
    await today();await hit('[data-cmn-date="'+later+'"]');await hit('[data-cmn-block]');await verify('via-planner');
    await today();await desk();await reload();await search('Indigo');await hit('[data-us-result]');await verify('via-search');
    await desk();
    await addWidgets('meetings');
    const meeting=async obj=>{for(let [k,v] of Object.entries(obj))await fill('[data-mt-'+k+']',v)};
    if(!await vis('[data-mt-title]'))await hit('[data-mt-new]');
    await meeting({title:'Press check',action:'Approve green labels',notes:'Keep the print files.',owner:'Iman',due:later});await hit('[data-mt-save]');await hit('[data-mt-task]');await saved();await q(next).waitFor();await shot('meeting-added');await hit('[data-mt-edit]');
    page.removeAllListeners('dialog');page.on('dialog',async d=>{log('prompt',d.message());await d.accept()});
    await meeting({due:''});await shot('meeting-date-edit');await hit('[data-mt-save]');await saved();await reload();
    const summary=await txt('[data-mt-id]');assert.match(summary,/24 Dec/i);await q('[data-mt-id]').scrollIntoViewIfNeeded();await shot('retained-deadline');
    await hit(next);assert.equal(await field('date').inputValue(),later);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),"Planner and Search open the selected time block, meetings disclose retained deadlines");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
