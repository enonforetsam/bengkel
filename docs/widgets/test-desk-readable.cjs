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
    const label='Approve green labels for Aria',original='- [ ] Approve **green** labels for [Aria](https://example.org/)';
    await capture('Print specs\n'+original+'\n- [x] Order paper');await notes('Print specs');await shot('format-note');await hit(turn);
    const lines=q('[data-turn-line]');assert.ok((await lines.innerText()).includes(label));assert.doesNotMatch(await lines.innerText(),/https:|\*\*/);
    await lines.selectOption({index:1});assert.equal(await q(turntitle).inputValue(),label);await shot('format-task');await hit('[data-turn-save]');await saved();await desk();
    assert.ok((await txt(next)).includes(label));await shot('format-saved');
    await reload();await notes('Print specs');await hit('[data-nb-view=markdown]');assert.ok((await q('.nb-source').textContent()).includes(original));
    await hit('[data-nb-view=read]');let confirmation='';
    page.removeAllListeners('dialog');page.on('dialog',async d=>{confirmation=d.message();await d.accept()});
    await hit('[data-page-task]');await wait(530);await saved();assert.ok(confirmation.includes(label),confirmation);
    await desk();assert.equal(await page.locator(next).count(),0);
    await capture('Team sync\nBudget for Alor Setar');await capture('Team sync\nBudget for Ipoh');await reload();await notes('Team sync');
    const twins=page.locator('.nb-list [data-nb-pick]').filter({hasText:'Team sync'});
    assert.equal(await twins.count(),2);
    for(const city of ['Ipoh','Alor Setar']){
      const entry=twins.filter({hasText:city});assert.equal(await entry.count(),1,await txt('.nb-list'));
      await press(entry);await q(body).waitFor();await wait(220);
      assert.ok((await txt('#pg-input')).includes('Budget for '+city));await shot(city==='Ipoh'?'twin-ipoh':'twin-alor');
    }
    await desk();
    for (const title of ['Ipoh launch','KL launch']){
     await capture(title+'\n- [ ] Print samples');await notes(title);await makeTask('Print samples');await desk();
    }
    await reload();await notes('Ipoh launch');const siblings=page.locator('.nb-list [data-nb-pick]').filter({hasText:'Print samples'});const labels=(await siblings.allTextContents()).join(' ');assert.match(labels,/Ipoh launch/);assert.match(labels,/KL launch/);await shot('twin-sources');assert.doesNotMatch(labels,/page-[a-f0-9]{32}/i);
    await desk();await capture('Earlier note\n- [ ] Send **samples**');await notes('Earlier note');await makeTask('Send **samples**');await desk();await notes('Earlier note');
    let asked='';page.removeAllListeners('dialog');page.on('dialog',async d=>{asked=d.message();await d.accept()});await hit('[data-page-task]');await wait(440);await saved();assert.match(asked,/Send \*\*samples\*\*/);

    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),"Markdown title conversion preserves the source, completion matches formatted labels and identical page names are distinguishable after reload");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
