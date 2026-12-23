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
    const marker='Malachite',entry='Letterpress production notes\n'+Array.from({length:64},(_,i)=>'Proof '+(i+1)+' — '+(i===51?'Choose Malachite ink for rooftop signs.':'Check sample, trim and lettering.')).join('\n');
    await capture(entry);await search(marker);await shot('long-find');await hit('[data-us-result]');await q(body).waitFor();await wait(400);await shot('long-opened');
    const row=page.locator(body).filter({hasText:marker}).first();
    await row.waitFor();const rect=await row.boundingBox();
    assert.ok(rect.y>0&&rect.y+rect.height<=page.viewportSize().height,JSON.stringify(rect));
    const selection=await page.evaluate(()=>getSelection().toString());assert.equal(selection,marker);
    await page.keyboard.press('ArrowRight');await page.keyboard.insertText(' green');await wait(820);await saved();await desk();
    await capture('Cedar launch\n- [ ] Send swatches to Mila');await notes('Cedar launch');
    await makeTask('Send swatches to Mila');await desk();await hit(next);await taskDetails();await field('note').fill('Only the red set');await saveTask();await notes('Cedar launch');
    await hit('[data-nb-edit]');await hit('[data-page-remove]');log('WARNING',await txt('dialog[open]'));await shot('delete-source');await hit('[data-page-delete]');await saved();await reload();await desk();await hit(next);await taskDetails();log('TASK NOW',await field('note').inputValue());await field('note').scrollIntoViewIfNeeded();await shot('deleted-link');
    assert.equal(await field('note').inputValue(),'Only the red set');assert.match(await txt(task),/source note deleted/i);
    assert.equal(await vis('#cc-edit [data-page-open]'),false);await field('note').fill('Only the red set today');await saveTask();await reload();await desk();await hit(next);await taskDetails();
    assert.equal(await field('note').inputValue(),'Only the red set today');assert.match(await txt(task),/source note deleted/i);
    await close();await search('Malachite green');await q('[data-us-result]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),"Search jumps into an editable matching passage, deleted note metadata stays hidden across task edits and reload");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
