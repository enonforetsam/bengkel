/* Bengkel follow-ups: a private list of who owes you what, and by when.
   Dates are local YYYY-MM-DD strings. Nothing is sent anywhere. */
widgetTools.set('followups',(()=>{
  const MAX=1000,PERSON=60,WHAT=120;
  const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const pad=n=>String(n).padStart(2,'0');
  const line=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
  const todayIso=()=>{const t=new Date();return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())};
  // Strict calendar check: returns a whole day number, or null.
  function dayNo(s){
    const m=typeof s==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if(!m)return null;
    const y=+m[1],mo=+m[2],d=+m[3],t=Date.UTC(y,mo-1,d),o=new Date(t);
    if(y<1900||o.getUTCFullYear()!==y||o.getUTCMonth()!==mo-1||o.getUTCDate()!==d)return null;
    return Math.round(t/864e5);
  }
  const iso=n=>new Date(n*864e5).toISOString().slice(0,10);
  function show(s){
    const d=new Date(dayNo(s)*864e5),y=d.getUTCFullYear();
    return DAYS[d.getUTCDay()]+' '+d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]+(y===new Date().getFullYear()?'':' '+y);
  }
  function rel(diff){
    if(diff<0)return -diff+(diff===-1?' day':' days')+' overdue';
    return diff===0?'Due today':diff===1?'Tomorrow':'In '+diff+' days';
  }
  const blank=()=>({id:0,person:'',what:'',date:''});
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items:[],seen=new Set(),items=[],fallback=todayIso();
    for(const t of raw){
      const person=line(t?.person,PERSON),what=line(t?.what,WHAT);
      if(items.length>=MAX)break;
      if(!person||!what)continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0?t.id:0;
      if(!id||id>Number.MAX_SAFE_INTEGER-MAX||seen.has(id)){id=1;while(seen.has(id))id++}
      seen.add(id);
      items.push({id,person,what,date:dayNo(t.date)===null?fallback:t.date,done:t.done===true});
    }
    const d=data?.draft,id=Number.isSafeInteger(d?.id)&&seen.has(d.id)?d.id:0;
    return {items,open:data?.open===true,showDone:data?.showDone===true,
      draft:{id,person:line(d?.person,PERSON),what:line(d?.what,WHAT),date:dayNo(d?.date)===null?'':d.date}};
  }
  const open=c=>c.items.filter(t=>!t.done).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id-b.id);
  const closed=c=>c.items.filter(t=>t.done).sort((a,b)=>b.id-a.id);
  function summary(c,now){
    const list=open(c),due=list.filter(t=>dayNo(t.date)<=now).length;
    return list.length?due+' due · '+list.length+' waiting':'Nothing waiting';
  }
  function row(t,now){
    const name=esc(t.what+' from '+t.person),diff=dayNo(t.date)-now;
    const edit='<button type="button" class="plain fu-btn" data-fu-edit="'+t.id+'" aria-label="Edit '+name+'">Edit</button>';
    if(t.done){
      return '<li class="fu-item" data-fu-id="'+t.id+'" data-fu-state="closed"><div class="fu-main"><strong class="fu-who">'+esc(t.person)+'</strong><span class="fu-what">'+esc(t.what)+'</span>'+
        '<small class="fu-when">'+show(t.date)+'</small></div><div class="fu-acts">'+
        '<button type="button" class="plain fu-btn" data-fu-reopen="'+t.id+'" aria-label="Reopen '+name+'">Reopen</button>'+edit+'</div></li>';
    }
    return '<li class="fu-item" data-fu-id="'+t.id+'" data-fu-state="'+(diff<0?'overdue':diff===0?'today':'upcoming')+'"><div class="fu-main">'+
      '<span class="fu-initial" aria-hidden="true">'+esc([...t.person][0].toUpperCase())+'</span><strong class="fu-who">'+esc(t.person)+'</strong><span class="fu-what">'+esc(t.what)+'</span>'+
      '<small class="fu-when"><b class="fu-due">'+rel(diff)+'</b> · <time datetime="'+t.date+'">'+show(t.date)+'</time></small></div><div class="fu-acts">'+
      '<button type="button" class="plain fu-btn fu-go" data-fu-done="'+t.id+'" aria-label="Mark done: '+name+'">Done</button>'+
      (diff<1?'<button type="button" class="plain fu-btn" data-fu-later="'+t.id+'" aria-label="Move to tomorrow: '+name+'">Tomorrow</button>':'')+edit+'</div></li>';
  }
  function lists(c,now){
    const list=open(c),done=closed(c);
    return (list.length?'<ul class="fu-list" tabindex="0" aria-label="Open follow-ups">'+list.map(t=>row(t,now)).join('')+'</ul>'
      :'<p class="fu-empty">'+(c.items.length?'All caught up.':'Adding a follow-up won’t send a message.')+'</p>')+
      (done.length?'<button type="button" class="plain fu-btn fu-toggle" data-fu-closed aria-expanded="'+c.showDone+'">Completed ('+done.length+')</button>'+
        (c.showDone?'<ul class="fu-list fu-closed" tabindex="0" aria-label="Completed follow-ups">'+done.map(t=>row(t,now)).join('')+'</ul>':''):'');
  }
  const ready=d=>!!(d.person.trim()&&d.what.trim());
  function editor(c,now){
    const d=c.draft,editing=d.id>0;
    const field=(k,label,extra)=>'<label class="common-field fu-'+k+'"><small>'+label+'</small><input data-fu-'+k+' '+extra+'></label>';
    return '<div class="fu-edit" data-fu-editor role="group" aria-label="'+(editing?'Edit follow-up':'New follow-up')+'"><div class="fu-fields">'+
      field('person','Who','maxlength="'+PERSON+'" autocomplete="off" placeholder="Person or client" value="'+esc(d.person)+'"')+
      field('what','Waiting for','maxlength="'+WHAT+'" autocomplete="off" placeholder="e.g. Revised quote" value="'+esc(d.what)+'"')+
      field('date','Follow up on','type="date" value="'+(d.date||iso(now))+'"')+'</div>'+
      '<p class="fu-msg" data-fu-msg role="alert"></p><div class="fu-bar">'+
      '<button type="button" class="plain fu-btn fu-primary" data-fu-save'+(ready(d)?'':' disabled')+'>'+(editing?'Save':'Add')+'</button>'+
      (editing||c.items.length?'<button type="button" class="plain fu-btn" data-fu-cancel>Cancel</button>':'')+
      (editing?'<button type="button" class="plain fu-btn fu-danger" data-fu-remove>Remove</button>'+
        '<span class="fu-confirm" data-fu-confirm hidden>Remove for good? <button type="button" class="plain fu-btn fu-danger" data-fu-remove-yes>Remove</button>'+
        '<button type="button" class="plain fu-btn" data-fu-remove-no>Keep</button></span>':'')+'</div></div>';
  }
  function body(c,solid,caption){
    const now=dayNo(todayIso());
    return '<div class="fu-root" data-fu-root data-fu-day="'+iso(now)+'"><div class="fu-head"><div><b class="fu-caption">'+esc(caption||'Follow-ups')+'</b><p class="fu-sum" data-fu-sum role="status">'+summary(c,now)+'</p></div>'+
      (c.open||!c.items.length?'':'<button type="button" class="plain fu-btn fu-primary" data-fu-new>+ New</button>')+'</div>'+
      (c.open||!c.items.length?editor(c,now):'')+'<div data-fu-view'+(c.open?' hidden':'')+'>'+lists(c,now)+'</div></div>';
  }
  function renderPanel(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.fu-caption')?.textContent);
    (sel&&panel.querySelector(sel)||panel.querySelector('[data-fu-new],[data-fu-person]'))?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    const k=['person','what','date'].find(x=>el.matches('[data-fu-'+x+']'));
    if(!k)return false;
    if(k!=='date'&&!c.draft.date)c.draft.date=panel.querySelector('[data-fu-date]').value;
    c.draft[k]=el.value.slice(0,k==='person'?PERSON:k==='what'?WHAT:10);
    const save=panel.querySelector('[data-fu-save]'),msg=panel.querySelector('[data-fu-msg]');
    if(save)save.disabled=!ready(c.draft);
    if(msg)msg.textContent='';
    return true;
  }
  function change({panel,content:c},el){
    const d=el.dataset,r=panel.querySelector('[data-fu-root]');
    if(!r)return false;
    const id=Number(d.fuDone||d.fuLater||d.fuEdit||d.fuReopen||0),t=c.items.find(x=>x.id===id);
    if('fuNew' in d){
      if(c.draft.id)c.draft=blank();
      c.open=true;renderPanel(panel,c,'[data-fu-person]');return true;
    }
    if('fuCancel' in d){
      const was=c.draft.id;c.open=false;c.draft=blank();
      renderPanel(panel,c,was?'[data-fu-edit="'+was+'"]':null);return true;
    }
    if('fuClosed' in d){c.showDone=!c.showDone;renderPanel(panel,c,'[data-fu-closed]');return true}
    if('fuRemove' in d){
      el.hidden=true;
      const box=r.querySelector('[data-fu-confirm]');box.hidden=false;box.querySelector('[data-fu-remove-no]').focus();
      return false;
    }
    if('fuRemoveNo' in d){
      el.closest('[data-fu-confirm]').hidden=true;
      const b=r.querySelector('[data-fu-remove]');b.hidden=false;b.focus();return false;
    }
    if('fuRemoveYes' in d){
      c.items=c.items.filter(x=>x.id!==c.draft.id);c.open=false;c.draft=blank();
      renderPanel(panel,c);return true;
    }
    if('fuSave' in d){
      const person=line(r.querySelector('[data-fu-person]').value,PERSON),what=line(r.querySelector('[data-fu-what]').value,WHAT);
      const dateEl=r.querySelector('[data-fu-date]'),msg=r.querySelector('[data-fu-msg]'),edit=c.items.find(x=>x.id===c.draft.id);
      const fail=(text,f)=>{msg.textContent=text;f.focus();return false};
      if(!person)return fail('Enter who this is for.',r.querySelector('[data-fu-person]'));
      if(!what)return fail('Enter what is outstanding.',r.querySelector('[data-fu-what]'));
      if(dayNo(dateEl.value)===null)return fail('Choose a valid date.',dateEl);
      if(edit){edit.person=person;edit.what=what;edit.date=dateEl.value}
      else if(c.items.length>=MAX)return fail('The list is full ('+MAX+'). Remove one to add another.',r.querySelector('[data-fu-person]'));
      else c.items.push({id:c.items.reduce((m,x)=>Math.max(m,x.id),0)+1,person,what,date:dateEl.value,done:false});
      c.open=false;c.draft=blank();
      renderPanel(panel,c,edit?'[data-fu-edit="'+edit.id+'"]':null);return true;
    }
    if(!t)return false;
    if('fuEdit' in d){
      c.open=true;c.draft={id:t.id,person:t.person,what:t.what,date:t.date};
      renderPanel(panel,c,'[data-fu-what]');return true;
    }
    if('fuLater' in d)t.date=iso(dayNo(todayIso())+1);
    else t.done='fuDone' in d;
    renderPanel(panel,c,'fuLater' in d?'[data-fu-edit="'+t.id+'"]':'fuReopen' in d?'[data-fu-closed]':null);
    return true;
  }
  // Once a minute: recompute due text only when the day changed, and never
  // touch the editor, so typing is not disturbed.
  function tick(panel,c){
    const r=panel.querySelector('[data-fu-root]'),now=dayNo(todayIso());
    if(!r||r.dataset.fuDay===iso(now))return;
    r.dataset.fuDay=iso(now);
    r.querySelector('[data-fu-sum]').textContent=summary(c,now);
    r.querySelector('[data-fu-view]').innerHTML=lists(c,now);
  }
  /* Read-only feed for Up next, Planner and All work. It reads the open items
     of every follow-up widget placed on a live page (repeated copies included)
     straight from saved widget state, so nothing is copied or goes stale. */
  function feed(query=''){
    if(!p)return [];
    const now=dayNo(todayIso()),words=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean),out=[];
    for(const [page,desk] of [['',p],...Object.entries(p.pages||{})]){
      if(!Array.isArray(desk?.panels)||p.paused?.includes(page))continue;
      for(const key of new Set(desk.panels.flat())){
        if(cardFor(key)?.key!=='followups')continue;
        for(const t of clean(desk.settings?.[key]?.content).items){
          if(t.done)continue;
          const when=show(t.date),diff=dayNo(t.date)-now;
          if(words.length){
            const text=(t.person+' '+t.what+' '+t.date+' '+when+' follow-up').toLowerCase();
            if(!words.every(w=>text.includes(w)))continue;
          }
          out.push({fu:true,id:t.id,key,page,person:t.person,what:t.what,date:t.date,when,late:diff<0,
            title:t.person+' · '+t.what,stage:0});
        }
      }
    }
    return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.person.localeCompare(b.person)||a.id-b.id);
  }
  /* Follow-ups widgets placed on a page desk, with their column and counts of
     open and completed items. Used to keep them when their page is deleted. */
  function held(desk){
    const out=[];
    if(!Array.isArray(desk?.panels))return out;
    desk.panels.forEach((col,at)=>{
      if(!Array.isArray(col))return;
      for(const key of col){
        if(cardFor(key)?.key!=='followups')continue;
        const items=clean(desk.settings?.[key]?.content).items;
        out.push({key,col:at,open:items.filter(t=>!t.done).length,done:items.filter(t=>t.done).length});
      }
    });
    return out;
  }
  // Merge two lists already ordered by date without sorting everything again.
  function merge(list,items){
    if(!items.length)return list;
    const out=[];
    let i=0,j=0;
    while(i<list.length||j<items.length){
      const a=list[i],b=items[j];
      if(!b||(a&&(a.date||'')<=b.date))out.push(list[i++]);else out.push(items[j++]);
    }
    return out;
  }
  const link=(item,html,cls)=>'<button type="button" class="cursor-interaction '+cls+'" data-fu-go="'+esc(item.key+'@'+item.page)+'">'+html+'</button>';
  const label=item=>(item.late?'Overdue · ':'')+item.when;
  // All work: a separately labelled section beside the records.
  function section(items,query,shown=50){
    if(!items.length)return '';
    return '<section class="fu-work" data-fu-work data-fu-query="'+esc(query)+'" aria-label="Follow-ups"><div class="cc-line"><h3>Follow-ups</h3><span>'+items.length+'</span></div>'+
      items.slice(0,shown).map(t=>link(t,'<span class="fu-work-main"><b>'+esc(t.person)+'</b><span>'+esc(t.what)+'</span></span><small'+(t.late?' class="fu-late"':'')+'>'+esc(label(t))+'</small>','fu-work-row')).join('')+
      (items.length>shown?'<button type="button" class="plain fu-btn" data-fu-more="'+shown+'">Show more ('+(items.length-shown)+')</button>':'')+'</section>';
  }
  // Other views on the page show the same state, so redraw them after a change.
  function sync(){
    if(draft||!work.querySelector('[data-widget="next"],[data-cmn-calendar],[data-fu-slot]'))return;
    const at=document.activeElement,key=at?.closest('[data-widget]')?.dataset.widget;
    const attr=at&&[...at.attributes].find(a=>a.name.startsWith('data-fu-'));
    render();
    const box=key&&work.querySelector('[data-widget="'+CSS.escape(key)+'"]');
    (attr&&box?.querySelector('['+attr.name+(attr.value?'="'+CSS.escape(attr.value)+'"':'')+']')||box?.querySelector('[data-fu-new],[data-fu-edit],button'))?.focus({preventScroll:true});
  }
  work.addEventListener('click',e=>{
    const more=e.target.closest('[data-fu-more]');
    if(more){
      const box=more.closest('[data-fu-work]'),query=box.dataset.fuQuery,shown=Number(more.dataset.fuMore);
      box.outerHTML=section(feed(query),query,shown+50);
      work.querySelectorAll('[data-fu-work] .fu-work-row')[shown]?.focus({preventScroll:true});
      return;
    }
    const b=e.target.closest('[data-fu-go]');
    if(!b)return;
    if(draft)return announce('Finish editing the layout first.');
    const [key,page]=b.dataset.fuGo.split('@');
    if(!(page?p.pages[page]:p)?.panels?.flat().includes(key))return render();
    openPage(page,key);
  });
  function press(ctx,el){
    const changed=change(ctx,el);
    if(changed&&['fuDone','fuLater','fuReopen','fuSave','fuRemoveYes'].some(k=>k in el.dataset))queueMicrotask(sync);
    return changed;
  }
  const rows=[[40],[60],[80]];
  const sample='<svg class="followups-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<path d="M16 16h38" stroke-width="4" opacity=".9"/><rect x="108" y="9" width="36" height="14" rx="7" fill="currentColor" stroke="none" opacity=".85"/>'+
    rows.map(([y])=>'<path d="M16 '+y+'h50M16 '+(y+8)+'h76" opacity=".45"/><path d="M118 '+(y+4)+'h26" opacity=".7"/>').join('')+'</svg>';
  return {
    title:'Follow-ups',symbol:'tick',help:'Track who owes you a reply and when to follow up.',
    aliases:'follow up followup follow-ups waiting reply chase client person overdue reminder nudge outstanding tracker',
    drawing:['M12 12h56M12 28h56M12 44h36','M10 10h3M10 26h3M10 42h3','M54 42l6 6 12-14'],
    sample,clean,body,input,press,tick,feed,held,merge,link,label,section
  };
})());
