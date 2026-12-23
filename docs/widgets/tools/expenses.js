/* Bengkel expenses: private expense claims in MYR. Amounts are whole sen
   (integers); dates are local YYYY-MM-DD strings. Nothing is sent anywhere. */
widgetTools.set('expenses',(()=>{
  const MAX=250,NAME=80,PROJECT=40,TOP=99999999;
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const pad=n=>String(n).padStart(2,'0');
  const line=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
  const todayIso=()=>{const t=new Date();return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())};
  // Strict calendar check.
  function validDate(s){
    const m=typeof s==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if(!m)return false;
    const y=+m[1],o=new Date(Date.UTC(y,+m[2]-1,+m[3]));
    return y>=1900&&y<=2999&&o.getUTCFullYear()===y&&o.getUTCMonth()===+m[2]-1&&o.getUTCDate()===+m[3];
  }
  function show(s){
    const [y,m,d]=s.split('-').map(Number);
    return d+' '+MONTHS[m-1]+(y===new Date().getFullYear()?'':' '+y);
  }
  // Plain decimal only: 1 to 6 digits, up to 2 decimals. Returns sen, or 0 if invalid.
  function parse(s){
    const m=/^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(typeof s==='string'?s.trim():'');
    const sen=m?+m[1]*100+Number((m[2]||'').padEnd(2,'0')):0;
    return sen>=1&&sen<=TOP?sen:0;
  }
  const plain=sen=>Math.floor(sen/100)+'.'+pad(sen%100);
  const money=sen=>'RM '+Math.floor(sen/100).toString().replace(/\B(?=(\d{3})+$)/g,',')+'.'+pad(sen%100);
  const blank=()=>({id:0,name:'',amount:'',date:'',project:''});
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items:[],seen=new Set(),items=[],fallback=todayIso();
    for(const t of raw){
      if(items.length>=MAX)break;
      const name=line(t?.name,NAME),sen=Number.isSafeInteger(t?.sen)?t.sen:0;
      if(!name||sen<1||sen>TOP)continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0?t.id:0;
      if(!id||seen.has(id)){id=1;while(seen.has(id))id++}
      seen.add(id);
      items.push({id,name,sen,date:validDate(t.date)?t.date:fallback,project:line(t.project,PROJECT),paid:t.paid===true});
    }
    const d=data?.draft,str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
    return {items,open:data?.open===true,all:data?.all===true,
      draft:{id:Number.isSafeInteger(d?.id)&&seen.has(d.id)?d.id:0,name:str(d?.name,NAME),amount:str(d?.amount,12),
        date:validDate(d?.date)?d.date:'',project:str(d?.project,PROJECT)}};
  }
  const outstanding=c=>c.items.filter(t=>!t.paid);
  const sorted=list=>list.slice().sort((a,b)=>a.paid-b.paid||(a.date<b.date?1:a.date>b.date?-1:b.id-a.id));
  function dirty(c){
    const d=c.draft,t=c.items.find(x=>x.id===d.id),b=t?{name:t.name,amount:plain(t.sen),date:t.date,project:t.project}:blank();
    return d.name!==b.name||d.amount.trim()!==b.amount||d.project!==b.project||(d.date||todayIso())!==(b.date||todayIso());
  }
  function row(t){
    const n=esc(t.name),meta='<time datetime="'+t.date+'">'+show(t.date)+'</time>'+(t.project?' · '+esc(t.project):'');
    return '<li class="ex-item" data-ex-id="'+t.id+'" data-ex-state="'+(t.paid?'paid':'open')+'">'+
      '<div class="ex-main"><strong class="ex-name">'+n+'</strong><small class="ex-meta">'+meta+(t.paid?' · <b>Reimbursed</b>':'')+'</small></div>'+
      '<span class="ex-amt">'+money(t.sen)+'</span><div class="ex-acts">'+
      (t.paid?'<button type="button" class="plain ex-btn" data-ex-reopen="'+t.id+'" aria-label="Reopen '+n+'">Reopen</button>'
        :'<button type="button" class="plain ex-btn ex-go" data-ex-paid="'+t.id+'" aria-label="Mark reimbursed: '+n+'">Mark reimbursed</button>')+
      '<button type="button" class="plain ex-btn" data-ex-edit="'+t.id+'" aria-label="Edit '+n+'">Edit</button></div></li>';
  }
  function editor(c){
    const d=c.draft,editing=d.id>0;
    const field=(k,label,extra)=>'<label class="common-field ex-'+k+'"><small>'+label+'</small><input data-ex-'+k+' '+extra+'></label>';
    return '<div class="ex-edit" data-ex-editor role="group" aria-label="'+(editing?'Edit expense':'New expense')+'"><div class="ex-fields">'+
      field('name','Description','maxlength="'+NAME+'" autocomplete="off" placeholder="e.g. Client lunch" value="'+esc(d.name)+'"')+
      field('project','Project (optional)','maxlength="'+PROJECT+'" autocomplete="off" value="'+esc(d.project)+'"')+
      field('amount','Amount (RM)','type="text" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0.00" value="'+esc(d.amount)+'"')+
      field('date','Date','type="date" min="1900-01-01" max="2999-12-31" value="'+esc(d.date||todayIso())+'"')+'</div>'+
      '<p class="ex-error" data-ex-error role="alert"></p><div class="ex-bar">'+
      '<button type="button" class="plain ex-btn ex-primary" data-ex-save>'+(editing?'Save':'Add expense')+'</button>'+
      '<button type="button" class="plain ex-btn" data-ex-cancel>Cancel</button>'+
      (editing?'<button type="button" class="plain ex-btn" data-ex-remove>Delete</button>'+
        '<span class="ex-confirm" data-ex-confirm hidden>Delete for good? <button type="button" class="plain ex-btn" data-ex-remove-yes>Delete</button>'+
        '<button type="button" class="plain ex-btn" data-ex-remove-no>Keep</button></span>':'')+'</div></div>';
  }
  function body(c,solid,caption){
    const open=outstanding(c),paid=c.items.length-open.length,sum=open.reduce((s,t)=>s+t.sen,0),full=c.items.length>=MAX;
    const list=sorted(c.all?c.items:open);
    return '<div class="ex-root" data-ex-root data-ex-day="'+todayIso()+'"><div class="ex-head"><b class="ex-caption">'+esc(caption||'Expense claims')+'</b>'+
      '<p class="ex-sum"><strong class="ex-total" data-ex-total>'+money(sum)+'</strong><small>awaiting reimbursement · '+open.length+(open.length===1?' claim':' claims')+'</small></p></div>'+
      '<div class="ex-bar">'+(c.open||full?'':'<button type="button" class="plain ex-btn ex-primary" data-ex-new>+ New expense</button>')+
      (c.items.length?'<button type="button" class="plain ex-btn" data-ex-export>Export CSV</button>':'')+
      (paid?'<button type="button" class="plain ex-btn" data-ex-all aria-pressed="'+c.all+'">'+(c.all?'Hide reimbursed':'Show reimbursed ('+paid+')')+'</button>':'')+'</div>'+
      (full?'<p class="ex-note" role="status">'+MAX+' claims is the limit. Delete one to add another.</p>':'')+
      (c.open?editor(c):'')+
      '<div data-ex-view'+(c.open?' hidden':'')+'>'+(list.length?'<ul class="ex-list" tabindex="0" aria-label="Expense claims">'+list.map(row).join('')+'</ul>'
        :'<p class="ex-empty">'+(c.items.length?'Nothing awaiting reimbursement.':'No expenses yet. Add your first claim to start the total.')+'</p>')+'</div></div>';
  }
  function render(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.ex-caption')?.textContent);
    (sel&&panel.querySelector(sel)||panel.querySelector('[data-ex-new],[data-ex-name]'))?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    const k=['name','amount','date','project'].find(x=>el.matches('[data-ex-'+x+']'));
    if(!k)return false;
    c.draft[k]=el.value.slice(0,{name:NAME,amount:12,date:10,project:PROJECT}[k]);
    if(!c.draft.date)c.draft.date=panel.querySelector('[data-ex-date]').value;
    const msg=panel.querySelector('[data-ex-error]'),cancel=panel.querySelector('[data-ex-cancel]');
    if(msg)msg.textContent='';
    panel.querySelector('[data-ex-amount]')?.removeAttribute('aria-invalid');
    if(cancel){delete cancel.dataset.exSure;cancel.textContent='Cancel'}
    return true;
  }
  const CSV_HEAD='﻿Date,Description,Project,Amount (MYR),Status\r\n';
  // Quote every cell and keep formula-like text plain, as the time log does.
  const cell=v=>{const s=String(v),lit=/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'"+s:s;return '"'+lit.replaceAll('"','""')+'"'};
  function press({panel,content:c},el){
    const d=el.dataset,r=panel.querySelector('[data-ex-root]');
    if(!r)return false;
    const q=s=>r.querySelector(s),msg=q('[data-ex-error]');
    const id=Number(d.exPaid||d.exReopen||d.exEdit||0),t=c.items.find(x=>x.id===id);
    if('exNew' in d){c.draft=blank();c.open=true;render(panel,c,'[data-ex-name]');return true}
    if('exExport' in d){
      const rows=c.items.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id-b.id)
        .map(x=>[x.date,x.name,x.project,plain(x.sen),x.paid?'Reimbursed':'Outstanding'].map(cell).join(','));
      lifeDownload('expenses.csv',CSV_HEAD+rows.join('\r\n')+'\r\n','text/csv;charset=utf-8');
      return false;
    }
    if('exAll' in d){c.all=!c.all;render(panel,c,'[data-ex-all]');return true}
    if('exCancel' in d){
      if(dirty(c)&&!d.exSure){
        el.dataset.exSure='1';el.textContent='Discard changes?';msg.textContent='You have unsaved changes. Press again to discard them.';
        return false;
      }
      const was=c.draft.id;c.open=false;c.draft=blank();
      render(panel,c,was?'[data-ex-edit="'+was+'"]':null);return true;
    }
    if('exRemove' in d){
      el.hidden=true;const box=q('[data-ex-confirm]');box.hidden=false;box.querySelector('[data-ex-remove-no]').focus();return false;
    }
    if('exRemoveNo' in d){
      el.closest('[data-ex-confirm]').hidden=true;const b=q('[data-ex-remove]');b.hidden=false;b.focus();return false;
    }
    if('exRemoveYes' in d){
      c.items=c.items.filter(x=>x.id!==c.draft.id);c.open=false;c.draft=blank();render(panel,c);return true;
    }
    if('exSave' in d){
      const name=line(q('[data-ex-name]').value,NAME),project=line(q('[data-ex-project]').value,PROJECT);
      const amountEl=q('[data-ex-amount]'),dateEl=q('[data-ex-date]'),sen=parse(amountEl.value),edit=c.items.find(x=>x.id===c.draft.id);
      const fail=(text,f)=>{msg.textContent=text;if(f===amountEl)f.setAttribute('aria-invalid','true');f.focus();return false};
      if(!name)return fail('Enter a description.',q('[data-ex-name]'));
      if(!sen)return fail('Enter an amount from 0.01 to 999,999.99, using digits and up to 2 decimals.',amountEl);
      if(!validDate(dateEl.value))return fail('Choose a valid date.',dateEl);
      if(edit)Object.assign(edit,{name,sen,date:dateEl.value,project});
      else if(c.items.length>=MAX)return fail('The limit is '+MAX+' claims. Delete one to add another.',q('[data-ex-name]'));
      else c.items.push({id:c.items.reduce((m,x)=>Math.max(m,x.id),0)+1,name,sen,date:dateEl.value,project,paid:false});
      c.open=false;c.draft=blank();
      render(panel,c,edit?'[data-ex-edit="'+edit.id+'"]':null);return true;
    }
    if(!t)return false;
    if('exEdit' in d){
      if(c.open&&c.draft.id!==t.id&&dirty(c)){msg.textContent='Save or cancel the current draft first.';q('[data-ex-name]').focus();return false}
      c.open=true;c.draft={id:t.id,name:t.name,amount:plain(t.sen),date:t.date,project:t.project};
      render(panel,c,'[data-ex-name]');return true;
    }
    t.paid='exPaid' in d;
    render(panel,c,t.paid?(c.all?'[data-ex-reopen="'+t.id+'"]':'[data-ex-all],[data-ex-new]'):'[data-ex-paid="'+t.id+'"]');
    return true;
  }
  // Once a minute: if the day changed, refresh the default date of an untouched new draft.
  function tick(panel,c){
    const r=panel.querySelector('[data-ex-root]'),now=todayIso();
    if(!r||r.dataset.exDay===now)return;
    r.dataset.exDay=now;
    const f=r.querySelector('[data-ex-date]');
    if(f&&!c.draft.id&&!c.draft.date&&document.activeElement!==f)f.value=now;
  }
  const sample='<svg class="expenses-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+
    '<path d="M44 10h72v80l-12-8-12 8-12-8-12 8-12-8-12 8z" opacity=".7"/><path d="M58 30h44M58 46h44M58 62h20" opacity=".45"/><path d="M92 62h10" stroke-width="4"/></svg>';
  return {
    title:'Expense claims',symbol:'file',help:'Log what you spent and track what is still owed back to you.',
    aliases:'expenses expense claims reimbursement receipts spending costs money rm myr reimburse claim csv',
    drawing:['M22 6h36v44l-6-4-6 4-6-4-6 4-6-4-6 4z','M30 18h20M30 27h20M30 36h10','M62 38l4 4 8-9'],
    sample,clean,body,input,press,tick
  };
})());
