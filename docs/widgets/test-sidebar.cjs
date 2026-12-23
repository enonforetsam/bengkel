'use strict';
// Real pointer drags in disposable browser profiles. Keep the full tree onscreen
// so the drop target positions are independent of scrolling and animation speed.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const base=process.env.PAGES_URL||pathToFileURL(path.resolve(process.argv[2]||'.','Bengkel.html')).href;

(async()=>{
  const wk=process.env.WK==='1',engine=wk?webkit:chromium;
  const browser=await engine.launch({executablePath:wk?process.env.WEBKIT:process.env.CHROME});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1600},offline:!process.env.PAGES_URL,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(7500);
    const rail='#cc-modules ',rows=rail+'.pg-row[data-rail-id]';
    const row=id=>page.locator(rail+'.pg-row[data-rail-id="'+id+'"]');
    const click=selector=>page.locator(selector).first().click();
    const settle=async()=>{
      await page.waitForFunction(()=>!document.querySelector('footer').textContent.includes('Saving'));
      assert.equal(await page.locator('#life-warning').innerText(),'');
    };
    const order=()=>page.locator(rows).evaluateAll(list=>list.map(el=>el.dataset.railId));
    const more=page.locator(rail+'button[data-rail-more-modules]');
    const fullOrder=async()=>{
      if(await more.getAttribute('aria-expanded')==='false')await more.click();
      await row('teams').waitFor();
      return order();
    };
    const state=()=>page.evaluate(()=>{
      const {sources,pins,rows,pages,pageIcons}=document.querySelector('#bk-centre').centre.current;
      return {pinned:pins.map(i=>sources[i]),records:rows.map(r=>[r.id,sources[r.mod]]),pages,pageIcons};
    });
    const siblings=async keys=>assert.deepEqual((await order()).filter(key=>keys.includes(key)),keys);
    const create=async name=>{
      await click(rail+'[data-page-new=""]');
      assert.equal(await page.locator('dialog[open]').count(),0);
      assert.ok(await page.locator('#pg-title:focus').isVisible());
      await page.keyboard.insertText(name);
      await page.keyboard.press('Enter');await settle();
      assert.ok(await page.locator('#pg-input:focus').isVisible());
      const id=await page.locator('h1 [data-page-edit]').getAttribute('data-page-edit');
      assert.equal((await state()).pages[id].parent,'');
      assert.equal(await row(id).locator('.entry').textContent(),name);
      return id;
    };
    const drag=async(from,to,part=.5,grip=false)=>{
      const source=row(from),target=row(to);
      await source.hover();
      const handle=source.locator(grip?'[data-rail-grip]':'.entry');
      const a=await handle.boundingBox(),b=await target.boundingBox();
      assert.ok(a&&b,'Missing drag target for '+from+' to '+to);
      const x=a.x+a.width/2,y=a.y+a.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+9,y,{steps:3});
      await page.mouse.move(b.x+b.width/2,b.y+b.height*part,{steps:12});
      await page.mouse.up();
      await settle();
    };

    await page.goto(base+'#centre-student');
    await row('assignments').waitFor();await page.evaluate(()=>document.fonts.ready);
    const original=await state();
    await drag('revision','assignments',.12);
    await siblings(['revision','assignments','sources']);
    assert.equal(await more.getAttribute('aria-expanded'),'false');
    await more.click();
    await row('lectures').waitFor();
    await drag('lectures','revision',.88,true);
    await siblings(['revision','lectures','assignments','sources']);
    assert.ok((await state()).pinned.includes('lectures'));
    assert.deepEqual((await state()).records,original.records,'A reorder must preserve record sources');
    await row('lectures').locator('.pg-icon').click();
    await click('[data-emoji-set=pixel]');await click('[data-glyph="pixel:bookworm"]');await settle();
    assert.equal((await state()).pageIcons.lectures,'pixel:bookworm');
    await page.locator('[data-choose-emoji]').waitFor();
    await row('lectures').locator('.entry').click();
    await page.locator('.pg-identity [data-page-icon=lectures]').waitFor();

    const a=await create('Coursework'),b=await create('Labs'),c=await create('Field notes');
    await drag(c,a,.12);
    await siblings([c,a,b]);
    const move=async key=>{
      await row(b).hover();
      await row(b).locator('[data-rail-grip]').press(key);await settle();
      assert.ok(await row(b).locator('[data-rail-grip]').evaluate(el=>el===document.activeElement),'Grip lost focus after '+key);
    };
    await move('ArrowUp');await siblings([c,b,a]);
    await move('ArrowDown');await siblings([c,a,b]);
    await move('ArrowRight');assert.equal((await state()).pages[b].parent,a);
    await move('ArrowLeft');assert.equal((await state()).pages[b].parent,'');
    await siblings([c,a,b]);
    await drag(b,a);
    assert.equal((await state()).pages[b].parent,a);
    await drag(c,b,.12);
    await siblings([a,c,b]);
    assert.equal((await state()).pages[c].parent,a);
    await drag(a,c);
    assert.equal((await state()).pages[a].parent,'','A page cannot be its own descendant');
    await drag(c,'');
    assert.equal((await state()).pages[c].parent,'');
    await drag(a,'assignments');
    const saved=await state(),tree=await fullOrder();
    assert.equal(saved.pages[a].parent,'assignments');
    assert.equal(saved.pages[b].parent,a,'Moving a page keeps its subtree');
    await siblings(['assignments',a,b,'sources']);
    assert.equal(await page.locator('h1 [data-page-edit]').getAttribute('data-page-edit'),c,'Dropping should not navigate');

    await page.reload();await row(b).waitFor();
    assert.deepEqual(await fullOrder(),tree);
    assert.equal((await state()).pages[a].parent,'assignments');
    await click('[data-preferences]');await click('#cc-dialog[open] [data-life-data]');
    const file=page.waitForEvent('download');await click('[data-life-backup]');
    const copy=fs.readFileSync(await(await file).path());
    await page.locator('#life-file').setInputFiles({name:'sidebar.json',mimeType:'application/json',buffer:copy});
    await click('[data-life-restore]');await settle();await row(b).waitFor();
    assert.deepEqual(await fullOrder(),tree);
    assert.equal((await state()).pageIcons.lectures,'pixel:bookworm');
    await drag(b,'');assert.equal((await state()).pages[b].parent,'');
    await page.goto(base+'#centre-student');
    await page.waitForFunction(()=>document.querySelector('#cc-person').value==='student');await row(b).waitFor();
    assert.equal((await state()).pages[b].parent,a,'Original workspace must remain independent');
    assert.deepEqual(await fullOrder(),tree);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'sidebar drag, keyboard, pinning, nesting, cycle rejection, icon and record identity, reload, backups and isolation');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
