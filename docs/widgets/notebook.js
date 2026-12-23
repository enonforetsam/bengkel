  // One index per open view. Never persist a second copy of the note text.
  const noteTypes={page:['Pages','file'],work:['Work items','note'],lead:['Lead notes','users'],memory:['Memory','pin']};
  const noteViews={read:['Read','book'],markdown:['Markdown','code'],graph:['Graph','nodes']};
  const noteCount=(n,unit)=>n.toLocaleString()+' '+unit+(n===1?'':'s');
  function noteIndex(includeLinks=true){
    const byKey=new Map(),titles=new Map(),counts={};
    const normal=s=>s.trim().normalize().toLowerCase();
    function add(type,id,title,text,source,parent,reason){
      const key=type+'/'+id;
      const note={key,type,id,title,text:text||'',source,parent,reason};
      byKey.set(key,note);
      counts[type]=(counts[type]||0)+1;
    }
    function indexTitles(){
      titles.clear();
      // A duplicate title must never silently point to one of its matches.
      for(const note of byKey.values()){
        const name=normal(note.title);
        titles.set(name,titles.has(name)?null:note);
      }
    }
    for(const [id,page] of Object.entries(p.pages))if(isChild(id)&&!isFolder(id)){
      add('page',id,page.title,page.note,page.parent?pageTitle(page.parent):'Page',
        isChild(page.parent)&&!isFolder(page.parent)?'page/'+page.parent:'','Subpage');
    }
    for(const r of p.rows)add('work',r.id,r.title,r.note,p.modules[r.mod][0],r.link?'work/'+r.link:'','Linked work');
    for(const lead of p.retail.leads)if(lead.note?.trim()){
      add('lead',lead.id,lead.name,lead.note,'Lead',lead.task?'work/'+lead.task:'','Follow-up');
    }
    p.assist.memory.forEach(({id,scope,text})=>{
      const title=text.trim().split('\n')[0].slice(0,64);
      add('memory',id,title,text,'Memory',scope?'work/'+scope:'','Saved for');
    });

    function resolve(target){
      // The Workshop ZIP uses [[id|title]] and work/id.md. Prefer an exact
      // namespaced ID, then a unique title. Do not guess at ambiguous titles.
      if(byKey.has(target)&&!target.startsWith('memory/'))return byKey.get(target);
      const name=normal(target);
      if(titles.has(name))return titles.get(name);
      return byKey.get('work/'+target)||byKey.get('page/'+target);
    }
    indexTitles();
    if(!includeLinks)return {resolve,byKey};
    function connect(a,b,reason){
      if(!b||a===b)return;
      (a.outgoing??=new Map()).set(b,reason);
      (b.incoming??=new Map()).set(a,reason);
    }
    function relink(n){
      if(n.outgoing){
        for(const other of n.outgoing.keys())other.incoming.delete(n);
        n.outgoing.clear();
      }
      if(n.parent)connect(n,byKey.get(n.parent),n.reason);
      if(n.text.includes('['))noteMarkdown(n.text,target=>connect(n,resolve(target),'Mention'),true);
    }
    const notes=[...byKey.values()];
    for(const n of notes)relink(n);
    // Studio also treats work items with a blank body as pages. Keep them
    // reachable without making the reader open on an empty task by default.
    const filled=[],blank=[];
    for(const n of notes)(n.text.trim()?filled:blank).push(n);
    function refreshTitles(edited){
      indexTitles();
      for(const n of notes){
        if(n.type==='page'&&n.parent)n.source=byKey.get(n.parent).title;
        if(n===edited||n.text.includes('['))relink(n);
      }
    }
    return {notes:filled.concat(blank),byKey,counts,resolve,relink,refreshTitles};
  }

  function noteReference(resolve,target,label,fromPage=false){
    const n=resolve(target);
    if(n){
      if(fromPage&&n.type==='page')return button('page-open',n.id,esc(label),'nb-wiki');
      return button(fromPage?'notes':'nb-read',n.key,esc(label),'nb-wiki');
    }
    const issue=n===null?'Several notes have this title':'No matching note';
    return '<span class="nb-missing" title="'+esc(issue+' · '+target)+'">'+esc(label)+'</span>';
  }
  const noteSelections=new WeakMap();
  function showNotes(key,mode='read',focus=key?'#pg-input':''){
    const previous=noteSelections.get(p);
    noteSelections.set(p,{key:key||previous?.key,mode,three:previous?.three||false,query:'',type:''});
    go('notes',-1,'',focus);
  }
  function renderNotes(){
    closeNoteGraph?.();
    const state=noteSelections.get(p);
    const {notes,byKey,counts,resolve,relink,refreshTitles}=noteIndex();
    const modes=Object.entries(noteViews).map(([mode,[name,glyph]])=>
      button('nb-view',mode,icon(glyph)+name,'',state.mode===mode)).join('');
    const create=button('nb-new','',icon('plus')+'New note','cc-primary');
    const options=Object.entries(noteTypes).filter(([type])=>counts[type]).map(([type,[name]])=>
      '<option value="'+type+'">'+name+' ('+counts[type]+')</option>').join('');
    work.innerHTML='<div class="headline nb-heading"><div><h1>All notes</h1><p>'+esc(p.title)+' · '+
      noteCount(notes.length,'note')+'</p></div>'+create+'</div>'+
      (notes.length?'<div class="nb-shell"><aside class="nb-index" aria-label="Note library">'+
      '<div class="nb-filters"><input type="search" id="nb-search" placeholder="Search notes" aria-label="Search notes" maxlength="240">'+
      '<select aria-label="Filter notes by source" id="nb-type"><option value="">All sources</option>'+options+'</select></div>'+
      '<div class="nb-list"></div><div class="nb-pages"></div></aside>'+
      '<div class="nb-view"><div class="nb-bar" role="group" aria-label="Note view">'+modes+'</div>'+
      '<div class="nb-body"></div></div></div>':
      '<section class="nb-empty">'+icon('book')+'<h2>Write your first note</h2>'+
      '<p>Start with New note, or add an item in Studio. Use <code>[[Note title]]</code> to connect ideas.</p></section>');

    const $=selector=>work.querySelector(selector);
    $('[data-nb-new]').onclick=()=>createPage('',true);
    if(!notes.length){sidebarPins.updateCurrentNote(null);get('status').textContent='No notes in this workspace.';return;}
    const shell=$('.nb-shell'),search=$('#nb-search'),filter=$('#nb-type');
    const list=$('.nb-list'),pager=$('.nb-pages'),body=$('.nb-body');
    search.value=state.query;
    filter.value=counts[state.type]?state.type:'';
    const perPage=80;
    let matches,batch,offset,current,network,pending;
    let nearby=false;

    function linked(n){return (n.outgoing?.size||0)+(n.incoming?.size||0);}
    const reference=(target,label)=>noteReference(resolve,target,label);
    function connections(map,heading,limit=40){
      if(!map?.size)return '';
      const rows=[];
      for(const [other,reason] of map){
        if(rows.length===limit)break;
        rows.push(button('nb-read',other.key,icon(noteTypes[other.type][1])+'<span>'+esc(other.title)+
          '</span><small>'+esc(reason)+'</small>','nb-related'));
      }
      return '<section class="nb-links"><h3>'+heading+' · '+map.size+'</h3>'+rows.join('')+
        (map.size>rows.length?button('nb-more',heading,'Show more','plain'):'')+'</section>';
    }
    // Matching captures share one treatment with Open page: see
    // capturedTitleMatches and syncCapturedTitle in page-writing.js.
    function reader(){
      const n=current;
      let action='';
      if(n.type==='page')action=turnTaskButton(n.id)+button('nb-edit','',icon('pencil')+'Page settings','plain')+button('page-open',n.id,'Open page'+icon('next'),'plain');
      if(n.type==='work')action=button('studio-page',n.id,icon('pencil')+'Edit in Wiki','plain');
      if(n.type==='lead'&&p.live)action=button('live-shop','lead:'+n.id,icon('pencil')+'Edit lead','plain');
      if(n.type==='page'||n.type==='work')action+=button('nb-copy','',icon('link')+'Copy link','plain');
      const markdown=state.mode==='markdown';
      const content=!markdown&&n.type==='page'?pageWriting(n.id,reference):!n.text.trim()?'<p class="nb-hint">This note is blank.</p>':
        markdown?'<pre class="nb-source"><code>'+esc(n.text)+'</code></pre>':
        '<div class="nb-prose">'+noteMarkdown(n.text,reference)+'</div>';
      const source=n.type==='page'?pagePath(n.id).slice(0,-1).map(pageTitle).join(' / '):n.source;
      return '<article class="nb-reader'+(!markdown&&n.type==='page'&&capturedTitleMatches(n.id)?' pg-dup':'')+'"><div class="nb-meta">'+icon(noteTypes[n.type][1])+'<span>'+esc(source||'Page')+'</span>'+
        tool('nb-pin','','pin',sidebarPins.label(sidebarPins.forNote(n)))+'</div>'+
        '<h2 tabindex="-1">'+(!markdown&&n.type==='page'?pageTitleField():esc(n.title))+'</h2>'+content+
        '<div class="nb-actions">'+action+button('nb-save','',icon('nbDownload')+'Download .md','plain')+'</div>'+
        relations(n)+'</article>';
    }
    function relations(n){
      return linked(n)?'<div class="nb-relations">'+connections(n.outgoing,'Links')+connections(n.incoming,'Backlinks')+'</div>':
        '<p class="nb-hint">Link notes with <code>[[Note title]]</code> or <code>[[Note title|label]]</code>.</p>';
    }
    // A rename can change links throughout the library. Resolve titles
    // once on leaving the field, keeping ordinary typing local to one note.
    let edited,renamed=false,dirty=false,pointerDown=false;
    const matcher=()=>{
      const q=state.query.trim().toLowerCase();
      return n=>(!state.type||n.type===state.type)&&
        (!q||n.title.toLowerCase().includes(q)||n.text.toLowerCase().includes(q)||n.source.toLowerCase().includes(q));
    };
    // Is the user about to activate something in the list? Redrawing it now
    // would swallow that click or Enter, so wait until it has been handled.
    const busy=()=>pointerDown||list.contains(document.activeElement)||pager.contains(document.activeElement);
    // Re-evaluate the active query and source after an edit. The open note stays
    // listed until the reader moves on, so it never vanishes mid-edit.
    function refilter(){
      dirty=false;network=null;
      const test=matcher(),open=current;
      // When a rename moves focus into the body, defer dropping that one
      // active result until the next selection. Never keep it in later lists.
      const keep=open&&!test(open)&&body.contains(document.activeElement);
      matches=notes.filter(n=>keep&&n===open||test(n));
      dirty=!!keep;
      const at=matches.indexOf(open);
      offset=Math.floor(Math.max(0,at)/perPage)*perPage;
      updatePager();drawList();
      if(open)get('status').textContent=open.title+' · '+noteViews[state.mode][0]+', '+noteCount(matches.length,'note');
    }
    function flush(){if(dirty&&shell.isConnected)refilter();}
    function syncLinks(soft){
      // Renaming can rewrite other pages' links. Refresh any copied text.
      if(renamed)for(const n of notes){
        const page=n.type==='page'?p.pages[n.id]:null;
        if(page&&page.note!==n.text){n.text=page.note;renamed=true;}
      }
      if(edited||renamed){
        if(renamed){refreshTitles(edited);renamed=false;}
        else relink(edited);
        edited=null;network=null;dirty=true;
      }
      if(!dirty)return;
      if(!soft)refilter();
      else setTimeout(()=>{if(!busy())flush();},0);
    }
    function display(){
      syncLinks();
      closeNoteGraph?.();
      for(const el of shell.querySelectorAll('[data-nb-view]'))el.setAttribute('aria-pressed',el.dataset.nbView===state.mode);
      if(!current){
        get('status').textContent='No matching notes';
        body.innerHTML='<div class="nb-empty"><h2>No matching notes</h2><p>Try another title or change the source.</p>'+
          button('nb-clear','','Clear filters','cc-outline')+'</div>';
        sidebarPins.updateCurrentNote(null);
        return;
      }
      state.key=current.key;
      if(state.mode==='graph'){
        network??=noteNetwork(matches);
        const visible=nearby?noteNetwork(matches.filter(n=>n===current||
          current.incoming?.has(n)||current.outgoing?.has(n))):network;
        mountNoteGraph(body,visible,current,state,selectNote,nearby);
      }else{
        body.innerHTML=reader();
        if(state.mode==='read'&&current.type==='page'){
          const n=current;
          mountPageWriting(n.id,reference,text=>{n.text=text;edited=n;},()=>{
            syncLinks(true);
            if(current===n)body.querySelector('.nb-reader > :is(.nb-relations,.nb-hint)').outerHTML=relations(n);
          },title=>{
            n.title=title;renamed=true;
            const label=list.querySelector('[aria-pressed=true] b');
            if(label)label.textContent=title;
          });
        }
      }
      sidebarPins.updateCurrentNote(current);
      body.scrollTop=0;
      get('status').textContent=current.title+' · '+noteViews[state.mode][0]+', '+noteCount(matches.length,'note');
    }
    // Same-title notes get a short hint so they can be told apart in the list.
    // Computed from current text on every draw, so edits and returning to the
    // list always show fresh values. Titles and content are never changed.
    function duplicateHints(){
      const groups=new Map(),hints=new Map();
      for(const n of notes){
        const name=n.title.trim().normalize().toLowerCase();
        if(!groups.has(name))groups.set(name,[]);
        groups.get(name).push(n);
      }
      const clean=s=>s.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|>\s*)/,'').replace(/\s+/g,' ').trim();
      for(const group of groups.values()){
        if(group.length<2)continue;
        const counts=new Map(),parents=new Map();
        const bodies=group.map(n=>{
          parents.set(n.parent,(parents.get(n.parent)||0)+1);
          const title=clean(n.title).toLowerCase(),seen=new Set();
          // A task's first line can be a source marker. Resolve links before
          // looking for distinctive text so no internal keys reach the list.
          const text=wikiPlainText(n.text||'',(target,alias)=>{
            const name=resolve(target)?.title;
            return alias==='Source note'?(name||'Source note deleted'):(alias||name||'Linked note');
          });
          for(const line of text.split(/\r?\n/)){
            const value=clean(line);
            if(!value||value.toLowerCase()===title||seen.has(value))continue;
            seen.add(value);
            counts.set(value,(counts.get(value)||0)+1);
          }
          return seen;
        });
        group.forEach((n,i)=>{
          let hint=Array.from(bodies[i]).find(line=>counts.get(line)===1);
          if(!hint){
            // Not unique by content: use the parent, then a plain position.
            const parent=n.parent&&byKey.get(n.parent);
            const label=parent?n.reason+' '+parent.title:'';
            hint=label&&parents.get(n.parent)===1?label:
              noteTypes[n.type][0].replace(/s$/,'')+' '+(i+1)+' of '+group.length;
          }
          hints.set(n,hint.length>80?hint.slice(0,79)+'…':hint);
        });
      }
      return hints;
    }
    function drawList(){
      const hints=duplicateHints();
      list.innerHTML=batch.map(n=>button('nb-pick',n.key,icon(noteTypes[n.type][1])+'<span><b>'+esc(n.title)+
        '</b>'+(hints.has(n)?'<small class="nb-hint-line">'+esc(hints.get(n))+'</small>':'')+
        '<small>'+esc(n.source)+'</small></span>'+(linked(n)?'<small class="nb-count">'+linked(n)+icon('link')+'</small>':''),
        'nb-item',n===current)).join('');
      const active=list.querySelector('[aria-pressed=true]');
      if(active)reveal(active);
    }
    function paint(){
      updatePager();
      drawList();
      display();
    }
    function updatePager(){
      batch=matches.slice(offset,offset+perPage);
      pager.hidden=matches.length<=perPage;
      pager.innerHTML=pager.hidden?'':tool('nb-step','-1','left','Previous notes',!offset)+
        '<small>'+(offset+1)+'–'+(offset+batch.length)+' of '+matches.length+'</small>'+
        tool('nb-step','1','right','Next notes',offset+perPage>=matches.length);
    }
    function reveal(active){
      const box=list.getBoundingClientRect(),item=active.getBoundingClientRect();
      if(item.top<box.top||item.bottom>box.bottom)list.scrollTop+=item.top-box.top;
      if(item.left<box.left||item.right>box.right)list.scrollLeft+=item.left-box.left;
    }
    function applyFilters(){
      clearTimeout(pending);
      network=null;
      state.query=search.value;state.type=filter.value;
      dirty=false;
      matches=notes.filter(matcher());
      const at=matches.indexOf(byKey.get(state.key));
      current=matches[Math.max(0,at)];
      offset=Math.floor(Math.max(0,at)/perPage)*perPage;
      paint();
    }
    function clear(){
      search.value=filter.value='';
      applyFilters();
    }
    function selectNote(key,read){
      const n=byKey.get(key);
      if(!n)return;
      pointerDown=false;
      current=n;state.key=key;
      if(read)state.mode='read';
      const i=matches.indexOf(n);
      if(i<0)clear();
      else if(!batch.includes(n)){offset=Math.floor(i/perPage)*perPage;paint();}
      else{
        for(const el of list.children)el.setAttribute('aria-pressed',el.dataset.nbPick===key);
        if(read)reveal(list.querySelector('[aria-pressed=true]'));
        display();
      }
      const input=body.querySelector('#pg-input');
      if(input)focusPageWriting();
      if(read){
        if(!input)body.querySelector('h2')?.focus({preventScroll:true});
        if(body.getBoundingClientRect().top<0)body.scrollIntoView({block:'start'});
      }
    }

    async function copyLink(note){
      // Keep a stable target across renames and same-title pages.
      const label=note.title.replace(/[\[\]]/g,'').trim();
      const link='[['+note.key+(label?'|'+label:'')+']]';
      try{
        await navigator.clipboard.writeText(link);
        announce('Link copied. Paste it into another note.');
      }catch{
        if(!shell.isConnected||dialog.open)return;
        modal('Copy note link','<label>Paste this link into another note<textarea readonly rows="3">'+esc(link)+'</textarea></label>');
        dialog.querySelector('textarea').select();
      }
    }
    // Avoid laying out a large graph for each intermediate keystroke.
    search.oninput=()=>{
      clearTimeout(pending);
      if(notes.length<2000||state.mode!=='graph')applyFilters();
      else pending=setTimeout(()=>{if(shell.isConnected)applyFilters();},75);
    };
    filter.onchange=applyFilters;
    // Hold any reflow caused by leaving an edited field until the click or
    // key press that left it has been handled.
    shell.addEventListener('pointerdown',()=>{
      pointerDown=true;
      const done=()=>{
        document.removeEventListener('pointerup',done,true);
        document.removeEventListener('pointercancel',done,true);
        setTimeout(()=>{pointerDown=false;if(!busy())flush();},0);
      };
      document.addEventListener('pointerup',done,{once:true,capture:true});
      document.addEventListener('pointercancel',done,{once:true,capture:true});
    },true);
    shell.addEventListener('focusout',()=>setTimeout(()=>{if(!busy())flush();},0));
    shell.onclick=event=>{
      const el=event.target.closest('button');
      if(!el)return;
      const d=el.dataset;
      if(d.nbView){
        state.mode=d.nbView;display();
        focusPageWriting();
        return;
      }
      if('nbNear' in d){
        nearby=!nearby;display();
        body.querySelector('[data-nb-near]').focus({preventScroll:true});
        return;
      }
      if('nbPin' in d)return sidebarPins.toggle(sidebarPins.forNote(current));
      if('nbCopy' in d)return copyLink(current);
      if(d.nbPick||d.nbRead)return selectNote(d.nbPick||d.nbRead,!!d.nbRead);
      if(d.nbStep){
        offset+=perPage*Number(d.nbStep);
        current=matches[offset];paint();
        list.firstElementChild.focus({preventScroll:true});
      }
      if(d.nbMore){
        const group=el.closest('.nb-links'),count=group.querySelectorAll('.nb-related').length;
        const parent=group.parentElement,index=[...parent.children].indexOf(group);
        group.outerHTML=connections(d.nbMore==='Links'?current.outgoing:current.incoming,d.nbMore,count+40);
        const panel=parent.children[index];
        panel.querySelectorAll('.nb-related')[count]?.focus();
      }
      if('nbClear' in d){clear();search.focus();}
      if('nbEdit' in d)editPage(current.id,id=>showNotes('page/'+id,state.mode));
      if('nbSave' in d){
        // Never add a second title: a matching quick-capture first line becomes
        // the single H1, and text already opening with its own H1 is kept as is.
        const text=current.text,head='# '+current.title;
        let out;
        if(current.type==='page'&&capturedTitleMatches(current.id))out=head+text.slice(text.search(/\r\n|\r|\n|$/));
        else if(text.split(/\r\n|\r|\n/,1)[0].trim()===head)out=text;
        else out=head+'\n\n'+text;
        // A full-size body gets no extra final newline, so reimport stays within 20,000 characters.
        const full=current.type==='page'&&text.length>=20000;
        studioExport(current.title,'md',out.endsWith('\n')||full?out:out+'\n');
      }
    };
    applyFilters();
  }
  paths.nbDownload='M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5';
