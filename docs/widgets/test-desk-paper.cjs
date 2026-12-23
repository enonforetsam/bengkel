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
    await q('article[data-widget=next]').waitFor();

    // An existing Sticky and a new gallery copy have independent text and paper.
    const first=q('article[data-widget=sticky]'),second=q('article[data-widget^="sticky-"]');
    const checkPaper=async(widget,colour,text)=>{
      await widget.waitFor();
      assert.equal(await widget.locator('[data-common-colour][aria-pressed=true]').getAttribute('data-common-colour'),colour);
      assert.equal(await widget.locator('.common-sheet').getAttribute('data-paper'),colour);
      assert.equal(await widget.locator('[data-common-text]').inputValue(),text);
    };
    const initial='Existing reminder',newText='Send samples to Maya';
    await hit('[data-library]');
    await hit('[data-pick=sticky]');await hit('[data-commit]');
    await first.locator('[data-common-text]').fill(initial);
    await press(first.locator('[data-common-colour=rose]'));
    await saved();
    await nav('[data-pk-widgets]');
    await hit('[data-wl-style=basic]');
    await q('#wl-search').fill('Sticky');
    const tile=q('.wl-item:has([data-wl-pick=sticky])');
    await press(tile.locator('[data-wl-tone=mint]'));
    await hit('[data-wl-pick=sticky]');
    assert.equal(await tile.locator('[data-wl-tone=mint]').getAttribute('aria-pressed'),'true');
    await shot('jade-preview');
    await hit('[data-wl-add]');
    await second.waitFor();
    await second.scrollIntoViewIfNeeded();
    await shot('jade-sticky');
    assert.equal(await second.getAttribute('data-finish'),'basic');
    assert.equal(await second.getAttribute('data-tone'),'mint');
    await checkPaper(second,'mint','');
    await checkPaper(first,'rose',initial);
    await second.locator('[data-common-text]').fill(newText);
    await press(second.locator('[data-common-colour=lemon]'));
    await saved();await page.reload();
    await checkPaper(first,'rose',initial);
    await checkPaper(second,'lemon',newText);

    // Read should show a matching title once without dropping the original
    // text from the editable Markdown, the raw note or a downloaded backup.
    const title='Meranti launch',line='Send new proof.',single='Collect the labels';
    const original=title+'\n'+line,extra=' By Friday.',updated=original+extra;
    const capture=async text=>{
      await nav('[data-open-capture]');
      await q('[data-qc-text]').fill(text);
      await hit('[data-qc-save]');
      await q('[data-qc-text]').waitFor({state:'hidden'});
      await saved();
    };
    const heading=q('.nb-reader #pg-title'),body=q('.nb-reader #pg-input');
    const pick=async name=>{
      await press(page.locator('.nb-list [data-nb-pick]').filter({hasText:name}));
      await body.waitFor();
      await body.locator('.cm-line').first().waitFor();
    };
    const visibleCount=async(name,expected=1)=>{
      // Textarea values are absent from innerText. Ignore the hidden sizing
      // span and count just the visible heading and the rendered body lines.
      const header=q('.nb-reader > h2');
      const title=await heading.isVisible()?await heading.inputValue():
        await header.isVisible()?await header.innerText():'';
      const text=title+'\n'+await body.innerText();
      assert.equal(text.split(name).length-1,expected,'Read should show '+name+' '+expected+' time(s)');
    };
    const raw=async name=>page.evaluate(t=>Object.values(document.querySelector('#bk-centre').centre.current.pages)
      .find(n=>n.title===t).note,name);
    const markdown=async note=>{
      await hit('[data-nb-view=markdown]');
      assert.equal(await q('.nb-source').textContent(),note);
      await hit('[data-nb-view=read]');
      await body.waitFor();
    };
    await capture(original);await capture(single);
    await page.reload();await q('article[data-widget=next]').waitFor();
    assert.equal(await raw(title),original);
    assert.equal(await raw(single),single);
    await nav('[data-notes]');
    await pick(title);
    await shot('capture-heading');
    await visibleCount(title);
    assert.ok((await body.innerText()).includes(line));
    await markdown(original);
    await press(body.locator('.cm-line').filter({hasText:line}));
    await page.keyboard.press('End');
    await page.keyboard.insertText(extra);
    await page.keyboard.press('Escape');
    await saved();
    assert.equal(await raw(title),updated);
    await markdown(updated);
    await pick(single);
    await shot('capture-single');
    await visibleCount(single);
    await markdown(single);
    await pick(title);
    await visibleCount(title);
    assert.ok((await body.innerText()).includes(line+extra));

    // Intentional repetition on an ordinary page remains visible.
    const manual='Studio brief';
    await nav('[data-page-new]');
    await q('#pg-title').fill(manual);await q('#pg-title').press('Enter');
    await page.keyboard.insertText(manual+'\nRetain this line.');
    await page.keyboard.press('Escape');await saved();
    await nav('[data-notes]');await pick(manual);
    await visibleCount(manual,2);

    await hit('[data-preferences]');await hit('#cc-dialog [data-life-data]');
    const download=page.waitForEvent('download');
    await hit('#cc-dialog [data-life-backup]');
    const {config}=JSON.parse(readFileSync(await(await download).path(),'utf8'));
    const backedUp=name=>Object.values(config.pages).find(n=>n.title===name).note;
    assert.equal(backedUp(title),updated);
    assert.equal(backedUp(single),single);
    await page.reload();await q('#cc-modules').waitFor({state:'attached'});
    await nav('[data-notes]');await pick(title);
    assert.equal(await raw(title),updated);
    await visibleCount(title);
    assert.ok((await body.innerText()).includes(line+extra));
    // Edit the one-line capture itself. Once its title and first line differ,
    // both must be visible after reopening, with no phantom newline or prefix.
    await pick(single);await visibleCount(single);
    const replacement='Deliver samples at noon.';
    await press(body.locator('.cm-line').filter({hasText:single}));
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(replacement);
    await page.keyboard.press('Escape');await saved();
    await pick(title);await pick(single);
    await visibleCount(single);await visibleCount(replacement);
    await markdown(replacement);
    assert.equal(await raw(single),replacement);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine.name(),'Sticky preview and independent colours, capture headings, body edits, Markdown, ordinary pages, backup and reload');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
