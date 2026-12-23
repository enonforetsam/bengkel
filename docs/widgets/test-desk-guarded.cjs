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
    let drop=false,asked=0;
    page.removeAllListeners('dialog');page.on('dialog',async d=>{asked++;await (drop?d.accept():d.dismiss())});
    const edit='[data-nb-edit]',note='.pg-editor [name=note]',detail='Order 1200 recycled sheets by Friday';
    await capture('Paper stock\nOrder 500 sheets');await notes('Paper stock');await hit(edit);await close();
    assert.equal(asked,0);assert.equal(await vis(note),false);
    await hit(edit);await fill(note,detail);await close();assert.equal(asked,1);
    assert.equal(await q(note).inputValue(),detail);await shot('draft-retained');drop=true;await close();assert.equal(await vis(note),false);assert.equal(asked,2);
    drop=false;await hit(turn);await close();assert.equal(await vis(turntitle),false);assert.equal(asked,2);
    await hit(turn);await fill(turntitle,'Confirm delivery with Sam');await fill('[data-turn-date]',later);await close();assert.equal(asked,3);
    assert.equal(await q(turntitle).inputValue(),'Confirm delivery with Sam');assert.equal(await q('[data-turn-date]').inputValue(),later);await shot('task-retained');drop=true;await close();assert.equal(asked,4);assert.equal(await vis(turntitle),false);
    await desk();
    const title='Research notes',raw=title+'\n'+Array.from({length:310},(_,i)=>'Interview '+(i+1)+' — Review sample sizes, final quotations and delivery details.').join('\n').slice(0,20000-title.length-1);
    await nav('[data-open-capture]');await fill(capbox,raw);assert.equal(raw.length,20000);await shot('limit-in');await hit('[data-qc-save]');await saved();await notes(title);const save=q('[data-nb-save]');await page.mouse.move(175,575);
    for(let i=0;i<48;i++){
      const rect=await save.boundingBox(); if(i%6===0)log('step',i,rect);
      if(rect.y>50&&rect.y<770)break;
      await page.mouse.wheel(0,Math.min(1380,rect.y-480));await wait(165);
    }
    await wait(600);await shot('limit-bottom');
    log('button',await save.boundingBox(),await save.evaluate(b=>{const r=b.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+10)?.outerHTML.slice(0,140)}));
    const started=page.waitForEvent('download',{timeout:10000}).catch(()=>null);await hit('[data-nb-save]');const f=await started,name=f.suggestedFilename(),buffer=readFileSync(await f.path());log('downloaded',name,buffer.toString().length);await shot('limit-saved');
    await hit('[data-preferences]');await hit('[data-import-pages]');await q('#page-files').setInputFiles({name,mimeType:'text/markdown',buffer});
    await q('#page-files').waitFor({state:'hidden'});await saved();await shot('large-reimport');await reload();
    const pages=async()=>page.evaluate(()=>Object.values(document.querySelector('#bk-centre').centre.current.pages).map(p=>({title:p.title,note:p.note})));
    let copies=(await pages()).filter(p=>p.title.startsWith(title));assert.equal(copies.length,2);
    const bodyText=raw.slice(title.length+1);assert.ok(copies.every(p=>p.note.trimEnd().endsWith(bodyText.trimEnd())));
    const upload=async(name,payload)=>{await hit('[data-preferences]');await hit('[data-import-pages]');await q('#page-files').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from(payload)})};
    const unicode='旅行'.repeat(10000);
    await upload('Focus.md','# Focus\r\n\r\n'+unicode);await q('#page-files').waitFor({state:'hidden'});await saved();assert.ok((await pages()).some(p=>p.note===unicode));
    await upload('Over.txt','a'.repeat(20001));await q('#page-import-error').getByText(/20,000/).or(q('#page-import-error').filter({hasText:'20,000'})).first().waitFor();await close();
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),"Escape protects modified dialogs, untouched forms dismiss, 20k multilingual Markdown round trip and oversized text rejection");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
