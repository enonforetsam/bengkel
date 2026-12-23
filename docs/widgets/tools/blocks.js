/* Bengkel blocks: a daily time-blocking agenda. Dates are local YYYY-MM-DD and
   times local HH:MM strings. Nothing is sent anywhere and no alerts are made. */
widgetTools.set('blocks',(()=>{
  const MAX=250,NAME=60,DEFAULT='Time blocks';
  const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const line=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
  const okDate=s=>typeof s==='string'&&/^(?:19|2\d)\d\d-/.test(s)&&validLifeDate(s);
  const okTime=s=>typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
  const mins=s=>+s.slice(0,2)*60+ +s.slice(3);
  const nowTime=()=>{const t=new Date();return String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0')};
  const shift=(s,n)=>{const [y,m,d]=s.split('-').map(Number);return lifeDate(new Date(y,m-1,d+n,12))};
  function show(s){
    const [y,m,d]=s.split('-').map(Number),o=new Date(y,m-1,d,12);
    return DAYS[o.getDay()]+' '+d+' '+MONTHS[m-1]+(y===new Date().getFullYear()?'':' '+y);
  }
  function span(m){const h=Math.floor(m/60),r=m%60;return (h?h+'h':'')+(h&&r?' ':'')+(r||!h?r+'m':'')}
  const clash=(a,b)=>a.date===b.date&&a.start<b.end&&b.start<a.end;
  const blank=()=>({id:0,name:'',date:'',start:'',end:''});
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items.slice(0,MAX*2):[],seen=new Set(),items=[];
    for(const t of raw){
      if(items.length>=MAX)break;
      const name=line(t?.name,NAME);
      if(!name||!okDate(t.date)||!okTime(t.start)||!okTime(t.end)||t.end<=t.start)continue;
      const b={id:0,name,date:t.date,start:t.start,end:t.end,done:t.done===true};
      if(items.some(o=>clash(o,b)))continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0&&t.id<1e9?t.id:0;
      if(!id||seen.has(id)){id=1;while(seen.has(id))id++}
      seen.add(id);b.id=id;items.push(b);
    }
    const d=data?.draft,id=Number.isSafeInteger(d?.id)&&seen.has(d.id)?d.id:0;
    return {items,open:data?.open===true,day:okDate(data?.day)?data.day:'',
      draft:{id,name:line(d?.name,NAME),date:okDate(d?.date)?d.date:'',start:okTime(d?.start)?d.start:'',end:okTime(d?.end)?d.end:''}};
  }
  const dayOf=c=>c.day||lifeDate();
  const agenda=(c,day)=>c.items.filter(t=>t.date===day).sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:a.end<b.end?-1:a.id-b.id);
  const activeId=(c,day)=>{
    if(day!==lifeDate())return 0;
    const n=nowTime();
    return agenda(c,day).find(t=>!t.done&&t.start<=n&&n<t.end)?.id||0;
  };
  const stamp=c=>lifeDate()+'|'+dayOf(c)+'|'+activeId(c,dayOf(c));
  function row(t,now,locked){
    const name=esc(t.name),live=t.id===now;
    return '<li class="tb-item" data-tb-id="'+t.id+'"'+(t.done?' data-tb-state="done"':live?' data-tb-state="now"':'')+'>'+
      '<button type="button" class="plain tb-btn tb-check" data-tb-done="'+t.id+'" aria-pressed="'+t.done+'" aria-label="Done: '+name+'"><span aria-hidden="true">'+(t.done?'✓':'')+'</span></button>'+
      '<div class="tb-main"><strong class="tb-name">'+name+'</strong><small class="tb-meta"><time>'+t.start+'–'+t.end+'</time> · '+span(mins(t.end)-mins(t.start))+
      (live?' <b class="tb-now">Now</b>':'')+'</small></div>'+
      '<button type="button" class="plain tb-btn" data-tb-edit="'+t.id+'" aria-label="Edit '+name+'"'+(locked?' disabled':'')+'>Edit</button></li>';
  }
  function view(c){
    const day=dayOf(c),list=agenda(c,day),today=lifeDate(),now=activeId(c,day);
    const total=list.reduce((n,t)=>n+mins(t.end)-mins(t.start),0),locked=c.open||!c.items.length;
    return '<div class="tb-nav" role="group" aria-label="Choose day"><button type="button" class="plain tb-btn" data-tb-prev aria-label="Previous day">‹</button>'+
      '<button type="button" class="plain tb-btn tb-today" data-tb-today>Today</button>'+
      '<button type="button" class="plain tb-btn" data-tb-next aria-label="Next day">›</button>'+
      '<time class="tb-date" datetime="'+day+'">'+show(day)+'</time></div>'+
      '<p class="tb-sum" role="status"><b class="tb-total" data-tb-total>'+span(total)+'</b> scheduled · '+list.length+(list.length===1?' block':' blocks')+'</p>'+
      (list.length?'<ul class="tb-list" tabindex="0" aria-label="Blocks for '+show(day)+'">'+list.map(t=>row(t,now,locked)).join('')+'</ul>'
        :'<p class="tb-empty">'+(day===today?'Nothing scheduled today.':'Nothing scheduled this day.')+'</p>')+
      (c.items.length>=MAX?'<p class="tb-empty">'+MAX+' blocks · Remove one to add another.</p>':'');
  }
  function editor(c,day){
    const d=c.draft,editing=d.id>0;
    const field=(k,label,extra)=>'<label class="common-field tb-f-'+k+'"><small>'+label+'</small><input data-tb-'+k+' '+extra+'></label>';
    return '<div class="tb-edit" data-tb-editor role="group" aria-label="'+(editing?'Edit block':'New block')+'"><div class="tb-fields">'+
      field('name','Title','maxlength="'+NAME+'" autocomplete="off" placeholder="e.g. Deep work" value="'+esc(d.name)+'"')+
      field('date','Date','type="date" min="1900-01-01" max="2999-12-31" value="'+esc(d.date||day)+'"')+
      field('start','Start','type="time" value="'+esc(d.start)+'"')+field('end','End','type="time" value="'+esc(d.end)+'"')+'</div>'+
      '<p class="tb-msg" data-tb-error role="alert"></p><div class="tb-bar">'+
      '<button type="button" class="plain tb-btn tb-primary" data-tb-save>'+(editing?'Save':'Add block')+'</button>'+
      (editing||c.items.length?'<button type="button" class="plain tb-btn" data-tb-cancel>Cancel</button>':'')+
      (editing?'<button type="button" class="plain tb-btn" data-tb-remove>Remove</button>'+
        '<span class="tb-confirm" data-tb-confirm hidden>Remove for good? <button type="button" class="plain tb-btn" data-tb-remove-yes>Remove</button>'+
        '<button type="button" class="plain tb-btn" data-tb-remove-no>Keep</button></span>':'')+'</div></div>';
  }
  function body(c,solid,caption){
    const shown=c.open||!c.items.length;
    return '<div class="tb-root" data-tb-root data-tb-stamp="'+stamp(c)+'"><div class="tb-head"><b class="tb-caption">'+esc(caption||DEFAULT)+'</b>'+
      (shown||c.items.length>=MAX?'':'<button type="button" class="plain tb-btn tb-primary" data-tb-new>+ New</button>')+'</div>'+
      (shown?editor(c,dayOf(c)):'')+'<div class="tb-view" data-tb-view>'+view(c)+'</div></div>';
  }
  function render(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.tb-caption')?.textContent);
    const el=sel&&panel.querySelector(sel);
    (el&&!el.disabled?el:panel.querySelector('[data-tb-name],[data-tb-new]'))?.focus({preventScroll:true});
  }
  const KEYS={tbName:['name',NAME],tbDate:['date',10],tbStart:['start',5],tbEnd:['end',5]};
  function input({panel,content:c},el){
    const k=Object.keys(KEYS).find(x=>x in el.dataset);
    if(!k)return false;
    if(!c.draft.date)c.draft.date=panel.querySelector('[data-tb-date]')?.value||'';
    c.draft[KEYS[k][0]]=el.value.slice(0,KEYS[k][1]);
    panel.querySelector('[data-tb-error]').textContent='';
    for(const f of panel.querySelectorAll('[aria-invalid]'))f.removeAttribute('aria-invalid');
    return true;
  }
  function press({panel,content:c},el){
    const d=el.dataset,r=panel.querySelector('[data-tb-root]');
    if(!r)return false;
    const q=s=>r.querySelector(s),id=Number(d.tbDone||d.tbEdit||0),t=c.items.find(x=>x.id===id);
    const go=n=>{
      const to=shift(dayOf(c),n);
      if(!okDate(to))return false;
      c.day=to===lifeDate()?'':to;render(panel,c,n<0?'[data-tb-prev]':'[data-tb-next]');return true;
    };
    if('tbPrev' in d)return go(-1);
    if('tbNext' in d)return go(1);
    if('tbToday' in d){c.day='';render(panel,c,'[data-tb-today]');return true}
    if('tbNew' in d){
      if(c.items.length>=MAX)return false;
      c.open=true;c.draft=blank();render(panel,c,'[data-tb-name]');return true;
    }
    if('tbCancel' in d){
      const was=c.draft.id;c.open=false;c.draft=blank();
      render(panel,c,was?'[data-tb-edit="'+was+'"]':'[data-tb-new]');return true;
    }
    if('tbRemove' in d){
      el.hidden=true;const box=q('[data-tb-confirm]');box.hidden=false;box.querySelector('[data-tb-remove-no]').focus();return false;
    }
    if('tbRemoveNo' in d){
      el.closest('[data-tb-confirm]').hidden=true;const b=q('[data-tb-remove]');b.hidden=false;b.focus();return false;
    }
    if('tbRemoveYes' in d){
      c.items=c.items.filter(x=>x.id!==c.draft.id);c.open=false;c.draft=blank();
      render(panel,c,'[data-tb-new]');return true;
    }
    if('tbSave' in d){
      const name=line(q('[data-tb-name]').value,NAME),date=q('[data-tb-date]').value,start=q('[data-tb-start]').value,end=q('[data-tb-end]').value;
      const edit=c.items.find(x=>x.id===c.draft.id),err=q('[data-tb-error]');
      const fail=(text,sel)=>{err.textContent=text;const f=q(sel);f.setAttribute('aria-invalid','true');f.focus();return false};
      if(!name)return fail('Enter a title.','[data-tb-name]');
      if(!okDate(date))return fail('Choose a valid date.','[data-tb-date]');
      if(!okTime(start))return fail('Choose a start time.','[data-tb-start]');
      if(!okTime(end))return fail('Choose an end time.','[data-tb-end]');
      if(end<=start)return fail('End must be after start ('+start+').','[data-tb-end]');
      if(!edit&&c.items.length>=MAX)return fail('The list is full ('+MAX+'). Remove a block to add another.','[data-tb-name]');
      const b={id:edit?edit.id:c.items.reduce((m,x)=>Math.max(m,x.id),0)+1,name,date,start,end,done:edit?edit.done:false};
      const hit=c.items.find(o=>o!==edit&&clash(o,b));
      if(hit)return fail('Overlaps “'+hit.name+'” ('+hit.start+'–'+hit.end+'). Choose a time outside it; back-to-back is fine.','[data-tb-start]');
      if(edit)Object.assign(edit,b);else c.items.push(b);
      c.open=false;c.draft=blank();c.day=date===lifeDate()?'':date;
      render(panel,c,'[data-tb-edit="'+b.id+'"]');return true;
    }
    if(!t)return false;
    if('tbEdit' in d){
      if(c.open||!c.items.length)return false;
      c.open=true;c.draft={id:t.id,name:t.name,date:t.date,start:t.start,end:t.end};
      render(panel,c,'[data-tb-name]');return true;
    }
    t.done=!t.done;
    render(panel,c,'[data-tb-done="'+t.id+'"]');return true;
  }
  // Once a minute: refresh "Now" and the date only when they changed. Skip
  // while the editor is open or focus is inside, so typing is never disturbed.
  function tick(panel,c){
    const r=panel.querySelector('[data-tb-root]');
    if(!r||c.open||!c.items.length||panel.contains(document.activeElement)||r.dataset.tbStamp===stamp(c))return;
    r.dataset.tbStamp=stamp(c);
    r.querySelector('[data-tb-view]').innerHTML=view(c);
  }
  /* Read-only feed for Planner. It reads the saved blocks of every Time blocks
     widget on a live page straight from saved widget state, so nothing is
     copied into task data and nothing goes stale. Done blocks are included. */
  function feed(){
    if(!p)return [];
    const out=[];
    for(const [page,desk] of [['',p],...Object.entries(p.pages||{})]){
      if(!Array.isArray(desk?.panels)||p.paused?.includes(page))continue;
      for(const key of new Set(desk.panels.flat())){
        if(cardFor(key)?.key!=='blocks')continue;
        for(const t of clean(desk.settings?.[key]?.content).items){
          out.push({tb:true,id:t.id,key,page,name:t.name,date:t.date,start:t.start,end:t.end,done:t.done,
            title:t.start+' '+t.name,stage:t.done?2:0});
        }
      }
    }
    return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.start<b.start?-1:a.start>b.start?1:a.id-b.id);
  }
  const link=(item,html,cls)=>'<button type="button" class="cursor-interaction '+cls+'" data-cmn-block data-tb-go="'+esc([item.key,item.page,item.id].map(encodeURIComponent).join('/'))+'">'+html+'</button>';
  /* One shared route for Planner and Universal search. Finds the saved block by
     page, widget key and id, opens that desk through the normal (dirty-aware)
     navigation, shows the block's own day, then scrolls to and focuses its row.
     Returns false only when the saved block no longer exists. Never copies
     data, and the editor draft is left exactly as it was. */
  function reveal(page,key,id){
    page=page||'';
    if(draft){announce('Finish editing the layout first.');return true}
    const saved=()=>{
      const desk=page?p?.pages?.[page]:p;
      if(!desk||!Array.isArray(desk.panels)||p.paused?.includes(page)||!desk.panels.flat().includes(key)||cardFor(key)?.key!=='blocks')return null;
      return clean(desk.settings?.[key]?.content).items.find(t=>t.id===id)||null;
    };
    const blk=saved();
    if(!blk)return false;
    openPage(page,key);
    // Navigation may be refused (unsaved edits) or may not have happened: stop, do not force it.
    if(widgetView.key!==key||(currentPage||'')!==page)return true;
    let tries=0;
    const settle=()=>{
      if(widgetView.key!==key||(currentPage||'')!==page)return;
      const b=saved();
      if(!b)return commonCalendar.refresh();
      const box=work.querySelector('[data-widget="'+key+'"]'),c=currentSettings()[key]?.content;
      const root=box?.querySelector('[data-tb-root]');
      if(root&&c){
        const day=b.date===lifeDate()?'':b.date;
        if(c.day!==day){c.day=day;if(typeof queuePageSave==='function')queuePageSave()}
        if(root.querySelector('.tb-date')?.getAttribute('datetime')!==b.date)
          root.outerHTML=body(c,false,box.querySelector('.tb-caption')?.textContent);
        const el=box.querySelector('[data-tb-root] [data-tb-id="'+id+'"]');
        if(el&&el.isConnected){
          el.setAttribute('tabindex','-1');
          el.scrollIntoView({block:'center'});
          el.focus({preventScroll:true});
          // A later re-render may replace the row: check once more next frame.
          if(document.activeElement===el&&tries>0)return;
        }
      }
      if(++tries<6)requestAnimationFrame(settle);
    };
    requestAnimationFrame(settle);
    return true;
  }
  work.addEventListener('click',e=>{
    const b=e.target.closest('[data-tb-go]');
    if(!b)return;
    const [key,page,id]=b.dataset.tbGo.split('/').map(decodeURIComponent);
    if(!reveal(page,key,Number(id)))commonCalendar.refresh();
  });
  const pressAndRefresh=(ctx,el)=>{
    const changed=press(ctx,el);
    if(changed&&['tbDone','tbSave','tbRemoveYes'].some(k=>k in el.dataset))queueMicrotask(commonCalendar.refresh);
    return changed;
  };
  const sample='<svg class="blocks-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<path d="M16 16h38" stroke-width="4" opacity=".9"/><path d="M16 36h128M16 58h128M16 80h128" opacity=".2"/>'+
    '<rect x="44" y="40" width="70" height="14" rx="4" fill="currentColor" stroke="none" opacity=".85"/>'+
    '<rect x="44" y="62" width="44" height="14" rx="4" opacity=".55"/><rect x="92" y="62" width="40" height="14" rx="4" opacity=".35"/></svg>';
  return {
    title:'Time blocks',symbol:'clock',help:'Plan your day in time blocks and see the hours you have scheduled.',
    aliases:'time blocks blocking timeblock schedule agenda day planner calendar hours plan timetable',
    drawing:['M10 10h60M10 28h60M10 46h60','M24 12h40v12H24zM24 32h24v10H24z','M16 8v42'],
    sample,clean,body,input,press:pressAndRefresh,tick,feed,link,reveal
  };
})());
