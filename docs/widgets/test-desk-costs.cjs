'use strict';
// Fresh offline workspace. WK=1 for touch WebKit, SCREENSHOTS=/path for populated views.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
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
    const reload=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
      await page.reload();
      for(const key of ['expenses','quote'])await q('article[data-widget='+key+'][data-finish=basic]').waitFor();
    };
    const fits=async()=>{
      for(const width of [320,390,768,1440]){
        await page.setViewportSize({width,height:990});
        const over=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
          '#cc-body,article.widget,.common-tool,.common-tool :is(ul,li,div,label,button)'
        )].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.clientWidth,n.scrollWidth]));
        assert.deepEqual(over,[],width+'px overflow '+JSON.stringify(over));
      }
      await page.setViewportSize(viewport);
    };
    const edit=async(prefix,field)=>{
      if(!await q('[data-'+prefix+'-'+field+']').isVisible())await hit('[data-'+prefix+'-new]');
    };
    const total=async(kind,expected)=>{
      const actual=(await q('[data-'+kind+'-total]').innerText()).replace(/[\s,]/g,'');
      assert.match(actual,new RegExp('(?:RM|MYR)'+expected.replace('.','\\.')+'(?!\\d)'),actual);
    };
    const download=async selector=>{
      const waiting=page.waitForEvent('download');
      await hit(selector);
      const file=await waiting;
      assert.equal(await file.failure(),null);
      return readFileSync(await file.path(),'utf8');
    };
    const expense=async(name,amount,date)=>{
      await edit('ex','name');
      await fill('[data-ex-name]',name);await fill('[data-ex-amount]',amount);
      await fill('[data-ex-date]',date);await fill('[data-ex-project]','Loka launch');
    };
    const line=async(name,qty,rate)=>{
      await edit('qt','name');
      await fill('[data-qt-name]',name);await fill('[data-qt-qty]',qty);await fill('[data-qt-rate]',rate);
    };
    await page.goto(url);
    await hit('[data-wl-tab=work]');
    for(const [key,tone] of [['expenses','mint'],['quote','blue']]){
      await hit('.wl-item:has([data-wl-pick='+key+']) [data-wl-tone='+tone+']');
      await hit('[data-wl-pick='+key+']');
    }
    await hit('[data-wl-add]');await fill('[name=wlName]','Studio Loka');await hit('[data-wl-create]');
    await q('article[data-widget=expenses][data-tone=mint]').waitFor();
    await q('article[data-widget=quote][data-tone=blue]').waitFor();
    await expense('Print proofs','84.255','2026-12-21');
    await hit('[data-ex-save]');assert.ok((await q('[data-ex-error]').innerText()).trim());
    await fill('[data-qt-client]','Kita Studio');await fill('[data-qt-ref]','Q-104');
    await line('Art direction','0','260.25');
    await hit('[data-qt-save]');assert.ok((await q('[data-qt-error]').innerText()).trim());
    await fill('[data-qt-qty]','2');await fill('[data-qt-rate]','260.255');
    await hit('[data-qt-save]');assert.ok((await q('[data-qt-error]').innerText()).trim());
    await fill('[data-qt-rate]','260.25');await fill('[data-ex-amount]','84.25');
    await fits();await reload();
    assert.equal(await q('[data-qt-name]').inputValue(),'Art direction');
    assert.equal(await q('[data-ex-name]').inputValue(),'Print proofs');
    await hit('[data-ex-save]');await hit('[data-qt-save]');
    await total('ex','84.25');await total('qt','520.50');
    await hit('[data-ex-edit]');await fill('[data-ex-amount]','84.35');await hit('[data-ex-save]');
    await hit('[data-qt-edit]');await fill('[data-qt-qty]','3');await hit('[data-qt-save]');
    await total('ex','84.35');await total('qt','780.75');
    await hit('[data-ex-paid]');await total('ex','0.00');
    await reload();await total('ex','0.00');
    if(!await q('[data-ex-reopen]').isVisible())await hit('[data-ex-all]');
    await hit('[data-ex-reopen]');await total('ex','84.35');
    await expense('Courier','16.90','2026-12-22');await hit('[data-ex-save]');
    await line('Colour proofs','2','44.90');await hit('[data-qt-save]');
    await reload();await fits();
    assert.equal(await q('[data-qt-client]').inputValue(),'Kita Studio');
    assert.equal(await q('[data-qt-ref]').inputValue(),'Q-104');
    await total('ex','101.25');await total('qt','870.55');
    if(process.env.SCREENSHOTS){
      for(const [width,height,file] of [[1440,990,'pair2.png'],[390,844,'pair2-phone.png']]){
        await page.setViewportSize({width,height});await page.mouse.move(1,1);
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:resolve(process.env.SCREENSHOTS,file),animations:'disabled',fullPage:true});
      }
      await page.setViewportSize(viewport);
    }
    const csv=await download('[data-ex-export]');
    for(const value of ['Print proofs','84.35','2026-12-21','Loka launch','Courier','16.90'])assert.ok(csv.includes(value),value);
    const quote=await download('[data-qt-export]');
    for(const value of ['Kita Studio','Q-104','Art direction','Colour proofs','870.55'])assert.ok(quote.includes(value),value);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Expense claims and Quote builder, MYR validation, reimbursements, edits, reload, exports and mobile widths');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
