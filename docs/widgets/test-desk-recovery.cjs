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
    await capture('Hydrangea brief\nUnrelated instructions');await btn('Add task');await field('title').fill('Letterhead proof');await saveTask();
    await addWidgets('meetings');
    const meeting=async obj=>{for(let [k,v] of Object.entries(obj))await fill('[data-mt-'+k+']',v)};
    if(!await vis('[data-mt-title]'))await hit('[data-mt-new]');
    await meeting({title:'Press check',action:'Approve green labels',notes:'Keep the print files.',owner:'Iman',due:later});await hit('[data-mt-save]');await hit('[data-mt-task]');await saved();await q(next).waitFor();await shot('meeting-added');await hit('[data-mt-edit]');
    page.removeAllListeners('dialog');page.on('dialog',async d=>{log('prompt',d.message());await d.accept()});
    await meeting({action:'  ',owner:'',due:''});await hit('[data-mt-save]');await saved();
    assert.equal(await vis('[data-mt-sync]:enabled'),false);
    await shot('safe-meeting');await reload();await desk();
    assert.equal(await page.locator(next).count(),2);
    const backup=async()=>{
      await hit('[data-preferences]');await hit('[data-life-data]');
      const event=page.waitForEvent('download');await hit('[data-life-backup]');
      const bytes=readFileSync(await(await event).path());await close();
      return JSON.parse(bytes);
    };
    const before=await backup(),rows=before.config.rows,linked=rows.find(x=>x.title==='Approve green labels');
    assert.ok(linked);assert.equal(rows.length,2);
    assert.equal(linked.date,later);
    // Model a workspace persisted by the previous release, in this disposable context only.
    if(process.env.TEST_NATIVE){
      // The offline harness seeds a malformed record only in its own temporary library.
      await page.route('**/_bengkel/workshop/store',async route=>{
        const res=await route.fetch(),data=await res.json();
        const target=Object.values(data.payload?.desks||{}).flatMap(d=>d.config.rows||[]).find(r=>r.id===linked.id);
        assert.ok(target);target.title='';
        await route.fulfill({response:res,json:data});
      },{times:1});
    }else{
      await page.evaluate(id=>new Promise((ok,fail)=>{
        const open=indexedDB.open('bengkel-workshop',1);open.onerror=()=>fail(open.error);
        open.onsuccess=()=>{
          const db=open.result,tx=db.transaction('library','readwrite'),store=tx.objectStore('library');
          const read=store.get('workshops');read.onsuccess=()=>{
            const data=read.result,desk=Object.values(data.payload.desks).find(d=>d.config.rows.some(r=>r.id===id));
            desk.config.rows.find(r=>r.id===id).title='';
            store.put(data,'workshops');
          };
          tx.oncomplete=()=>{db.close();ok()};tx.onabort=()=>fail(tx.error);
        };
      }),linked.id);
    }
    await page.reload();await q(next).waitFor();await saved();
    assert.equal(await page.locator(next).count(),2);await shot('recovered-work');
    const file=await backup(),repaired=file.config.rows.find(r=>r.id===linked.id);
    assert.ok(repaired.title.trim());assert.deepEqual({...repaired,title:linked.title},linked);
    assert.deepEqual(file.config.rows.find(r=>r.title==='Letterhead proof'),rows.find(r=>r.title==='Letterhead proof'));
    assert.equal(file.config.rows.length,2);
    await hit('[data-preferences]');await hit('[data-life-data]');
    // Workspace IDs include the clock. Restore later than the original workspace creation.
    await page.clock.setFixedTime(new Date('2026-12-22T10:10:00+08:00'));
    await q('#life-file').setInputFiles({name:'recovered.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
    await q('[data-life-restore]').waitFor();await shot('restore-preview');await hit('[data-life-restore]');await q('dialog[open]').waitFor({state:'hidden'});
    await reload();await desk();assert.equal(await page.locator(next).count(),2);
    assert.equal(await page.locator('#cc-person option').count(),2);
    assert.ok((await txt()).includes('Letterhead proof'));await shot('restore-success');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),"Prevent a blank meeting update, recover legacy task IDs, preserve unrelated records, download backup, restore copy and reopen");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
