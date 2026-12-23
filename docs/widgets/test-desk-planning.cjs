'use strict';
// New private workspace only. WK=1 runs touch WebKit. SCREENSHOTS=/path captures both populated layouts.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'docs','template-packs.html')).href+'#widgets';
(async()=>{
  const touch=process.env.WK==='1',engine=touch?webkit:chromium;
  const b=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const viewport={width:touch?390:1440,height:990};
    const page=await b.newPage({offline:true,hasTouch:touch,viewport,reducedMotion:'reduce',timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(14000);
    await page.clock.setFixedTime(new Date('2026-12-23T10:15:00+08:00'));
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s)),fill=(s,v)=>q(s).fill(v);
    const today='2026-12-23',tomorrow='2026-12-24';
    const picks=[['meetings','blue'],['blocks','mint'],['next','ink']];
    const ready=async()=>{
      for(const [key,tone] of picks)await q('article[data-widget='+key+'][data-finish=basic][data-tone='+tone+']').waitFor();
    };
    const reload=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
      await page.reload();await ready();
    };
    const fits=async()=>{
      for(const width of [320,390,768,1024,1440]){
        await page.setViewportSize({width,height:990});
        const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          '#cc-body,article.widget,.common-tool,.common-tool :is(ul,li,div,label,button),[data-work-list],.bw-quick,.bw-row'
        )].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]));
        assert.deepEqual(over,[],width+'px overflow '+JSON.stringify(over));
      }
      await page.setViewportSize(viewport);
    };
    const action='Send the revised proofs',meeting='Packaging review';
    const notes='Use the uncoated stock for the first run.\nKeep the two-colour cover.';
    const agenda=q('article[data-widget=next]'),schedule=q('article[data-widget=blocks]');
    const done=page.locator('[data-tb-done]:visible');
    const taskOnce=async()=>{
      const rows=await page.evaluate(()=>{
        const p=document.querySelector('#bk-centre').centre.current;
        return p.rows.map(r=>({title:r.title,date:r.date,source:p.sources[r.mod]}));
      });
      const matches=rows.filter(r=>r.title.includes(action));
      assert.equal(matches.length,1,'Exactly one meeting action in All work');
      assert.equal(matches[0].source,'inbox');assert.equal(matches[0].date,tomorrow);
      assert((await agenda.innerText()).includes(action),'Meeting action visible in Up next');
      return rows.length;
    };
    const block=async(name,start,end,date=today)=>{
      if(!await q('[data-tb-name]').isVisible())await hit('[data-tb-new]');
      await fill('[data-tb-name]',name);await fill('[data-tb-date]',date);
      await fill('[data-tb-start]',start);await fill('[data-tb-end]',end);
    };
    const reject=async label=>{
      await q('[data-tb-end]').blur();
      if(await q('[data-tb-save]').isEnabled())await hit('[data-tb-save]');
      await q('[data-tb-error]').waitFor();
      assert((await q('[data-tb-error]').innerText()).trim(),label+' must explain the error');
      assert(await q('[data-tb-name]').isVisible(),label+' leaves the editor open');
      await hit('[data-tb-cancel]');
      assert.equal(await done.count(),1,label+' must leave the schedule unchanged');
    };
    const planned=async()=>{
      assert.equal(await done.count(),3);
      assert.equal(await done.first().getAttribute('aria-pressed'),'true');
      const text=await schedule.innerText();
      for(const title of ['Team check-in','Refine artwork','Printer call'])assert(text.includes(title),title);
      assert.match(await q('[data-tb-total]').innerText(),/2\s*(?:h(?:ours?|rs?)?\s*|:)45|165\s*m/i);
    };
    await page.goto(url);
    await hit('[data-wl-tab=work]');
    for(const [key,tone] of picks){
      await hit('.wl-item:has([data-wl-pick='+key+']) [data-wl-tone='+tone+']');
      await hit('[data-wl-pick='+key+']');
    }
    await hit('[data-wl-add]');await fill('[name=wlName]','Studio Loka');await hit('[data-wl-create]');
    await ready();
    if(!await q('[data-mt-title]').isVisible())await hit('[data-mt-new]');
    await fill('[data-mt-title]',meeting);await fill('[data-mt-date]',today);
    await fill('[data-mt-notes]',notes);await fill('[data-mt-action]',action);
    await fill('[data-mt-owner]','Aina');await fill('[data-mt-due]',tomorrow);
    await fits();await hit('[data-mt-save]');
    assert.equal(await q('.mt-snip').count(),0,'Expanded notes must not repeat the preview');
    assert.equal(await q('.mt-notes').textContent(),notes);
    await hit('[data-mt-open]');
    assert.equal(await q('.mt-snip').count(),1);
    await hit('[data-mt-open]');
    await hit('[data-mt-edit]');assert.equal(await q('[data-mt-notes]').inputValue(),notes);
    await fill('[data-mt-title]','Discard this change');await hit('[data-mt-cancel]');
    assert((await q('article[data-widget=meetings]').innerText()).includes(meeting));
    await hit('[data-mt-task]');await taskOnce();
    const retry=q('[data-mt-task]');
    if(await retry.isVisible()&&await retry.isEnabled()&&/add|create/i.test(await retry.innerText()))await press(retry);
    await taskOnce();
    await fill('[data-work-title]','Confirm the print estimate');await fill('[data-work-date]',today);
    await hit('[data-work-add]');
    const workCount=await taskOnce();
    await block('Team check-in','09:00','09:30');await fits();await hit('[data-tb-save]');
    await block('Review','10:00','09:50');await reject('An end before the start');
    await block('Catch-up','09:15','10:00');await reject('An overlapping block');
    await block('Refine artwork','09:30','11:00');await hit('[data-tb-save]');
    await block('Printer call','11:00','11:45');await hit('[data-tb-save]');
    assert.equal(await done.count(),3,'Back-to-back blocks must be allowed');
    await hit('[data-tb-edit]');await fill('[data-tb-name]','Discard this change');await hit('[data-tb-cancel]');
    assert.equal(await done.first().getAttribute('aria-pressed'),'false');
    await press(done.first());await planned();
    await hit('[data-tb-next]');assert.equal(await done.count(),0);
    await block('Proof handover','09:00','09:30',tomorrow);await hit('[data-tb-save]');
    assert.equal(await done.count(),1,'The same time slot is allowed on another day');
    assert.match(await q('[data-tb-total]').innerText(),/30\s*m|0:30/i);
    await hit('[data-tb-prev]');await planned();
    await reload();await planned();await fits();
    assert.equal(await taskOnce(),workCount,'Private time blocks must not create inbox tasks');
    await hit('[data-mt-edit]');
    for(const [key,value] of Object.entries({title:meeting,date:today,notes,action,owner:'Aina',due:tomorrow})){
      assert.equal(await q('[data-mt-'+key+']').inputValue(),value,key+' persisted');
    }
    await hit('[data-mt-cancel]');
    await hit('[data-tb-next]');assert((await schedule.innerText()).includes('Proof handover'));
    await hit('[data-tb-prev]');await planned();
    if(process.env.SCREENSHOTS){
      for(const [width,height,file] of [[1440,990,'pair3.png'],[390,844,'pair3-phone.png']]){
        await page.setViewportSize({width,height});await page.mouse.move(1,1);
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:resolve(process.env.SCREENSHOTS,file),animations:'disabled',fullPage:true});
      }
      await page.setViewportSize(viewport);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Meeting notes, inbox action, time blocks, overlap rejection, adjacent scheduling, daily totals, completion, reload and responsive widths');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
