'use strict';
// Fresh offline workshop. Set WK=1 for touch WebKit and SCREENSHOTS for evidence.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
const touch=process.env.WK==='1',engine=touch?webkit:chromium;
(async()=>{
  const browser=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const page=await browser.newPage({offline:true,hasTouch:touch,reducedMotion:'reduce',
      timezoneId:'Asia/Kuala_Lumpur',viewport:touch?{width:375,height:720}:{width:1366,height:820}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s));
    const nav=async s=>{
      if(!await q('#cc-modules').isVisible())await hit('#toggle');
      await hit('#cc-modules '+s);
    };
    const shot=async name=>{
      if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+(touch?'-phone':'')+'.png'),animations:'disabled'});
    };
    await page.clock.setFixedTime(new Date('2026-12-22T10:15:00+08:00'));
    await page.goto(url);
    await hit('#welcome [data-start-theme=bloom]');
    await q('article[data-widget=next]').waitFor();

    await nav('[data-pk-widgets]');
    const find=async term=>{
      await q('#wl-search').fill(term);
      return page.locator('#wl-results [data-wl-pick]').evaluateAll(els=>els.map(e=>e.dataset.wlPick));
    };
    assert.ok((await find('goal')).includes('goal'));
    const plural=await find('goals');
    await shot('library-goals');
    assert.ok(plural.includes('goal'),'Plural goals should find Goal tracker');
    await hit('[data-wl-pick=goal]');
    for(const query of ['task','tasks']){
      const hits=await find(query),position=hits.indexOf('tasks');
      await shot('library-'+query);
      assert.ok(position>=0,query+' must include Custom task list');
      for(const incidental of ['search','meetings']){
        const i=hits.indexOf(incidental);
        assert.ok(i<0||position<i,query+' should rank a title hit before '+incidental);
      }
    }
    assert.ok((await find('custom task list')).includes('tasks'));
    assert.deepEqual(await find('xylophone-z928'),[]);
    await q('#wl-results .empty').waitFor();

    // Matching a category name must not broaden the current tab or lose picks.
    await hit('[data-wl-tab=lists]');
    const lists=await find('task');
    assert.ok(lists.length>0&&lists.every(key=>key.startsWith('tasks-')));
    await hit('[data-wl-tab=widgets]');
    const widgets=await find('tasks');
    assert.ok(widgets.includes('tasks')&&!widgets.some(key=>key.startsWith('tasks-')));
    await hit('[data-wl-tab=picked]');
    const selection=q('#wl-results [data-wl-pick]');
    await selection.waitFor();
    assert.equal(await selection.getAttribute('data-wl-pick'),'goal');
    assert.equal(await selection.getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Widget library singular and plural results, title ranking, category filters and selection');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
