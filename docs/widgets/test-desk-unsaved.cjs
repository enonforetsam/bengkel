'use strict';
// Offline, fresh desk. Set WK=1 for a touch WebKit profile.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
(async()=>{
  const touch=process.env.WK==='1',engine=touch?webkit:chromium;
  const browser=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const page=await browser.newPage({offline:true,hasTouch:touch,reducedMotion:'reduce',timezoneId:'Asia/Kuala_Lumpur',
      viewport:touch?{width:390,height:844}:{width:1320,height:875}});
    page.setDefaultTimeout(11000);
    await page.clock.setFixedTime(new Date('2026-12-22T09:15:00+08:00'));
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    const field=name=>q('#cc-edit [name='+name+']');
    const add=()=>press(page.getByRole('button',{name:'Add task',exact:true}));
    const save=async()=>{
      await press(page.getByRole('button',{name:'Save item',exact:true}));
      await q('#cc-edit').waitFor({state:'hidden'});
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');
    const original={title:'Prepare flowers',date:'2026-12-24',note:''};
    const changes={title:'Prepare flowers for Lara',date:'2026-12-28',note:'Bring cream orchids and leave the wreath with Michael.'};
    const verify=async fields=>{
      await field('title').waitFor();
      for(const [name,value] of Object.entries(fields))assert.equal(await field(name).inputValue(),value,name+' preserved');
    };
    const open=async()=>{
      await hit('[data-widget=next] [data-item]');
      await field('title').waitFor();
      if(!await field('note').isVisible())await hit('#cc-edit .cc-more > summary');
    };
    let discard=false;
    const prompts=[];
    page.on('dialog',async d=>{
      prompts.push({type:d.type(),text:d.message()});
      if(discard)await d.accept();else await d.dismiss();
    });
    const leave=async choice=>{
      const count=prompts.length;
      discard=choice==='discard';
      await nav('[data-notes]');
      discard=false;
      if(choice==='clean'){
        assert.equal(prompts.length,count,'No warning for an unchanged item');
      }else{
        assert.equal(prompts.length,count+1,'Ask once before discarding unsaved edits');
        assert.equal(prompts[count].type,'confirm');
        assert.match(prompts[count].text,/discard|unsaved|lose|changes/i);
      }
      if(choice==='stay'){
        if(touch&&await q('#cc-modules').isVisible())await hit('#toggle');
        await q('#cc-edit').waitFor();
      }else{
        await q('.nb-reader').waitFor();
        await nav('[data-desk]');
        await q('[data-widget=next]').waitFor();
      }
    };
    await add();
    await field('title').fill(original.title);
    await field('date').fill(original.date);
    await save();
    await open();
    await verify(original);
    for(const [name,value] of Object.entries(changes))await field(name).fill(value);
    await leave('stay');
    await verify(changes);
    await shot('task-stayed');
    await leave('discard');
    await open();
    await verify(original);
    await leave('clean');
    await open();
    await field('note').fill(changes.note);
    await leave('stay');
    await verify({...original,note:changes.note});
    await save();
    assert.equal(prompts.length,3,'Save should not prompt to discard');
    await page.reload();
    await open();
    await verify({...original,note:changes.note});
    await leave('clean');
    await add();
    await field('title').fill('Call the florist');
    await leave('stay');
    await verify({title:'Call the florist'});
    await leave('discard');
    assert.equal(await page.locator('[data-widget=next] [data-item]').count(),1,'Discarding a new item should not create it');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Unsaved new and existing tasks, stay, discard, unchanged navigation, save and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
