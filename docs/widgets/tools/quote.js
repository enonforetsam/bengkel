/* Bengkel quote: one MYR quotation per widget copy. Money is kept as whole sen
   so totals are exact. Export is a plain text download; nothing is ever sent. */
widgetTools.set('quote',(()=>{
  const MAX=50,CLIENT=60,REF=40,NAME=80,MAX_SEN=99999999;
  const line=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
  const group=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  const rate=sen=>Math.floor(sen/100)+'.'+String(sen%100).padStart(2,'0');
  const money=sen=>'RM '+group(Math.floor(sen/100))+'.'+String(sen%100).padStart(2,'0');
  const total=c=>c.lines.reduce((s,l)=>s+l.qty*l.sen,0);
  // Strict: digits, optional dot and one or two decimals. No sign, exponent or commas.
  function parseRate(s){
    const m=/^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(String(s).trim());
    if(!m)return null;
    const sen=Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));
    return sen>MAX_SEN?null:sen;
  }
  const parseQty=s=>/^\d{1,3}$/.test(String(s).trim())&&Number(s)>=1?Number(s):null;
  const blank=()=>({open:false,id:0,name:'',qty:'1',rate:''});
  function clean(data){
    const raw=Array.isArray(data?.lines)?data.lines.slice(0,MAX*2):[],seen=new Set(),lines=[];
    for(const t of raw){
      const name=line(t?.name,NAME);
      if(!name||lines.length>=MAX||!Number.isInteger(t.qty)||t.qty<1||t.qty>999||!Number.isInteger(t.sen)||t.sen<0||t.sen>MAX_SEN)continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0?t.id:0;
      if(!id||seen.has(id)){id=1;while(seen.has(id))id++}
      seen.add(id);
      lines.push({id,name,qty:t.qty,sen:t.sen});
    }
    const d=data?.draft,str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
    const draft={open:d?.open===true,id:Number.isSafeInteger(d?.id)&&seen.has(d.id)?d.id:0,
      name:str(d?.name,NAME),qty:typeof d?.qty==='string'?d.qty.slice(0,3):'1',rate:str(d?.rate,10)};
    if(draft.name||draft.rate)draft.open=true;
    return {client:line(data?.client,CLIENT),ref:line(data?.ref,REF),lines,draft};
  }
  // True when the open editor holds changes that are not yet saved as a line.
  function dirty(c){
    const d=c.draft,t=c.lines.find(x=>x.id===d.id);
    if(d.id)return !t||d.name!==t.name||d.qty!==String(t.qty)||d.rate!==rate(t.sen);
    return !!(d.name.trim()||d.rate.trim()||d.qty!=='1'&&d.qty!=='');
  }
  const editing=c=>c.draft.open||!c.lines.length;
  function foot(c){
    if(dirty(c))return 'Save or cancel the line to export.';
    if(c.lines.length>=MAX)return MAX+' lines · Remove a line to add another.';
    return c.lines.length?c.lines.length+(c.lines.length===1?' line':' lines')+' of '+MAX:'Add your first line to start the quote.';
  }
  function row(l,open){
    const n=esc(l.name);
    return '<li class="qt-line" data-qt-id="'+l.id+'"'+(open?' aria-current="true"':'')+'><div class="qt-main"><strong class="qt-name">'+n+'</strong>'+
      '<small class="qt-meta">'+l.qty+' × '+money(l.sen)+'</small></div><span class="qt-sub">'+money(l.qty*l.sen)+'</span><div class="qt-acts">'+
      '<button type="button" class="plain qt-btn" data-qt-edit="'+l.id+'" aria-label="Edit '+n+'">Edit</button>'+
      '<button type="button" class="plain qt-btn" data-qt-remove="'+l.id+'" aria-label="Remove '+n+'">Remove</button>'+
      '<span class="qt-confirm" data-qt-confirm hidden>Remove? <button type="button" class="plain qt-btn" data-qt-remove-yes="'+l.id+'" aria-label="Confirm removing '+n+'">Remove</button>'+
      '<button type="button" class="plain qt-btn" data-qt-remove-no>Keep</button></span></div></li>';
  }
  function editor(c){
    const d=c.draft;
    return '<div class="qt-edit" role="group" aria-label="'+(d.id?'Edit line':'New line')+'">'+
      '<label class="common-field qt-f-name"><small>Description</small><input data-qt-name maxlength="'+NAME+'" autocomplete="off" placeholder="e.g. Logo design" value="'+esc(d.name)+'"></label>'+
      '<label class="common-field"><small>Quantity</small><input data-qt-qty maxlength="3" inputmode="numeric" autocomplete="off" value="'+esc(d.qty)+'"></label>'+
      '<label class="common-field"><small>Rate (MYR)</small><input data-qt-rate maxlength="10" inputmode="decimal" autocomplete="off" placeholder="0.00" value="'+esc(d.rate)+'"></label>'+
      '<p class="qt-error" data-qt-error role="alert"></p><div class="qt-bar">'+
      '<button type="button" class="plain qt-btn qt-primary" data-qt-save>'+(d.id?'Save line':'Add line')+'</button>'+
      (c.lines.length?'<button type="button" class="plain qt-btn" data-qt-cancel>Cancel</button>':'')+'</div></div>';
  }
  function body(c,solid,caption){
    const open=editing(c);
    return '<div class="qt-root" data-qt-root><div class="qt-head"><b class="qt-caption">'+esc(caption||'Quote builder')+'</b>'+
      (open?'':'<button type="button" class="plain qt-btn qt-primary" data-qt-new>+ Add line</button>')+'</div>'+
      '<div class="qt-who"><label class="common-field"><small>Client</small><input data-qt-client maxlength="'+CLIENT+'" autocomplete="off" placeholder="Client or company" value="'+esc(c.client)+'"></label>'+
      '<label class="common-field"><small>Quote ref</small><input data-qt-ref maxlength="'+REF+'" autocomplete="off" placeholder="e.g. Website, Q-014" value="'+esc(c.ref)+'"></label></div>'+
      (open?editor(c):'')+
      (c.lines.length?'<ul class="qt-list" aria-label="Quote lines">'+c.lines.map(l=>row(l,open&&c.draft.id===l.id)).join('')+'</ul>':'')+
      '<div class="qt-total"><span>Total (MYR)</span><strong data-qt-total>'+money(total(c))+'</strong></div>'+
      '<div class="qt-foot"><button type="button" class="plain qt-btn" data-qt-export'+(c.lines.length&&!dirty(c)?'':' disabled')+'>Export text</button>'+
      '<small class="qt-note" data-qt-note role="status">'+foot(c)+'</small></div></div>';
  }
  function render(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.qt-caption')?.textContent);
    (sel&&panel.querySelector(sel)||panel.querySelector('[data-qt-new],[data-qt-name]'))?.focus({preventScroll:true});
  }
  function sync(panel,c){
    const x=panel.querySelector('[data-qt-export]'),n=panel.querySelector('[data-qt-note]'),e=panel.querySelector('[data-qt-error]');
    if(x)x.disabled=!c.lines.length||dirty(c);
    if(n)n.textContent=foot(c);
    if(e)e.textContent='';
  }
  function input({panel,content:c},el){
    if(el.matches('[data-qt-client]'))c.client=el.value.slice(0,CLIENT);
    else if(el.matches('[data-qt-ref]'))c.ref=el.value.slice(0,REF);
    else{
      const k=['name','qty','rate'].find(x=>el.matches('[data-qt-'+x+']'));
      if(!k)return false;
      c.draft[k]=el.value.slice(0,k==='name'?NAME:k==='qty'?3:10);
      c.draft.open=true;
    }
    sync(panel,c);
    return true;
  }
  function exportText(c){
    const d=new Date(),p=n=>String(n).padStart(2,'0');
    const out=['QUOTATION','','Client: '+(c.client||'Not specified'),'Ref: '+(c.ref||'Not specified'),
      'Date: '+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),'Currency: MYR','',
      'Items',''];
    c.lines.forEach((l,i)=>out.push((i+1)+'. '+l.name,'   '+l.qty+' x '+money(l.sen)+' = '+money(l.qty*l.sen)));
    out.push('','Total: '+money(total(c)),'');
    return out.join('\n');
  }
  function press({panel,content:c},el){
    const d=el.dataset,r=panel.querySelector('[data-qt-root]');
    if(!r)return false;
    const fail=(text,f)=>{const m=r.querySelector('[data-qt-error]');if(m)m.textContent=text;f?.focus();return false};
    if('qtNew' in d){c.draft={...blank(),open:true};render(panel,c,'[data-qt-name]');return true}
    if('qtCancel' in d){
      const was=c.draft.id;c.draft=blank();
      render(panel,c,was?'[data-qt-edit="'+was+'"]':null);return true;
    }
    if('qtExport' in d){
      if(!c.lines.length||dirty(c))return false;
      lifeDownload('Bengkel-quote.txt',exportText(c),'text/plain;charset=utf-8');
      return false;
    }
    if('qtRemove' in d){
      el.hidden=true;
      const box=el.closest('.qt-acts').querySelector('[data-qt-confirm]');box.hidden=false;box.querySelector('[data-qt-remove-no]').focus();
      return false;
    }
    if('qtRemoveNo' in d){
      const acts=el.closest('.qt-acts');
      acts.querySelector('[data-qt-confirm]').hidden=true;
      const b=acts.querySelector('[data-qt-remove]');b.hidden=false;b.focus();return false;
    }
    if('qtRemoveYes' in d){
      const id=Number(d.qtRemoveYes);
      if(!c.lines.some(x=>x.id===id))return false;
      c.lines=c.lines.filter(x=>x.id!==id);
      if(c.draft.id===id)c.draft=blank();
      render(panel,c);return true;
    }
    if('qtEdit' in d){
      const t=c.lines.find(x=>x.id===Number(d.qtEdit));
      if(!t)return false;
      // An unsaved draft is never replaced silently.
      if(editing(c)&&c.draft.id!==t.id&&dirty(c))return fail('Save or cancel the current line first.',r.querySelector('[data-qt-name]'));
      if(c.draft.id!==t.id)c.draft={open:true,id:t.id,name:t.name,qty:String(t.qty),rate:rate(t.sen)};
      render(panel,c,'[data-qt-name]');return true;
    }
    if('qtSave' in d){
      const f=k=>r.querySelector('[data-qt-'+k+']'),name=line(f('name').value,NAME);
      if(!name)return fail('Enter a description.',f('name'));
      const qty=parseQty(f('qty').value);
      if(qty===null||qty>999)return fail('Quantity must be a whole number from 1 to 999.',f('qty'));
      const sen=parseRate(f('rate').value);
      if(sen===null)return fail('Rate must be MYR with up to 2 decimals, from 0 to 999999.99.',f('rate'));
      const t=c.lines.find(x=>x.id===c.draft.id);
      if(t){t.name=name;t.qty=qty;t.sen=sen}
      else if(c.lines.length>=MAX)return fail('The quote is full ('+MAX+' lines). Remove one to add another.',f('name'));
      else c.lines.push({id:c.lines.reduce((m,x)=>Math.max(m,x.id),0)+1,name,qty,sen});
      c.draft=blank();
      render(panel,c,t?'[data-qt-edit="'+t.id+'"]':null);return true;
    }
    return false;
  }
  const sample='<svg class="quote-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<path d="M16 16h44" stroke-width="4"/><path d="M16 28h30" opacity=".5"/>'+
    '<path d="M16 46h64M16 60h52M16 74h58" opacity=".45"/><path d="M116 46h28M116 60h28M116 74h28" opacity=".7"/>'+
    '<path d="M16 86h128" opacity=".3"/><rect x="104" y="8" width="40" height="14" rx="7" fill="currentColor" stroke="none" opacity=".85"/></svg>';
  return {
    title:'Quote builder',symbol:'file',help:'Draft a MYR quotation and export it as plain text.',
    aliases:'quote quotation quoting estimate proposal invoice price pricing line items client rate total myr ringgit',
    drawing:['M16 6h36l12 12v32H16z','M52 6v12h12','M24 28h32M24 36h32M24 44h18'],
    sample,clean,body,input,press
  };
})());
