/* Bengkel universal-search
   Searches the active workspace only, from live in-memory data, on open. Nothing is
   stored. collect() is separate from the modal so another view can reuse it.
   Add a tool: universalSearch.add(kind,(content,ctx)=>({text?,items?:[{id,title,text}]})). */
const universalSearch=(()=>{
  const LIMIT=30,MAX_TEXT=64000;
  const str=(v,n=MAX_TEXT)=>typeof v==='string'?v.slice(0,n):typeof v==='number'&&Number.isFinite(v)?String(v):'';
  const join=(...a)=>a.map(x=>str(x)).filter(Boolean).join('\n');
  const list=v=>Array.isArray(v)?v.slice(0,1000).filter(x=>x!=null):[];
  const fold=s=>s.normalize().toLowerCase();
  const strip=s=>s.replace(/<[^>]*>/g,' ');
  const providers=new Map();
  // item: row selector in the opened widget. Plain items focus their row; Meeting notes also expand.
  const rows={meetings:'data-mt-id',links:'data-ql-id',replies:'data-rp-id',blocks:'data-tb-id',
    expenses:'data-ex-id',followups:'data-fu-id',quote:'data-qt-id',timelog:'data-tl-id',matrix:'data-matrix-id'};
  const add=(kind,fn)=>{if(typeof kind==='string'&&typeof fn==='function')providers.set(kind,fn)};
  add('notepad',c=>({text:c.text}));
  add('sticky',c=>({text:c.text}));
  add('htmlbox',c=>({text:strip(str(c.text))}));
  add('checklist',c=>({text:list(c.items).map(i=>str(i?.label,300)).filter(Boolean).join('\n')}));
  add('countdown',c=>({text:c.label}));
  add('goal',c=>({text:c.name}));
  add('meetings',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.title,80),
    text:join(t.notes,t.action,t.owner&&'Owner: '+str(t.owner,40),t.date)}))}));
  add('links',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.label,120)||str(t.url,200),text:join(t.group,t.url)}))}));
  add('replies',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.title,120),text:t.text}))}));
  add('blocks',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.name,120),text:join(t.date,str(t.start)+(t.end?'–'+str(t.end):''))}))}));
  add('timelog',c=>({items:list(c.entries).map(t=>({id:t.id,title:str(t.project,120),text:join(t.note,t.date)}))}));
  add('expenses',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.name,120),text:join(t.project,t.date)}))}));
  add('followups',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.person,120),text:join(t.what,t.date),done:t.done===true}))}));
  add('quote',c=>({text:join(c.client,c.ref),items:list(c.lines).map(t=>({id:t.id,title:str(t.name,120),text:''}))}));
  add('matrix',c=>({items:list(c.items).map(t=>({id:t.id,title:str(t.text,120),text:t.text}))}));
  add('bookshelf',c=>({items:list(c.books).map(t=>({title:str(t.title,120),text:''}))}));
  add('flashcards',c=>({items:list(c.cards).map(t=>({title:str(t.q,160),text:t.a}))}));
  add('wheel',c=>({text:list(c.options).map(o=>str(o,120)).filter(Boolean).join('\n')}));

  // Readable text only: internal links show their label or the target's title, never IDs or brackets.
  // Source data is never changed; this runs on the copies held by the open search.
  const WIKI=/\[\[([^\[\]|\n]{1,300})(?:\|([^\[\]\n]{0,300}))?\]\]/g;
  const MDLINK=/!?\[([^\[\]\n]{0,300})\]\(([^()\s]{0,500})\)/g;
  const internal=/^(?:page|work|lead|memory)\/|^(?:page|work|desk|note)-[\w-]*\d/i;
  function readable(s,resolve){
    if(!s||s.indexOf('[')<0)return s;
    return s.replace(WIKI,(m,target,label)=>{
      const name=label&&label.trim();
      if(name&&name!=='Source note')return name;
      let hit=null;
      try{hit=resolve(target.split('#')[0].trim())}catch{}
      const title=hit&&str(hit.title,120).trim();
      if(title)return name?name+' · '+title:title;
      if(name)return name;
      const t=target.trim();
      return internal.test(t)?'linked note':t.replace(/\.md$/i,'');
    }).replace(MDLINK,(m,label,url)=>/^(?:https?:|mailto:)/i.test(url)?m:(label||'').trim());
  }
  const when=r=>{
    if(typeof r.date!=='string'||!r.date)return '';
    try{return str(dayLabel(r.date),40)||r.date}catch{return r.date.slice(0,10)}
  };

  function collect(){
    const out=[],paused=Array.isArray(p.paused)?p.paused:[];
    const idx=noteIndex(false),resolve=idx.resolve;
    const push=e=>{
      if(!e.title&&!e.text)return;
      let text=readable((e.text||'').replace(/\r\n?/g,'\n'),resolve),title=readable((e.title||'').replace(/\s+/g,' ').trim(),resolve).trim()||e.fallback||'Untitled';
      const t=fold(title),h=fold(e.context?text+'\n'+e.context:text);
      out.push({...e,title,text,t,h});
    };
    // Notes: pages, lead notes and memory. Work items are tasks, shown separately below.
    const pausedRows=new Set(p.rows.filter(r=>paused.includes(p.sources[r.mod])).map(r=>r.id));
    const rowById=new Map();
    for(const r of p.rows)if(!rowById.has(r.id))rowById.set(r.id,r);
    for(const n of idx.byKey.values()){
      if(n.type==='work'){
        const r=rowById.get(n.id);
        if(!r||pausedRows.has(n.id))continue;
        const mod=str(p.modules[r.mod]?.[0],80),status=str(states[r.stage],40),due=when(r),field=str(r.field,80);
        const bits=[status,due?(p.live?'Due ':'')+due:'',/^tasks?$/i.test(mod)?'':mod,field].filter(Boolean);
        push({kind:'task',title:str(n.title,200),text:str(n.text),context:[status,due,mod,field,str(r.date,10)].filter(Boolean).join(' '),
          crumb:'Task'+(bits.length?' · '+bits.join(' · '):''),route:{to:'task',id:n.id},icon:noteTypes.work?.[1]||'note',fallback:'Untitled task'});
        continue;
      }
      const label=noteTypes[n.type]?.[0]||'Notes',src=n.source&&n.source!==label?' › '+str(n.source,80):'';
      push({kind:'note',title:str(n.title,200),text:str(n.text),crumb:n.type==='page'?(p.pages[n.id].capturedAt?'Quick capture':p.pages[n.id].dailyDate?'Daily notes':'Page')+(p.pages[n.id].parent?src:''):label+src,
        body:n.type==='page',route:{to:'note',key:n.key},icon:noteTypes[n.type]?.[1]||'note',fallback:'Untitled note'});
    }
    // Folders and tool content on the command centre and every page desk.
    const desks=[['',p],...Object.entries(p.pages||{})];
    for(const [id,desk] of desks){
      if(!desk||paused.includes(id)||!Array.isArray(desk.panels))continue;
      const deskName=id?str(pageTitle(id),80):'Command centre';
      if(id&&isFolder(id)){
        push({kind:'folder',title:str(desk.title,200),text:'',icon:'folder',route:{to:'page',page:id},
          crumb:'Folder'+(desk.parent?' › '+pagePath(id).slice(0,-1).map(k=>str(pageTitle(k),60)).join(' › '):'')});
        continue;
      }
      for(const key of desk.panels.flat()){
        const card=typeof key==='string'?cardFor(key):null;
        if(!card)continue;
        const cfg=desk.settings?.[key]||{};
        if(paused.includes(cfg.source)||card.sources.some(k=>paused.includes(k)))continue;
        const title=str(cfg.title||whDefaultTitle(card,cfg.source),120)||card.title;
        let found=null;
        try{found=card.role==='common'?providers.get(card.key)?.(cfg.content&&typeof cfg.content==='object'?cfg.content:{},{key,card}):null}catch{}
        const route={to:'widget',page:id,key};
        push({kind:'tool',title,text:str(found?.text),crumb:deskName+' › '+card.title,icon:card.symbol||'layers',route});
        for(const it of list(found?.items)){
          const done=card.key==='followups'&&it.done===true;
          const row=Number.isSafeInteger(it.id)&&rows[card.key]?{attr:rows[card.key],id:it.id,kind:card.key,done}:null;
          push({kind:'item',title:it.title,text:it.text,crumb:deskName+' › '+title+(done?' · Completed':''),icon:card.symbol||'layers',route:{...route,row},fallback:'Untitled'});
        }
      }
    }
    return out;
  }

  const terms=q=>[...new Set(fold(q).split(/\s+/).filter(Boolean))].slice(0,8);
  function search(entries,q){
    const ts=terms(q);
    if(!ts.length)return [];
    const phrase=ts.join(' '),hits=[];
    for(let i=0;i<entries.length;i++){
      const e=entries[i];
      if(!ts.every(w=>e.t.includes(w)||e.h.includes(w)))continue;
      let s=0;
      if(e.t===phrase)s=120;else if(e.t.startsWith(phrase))s=100;else if(e.t.includes(phrase))s=80;
      else if(ts.every(w=>e.t.includes(w)))s=60;else if(ts.some(w=>e.t.includes(w)))s=40;
      else if(e.h.includes(phrase))s=20;else s=10;
      hits.push([s,i]);
    }
    hits.sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
    return hits.map(h=>entries[h[1]]);
  }
  // Short excerpt around the first match, as plain text. Marks are added with DOM nodes.
  function excerpt(e,ts){
    const lines=e.text.trim().split('\n');
    if(lines[0].trim()===e.title)lines.shift();
    const flat=lines.join(' ').replace(/\s+/g,' ').trim();
    if(!flat)return '';
    const low=fold(flat);
    if(low.length!==flat.length)return flat.slice(0,140);
    let at=-1;
    for(const w of ts){const i=low.indexOf(w);if(i>=0&&(at<0||i<at))at=i}
    if(at<0)return flat.length>140?flat.slice(0,139)+'…':flat;
    const from=Math.max(0,at-40),to=Math.min(flat.length,from+140);
    return (from?'…':'')+flat.slice(from,to)+(to<flat.length?'…':'');
  }
  function put(el,text,ts){
    el.textContent='';
    const low=fold(text);
    if(low.length!==text.length||!ts.length){el.textContent=text;return}
    const spans=[];
    for(const w of ts){for(let i=low.indexOf(w);i>=0&&spans.length<40;i=low.indexOf(w,i+w.length))spans.push([i,i+w.length])}
    spans.sort((a,b)=>a[0]-b[0]);
    let at=0;
    for(const [a,b] of spans){
      if(b<=at)continue;
      const s=Math.max(a,at);
      if(s>at)el.append(text.slice(at,s));
      const m=document.createElement('mark');
      m.textContent=text.slice(s,b);el.append(m);at=b;
    }
    if(at<text.length)el.append(text.slice(at));
  }

  // Go to the original. Everything is re-checked because the dialog may be stale.
  function focusRow(route){
    const box=work.querySelector('[data-widget="'+route.key+'"]');
    if(!box)return;
    const r=route.row;
    if(r&&['links','replies'].includes(r.kind)){
      const input=box.querySelector('[data-ql-search],[data-rp-search]');
      if(input?.value){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}
      box.querySelector('[data-ql-filter="all"][aria-pressed="false"]')?.click();
    }
    const find=()=>{
      const b=work.querySelector('[data-widget="'+route.key+'"]');
      return b&&r?{box:b,el:b.querySelector('['+r.attr+'="'+r.id+'"]')}:{box:b,el:null};
    };
    let el=r&&box.querySelector('['+r.attr+'="'+r.id+'"]');
    if(!el&&r?.done&&r.kind==='followups'){
      // Completed follow-ups sit in a collapsed list: expand it (as the Completed button does), then find the row.
      const t=box.querySelector('[data-fu-closed][aria-expanded="false"]');
      if(t){
        t.click();
        let f=find();
        if(!f.el){
          // Other views may redraw the page a moment later; look again once.
          queueMicrotask(()=>{const g=find();if(g.el)land(g.el)});
          return;
        }
        el=f.el;
      }
    }
    if(el&&r.kind==='meetings'){
      const open=el.querySelector('[data-mt-open="'+r.id+'"]');
      if(open?.getAttribute('aria-expanded')==='false')open.click();
      el=box.querySelector('[data-mt-id="'+r.id+'"]')||el;
    }
    if(!el){box.scrollIntoView({block:'nearest'});return}
    land(el);
  }
  function land(el){
    if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');
    el.scrollIntoView({block:'center'});
    el.focus({preventScroll:true});
  }
  function visit(e,owner,query=''){
    const r=e.route;
    if(p!==owner)return false;
    if(r.to==='task'){
      // Open the real work item form. Re-check that it still exists and is not paused.
      const row=owner.live&&p.rows.find(x=>x.id===r.id);
      if(!row||!p.modules[row.mod]||(Array.isArray(p.paused)&&p.paused.includes(p.sources[row.mod])))return false;
      openRecord(r.id);return true;
    }
    const desk=r.page?p.pages?.[r.page]:p;
    if(r.to==='note'){
      if(!noteIndex(false).byKey.has(r.key))return false;
      dialog.close();showNotes(r.key);
      // Body match in an editable page note: select the first matching passage once the editor is mounted.
      const ts=terms(query||'');
      if(ts.length&&e.body&&ts.some(w=>!e.t.includes(w))){
        let tries=0;
        const aim=()=>{
          if(p!==owner||draft||dialog.open)return;
          if(work.querySelector('#pg-input')){focusPageMatch(query);return}
          if(++tries<20)requestAnimationFrame(aim);
        };
        requestAnimationFrame(aim);
      }
      return true;
    }
    if(!desk||(r.to==='page'&&!isChild(r.page)))return false;
    if(r.to==='widget'&&!desk.panels.flat().includes(r.key))return false;
    if(r.to==='widget'&&r.row?.kind==='blocks'){
      // Time blocks: same shared route as Planner (exact desk, id and day). It closes the dialog itself via navigation.
      const reveal=widgetTools.get('blocks')?.reveal;
      if(reveal)return reveal(r.page,r.key,r.row.id);
    }
    dialog.close();
    openPage(r.page,r.to==='widget'?r.key:'');
    if(r.to==='widget')focusRow(r);
    return true;
  }

  function open(initial=''){
    if(!p?.live||draft||dialog.open)return;
    const owner=p,name=str(owner.title,80);
    let entries=collect(),shown=[],list=[],limit=LIMIT,timer=0,token=0;
    modal('Universal search',
      '<div class="us-root" data-us-root>'+
      '<label class="us-field"><span class="us-sr">Search '+esc(name)+'</span>'+
      '<input type="search" data-us-query maxlength="200" autocomplete="off" spellcheck="false" placeholder="Search tasks, notes, pages and tools"></label>'+
      '<p class="us-status" data-us-status role="status" aria-live="polite"></p>'+
      '<div class="us-list" data-us-list></div>'+
      '<button type="button" class="us-more" data-us-more hidden>Show more</button></div>');
    const rootEl=dialog.querySelector('[data-us-root]'),input=rootEl.querySelector('[data-us-query]'),
      status=rootEl.querySelector('[data-us-status]'),box=rootEl.querySelector('[data-us-list]'),more=rootEl.querySelector('[data-us-more]');
    const live=()=>rootEl.isConnected&&dialog.open&&p===owner;
    const kinds={note:'note',task:'task',folder:'folder',tool:'tool',item:'tool'};
    function paint(){
      const q=input.value.trim(),ts=terms(q),total=list.length;
      box.textContent='';
      if(!ts.length){
        let n=0,k=0;
        for(const e of entries){if(e.kind==='note')n++;else if(e.kind==='task')k++}
        const t=entries.length-n-k;
        status.textContent=entries.length?'Searching '+name+' · '+k.toLocaleString()+(k===1?' task':' tasks')+', '+n.toLocaleString()+(n===1?' note':' notes')+' and '+t.toLocaleString()+' pages, folders and tool entries.':'';
        if(!entries.length){
          const m=document.createElement('p');m.className='us-empty';
          m.textContent='Nothing to search yet in '+name+'. Notes, pages and tool entries you add will appear here.';
          box.append(m);
        }
        more.hidden=true;return;
      }
      if(!total){
        status.textContent='No matches';
        const m=document.createElement('p');m.className='us-empty';
        m.textContent='No matches for “'+q.slice(0,60)+'”. Try fewer or shorter words.';
        box.append(m);more.hidden=true;return;
      }
      const counts={};
      for(const e of list)counts[kinds[e.kind]]=(counts[kinds[e.kind]]||0)+1;
      status.textContent=total.toLocaleString()+(total===1?' result':' results')+
        Object.entries(counts).map(([k,v])=>' · '+v.toLocaleString()+' '+(k==='tool'?'in tools':v===1?k:k+'s')).join('');
      shown=list.slice(0,limit);
      const frag=document.createDocumentFragment();
      shown.forEach((e,i)=>{
        const b=document.createElement('button');
        b.type='button';b.className='us-result';b.dataset.usResult=String(i);
        const mark=document.createElement('span');mark.className='us-mark';mark.setAttribute('aria-hidden','true');
        mark.innerHTML=icon(e.icon)||'';
        const body=document.createElement('span'),title=document.createElement('strong'),crumb=document.createElement('small'),
          snip=document.createElement('span');
        body.className='us-body';title.className='us-title';crumb.className='us-crumb';snip.className='us-snip';
        put(title,e.title,ts);crumb.textContent=e.crumb;
        const ex=excerpt(e,ts);
        if(ex&&fold(ex)!==fold(e.title))put(snip,ex,ts);
        body.append(title,crumb);
        if(snip.firstChild)body.append(snip);
        b.append(mark,body);frag.append(b);
      });
      box.append(frag);
      more.hidden=total<=limit;
      more.textContent='Show more ('+(total-limit).toLocaleString()+' left)';
    }
    function run(){
      if(!live())return;
      list=search(entries,input.value);limit=LIMIT;paint();
    }
    input.value=str(initial,200);
    input.addEventListener('input',()=>{
      clearTimeout(timer);
      const mine=++token;
      timer=setTimeout(()=>{if(mine===token)run()},70);
    });
    const buttons=()=>[...box.querySelectorAll('[data-us-result]')];
    function activate(b){
      const e=shown[Number(b?.dataset.usResult)];
      if(!e||!live()||!b.isConnected)return;
      if(!visit(e,owner,input.value)){
        // Data changed since the search opened: rebuild so nothing stale remains.
        entries=collect();run();announce('That item has changed. Results refreshed.');
      }
    }
    box.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-us-result]');
      if(b&&box.contains(b))activate(b);
    });
    rootEl.addEventListener('keydown',ev=>{
      if(ev.isComposing||ev.altKey||ev.ctrlKey||ev.metaKey)return;
      if(ev.key==='Escape'){ev.preventDefault();dialog.close();return}
      const items=buttons(),at=items.indexOf(document.activeElement);
      if(ev.key==='ArrowDown'){
        ev.preventDefault();
        (items[at+1]||(at<0?items[0]:null)||(!more.hidden?more:null))?.focus();
      }else if(ev.key==='ArrowUp'){
        if(ev.target===more){ev.preventDefault();(items[items.length-1]||input).focus();return}
        if(at<0)return;
        ev.preventDefault();(items[at-1]||input).focus();
      }else if(ev.key==='Enter'&&ev.target===input){
        ev.preventDefault();
        clearTimeout(timer);++token;run();
        activate(buttons()[0]);
      }else if((ev.key==='Home'||ev.key==='End')&&at>=0){
        ev.preventDefault();items[ev.key==='Home'?0:items.length-1].focus();
      }
    });
    more.addEventListener('click',()=>{
      const before=shown.length;
      limit+=LIMIT;paint();
      buttons()[before]?.focus();
    });
    dialog.addEventListener('close',()=>{
      clearTimeout(timer);entries=[];shown=[];list=[];
      if(!dialog.open&&rootEl.isConnected)rootEl.remove();
    },{once:true});
    run();
    input.focus();
    input.select();
  }
  return {open,collect,search,add,providers};
})();
function openUniversalSearch(initial=''){return universalSearch.open(initial)}
