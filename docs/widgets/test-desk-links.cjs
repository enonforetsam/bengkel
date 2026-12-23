'use strict';
// Fresh offline workspace. WK=1 for touch WebKit, SCREENSHOTS=/path for populated views.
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
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
      document.execCommand=()=>false;
    });
    const q=s=>page.locator(s).first(),press=l=>touch?l.tap():l.click(),hit=s=>press(q(s)),fill=(s,v)=>q(s).fill(v);
    const links=page.locator('[data-ql-open]:visible'),copies=page.locator('[data-rp-copy]:visible');
    const reload=async()=>{
      await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
      assert.equal(await q('#life-warning').isVisible(),false);
      await page.reload();
      for(const key of ['links','replies'])await q('article[data-widget='+key+'][data-finish=basic]').waitFor();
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
    const link=async(name,href,group)=>{
      await edit('ql','name');
      await fill('[data-ql-name]',name);await fill('[data-ql-url]',href);await fill('[data-ql-group]',group);
    };
    const reply=async(title,text)=>{
      await edit('rp','title');
      await fill('[data-rp-title]',title);await fill('[data-rp-text]',text);
    };
    await page.goto(url);
    await hit('[data-wl-tab=work]');
    for(const [key,tone] of [['links','mint'],['replies','blue']]){
      await hit('.wl-item:has([data-wl-pick='+key+']) [data-wl-tone='+tone+']');
      await hit('[data-wl-pick='+key+']');
    }
    await hit('[data-wl-add]');await fill('[name=wlName]','Studio Loka');await hit('[data-wl-create]');
    await q('article[data-widget=links][data-tone=mint]').waitFor();
    await q('article[data-widget=replies][data-tone=blue]').waitFor();
    await link('Design brief','javascript:alert(1)','Campaign');
    if(await q('[data-ql-save]').isEnabled())await hit('[data-ql-save]');
    assert.equal(await links.count(),0);
    const brief='https://studio.example/brief',message='Thanks for the feedback.\nI’ll send the revised draft on Friday.';
    await fill('[data-ql-url]',brief);
    await reply('Revision timeline',message);
    await fits();await reload();
    assert.equal(await q('[data-ql-url]').inputValue(),brief);
    assert.equal(await q('[data-rp-text]').inputValue(),message);
    await hit('[data-ql-save]');await hit('[data-rp-save]');
    for(const [name,path,group] of [['Mood board','board','Campaign'],['Print schedule','print','Production']]){
      await link(name,'https://studio.example/'+path,group);await hit('[data-ql-save]');
    }
    assert.equal(await links.count(),3);
    const last=await links.last().getAttribute('href');
    await press(page.locator('[data-ql-pin]').last());
    assert.equal(await links.first().getAttribute('href'),last);
    assert.equal(await q('[data-ql-pin]').getAttribute('aria-pressed'),'true');
    await reply('Artwork approval','Please confirm the colours and final dimensions before we go to print.');
    await hit('[data-rp-save]');await reload();await fits();
    assert.equal(await links.first().getAttribute('href'),last);
    assert.equal(await copies.count(),2);
    if(process.env.SCREENSHOTS){
      for(const [width,height,file] of [[1440,990,'pair1.png'],[390,844,'pair1-phone.png']]){
        await page.setViewportSize({width,height});await page.mouse.move(1,1);
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:resolve(process.env.SCREENSHOTS,file),animations:'disabled',fullPage:true});
      }
      await page.setViewportSize(viewport);
    }
    await fill('[data-ql-search]','brief');assert.equal(await links.count(),1);
    assert.equal(await links.first().getAttribute('href'),brief);
    await hit('[data-ql-edit]');await fill('[data-ql-name]','Creative brief');await hit('[data-ql-save]');
    await fill('[data-rp-search]','revision');assert.equal(await copies.count(),1);
    await press(copies.first());await page.waitForFunction(()=>typeof window.copied==='string');
    assert.equal(await page.evaluate(()=>window.copied),message);
    await hit('[data-rp-edit]');await fill('[data-rp-text]','Ready for <review> & approval.');await hit('[data-rp-save]');
    await reload();
    assert.ok((await q('article[data-widget=links]').textContent()).includes('Creative brief'));
    await fill('[data-rp-search]','revision');await hit('[data-rp-edit]');
    assert.equal(await q('[data-rp-text]').inputValue(),'Ready for <review> & approval.');
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Quick links and Saved replies, safe URLs, pinning, drafts, search, mock copy, edit, persistence, mobile widths');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
