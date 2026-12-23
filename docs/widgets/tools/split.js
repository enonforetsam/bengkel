/* Bengkel split: a kopitiam receipt that divides a bill in whole sen. State is
   three short text fields (bill in RM, people, service %) so half-typed values
   survive; every sum is integer sen and leftover sen go to the first people. */
widgetTools.set('split',(()=>{
  const money=s=>{
    s=String(s).slice(0,32).trim();
    if(/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s))s=s.replace(/,/g,'');
    else if(/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');
    else s=s.replace(',','.');
    if(!/^\d*\.?\d*$/.test(s))return '';
    const i=s.indexOf('.');
    if(i<0)return s.slice(0,9);
    return s.slice(0,Math.min(i,9))+'.'+s.slice(i+1).replace(/\./g,'').slice(0,2);
  };
  const percent=s=>{s=money(s).slice(0,6);return +s>100?'100':s};
  const heads=s=>{s=String(s).replace(/\D/g,'').slice(0,2).replace(/^0+/,'');return s};
  const text=(v,f)=>typeof v==='string'?v:typeof v==='number'&&Number.isFinite(v)?String(v):f;
  function clean(data){
    return {bill:money(text(data?.bill,'')).slice(0,12),service:percent(text(data?.service,'')),people:heads(text(data?.people,'2'))};
  }
  // "12.5" -> 1250 sen, exactly, with no floating point.
  const toSen=s=>{const [w='',f='']=s.split('.');return (+w||0)*100+(+f.padEnd(2,'0')||0)};
  const rm=sen=>'RM '+String(Math.floor(sen/100)).replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+String(sen%100).padStart(2,'0');
  function calc(c){
    const n=+c.people||0;
    if(!c.bill||c.bill==='.')return {note:'Enter the bill to see each share.'};
    if(n<1)return {note:'Add at least one person.'};
    const bill=toSen(c.bill),bp=Math.round((+c.service||0)*100);
    const service=Math.floor((bill*bp+5000)/10000),total=bill+service;
    const base=Math.floor(total/n),extra=total%n;
    return {n,bill,bp,service,total,base,extra};
  }
  const people=n=>n+(n===1?' person':' people');
  function sentence(r){
    if(r.n===1)return 'You pay '+rm(r.total)+'.';
    if(!r.extra)return 'Everyone pays '+rm(r.base)+'.';
    return people(r.extra)+' pay'+(r.extra===1?'s ':' ')+rm(r.base+1)+' and '+people(r.n-r.extra)+' pay'+(r.n-r.extra===1?'s ':' ')+rm(r.base)+'. Together '+rm(r.total)+'.';
  }
  function receipt(c){
    const r=calc(c);
    const row=(k,v,cls)=>'<div'+(cls?' class="'+cls+'"':'')+'><dt>'+k+'</dt><dd>'+v+'</dd></div>';
    if(r.note)return '<p class="split-shop">Kopitiam bill</p><p class="split-note" data-split-note>'+r.note+'</p>';
    const rate=r.bp?'Service '+r.bp/100+'%':'Service';
    return '<p class="split-shop">Kopitiam bill</p><p class="split-meta">Resit · '+people(r.n)+'</p>'+
      '<dl class="split-lines">'+row('Bill',rm(r.bill))+row(rate,rm(r.service))+row('Total',rm(r.total),'split-total')+'</dl>'+
      '<p class="split-each">'+(r.n===1?'You pay':r.extra?'Highest share':'Each pays')+'</p>'+
      '<p class="split-share" data-split-share>'+rm(r.extra?r.base+1:r.base)+'</p>'+
      (r.extra?'<ul class="split-groups" data-split-groups><li><span>'+r.extra+' ×</span><b>'+rm(r.base+1)+'</b></li><li><span>'+(r.n-r.extra)+' ×</span><b>'+rm(r.base)+'</b></li></ul>':'')+
      '<p class="split-says" data-split-says>'+sentence(r)+'</p>';
  }
  function body(c){
    const pre=[0,6,10].map(p=>'<button type="button" class="plain split-pre" data-split-preset="'+p+'" aria-pressed="'+(c.service!==''&&+c.service===p)+'">'+p+'%</button>').join('');
    return '<div class="split-root" data-split-root>'+
      '<div class="split-fields">'+
      '<label class="common-field split-money"><small>Bill (RM)</small><input data-split-bill inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0.00" value="'+esc(c.bill)+'"></label>'+
      '<div class="common-field split-crowd" role="group" aria-label="People"><small>People</small><span class="split-step">'+
        '<button type="button" class="plain" data-split-step="-1" aria-label="One fewer person">−</button>'+
        '<input data-split-people inputmode="numeric" autocomplete="off" maxlength="2" aria-label="Number of people" value="'+esc(c.people)+'">'+
        '<button type="button" class="plain" data-split-step="1" aria-label="One more person">+</button></span></div></div>'+
      '<div class="split-service"><label class="common-field"><small>Service (%, optional)</small><input data-split-service inputmode="decimal" autocomplete="off" maxlength="6" placeholder="0" value="'+esc(c.service)+'"></label>'+
      '<div class="common-actions" role="group" aria-label="Service presets">'+pre+'</div></div>'+
      '<div class="split-slip" data-split-receipt role="status" aria-live="polite">'+receipt(c)+'</div>'+
      '<div class="common-actions"><button type="button" class="plain" data-split-clear>'+icon('undo')+'Clear</button></div></div>';
  }
  function repaint({panel,content:c}){
    const root=panel.querySelector('[data-split-root]');
    if(!root)return;
    root.querySelector('[data-split-receipt]').innerHTML=receipt(c);
    const set=(sel,v)=>{const el=root.querySelector(sel);if(el&&el!==document.activeElement&&el.value!==v)el.value=v};
    set('[data-split-bill]',c.bill);set('[data-split-people]',c.people);set('[data-split-service]',c.service);
    for(const b of root.querySelectorAll('[data-split-preset]'))b.setAttribute('aria-pressed',String(c.service!==''&&+c.service===+b.dataset.splitPreset));
  }
  function input(ctx,el){
    const c=ctx.content;
    if(el.matches('[data-split-bill]'))c.bill=money(el.value);
    else if(el.matches('[data-split-people]'))c.people=heads(el.value);
    else if(el.matches('[data-split-service]'))c.service=percent(el.value);
    else return false;
    const v=el.matches('[data-split-bill]')?c.bill:el.matches('[data-split-people]')?c.people:c.service;
    if(el.value!==v)el.value=v;
    repaint(ctx);
    return true;
  }
  function press(ctx,el){
    const c=ctx.content,d=el.dataset;
    if(d.splitStep!==undefined)c.people=String(Math.min(99,Math.max(1,(+c.people||0)+(+d.splitStep||0))));
    else if(d.splitPreset!==undefined)c.service=String(+d.splitPreset);
    else if(d.splitClear!==undefined){Object.assign(c,clean({}))}
    else return false;
    // Buttons keep focus, so write the fields explicitly.
    const root=ctx.panel.querySelector('[data-split-root]');
    if(root)for(const [s,v] of [['[data-split-bill]',c.bill],['[data-split-people]',c.people],['[data-split-service]',c.service]])root.querySelector(s).value=v;
    repaint(ctx);
    return true;
  }
  const teeth=(y,dir)=>{let p='';for(let x=122;x>38;x-=7)p+='L'+(x-3.5)+' '+(y+dir*5)+'L'+(x-7)+' '+y;return p};
  const sample='<svg class="split-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<path class="sp-paper" d="M38 6H122V90'+teeth(90,1)+'Z"/>'+
    '<rect class="sp-ink" x="62" y="14" width="36" height="5" rx="2"/>'+
    '<rect class="sp-soft" x="68" y="23" width="24" height="3" rx="1.5"/>'+
    [34,42,50].map((y,i)=>'<rect class="sp-soft" x="48" y="'+y+'" width="'+[30,26,22][i]+'" height="3" rx="1.5"/><rect class="sp-ink" x="94" y="'+y+'" width="'+(18-i*2)+'" height="3" rx="1.5"/>').join('')+
    '<path class="sp-rule" d="M48 60H112"/>'+
    '<rect class="sp-green" x="48" y="66" width="64" height="12" rx="3"/>'+
    '<rect class="sp-onaccent" x="54" y="70" width="26" height="4" rx="2"/><rect class="sp-onaccent" x="90" y="70" width="16" height="4" rx="2"/></svg>';
  return {
    title:'Bill splitter',symbol:'table',help:'Split a bill and service charge down to the last sen.',
    aliases:'bill splitter split bill receipt kopitiam makan share people rm ringgit sen tip service charge tax dutch',
    drawing:['M22 4h36v44l-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3z','M28 10h24v4H28zM28 34h24v6H28z','M28 20h14M48 20h4M28 26h14M48 26h4'],
    sample,clean,body,input,press
  };
})());
