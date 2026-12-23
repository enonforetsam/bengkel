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
    const page=await browser.newPage({offline:true,hasTouch:touch,reducedMotion:'reduce',
      viewport:touch?{width:375,height:812}:{width:1366,height:820},timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(11000);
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
    await page.goto(url);
    await hit('#welcome [data-start-theme=clean]');

    const capture=async text=>{
      await nav('[data-open-capture]');
      await q('[data-qc-text]').fill(text);
      await hit('[data-qc-save]');await saved();
    };
    async function archive(){
      await hit('[data-preferences]');await hit('[data-life-data]');
      const down=page.waitForEvent('download');
      await hit('[data-life-md]');
      const file=await (await down).path();
      const raw=require('node:child_process').execFileSync('python3',['-c',
        'import json,zipfile,sys\nwith zipfile.ZipFile(sys.argv[1]) as z:\n assert not z.testzip() and len(z.namelist())==len(set(z.namelist()))\n print(json.dumps({n:z.read(n).decode() for n in z.namelist()}))',file],{encoding:'utf8'});
      await page.keyboard.press('Escape');
      return JSON.parse(raw);
    }
    await capture('Project brief\nThree linen swatches by Monday.');
    const one=await archive(),key=Object.keys(one).find(k=>/^page\/[^/]+\.md$/.test(k));
    assert.ok(key,'The only note must be in the ZIP');
    assert.ok(one[key].includes('Three linen swatches by Monday.'));
    assert.equal(one[key].split('Project brief').length,2);
    assert.ok(one['context.md'].includes('Project brief'));
    await nav('[data-notes]');
    await hit('.nb-reader [data-turn-task]');
    await q('[data-turn-title]').fill('Order samples');await hit('[data-turn-save]');await saved();
    await capture('Project brief\nSecond note with the same name — €130.');
    await page.reload();await q('[data-widget=next]').waitFor();
    await nav('[data-notes]');await shot('export-pages');
    const two=await archive();
    assert.equal(Object.keys(two).filter(k=>k.startsWith('page/')).length,2);
    assert.ok(Object.values(two).some(s=>s.includes('Second note with the same name — €130.')));
    const task=Object.keys(two).find(k=>k.startsWith('work/'));
    assert.ok(task&&two[task].includes('Order samples'));
    assert.ok(two[task].includes(key.slice(0,-3)),'task source must target the exported page');
    assert.equal(two[key],one[key]);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Markdown ZIP, notes only, task source, repeated titles, stable paths and Unicode');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
