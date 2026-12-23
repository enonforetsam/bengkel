'use strict';
// Private, offline workspaces only. WK=1 uses touch WebKit. SCREENSHOTS=/path saves both layouts.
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
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s)),fill=(s,v)=>q(s).fill(v);
    const picks=[['capture','blue'],['daily','mint'],['recent','ink']];
    const one='2026-12-22',two='2026-12-23';
    const time=(day,hhmm)=>page.clock.setFixedTime(new Date(day+'T'+hhmm+':00+08:00'));
    await time(one,'17:40');
    const ready=async()=>{
      for(const [key,tone] of picks)await q('article[data-widget='+key+'][data-finish=basic][data-tone='+tone+']').waitFor();
    };
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    const home=async()=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules [data-desk]');await ready();
    };
    const date=q('[data-dy-date]');
    const current=async day=>{
      if(await date.inputValue()!==day)await hit('[data-dy-today]');
      assert.equal(await date.inputValue(),day);
    };
    const scoped=(id,kind)=>'article[data-widget='+(kind==='dy'?'daily':'recent')+'] [data-'+kind+'-item="'+id+'"]';
    const both=async id=>{
      for(const kind of ['dy','rc']){
        const s=scoped(id,kind);
        await q(s).waitFor({timeout:3000});
        assert.equal(await page.locator(s).count(),1,'One link to '+id+' in '+kind);
      }
    };
    const records=()=>page.evaluate(()=>Object.entries(document.querySelector('#bk-centre').centre.current.pages)
      .filter(([id,n])=>id.startsWith('page-')&&n.kind!=='folder')
      .map(([id,{title,note,dailyDate,capturedAt}])=>({id,title,note,dailyDate,capturedAt})));
    const daily=async day=>{
      const rows=(await records()).filter(x=>x.dailyDate===day);
      assert.equal(rows.length,1,'Exactly one daily page for '+day);
      return rows[0];
    };
    const capture=async text=>{
      await fill('[data-cap-text]',text);await hit('[data-cap-save]');
      const rows=(await records()).filter(x=>x.note===text);
      assert.equal(rows.length,1,'One capture with the full text');
      const n=rows[0];
      assert.equal(n.capturedAt,await page.evaluate(()=>Date.now()));
      // No reload, navigation or date change between save and these checks.
      await both(n.id);await saved();
      return n.id;
    };
    const reader=async(id,body)=>{
      await q('.nb-actions [data-page-open="'+id+'"]').waitFor();
      await q('#pg-input .cm-line').waitFor();
      if(body)assert((await q('#pg-input').innerText()).includes(body),'The original note should be open');
    };
    const write=async(day,text)=>{
      assert.equal(await date.inputValue(),day);
      await hit('[data-dy-write]');
      await page.waitForFunction(()=>document.activeElement?.id==='pg-input');
      const {id}=await daily(day);
      await reader(id);
      await page.keyboard.insertText(text);await page.keyboard.press('Escape');await saved();
      assert((await daily(day)).note.includes(text),'Daily text saved');
      await home();
      return id;
    };
    const reopen=async(day,id,text)=>{
      assert.equal(await date.inputValue(),day);
      await hit('[data-dy-write]');await reader(id,text);
      assert.equal((await daily(day)).id,id,'Reopen must reuse the same page ID');
      await home();
    };
    const fits=async()=>{
      for(const width of [320,390,768,1024,1440]){
        await page.setViewportSize({width,height:990});
        const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          '#cc-body,article.widget,.common-tool,[data-dy-item],[data-rc-item],[data-dy-write],[data-dy-today],[data-cap-save]'
        )].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]));
        assert.deepEqual(over,[],width+'px overflow '+JSON.stringify(over));
      }
      await page.setViewportSize(viewport);
    };
    await page.goto(url);
    await hit('[data-wl-tab=work]');
    for(const [key,tone] of picks){
      await hit('.wl-item:has([data-wl-pick='+key+']) [data-wl-tone='+tone+']');
      await hit('[data-wl-pick='+key+']');
    }
    await hit('[data-wl-add]');await fill('[name=wlName]','Studio Loka');await hit('[data-wl-create]');
    await ready();assert.equal(await date.inputValue(),one);
    const a='Confirm Aina’s paper samples',bText='Send the revised quote to Aina',c='Check the proofs before lunch';
    const first='We chose uncoated paper for the cover.',second='Send the final artwork to the printer by 3 pm.';
    const yesterday=await capture(a);
    const dayOne=await write(one,first);
    await current(one);await reopen(one,dayOne,first);
    // This is still 22 December in UTC. Captures must follow the local calendar.
    await saved();await time(two,'07:30');await page.reload();await ready();await current(two);
    assert.equal(await page.locator(scoped(yesterday,'dy')).count(),0);
    assert.equal((await daily(one)).id,dayOne);
    const morning=await capture(bText);
    await time(two,'09:15');
    const late=await capture(c);
    await both(morning);
    await hit('[data-dy-prev]');assert.equal(await date.inputValue(),one);
    await both(yesterday);assert.equal(await page.locator(scoped(morning,'dy')).count(),0);
    await hit('[data-dy-next]');assert.equal(await date.inputValue(),two);await both(morning);
    await date.fill(one);await date.blur();await both(yesterday);
    await hit('[data-dy-today]');assert.equal(await date.inputValue(),two);await both(late);
    assert.equal((await records()).filter(n=>n.dailyDate===two).length,0,'Browsing dates must not create blank pages');
    const dayTwo=await write(two,second);
    assert.notEqual(dayTwo,dayOne);
    await current(two);await reopen(two,dayTwo,second);
    await current(two);await hit(scoped(morning,'dy'));await reader(morning,bText);await home();
    await hit(scoped(late,'rc'));await reader(late,c);await home();
    await saved();await page.reload();await ready();await current(two);
    await both(morning);await both(late);
    assert.equal(await page.locator(scoped(yesterday,'dy')).count(),0);
    assert.equal((await daily(two)).id,dayTwo);assert((await daily(two)).note.includes(second));
    await hit('[data-dy-prev]');await reopen(one,dayOne,first);await current(two);
    assert.equal((await records()).filter(n=>n.dailyDate).length,2);
    await both(late);await saved();await fits();
    assert.equal(await page.locator('.pg-links [data-page-open="'+late+'"]').count(),0,'Captures stay out of the dashboard shortcut strip');
    assert.equal(await q('[data-rc-item]').getAttribute('data-rc-item'),dayTwo);
    assert.equal(await page.locator('[data-rc-item="'+dayTwo+'"]').getByText('Daily note',{exact:true}).count(),1);
    await hit('[data-rc-item="'+morning+'"]');await reader(morning,bText);
    await time(two,'11:50');await q('#pg-input').focus();await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(bText+' before Friday');await saved();await home();
    await page.reload();await ready();await current(two);
    assert.equal(await q('[data-rc-item]').getAttribute('data-rc-item'),morning,'Recent notes follows edits across reload');
    await both(morning);
    await fits();
    if(process.env.SCREENSHOTS){
      for(const [width,height,file] of [[1440,990,'pair6.png'],[390,844,'pair6-phone.png']]){
        await page.setViewportSize({width,height});await page.mouse.move(1,1);
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:resolve(process.env.SCREENSHOTS,file),animations:'disabled',fullPage:true});
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Daily and recent notes, instant capture updates, local dates, original links, single daily page, edits, persistence and responsive widths');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
