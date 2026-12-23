'use strict';
// Fresh offline desk. Chromium exercises keyboard navigation, WK=1 small touch screens.
const {chromium,webkit}=require(process.env.PLAYWRIGHT||'playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const url=pathToFileURL(resolve(process.argv[2]||'.','Bengkel.html')).href;
const touch=process.env.WK==='1',engine=touch?webkit:chromium;
const focused=el=>el.evaluate(e=>document.activeElement===e);
const onscreen=async(el,label)=>{
  await el.waitFor({state:'visible'});
  const r=await el.evaluate(e=>{
    const {top,bottom,left,right}=e.getBoundingClientRect();
    return {top,bottom,left,right,height:innerHeight,width:innerWidth,
      hit:e.contains(document.elementFromPoint((left+right)/2,(top+bottom)/2))};
  });
  assert.ok(r.top>=0&&r.bottom<=r.height&&r.left>=0&&r.right<=r.width&&r.hit,
    label+' must be usable without scrolling. '+JSON.stringify(r));
};
const capture=async(page,name)=>{
  if(process.env.SCREENSHOTS)await page.screenshot({path:resolve(process.env.SCREENSHOTS,name+'.png'),animations:'disabled'});
};
async function keyboard(page){
  const press=key=>page.keyboard.press(key);
  await page.getByRole('button',{name:'Add widget',exact:true}).focus();
  await press('Enter');
  const picker=page.getByRole('dialog',{name:'Add widgets'});
  const cards=picker.locator('[data-pick]:enabled'),checklist=picker.locator('[data-pick=checklist]');
  const ok=picker.getByRole('button',{name:/^Add \d+ widgets?$/i});
  await checklist.waitFor();
  assert.ok(await cards.count()>50,'Use the full, unfiltered picker');
  for(let i=0;i<5&&!await focused(cards.first());i++)await press('Tab');
  assert.ok(await focused(cards.first()),'Tab enters the enabled picks');
  await press('ArrowRight');await press('ArrowRight');
  assert.ok(await focused(checklist),'Reach Checklist without a mouse');
  await press('Enter');
  await ok.waitFor();
  assert.equal(await checklist.getAttribute('aria-pressed'),'true');
  await page.mouse.move(0,0);await capture(page,'entry-selected');
  await press('Tab');
  assert.ok(await focused(ok),'One Tab from the selection should reach Add 1 widget');
  await capture(page,'entry-confirm');
  await onscreen(ok,'Add 1 widget');
  for(let i=0;i<2&&!await focused(checklist);i++)await press('Shift+Tab');
  assert.ok(await focused(checklist),'Keyboard can return to the current selection');
  await press('ArrowRight');
  const neighbour=picker.locator('[data-pick]:focus');
  await neighbour.waitFor();
  const key=await neighbour.getAttribute('data-pick');
  assert.notEqual(key,'checklist');
  await press('Space');
  assert.equal(await neighbour.getAttribute('aria-pressed'),'true');
  await press('ArrowLeft');
  assert.ok(await focused(checklist),'Arrow navigation returns to Checklist');
  for(let i=0;i<2&&!await focused(ok);i++)await press('Tab');
  assert.ok(await focused(ok));
  assert.match(await ok.innerText(),/Add 2 widgets/i);
  await press('Enter');
  await picker.waitFor({state:'hidden'});
  for(const name of ['checklist',key])await page.locator('article[data-widget="'+name+'"]').waitFor();
  console.log('PASS',engine.name(),'full picker, short Tab path, Shift+Tab, arrows and multiple selection');
}
async function mobile(page){
  const add=page.getByRole('button',{name:'Add task',exact:true});
  const form=page.locator('#cc-edit'),input=name=>form.locator('[name="'+name+'"]');
  const save=form.getByRole('button',{name:/^Save(?: item| task)?$/i});
  const title='Send samples',detail='Review box labels',notes='Ask Hana for sign-off';
  const saved=async()=>{
    await form.waitFor({state:'hidden'});
    await page.waitForFunction(()=>!document.querySelector('#bk-centre footer').textContent.includes('Saving'));
    assert.equal(await page.locator('#life-warning').isVisible(),false);
  };
  const more=async()=>{
    if(!await input('stage').isVisible())await form.getByText(/more details|more options|additional fields/i).first().tap();
    await input('stage').waitFor();
  };
  await add.tap();
  await input('title').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await capture(page,'entry-task');
  await onscreen(input('title'),'Task title');
  await onscreen(save,'Save');
  await input('title').fill(title);
  await save.tap();
  await saved();
  const next=page.getByRole('article',{name:'Up next'});
  await next.getByRole('button',{name:/Send samples/}).waitFor();
  await page.setViewportSize({width:320,height:568});
  await add.tap();
  await onscreen(input('title'),'Narrow task title');
  await onscreen(save,'Narrow Save');
  await input('title').fill(detail);
  await input('date').fill('2026-12-24');
  await more();
  await input('stage').selectOption({label:'In progress'});
  await input('field').fill('Proof 3');
  await input('note').fill(notes);
  await input('link').selectOption({label:title});
  await save.tap();
  await saved();
  await page.reload();
  await next.getByRole('button',{name:/Review box labels/}).tap();
  await more();
  for(const [name,value] of Object.entries({title:detail,date:'2026-12-24',field:'Proof 3',note:notes})){
    assert.equal(await input(name).inputValue(),value);
  }
  assert.equal(await input('stage').locator('option:checked').textContent(),'In progress');
  assert.equal(await input('link').locator('option:checked').textContent(),title);
  console.log('PASS',engine.name(),'375 and 320px task entry, optional fields, status, date, link and reload');
}
(async()=>{
  const b=await engine.launch({executablePath:touch?process.env.WEBKIT:process.env.CHROME});
  try{
    const viewport=touch?{width:375,height:720}:{width:1366,height:800};
    const page=await b.newPage({offline:true,hasTouch:touch,viewport,reducedMotion:'reduce',timezoneId:'Asia/Kuala_Lumpur'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.clock.setFixedTime(new Date('2026-12-22T10:15:00+08:00'));
    await page.goto(url);
    const theme=page.locator(touch?'#welcome [data-start-theme=bloom]':'#welcome [data-start-theme=clean]');
    if(touch)await theme.tap();else await theme.click();
    if(touch)await mobile(page);else await keyboard(page);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
