/* Bengkel quick links: a private, searchable list of web links. Only http(s)
   addresses without credentials are kept. Nothing is fetched; links open on click. */
widgetTools.set('links',(()=>{
  const MAX=100,LABEL=60,GROUP=30,URLMAX=2048;
  const LIM={name:LABEL,url:URLMAX,group:GROUP};
  const line=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\s]+/g,' ').trim().slice(0,n):'';
  // Returns the normalised address, or '' unless it is plain http(s) with no spaces,
  // control characters or embedded username/password.
  function web(raw){
    let s=typeof raw==='string'?raw.trim():'';
    if(!s||s.length>URLMAX||/[\u0000- \u007f-\u009f\u2028\u2029]/.test(s))return '';
    if(!/^[a-z][a-z0-9+.-]*:/i.test(s))s='https://'+s.replace(/^\/+/,'');
    try{
      const u=new URL(s);
      return (u.protocol==='http:'||u.protocol==='https:')&&u.hostname&&!u.username&&!u.password&&u.href.length<=URLMAX?u.href:'';
    }catch{return ''}
  }
  const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return ''}};
  const blank=()=>({id:0,name:'',url:'',group:'',later:false});
  const mode=c=>c.f==='later'?'later':'all';
  const unread=c=>c.items.filter(t=>t.later).length;
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items.slice(0,MAX*2):[],seen=new Set(),items=[];
    for(const t of raw){
      const url=web(t?.url);
      if(!url||items.length>=MAX)continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0?t.id:0;
      if(!id||seen.has(id)){id=1;while(seen.has(id))id++}
      seen.add(id);
      items.push({id,label:line(t.label,LABEL)||host(url),url,group:line(t.group,GROUP),pin:t.pin===true,later:t.later===true});
    }
    const d=data?.draft,id=Number.isSafeInteger(d?.id)&&seen.has(d.id)?d.id:0;
    return {items,open:data?.open===true,q:line(data?.q,LABEL),del:0,f:data?.f==='later'?'later':'all',
      draft:{id,name:line(d?.name,LABEL),url:typeof d?.url==='string'?d.url.replace(/[\u0000-\u001f\u007f-\u009f]/g,'').slice(0,URLMAX):'',group:line(d?.group,GROUP),later:d?.later===true}};
  }
  const fix=c=>{if(!Array.isArray(c.items)||!c.draft)Object.assign(c,clean(c))};
  function shown(c){
    const q=c.q.toLowerCase(),later=mode(c)==='later';
    return c.items.filter(t=>(!later||t.later)&&(!q||(t.label+' '+t.group+' '+host(t.url)).toLowerCase().includes(q)))
      .sort((a,b)=>b.pin-a.pin||a.label.localeCompare(b.label)||a.id-b.id);
  }
  function summary(c,n){
    const all=c.items.length,pins=c.items.filter(t=>t.pin).length;
    if(!all)return 'No links yet';
    if(all>=MAX)return all+' links · Full. Delete one to add another.';
    return (c.q||mode(c)==='later'?n+' of ':'')+all+' links'+(pins?' · '+pins+' pinned':'');
  }
  function filters(c){
    const m=mode(c),n=unread(c);
    const b=(k,text,label)=>'<button type="button" class="plain ql-btn ql-seg" data-ql-filter="'+k+'" aria-pressed="'+(m===k)+'" aria-label="'+label+'">'+text+'</button>';
    return b('all','All','Show all links')+b('later','Read later'+(n?' <span class="ql-count">'+n+'</span>':''),'Show Read later, '+n+' unread');
  }
  const btn=(attr,text,label,cls)=>'<button type="button" class="plain ql-btn'+(cls?' '+cls:'')+'" data-ql-'+attr+' aria-label="'+label+'">'+text+'</button>';
  function row(t,c){
    const id=t.id,name=esc(t.label),h=esc(host(t.url)),off=c.open?' disabled':'';
    const acts=c.del===id
      ?'<span class="ql-ask">Delete this link?</span>'+btn('confirm="'+id+'"','Delete','Confirm delete '+name,'ql-danger')+btn('keep="'+id+'"','Keep','Keep '+name)
      :btn('read="'+id+'"'+off,t.later?'Mark read':'Read later',(t.later?'Mark as read: ':'Add to Read later: ')+name)+
       btn('pin="'+id+'"'+' aria-pressed="'+t.pin+'"'+off,t.pin?'Pinned':'Pin',(t.pin?'Unpin ':'Pin ')+name,t.pin?'ql-on':'')+
       btn('edit="'+id+'"'+off,'Edit','Edit '+name)+btn('delete="'+id+'"'+off,'Delete','Delete '+name);
    return '<li class="ql-item" data-ql-id="'+id+'"><a class="ql-open" data-ql-open href="'+esc(t.url)+'" target="_blank" rel="noopener noreferrer" title="'+esc(t.url)+'" aria-label="'+name+', '+h+', opens in a new tab">'+
      '<strong class="ql-name">'+name+'</strong><small class="ql-meta"><span>'+h+'</span>'+(t.group?'<span class="ql-grp">'+esc(t.group)+'</span>':'')+(t.later?'<span class="ql-tag">To read</span>':'')+'</small></a>'+
      '<div class="ql-acts">'+acts+'</div></li>';
  }
  function list(c,v){
    if(!c.items.length)return '<p class="ql-empty">Keep the links you open every day in one place. Choose + Add link to save your first.</p>';
    if(v.length)return '<ul class="ql-list" aria-label="Links">'+v.map(t=>row(t,c)).join('')+'</ul>';
    if(c.q)return '<p class="ql-empty">No '+(mode(c)==='later'?'Read later ':'')+'links match “'+esc(c.q)+'”.</p>';
    return '<p class="ql-empty">'+(unread(c)?'':'Nothing saved for later. Choose Read later on a link to queue it.')+'</p>';
  }
  function editor(c){
    const d=c.draft,field=(k,label,extra)=>'<label class="common-field"><small>'+label+'</small><input data-ql-'+k+' maxlength="'+LIM[k]+'" autocomplete="off" '+extra+' value="'+esc(d[k])+'"></label>';
    return '<div class="ql-edit" data-ql-editor role="group" aria-label="'+(d.id?'Edit link':'New link')+'"><div class="ql-fields">'+
      field('name','Label','placeholder="e.g. Design board"')+
      field('url','Web address','type="url" inputmode="url" placeholder="https://example.com/page"')+
      field('group','Group or project (optional)','placeholder="e.g. Acme"')+'</div>'+
      '<label class="ql-check"><input type="checkbox" data-ql-later'+(d.later?' checked':'')+'><span>Read later</span></label>'+
      '<p class="ql-msg" data-ql-msg role="alert"></p><div class="ql-bar">'+
      '<button type="button" class="plain ql-btn ql-primary" data-ql-save'+(d.url.trim()?'':' disabled')+'>'+(d.id?'Save':'Add')+'</button>'+
      '<button type="button" class="plain ql-btn" data-ql-cancel>Cancel</button></div></div>';
  }
  function body(c,solid,caption){
    const v=shown(c);
    return '<div class="ql-root" data-ql-root><div class="ql-head"><div><b class="ql-caption">'+esc(caption||'Quick links')+'</b>'+
      '<p class="ql-sum" data-ql-sum role="status">'+summary(c,v.length)+'</p></div>'+
      (c.open?'':'<button type="button" class="plain ql-btn ql-primary" data-ql-new'+(c.items.length>=MAX?' disabled':'')+'>+ Add link</button>')+'</div>'+
      (c.open?editor(c):'')+
      (c.items.length?'<div class="ql-seggroup" data-ql-filters role="group" aria-label="Filter links">'+filters(c)+'</div>':'')+
      (c.items.length?'<label class="common-field ql-search"><small class="ql-sr">Search links</small><input type="search" data-ql-search maxlength="'+LABEL+'" autocomplete="off" placeholder="Search label, group or site" value="'+esc(c.q)+'"></label>':'')+
      '<div data-ql-view>'+list(c,v)+'</div></div>';
  }
  function render(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.ql-caption')?.textContent);
    (sel&&panel.querySelector(sel)||panel.querySelector('[data-ql-new],[data-ql-name]'))?.focus({preventScroll:true});
  }
  function paint(panel,c,sel){
    const view=panel.querySelector('[data-ql-view]'),v=shown(c);
    if(!view)return;
    view.innerHTML=list(c,v);
    panel.querySelector('[data-ql-sum]').textContent=summary(c,v.length);
    const f=panel.querySelector('[data-ql-filters]');
    if(f)f.innerHTML=filters(c);
    if(sel)(panel.querySelector(sel)||panel.querySelector('[data-ql-filter][aria-pressed="true"]'))?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    fix(c);
    if(el.matches('[data-ql-later]')){c.draft.later=el.checked;return true}
    const k=['name','url','group'].find(x=>el.matches('[data-ql-'+x+']'));
    if(k){
      c.draft[k]=el.value.slice(0,LIM[k]);
      const save=panel.querySelector('[data-ql-save]'),msg=panel.querySelector('[data-ql-msg]');
      if(save)save.disabled=!c.draft.url.trim();
      if(msg)msg.textContent='';
      return true;
    }
    if(!el.matches('[data-ql-search]'))return false;
    c.q=el.value.slice(0,LABEL);paint(panel,c);
    return true;
  }
  function press({panel,content:c},el){
    fix(c);
    const d=el.dataset,r=panel.querySelector('[data-ql-root]');
    if(!r)return false;
    const id=Number(d.qlPin||d.qlRead||d.qlEdit||d.qlDelete||d.qlConfirm||d.qlKeep||0),t=c.items.find(x=>x.id===id);
    if('qlNew' in d){
      if(c.items.length>=MAX)return false;
      c.open=true;c.del=0;c.draft=blank();render(panel,c,'[data-ql-name]');return true;
    }
    if(d.qlFilter==='all'||d.qlFilter==='later'){
      c.f=d.qlFilter;c.del=0;paint(panel,c,'[data-ql-filter="'+d.qlFilter+'"]');return true;
    }
    if('qlCancel' in d){
      const was=c.draft.id;c.open=false;c.draft=blank();
      render(panel,c,was?'[data-ql-edit="'+was+'"]':null);return true;
    }
    if('qlSave' in d){
      const val=k=>r.querySelector('[data-ql-'+k+']').value,url=web(val('url')),msg=r.querySelector('[data-ql-msg]');
      const edit=c.items.find(x=>x.id===c.draft.id);
      const fail=(text,k)=>{msg.textContent=text;r.querySelector('[data-ql-'+k+']').focus();return false};
      if(!url)return fail('Enter a web address starting with http:// or https://, with no spaces or username.','url');
      if(!edit&&c.items.length>=MAX)return fail('The list is full ('+MAX+'). Delete a link to add another.','url');
      const label=line(val('name'),LABEL)||host(url),group=line(val('group'),GROUP);
      const later=!!r.querySelector('[data-ql-later]')?.checked;
      if(edit)Object.assign(edit,{label,url,group,later});
      else{c.items.push({id:c.items.reduce((m,x)=>Math.max(m,x.id),0)+1,label,url,group,pin:false,later});c.q=''}
      if(!later)c.f='all';
      c.open=false;c.draft=blank();
      render(panel,c,edit?'[data-ql-edit="'+edit.id+'"]':null);return true;
    }
    if(!t)return false;
    if('qlEdit' in d){
      c.open=true;c.del=0;c.draft={id,name:t.label,url:t.url,group:t.group,later:t.later===true};
      render(panel,c,'[data-ql-name]');return true;
    }
    if('qlRead' in d){
      t.later=!t.later;c.del=0;
      paint(panel,c,'[data-ql-read="'+id+'"]');
      if(typeof announce==='function')announce(t.later?'Added to Read later':'Marked as read');
      return true;
    }
    if('qlPin' in d){t.pin=!t.pin;paint(panel,c,'[data-ql-pin="'+id+'"]');return true}
    if('qlDelete' in d){c.del=id;paint(panel,c,'[data-ql-keep="'+id+'"]');return false}
    if('qlKeep' in d){c.del=0;paint(panel,c,'[data-ql-delete="'+id+'"]');return false}
    if('qlConfirm' in d){
      c.items=c.items.filter(x=>x!==t);c.del=0;
      render(panel,c,'[data-ql-search],[data-ql-new]');return true;
    }
    return false;
  }
  const rows=[[24,60,34],[48,48,44],[72,56,30]];
  const sample='<svg class="links-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<rect x="16" y="8" width="128" height="12" rx="6" opacity=".35"/>'+
    rows.map(([y,a,b],i)=>'<circle cx="22" cy="'+(y+10)+'" r="4" fill="currentColor" stroke="none" opacity="'+(i?'.4':'.85')+'"/><path d="M34 '+(y+7)+'h'+a+'" stroke-width="3" opacity=".9"/><path d="M34 '+(y+15)+'h'+b+'" opacity=".4"/><path d="M16 '+(y+23)+'h128" stroke-width="1" opacity=".25"/>').join('')+'</svg>';
  return {
    title:'Quick links',symbol:'file',help:'Save frequently used work links and open them in one click.',
    aliases:'links link bookmarks bookmark urls url websites sites quick links favourites favorites shortcuts project resources pinned',
    drawing:['M10 10h60v14H10zM10 32h60v14H10z','M16 17h22M16 39h30','M56 17h8M56 39h8'],
    sample,clean,body,input,press
  };
})());
