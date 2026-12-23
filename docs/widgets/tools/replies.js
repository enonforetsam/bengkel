/* Bengkel saved replies: reusable plain-text snippets, newest first. Nothing is
   ever sent. The clipboard is only touched when the person presses Copy. */
widgetTools.set('replies',(()=>{
  const MAX=80,TITLE=80,TEXT=2000,FIND=60;
  const line=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
  // Multi-line text: keep newlines and spacing, drop control characters.
  const block=v=>typeof v==='string'?v.replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').slice(0,TEXT):'';
  const blank=()=>({open:false,id:0,title:'',text:''});
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items:[],seen=new Set(),items=[];
    for(const t of raw){
      if(items.length>=MAX)break;
      const text=block(t?.text);
      if(!text.trim())continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0?t.id:0;
      if(!id||seen.has(id)){id=1;while(seen.has(id))id++}
      seen.add(id);
      items.push({id,title:line(t.title,TITLE)||line(text,TITLE),text});
    }
    const d=data?.draft,open=d?.open===true;
    return {items,q:'',
      ex:[...new Set(Array.isArray(data?.ex)?data.ex:[])].filter(x=>seen.has(x)),
      draft:open?{open,id:Number.isSafeInteger(d.id)&&seen.has(d.id)?d.id:0,
        title:typeof d.title==='string'?d.title.slice(0,TITLE):'',text:block(d.text)}:blank()};
  }
  const shown=c=>{
    const q=c.q.trim().toLowerCase();
    return q?c.items.filter(t=>(t.title+'\n'+t.text).toLowerCase().includes(q)):c.items;
  };
  const sum=c=>!c.items.length?'No saved replies':
    (c.q.trim()?shown(c).length+' of '+c.items.length+' match':c.items.length+' of '+MAX+' saved')+
    (c.items.length>=MAX?' · Full. Delete one to add another.':'');
  const btn=(attr,label,extra)=>'<button type="button" class="plain rp-btn'+(extra||'')+'" '+attr+'>'+label+'</button>';
  function row(t,c){
    const open=c.ex.includes(t.id),n=esc(t.title),lines=t.text.split('\n').length;
    return '<li class="rp-item" data-rp-id="'+t.id+'">'+
      '<button type="button" class="plain rp-toggle" data-rp-toggle="'+t.id+'" aria-expanded="'+open+'">'+
        '<span class="rp-chev" aria-hidden="true">›</span><span class="rp-main"><strong class="rp-title">'+n+'</strong>'+
        (open?'':'<span class="rp-peek">'+esc(t.text.replace(/\s+/g,' ').trim().slice(0,160))+'</span>')+
        '<small class="rp-meta">'+t.text.length.toLocaleString()+' characters · '+lines+(lines===1?' line':' lines')+'</small></span></button>'+
      (open?'<div class="rp-full" data-rp-full>'+esc(t.text)+'</div>':'')+
      '<div class="rp-acts">'+
        btn('data-rp-copy="'+t.id+'" aria-label="Copy '+n+'"','Copy',' rp-go')+
        btn('data-rp-edit="'+t.id+'" aria-label="Edit '+n+'"','Edit')+
        btn('data-rp-delete="'+t.id+'" aria-label="Delete '+n+'"','Delete')+
        '<span class="rp-confirm" data-rp-confirm-box hidden>Delete this reply? '+
          btn('data-rp-confirm="'+t.id+'" aria-label="Confirm delete '+n+'"','Delete',' rp-danger')+
          btn('data-rp-keep="'+t.id+'"','Keep')+'</span></div></li>';
  }
  function view(c){
    if(!c.items.length)return c.draft.open?'':'<div class="rp-blank"><p class="rp-empty">Keep the replies you send again and again, then copy one in a click. Nothing is sent from here.</p>'+
      btn('data-rp-new','Add your first reply',' rp-primary')+'</div>';
    const list=shown(c);
    return list.length?'<ul class="rp-list" tabindex="0" aria-label="Saved replies">'+list.map(t=>row(t,c)).join('')+'</ul>'
      :'<p class="rp-empty">No reply matches “'+esc(c.q.trim())+'”.</p>';
  }
  const ready=d=>!!d.text.trim();
  function editor(c){
    const d=c.draft,editing=d.id>0;
    return '<div class="rp-edit" role="group" aria-label="'+(editing?'Edit reply':'New reply')+'">'+
      '<label class="common-field"><small>Title</small><input data-rp-title maxlength="'+TITLE+'" autocomplete="off" placeholder="e.g. Meeting follow-up" value="'+esc(d.title)+'"></label>'+
      '<label class="common-field"><small>Reply text</small><textarea data-rp-text rows="6" maxlength="'+TEXT+'" placeholder="Write the reply. Line breaks are kept.">\n'+esc(d.text)+'</textarea></label>'+
      '<p class="rp-msg" data-rp-msg role="alert"></p><div class="rp-bar">'+
      btn('data-rp-save'+(ready(d)?'':' disabled'),editing?'Save':'Add',' rp-primary')+btn('data-rp-cancel','Cancel')+
      '<small class="rp-count" data-rp-count>'+d.text.length.toLocaleString()+' / '+TEXT.toLocaleString()+'</small></div></div>';
  }
  function body(c,solid,caption){
    return '<div class="rp-root" data-rp-root><div class="rp-top"><div><b class="rp-caption">'+esc(caption||'Saved replies')+'</b>'+
      '<p class="rp-sum" data-rp-sum>'+sum(c)+'</p></div>'+
      (c.draft.open||!c.items.length?'':btn('data-rp-new'+(c.items.length>=MAX?' disabled':''),'+ New',' rp-primary'))+'</div>'+
      '<p class="rp-status" data-rp-status role="status"></p>'+(c.draft.open?editor(c):'')+
      (c.items.length?'<label class="common-field rp-find"><small>Search</small><input type="search" data-rp-search maxlength="'+FIND+'" autocomplete="off" placeholder="Title or text" value="'+esc(c.q)+'"></label>':'')+
      '<div data-rp-view>'+view(c)+'</div></div>';
  }
  function render(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.rp-caption')?.textContent);
    (sel&&panel.querySelector(sel)||panel.querySelector('[data-rp-new],[data-rp-title]'))?.focus({preventScroll:true});
  }
  function paint(panel,c){
    panel.querySelector('[data-rp-view]').innerHTML=view(c);
    panel.querySelector('[data-rp-sum]').textContent=sum(c);
  }
  function input({panel,content:c},el){
    if(el.matches('[data-rp-search]')){c.q=el.value.slice(0,FIND);paint(panel,c);return false}
    const k=el.matches('[data-rp-title]')?'title':el.matches('[data-rp-text]')?'text':'';
    if(!k||!c.draft.open)return false;
    c.draft[k]=el.value.slice(0,k==='title'?TITLE:TEXT);
    panel.querySelector('[data-rp-save]').disabled=!ready(c.draft);
    panel.querySelector('[data-rp-msg]').textContent='';
    panel.querySelector('[data-rp-count]').textContent=c.draft.text.length.toLocaleString()+' / '+TEXT.toLocaleString();
    return true;
  }
  function press({panel,content:c},el){
    const d=el.dataset,r=panel.querySelector('[data-rp-root]');
    if(!r)return false;
    const say=s=>{const o=r.querySelector('[data-rp-status]');if(o)o.textContent=s};
    const id=Number(d.rpToggle||d.rpCopy||d.rpEdit||d.rpDelete||d.rpConfirm||d.rpKeep||0),t=c.items.find(x=>x.id===id);
    const li=el.closest('.rp-item');
    if('rpNew' in d){
      if(c.items.length>=MAX)return false;
      c.draft={open:true,id:0,title:'',text:''};render(panel,c,'[data-rp-title]');return true;
    }
    if('rpCancel' in d){
      const was=c.draft.id;c.draft=blank();
      render(panel,c,was?'[data-rp-edit="'+was+'"]':'[data-rp-new]');return true;
    }
    if('rpSave' in d){
      const f=r.querySelector('[data-rp-text]'),text=block(f.value);
      const title=line(r.querySelector('[data-rp-title]').value,TITLE)||line(text,TITLE);
      const old=c.items.find(x=>x.id===c.draft.id),fail=m=>{r.querySelector('[data-rp-msg]').textContent=m;f.focus();return false};
      if(!text.trim())return fail('Enter the reply text.');
      let sel;
      if(old){old.title=title;old.text=text;sel='[data-rp-edit="'+old.id+'"]'}
      else if(c.items.length>=MAX)return fail('Full ('+MAX+'). Delete a reply to add another.');
      else{
        const n={id:c.items.reduce((m,x)=>Math.max(m,x.id),0)+1,title,text};
        c.items.unshift(n);sel='[data-rp-toggle="'+n.id+'"]';
      }
      c.draft=blank();render(panel,c,sel);say('Saved.');return true;
    }
    if(!t)return false;
    if('rpToggle' in d){
      c.ex=c.ex.includes(t.id)?c.ex.filter(x=>x!==t.id):c.ex.concat(t.id);
      paint(panel,c);r.querySelector('[data-rp-toggle="'+t.id+'"]')?.focus({preventScroll:true});return true;
    }
    if('rpEdit' in d){
      if(c.draft.open){say('Save or cancel the open editor first.');r.querySelector('[data-rp-title]').focus();return false}
      c.draft={open:true,id:t.id,title:t.title,text:t.text};render(panel,c,'[data-rp-title]');return true;
    }
    if('rpDelete' in d){
      el.hidden=true;li.querySelector('[data-rp-confirm-box]').hidden=false;li.querySelector('[data-rp-keep]').focus();return false;
    }
    if('rpKeep' in d){
      li.querySelector('[data-rp-confirm-box]').hidden=true;
      const b=li.querySelector('[data-rp-delete]');b.hidden=false;b.focus();return false;
    }
    if('rpConfirm' in d){
      c.items=c.items.filter(x=>x!==t);c.ex=c.ex.filter(x=>x!==t.id);
      if(c.draft.id===t.id)c.draft.id=0;
      render(panel,c,'[data-rp-search],[data-rp-new]');say('Deleted “'+t.title+'”.');return true;
    }
    if('rpCopy' in d){
      // Fallback: show the text, selected, so it can be copied by hand.
      const manual=()=>{
        if(!el.isConnected)return;
        say('Clipboard unavailable. Copy the selected text below.');
        let ta=li.querySelector('[data-rp-fallback]');
        if(!ta){
          ta=document.createElement('textarea');ta.readOnly=true;ta.rows=5;ta.className='rp-fallback';
          ta.setAttribute('data-rp-fallback','');ta.setAttribute('aria-label','Reply text to copy: '+t.title);
          li.querySelector('.rp-acts').before(ta);
        }
        ta.value=t.text;ta.focus();ta.select();
      };
      try{
        if(!navigator.clipboard?.writeText)manual();
        else navigator.clipboard.writeText(t.text).then(()=>{if(el.isConnected)say('Copied “'+t.title+'”.')},manual);
      }catch{manual()}
    }
    return false;
  }
  const sample='<svg class="replies-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<path d="M16 16h44" stroke-width="4" opacity=".9"/><rect x="108" y="9" width="36" height="14" rx="7" fill="currentColor" stroke="none" opacity=".85"/>'+
    [36,58,80].map(y=>'<path d="M16 '+y+'h58M16 '+(y+8)+'h92" opacity=".45"/><path d="M118 '+(y+4)+'h26" opacity=".7"/>').join('')+'</svg>';
  return {
    title:'Saved replies',symbol:'note',help:'Keep reusable replies and copy one with a click.',
    aliases:'saved replies canned responses snippets templates email text reply boilerplate macros copy paste',
    drawing:['M10 8h60v32H34l-12 10V40H10z','M20 18h40M20 28h28','M52 44h18v8H52z'],
    sample,clean,body,input,press
  };
})());
