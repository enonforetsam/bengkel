'use strict';
// Empty, isolated workspaces. WK=1 runs touch WebKit. SCREENSHOTS=/path saves populated views.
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
    const picks=[['capture','blue'],['search','mint'],['meetings','ink'],['notepad','blue']];
    const ready=async()=>{
      for(const [key,tone] of picks)await q('article[data-widget='+key+'][data-finish=basic][data-tone='+tone+']').waitFor();
    };
    const saved=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
    };
    const home=async()=>{
      if(!await q('[data-cap-text]').isVisible()){
        if(!await q('#cc-modules').isVisible())await hit('#toggle');
        await hit('#cc-modules [data-desk]');
      }
      await ready();
    };
    const fits=async()=>{
      for(const width of [320,390,768,1024,1440]){
        await page.setViewportSize({width,height:990});
        const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          '#cc-body,article.widget,.common-tool,dialog[open],[data-us-result],[data-find-open],[data-cap-save],[data-qc-save]'
        )].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.clientWidth,n.scrollWidth]));
        assert.deepEqual(over,[],width+'px overflow '+JSON.stringify(over));
      }
      await page.setViewportSize(viewport);
    };
    const record=async text=>{
      const matches=await page.evaluate(s=>Object.entries(document.querySelector('#bk-centre').centre.current.pages)
        .filter(([,n])=>n.note===s).map(([id,n])=>[id,n.title]),text);
      assert.equal(matches.length,1,'Exactly one ordinary page should preserve the full capture');
      const [id,title]=matches[0];
      assert.match(id,/^page-[a-f0-9]{32}$/);
      assert(title.trim().length&&title.length<=48,'Valid title without a manual title field');
      return id;
    };
    const shot=async file=>{
      await page.mouse.move(1,1);
      await page.screenshot({path:resolve(process.env.SCREENSHOTS,file),animations:'disabled'});
    };
    const query=q('[data-us-query]'),results=page.locator('[data-us-result]:visible');
    const search=async(text,count=1)=>{
      await query.waitFor();
      await query.fill(text);
      await page.waitForFunction(n=>Array.from(document.querySelectorAll('[data-us-result]'))
        .filter(el=>el.getClientRects().length).length===n,count);
      assert.equal(await page.locator('[data-raw-note]').count(),0,'Treat user input as plain text');
    };
    const closed=()=>query.waitFor({state:'hidden'});
    const shortcut=async key=>{
      await page.evaluate(()=>document.activeElement?.blur());
      await page.keyboard.press('ControlOrMeta+'+key);
    };
    const pad=q('article[data-widget=notepad] [data-common-text]');
    const text='Send Aina the updated quote by Friday\nInclude the letterpress option and delivery.';
    const follow='Ask Aina for the next proof\nCheck the Pantone reference before printing.';
    const memo='Aina prefers a stitched binding.\nConfirm the spine width with the printer.';
    const meeting='Use uncoated paper for Aina’s catalogue.\nKeep the two-colour cover.';
    await page.goto(url);
    await hit('[data-wl-tab=work]');
    for(const [key,tone] of picks){
      await hit('.wl-item:has([data-wl-pick='+key+']) [data-wl-tone='+tone+']');
      await hit('[data-wl-pick='+key+']');
    }
    await hit('[data-wl-add]');await fill('[name=wlName]','Studio Loka');await hit('[data-wl-create]');
    await ready();
    const owner=await q('#cc-person').inputValue();
    await fill('[data-cap-text]',text);await hit('[data-cap-save]');await saved();
    const first=await record(text);
    await home();
    assert.equal(await q('[data-cap-text]').inputValue(),'');
    await pad.fill(memo);await pad.blur();
    if(!await q('[data-mt-title]').isVisible())await hit('[data-mt-new]');
    await fill('[data-mt-title]','Packaging review');await fill('[data-mt-date]','2026-12-23');
    await fill('[data-mt-notes]',meeting);await hit('[data-mt-save]');
    // Leave a different meeting expanded to ensure the result targets its own record.
    await hit('[data-mt-new]');await fill('[data-mt-title]','Team check-in');
    await fill('[data-mt-date]','2026-12-23');await fill('[data-mt-notes]','Make room for the next print run.');
    await hit('[data-mt-save]');await saved();await fits();
    await page.setViewportSize({width:1440,height:990});
    await hit('[data-open-capture]:visible');await fill('[data-qc-text]',follow);
    await fits();
    if(process.env.SCREENSHOTS)await shot('cap.png');
    await hit('[data-qc-save]');await q('[data-qc-text]').waitFor({state:'hidden'});
    await saved();assert.notEqual(await record(follow),first);await home();
    await page.reload();await ready();
    assert.equal(await record(text),first);await record(follow);assert.equal(await pad.inputValue(),memo);
    await hit('[data-find-open]');await search('Aina',4);await fits();
    if(process.env.SCREENSHOTS){
      for(const [width,height,file] of [[1440,990,'pair4.png'],[390,844,'pair4-phone.png']]){
        await page.setViewportSize({width,height});await shot(file);
      }
      await page.setViewportSize(viewport);
    }
    await search('LETTERPRESS');
    await press(results.first());await closed();
    await q('.nb-actions [data-page-open="'+first+'"], h1 [data-page-edit="'+first+'"]').waitFor();
    assert.match(await q('#pg-input').innerText(),/letterpress/);
    await home();
    await shortcut('k');await search('Uncoated');
    await press(results.first());await closed();
    await q('article[data-widget=meetings] .mt-notes').waitFor();
    assert.equal(await q('article[data-widget=meetings] .mt-notes').textContent(),meeting);
    await page.setViewportSize({width:1440,height:990});
    await hit('[data-open-search]:visible');await search('stitched');
    await press(results.first());await closed();
    await pad.waitFor();assert.equal(await pad.inputValue(),memo);
    await page.waitForFunction(()=>{const r=document.querySelector('article[data-widget=notepad]').getBoundingClientRect();
      return r.top<innerHeight&&r.bottom>0});
    const literal='Reference <i data-raw-note>silverfoil</i> & samples';
    await shortcut('Shift+o');await fill('[data-qc-text]',literal);await hit('[data-qc-save]');
    await q('[data-qc-text]').waitFor({state:'hidden'});await saved();await record(literal);
    await shortcut('k');await search('silverfoil');
    await page.keyboard.press('Escape');await closed();
    // Move the mock clock before creating another workspace. IDs use Date.now().
    await page.clock.setFixedTime(new Date('2026-12-23T10:18:00+08:00'));
    await hit('[data-preferences]');await hit('#cc-dialog [data-newdesk]');
    await fill('#cc-dialog [name=workspace]','Second studio');await hit('#cc-dialog [data-create]');await saved();
    assert.notEqual(await q('#cc-person').inputValue(),owner);
    await hit('[data-open-search]:visible');await query.fill('letterpress');
    await page.waitForTimeout(450);
    assert.equal(await results.count(),0,'No results from a different workspace');
    await page.keyboard.press('Escape');await closed();
    await q('#cc-person').evaluate((el,key)=>{el.value=key;el.dispatchEvent(new Event('change',{bubbles:true}))},owner);
    await ready();await saved();assert.equal(await record(text),first);
    await hit('[data-find-open]');await search('letterpress');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Quick capture, multiline page persistence, workspace search, links to original notes, meetings and Notepad, shortcuts, escaping, isolation and responsive widths');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
