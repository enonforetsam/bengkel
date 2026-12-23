'use strict';
// Fresh offline workspace. WK=1 runs touch WebKit, SCREENSHOTS=/path saves both populated layouts.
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
    page.on('popup',()=>errors.push('A link opened without an explicit click'));
    page.setDefaultTimeout(14000);
    await page.clock.setFixedTime(new Date('2026-12-23T10:15:00+08:00'));
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s)),fill=(s,v)=>q(s).fill(v);
    const picks=[['links','mint'],['next','blue'],['capture','ink']];
    const ready=async()=>{
      for(const [key,tone] of picks)await q('article[data-widget='+key+'][data-finish=basic][data-tone='+tone+']').waitFor();
    };
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const home=async()=>{await nav('[data-desk]');await ready()};
    const reload=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
      await page.reload();await ready();
    };
    const fits=async()=>{
      for(const width of [320,390,768,1024,1440]){
        await page.setViewportSize({width,height:990});
        const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          '#cc-body,article.widget,.common-tool,.common-tool :is(ul,li,div,label,button),[data-work-list],.bw-quick,.bw-row,dialog[open],dialog[open] :is(form,label,button)'
        )].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]));
        assert.deepEqual(over,[],width+'px overflow '+JSON.stringify(over));
      }
      await page.setViewportSize(viewport);
    };
    const saved=()=>page.evaluate(()=>{
      const p=document.querySelector('#bk-centre').centre.current;
      return {notes:Object.entries(p.pages).filter(([id,v])=>id.startsWith('page-')&&v.kind!=='folder')
        .map(([id,v])=>({id,title:v.title,note:v.note})),
        tasks:p.rows.map(({id,title,note,mod,date})=>({id,title,note,source:p.sources[mod],date}))};
    });
    const thought='Aina needs the updated print estimate by Friday.\nReview the print budget';
    const action='Send Aina the revised estimate',date='2026-12-25';
    const links=page.locator('[data-ql-open]:visible');
    const brief='https://studio.example/brief',stock='https://press.example/paper',guide='https://press.example/proofs';
    const link=async(name,href,group,later)=>{
      if(!await q('[data-ql-name]').isVisible())await hit('[data-ql-new]');
      await fill('[data-ql-name]',name);await fill('[data-ql-url]',href);await fill('[data-ql-group]',group);
      if(await q('[data-ql-later]').isChecked()!==later)await hit('[data-ql-later]');
      assert.equal(await q('[data-ql-later]').isChecked(),later);
    };
    const idFor=href=>q('[data-ql-id]:has([data-ql-open][href="'+href+'"])').getAttribute('data-ql-id');
    const visible=async(...expected)=>{
      const found=await links.evaluateAll(nodes=>nodes.map(node=>node.href));
      assert.deepEqual(found.sort(),expected.sort());
    };
    const filter=mode=>hit('[data-ql-filter="'+mode+'"]');
    await page.goto(url);
    await hit('[data-wl-tab=work]');
    for(const [key,tone] of picks){
      await hit('.wl-item:has([data-wl-pick='+key+']) [data-wl-tone='+tone+']');
      await hit('[data-wl-pick='+key+']');
    }
    await hit('[data-wl-add]');await fill('[name=wlName]','Studio Loka');await hit('[data-wl-create]');
    await ready();
    const before=await saved();
    await fill('[data-cap-text]',thought);await hit('[data-cap-save]');
    await page.waitForFunction(text=>Object.values(document.querySelector('#bk-centre').centre.current.pages).some(v=>v.note===text),thought);
    const after=await saved();
    assert.equal(after.notes.length,before.notes.length+1);
    assert.deepEqual(after.tasks,before.tasks,'Capture alone must not create a task');
    const source=after.notes.find(n=>n.note===thought);
    assert.ok(source.title.trim());
    await nav('[data-page-open="'+source.id+'"]');
    const turn=async()=>{
      await hit('[data-turn-task]:visible');
      await q('[data-turn-title]').waitFor();
      assert.ok((await q('[data-turn-title]').inputValue()).trim(),'The source should prefill the action');
    };
    await hit('.pg-bar [data-notes]');
    await q('#pg-input .cm-line').waitFor();
    await q('#pg-input').focus();
    await page.keyboard.press('ControlOrMeta+a');
    await turn();
    assert.equal(await q('[data-turn-title]').inputValue(),thought.replace('\n',' '));
    await q('[data-turn-line]').selectOption({index:2});
    assert.equal(await q('[data-turn-title]').inputValue(),'Review the print budget');
    await fill('[data-turn-title]','Discard this action');
    await page.keyboard.press('Escape');await q('[data-turn-title]').waitFor({state:'hidden'});
    assert.deepEqual((await saved()).tasks,before.tasks,'Cancelling the dialog leaves All work unchanged');
    await hit('.nb-actions [data-page-open="'+source.id+'"]');
    await turn();await fill('[data-turn-title]',action);await fill('[data-turn-date]',date);
    await fits();
    if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,'task.png'),animations:'disabled'});
    await hit('[data-turn-save]');await q('[data-turn-title]').waitFor({state:'hidden'});
    const taskOnce=async()=>{
      const {notes,tasks}=await saved();
      assert.equal(tasks.length,before.tasks.length+1,'Only one new work item');
      const task=tasks.find(t=>t.title===action);
      assert.ok(task);assert.equal(task.source,'inbox');assert.equal(task.date,date);
      assert.ok(task.note.includes('[[page/'+source.id+']]')||task.note.includes('[[page/'+source.id+'|'),'Task links to the source page by ID');
      assert.deepEqual(notes.find(n=>n.id===source.id),source,'The original note is unchanged');
      return task.id;
    };
    const taskId=await taskOnce();
    await turn();await fill('[data-turn-title]',action);await fill('[data-turn-date]',date);await hit('[data-turn-save]');
    assert.match(await q('[data-turn-status]').innerText(),/already open/);
    await hit('[data-turn-cancel]');await taskOnce();
    await nav('[data-module="-1"]');await fill('#life-search',action);
    assert.ok((await q('#cc-body').innerText()).includes(action),'The task is visible in All work');
    await home();
    const inAgenda=()=>q('article[data-widget=next] [data-work-done="'+taskId+'"]').waitFor();
    await inAgenda();
    await link('Campaign brief','javascript:alert(1)','Loka',true);
    if(await q('[data-ql-save]').isEnabled())await hit('[data-ql-save]');
    await visible();assert.ok(await q('[data-ql-url]').isVisible());
    await link('Campaign brief',brief,'Loka',false);await hit('[data-ql-save]');
    const ref=await idFor(brief);
    await hit('[data-ql-pin="'+ref+'"]');
    const pinned=async()=>{
      assert.equal(await q('[data-ql-pin="'+ref+'"]').getAttribute('aria-pressed'),'true');
      assert.equal(await links.first().getAttribute('href'),brief);
    };
    await link('Choosing paper stock',stock,'Print',true);
    await fits();await hit('[data-ql-save]');
    await link('Colour proof checklist',guide,'Prepress',false);await hit('[data-ql-save]');
    await visible(brief,stock,guide);await pinned();
    const a=await idFor(stock),g=await idFor(guide);
    await hit('[data-ql-edit="'+g+'"]');
    assert.equal(await q('[data-ql-later]').isChecked(),false);
    await hit('[data-ql-later]');await hit('[data-ql-save]');
    await filter('later');await visible(stock,guide);
    await hit('[data-ql-read="'+a+'"]');await visible(guide);
    await filter('all');await visible(brief,stock,guide);await pinned();
    await reload();
    assert.equal(await taskOnce(),taskId);
    await inAgenda();await filter('later');await visible(guide);
    await filter('all');await pinned();
    await hit('[data-ql-read="'+a+'"]');await filter('later');await visible(stock,guide);
    await filter('all');await reload();await visible(brief,stock,guide);await pinned();
    await filter('later');await visible(stock,guide);await filter('all');
    await fits();await inAgenda();assert.equal(await taskOnce(),taskId);
    if(process.env.SCREENSHOTS){
      for(const [width,height,file] of [[1440,990,'pair5.png'],[390,844,'pair5-phone.png']]){
        await page.setViewportSize({width,height});await page.mouse.move(1,1);
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:resolve(process.env.SCREENSHOTS,file),animations:'disabled',fullPage:true});
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Quick capture to inbox task, cancel, source link, All work, Up next, safe URLs, Read later, editing, pinning, read/unread, reload and responsive widths');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
