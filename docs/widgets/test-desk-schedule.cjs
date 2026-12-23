'use strict';
// Run with a build directory. WK=1 enables touch WebKit. SCREENSHOTS points at an existing folder.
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
      viewport:touch?{width:375,height:812}:{width:1366,height:875},timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(12000);
    await page.clock.setFixedTime(new Date('2026-12-22T10:15:00+08:00'));
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    await hit('[data-library]');
    await hit('[data-pick=meetings]');
    await hit('[data-pick=blocks]');
    await hit('[data-commit]');
    const mt=q('article[data-widget=meetings]'),block=q('article[data-widget=blocks]');
    const tasks=page.locator('article[data-widget=next] [data-item]');
    const planner=q('article[data-widget=week] .cmn-cal-agenda');
    const today='2026-12-22',due='2026-12-24',demo='Client demo';
    // Only a time block, never an implicit work item.
    if(!await q('[data-tb-name]').isVisible())await hit('[data-tb-new]');
    for(const [field,text] of Object.entries({name:demo,date:today,start:'09:00',end:'09:30'})){
      await q('[data-tb-'+field+']').fill(text);
    }
    await hit('[data-tb-save]');
    await saved();
    const checkPlan=async()=>{
      await planner.waitFor();
      assert.match(await block.innerText(),/Client demo/);
      assert.equal(await tasks.count(),0,'A scheduled time block must not create a task');
      const text=await planner.innerText();
      assert.ok(text.includes(demo),'Planner must show the scheduled block. Got '+text);
      assert.doesNotMatch(text,/Nothing scheduled/);
    };
    await checkPlan();
    await page.reload();
    await checkPlan();
    await planner.scrollIntoViewIfNeeded();
    await shot('planner-block');
    assert.match(await planner.innerText(),/09:00.*09:30/);
    await hit('[data-tb-edit]');
    await q('[data-tb-name]').fill('Design review');
    await hit('[data-tb-save]');await saved();
    assert.match(await planner.innerText(),/Design review/);
    assert.doesNotMatch(await planner.innerText(),/Client demo/);
    await hit('[data-tb-done]');await saved();
    assert.match(await planner.innerText(),/Done|1 of 1 complete/);
    await hit('[data-tb-edit]');await hit('[data-tb-remove]');await hit('[data-tb-remove-yes]');
    await saved();assert.match(await planner.innerText(),/Nothing scheduled/);
    assert.equal(await tasks.count(),0);

    // Convert the next step once. Editing the meeting should offer to update
    // that exact linked work item, never silently create a duplicate.
    const original='Send cards for printing',revised='Stop printing and send PDF';
    const fillMeeting=async values=>{
      for(const [field,text] of Object.entries(values))await q('[data-mt-'+field+']').fill(text);
    };
    if(!await q('[data-mt-title]').isVisible())await hit('[data-mt-new]');
    await fillMeeting({title:'Hotel booking review',date:today,notes:'Use blue room cards.',
      action:original,owner:'Maria',due:today});
    await hit('[data-mt-save]');
    await hit('[data-mt-task]');
    await saved();
    await tasks.first().waitFor();
    assert.equal(await tasks.count(),1);
    assert.ok((await tasks.first().innerText()).includes(original));
    const id=await tasks.first().getAttribute('data-item');
    assert.ok(id);
    await hit('[data-mt-edit]');
    await fillMeeting({action:revised,owner:'Riya',due});
    let offered=false;
    page.on('dialog',async dialog=>{
      if(dialog.type()==='confirm'&&/task|work item/i.test(dialog.message())){
        offered=true;
        await dialog.accept();
      }else await dialog.dismiss();
    });
    await hit('[data-mt-save]');
    if(!offered){
      const update=page.getByRole('button',{name:/update.*(?:task|work item)|(?:task|work item).*update/i}).first();
      await update.waitFor();
      await shot('meeting-update');
      await press(update);
    }
    await saved();
    await page.reload();
    await tasks.first().waitFor();
    assert.equal(await tasks.count(),1,'An update must not add a second task');
    assert.equal(await tasks.first().getAttribute('data-item'),id,'The original task ID must survive');
    assert.ok((await tasks.first().innerText()).includes(revised));
    assert.ok((await mt.innerText()).includes(revised));
    assert.doesNotMatch(await mt.innerText(),/Send cards for printing/);
    await mt.scrollIntoViewIfNeeded();
    await shot('meeting-revised');
    await press(tasks.first());
    const field=name=>q('#cc-edit [name='+name+']');
    await field('title').waitFor();
    assert.equal(await field('title').inputValue(),revised);
    assert.equal(await field('date').inputValue(),due);
    if(!await field('note').isVisible())await hit('#cc-edit .cc-more > summary');
    const detail=await field('note').inputValue();
    assert.match(detail,/Riya/);
    assert.doesNotMatch(detail,/Maria/);
    await field('note').scrollIntoViewIfNeeded();
    await shot('meeting-updated-task');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Time block in Planner and meeting action update with original task ID, owner, date and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
