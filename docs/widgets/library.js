// A catalogue of definitions, never a preview of a person's private records.
// The compact Add widget dialog and this view share the same installer.
const widgetLibrary=(()=>{
  let selected,category,area,query,target;
  const featured=new Set(widgetTools.keys());
  const tabs={all:'All',work:'Work',new:'New',widgets:'Widgets',lists:'Task lists',picked:'Selected'};
  const isList=w=>w.key.startsWith('tasks-');
  const all=()=>[...cards.values()];
  const action=(name,label,cls='plain',value='',on)=>button('wl-'+name,value,label,cls,on);
  const node=name=>work.querySelector('#wl-'+name);
  const amount=n=>n+(n===1?' widget':' widgets');
  const clearHash=()=>{if(location.hash)try{history.replaceState(null,'',location.href.split('#')[0]);}catch{}};

  function begin(){
    selected=new Set();chosenStyles.clear();order='featured';available=false;
    category='all';area='';query='';
    // Keep the originating page even after the gallery temporarily hides it.
    const id=pageKey();
    const page=id&&!isFolder(id)?id:'';
    const example=location.hash.startsWith('#centre-')&&['dashboard','records','page'].includes(screen);
    target=p.live||example?{
      id:page, name:pageTitle(page), desk:page?p.pages[page]:p
    }:null;
  }

  const showcase=['focus','worldclock','palette','notepad','pos','countdown','habit','wheel','bookshelf','flashcards','sales','goal'];
  const tones=widgetFinish.tones;
  const everyday=['next','followups','timelog','capture','search','daily','recent','links','replies','expenses','quote','meetings','blocks','tasks-inbox','week','calendar','notepad','checklist',
    'matrix','database','focus','goal','insights','tasks','sticky'];
  let style='basic';
  const chosenStyles=new Map();
  const finishOf=key=>({style:chosenStyles.get(key)||style,tone:finishes.get(key)||'signal'});
  const finishes=new Map();
  let order='featured',available=false;
  const needs=w=>whNeeds(w,target?p:{sources:[],paused:[]});
  const quick={common:'Common',student:'Study',teacher:'Teaching',tutor:'Tutoring',shop:'Retail',small:'Operations',entrepreneur:'Marketing',freelance:'Client work',builder:'Software'};

  // Singular form of a word: goals→goal, categories→category, boxes→box, notes→note.
  const stem=s=>s.length<4?s:s.endsWith('ies')?s.slice(0,-3)+'y':/(sse|xe|che|she)s$/.test(s)?s.slice(0,-2):
    /(ss|us|is)$/.test(s)||!s.endsWith('s')?s:s.slice(0,-1);
  const split=v=>String(v==null?'':Array.isArray(v)?v.join(' '):v).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  // 2 = whole word (singular/plural-insensitive), 1 = the word starts with what was typed, 0 = no match.
  const hit=(words,t,s)=>words.some(x=>x===t||stem(x)===s)?2:words.some(x=>x.startsWith(t)||stem(x).startsWith(s))?1:0;
  // Every term must match; names and title words outrank aliases, which outrank descriptions and metadata.
  function relevance(w,terms){
    const title=split(w.title),aliases=split(w.aliases),key=split(w.key);
    const meta=[...split(w.help),...split(areas[w.role||'any']),...split(roles[w.role]),
      ...(w.sources||[]).flatMap(id=>split(modules.get(id)?.def[0]))];
    const stems=terms.map(stem);
    let total=title.map(stem).join(' ')===stems.join(' ')?200:0;
    for(let i=0;i<terms.length;i++){
      const t=terms[i],s=stems[i];
      const best=Math.max(
        key.length===1&&stem(key[0])===s?120:0,
        [0,30,70][hit(title,t,s)],
        [0,12,40][hit(aliases,t,s)],
        [0,2,8][hit(meta,t,s)]);
      // Continue matching fragments such as “pad” in “Notepad”, below word matches.
      if(!best&&![...title,...aliases,...meta].some(word=>word.includes(t)))return 0;
      total+=best||1;
    }
    return total;
  }

  function draw(head){
    work.innerHTML=head+
      '<h1 class="cc-reader" tabindex="-1">Widget library</h1>'+
      '<div class="wl-browse"><nav class="wl-categories" aria-label="Widget categories">'+
      Object.entries(tabs).map(([key,label])=>action('tab',label,'wl-tab',key,category===key)).join('')+
      Object.entries(quick).map(([key,label])=>action('area',label,'wl-tab',key,area===key)).join('')+
      '</nav><div class="wl-styles" role="group" aria-label="Style for new selections">'+
      action('style','Basic','wl-style','basic',style==='basic')+action('style','3D','wl-style','3d',style==='3d')+
      '</div><button class="plain" id="wl-filter" type="button" data-wl-filter aria-controls="wl-options" aria-expanded="false">'+
      '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor"><path d="M1 5H5M8 5H15M1 11H9M12 11H15"/><circle cx="6.5" cy="5" r="1.5"/><circle cx="10.5" cy="11" r="1.5"/></svg>Filter &amp; sort</button></div>'+
      '<div id="wl-options" hidden><label>Area<select id="wl-area"><option value="">All areas</option>'+
      Object.entries(areas).map(([id,label])=>'<option value="'+id+'"'+(area===id?' selected':'')+'>'+esc(label)+'</option>').join('')+
      '</select></label><label>Sort by<select id="wl-sort">'+
      Object.entries({featured:'Featured',new:'Newest first',az:'Name A–Z',za:'Name Z–A'}).map(([k,s])=>'<option value="'+k+'"'+(order===k?' selected':'')+'>'+s+'</option>').join('')+
      '</select></label><label><input type="checkbox" id="wl-available"'+(available?' checked':'')+'>Available to add</label>'+
      action('reset','Reset filters')+action('filter','Done','cc-primary')+'</div>'+
      '<div id="wl-status" class="cc-reader" role="status"></div>'+
      '<div id="wl-results"></div><div id="wl-tray" hidden>'+
      action('review','','plain')+action('clear','Clear','plain')+action('add','','cc-primary')+'</div>';
    const find=document.createElement('label');
    find.className='wl-find';
    find.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8.4" cy="8.4" r="5.8"/><path d="m13 13 5 5"/></svg>'+
      '<input type="search" id="wl-search" placeholder="Search widgets" aria-label="Search widgets and task lists" value="'+esc(query)+'">';
    work.querySelector('.wl-switch').after(find);
    results();
  }
  function preview(w,look){
    if(look==='basic'||(widgetTools.has(w.key)&&!widgetCharacter.hasArt(w.key)))return '<span aria-hidden="true" class="wl-art wl-basic">'+basicWidgets.preview(w)+'</span>';
    const obj=widgetCharacter.objectArt(w.key);
    const sample=obj||widgetTools.get(w.key)?.sample||librarySamples[w.key]||widgetCharacter.picture(w.key)||icon(w.symbol);
    return '<span aria-hidden="true" class="wl-art'+(obj?' wl-object':' wl-'+w.key)+'" data-area="'+esc(w.role||'any')+'">'+sample+'</span>';
  }
  function tile(w,installed){
    const already=installed.has(w.key),blocked=already&&!w.repeatable,on=selected.has(w.key);
    const state=blocked?'Added':on?'Selected':already?'Add another':'';
    const {tone,style:look}=finishOf(w.key),accent=tones[tone][1];
    const artTile=preview(w,look);
    const switcher=category==='picked'?'<button type="button" class="wl-flip" data-wl-flip="'+w.key+'" aria-label="Switch '+esc(w.title)+' to '+(look==='basic'?'3D':'Basic')+'">'+(look==='basic'?'Basic':'3D')+'<span aria-hidden="true">⇄</span></button>':'';
    const colours='<div class="wl-finishes" role="group" aria-label="'+esc(w.title)+' colour">'+
      Object.entries(tones).map(([k,[name,swatch]])=>'<button type="button" data-wl-tone="'+k+'" title="Use '+name+'" aria-label="Use '+esc(w.title)+' in '+name+'" aria-pressed="'+(tone===k)+'" style="--chip:'+swatch+'"></button>').join('')+'</div>';
    return '<div class="wl-item" data-finish="'+look+'" style="--object-accent:'+accent+'">'+
      '<button type="button" class="wl-card" data-wl-pick="'+esc(w.key)+'" aria-pressed="'+on+'"'+(blocked?' disabled':'')+'>'+
      artTile+'<span class="wl-copy"><strong>'+esc(w.title)+'</strong>'+
      '<span class="wl-caption">'+esc(areas[w.role||'any']||'General')+' &nbsp; / &nbsp; '+(isList(w)?'Task list':'Widget')+'</span></span>'+
      '<span class="wl-detail">'+esc(w.help)+needs(w)+'</span>'+
      '<span class="wl-mark">'+(state?'<small>'+state+'</small>':'')+icon(on||blocked?'tick':'plus')+'</span></button>'+colours+switcher+'</div>';
  }
  function filters(show){
    node('options').hidden=!show;
    node('filter').setAttribute('aria-expanded',String(show));
    if(!show)node('filter').focus({preventScroll:true});
  }
  function results(){
    const reviewing=category==='picked';
    work.querySelector('.wl-styles').hidden=reviewing;
    for(const b of work.querySelectorAll('[data-wl-style]'))b.setAttribute('aria-pressed',String(b.dataset.wlStyle===style));
    node('search').disabled=reviewing;
    node('area').disabled=reviewing;
    node('available').disabled=reviewing;
    for(const b of work.querySelectorAll('[data-wl-tab]')){
      b.setAttribute('aria-pressed',String(b.dataset.wlTab===category&&!area));
    }
    for(const b of work.querySelectorAll('[data-wl-area]'))b.setAttribute('aria-pressed',String(b.dataset.wlArea===area));
    node('filter').classList.toggle('wl-applied',Boolean(area||available||order!=='featured'));
    const terms=split(query);
    const installed=new Set(target?.desk?.panels.flat()||[]);
    const scores=new Map();
    const items=all().filter(w=>{
      if(reviewing)return selected.has(w.key);
      if(category==='work'&&!everyday.includes(w.key))return false;
      if(category==='new'&&!featured.has(w.key))return false;
      if(category==='lists'&&!isList(w)||category==='widgets'&&isList(w))return false;
      if(available&&installed.has(w.key)&&!w.repeatable)return false;
      if(area&&area!==(w.role||'any'))return false;
      if(!terms.length)return true;
      const score=relevance(w,terms);
      scores.set(w.key,score);
      return score>0;
    });
    const lead=category==='new'?[...featured].reverse():style==='basic'||category==='work'?everyday:showcase;
    const rank=w=>lead.includes(w.key)?lead.indexOf(w.key):lead.length+(featured.has(w.key)?0:isList(w)?2:1);
    if(order==='az'||order==='za')items.sort((a,b)=>a.title.localeCompare(b.title)*(order==='az'?1:-1));
    else if(order==='new')items.reverse().sort((a,b)=>Number(isList(a))-Number(isList(b)));
    else if(terms.length)items.sort((a,b)=>scores.get(b.key)-scores.get(a.key)||rank(a)-rank(b));
    else items.sort((a,b)=>rank(a)-rank(b));
    node('results').classList.toggle('wl-review',reviewing);
    node('results').innerHTML=items.length?'<div class="wl-grid">'+items.map(w=>tile(w,installed)).join('')+'</div>':
      '<div class="empty"><h2>'+(reviewing?'Nothing selected yet':'No matching tools')+'</h2><p>'+
      (reviewing?'Select widgets or task lists to review them here.':'Try a different search or choose another area.')+'</p>'+
      action('reset',reviewing?'Browse all':'Clear filters','cc-outline')+'</div>';
    selectionStatus(items.length);
  }
  function selectionStatus(count){
    work.querySelector('[data-wl-tab=picked]').textContent='Selected ('+selected.size+')';
    node('status').textContent=count+' results. '+selected.size+' selected.';
    get('status').textContent=count+' '+(count===1?'result':'results');
    const tray=node('tray');
    tray.hidden=!selected.size;
    tray.querySelector('[data-wl-review]').textContent=category==='picked'?'Browse all':selected.size+' selected';
    tray.querySelector('[data-wl-add]').textContent=target?'Add '+amount(selected.size):'Create workspace';
    tray.querySelector('[data-wl-add]').title=target?'Add to '+target.name:'Start with the selected tools';
  }
  function browse(tab,zone=''){
    category=tab;area=zone;query='';
    node('search').value='';node('area').value=zone;
    if(tab==='picked')filters(false);
    results();
    const active=zone?'[data-wl-area="'+zone+'"]':'[data-wl-tab="'+tab+'"]';
    const tabButton=work.querySelector(active);
    tabButton?.focus({preventScroll:true});
    tabButton?.scrollIntoView({block:'nearest',inline:'nearest'});
    window.scrollTo(0,0);
  }

  function install(){
    if(!selected.size)return;
    if(lifeProblem)return modal('Check workspace storage','<p>'+esc(lifeProblem)+'</p>');
    if(target){
      if(!infinityBoard.hasRoom(selected.size,target.id))return modal('Infinity Board is full','<p>Unpin a reference or choose fewer widgets.</p>');
      clearHash();
      const id=target.id;
      if(isChild(id))go('page',undefined,id,'');
      else if(id)go('records',moduleIndex(id));
      else go('dashboard');
    }else{
      const input=dialog.open&&dialog.querySelector('[name=wlName]');
      if(!input){
        let name='My workshop',i=2;
        while(taken(name))name='My workshop '+i++;
        modal('Create workspace',field('wlName','Workspace name',name,48,true)+
          '<p>Start with '+amount(selected.size)+'. You can add more later.</p><div class="actions">'+
          button('close','','Cancel','cc-outline')+action('create','Create workspace','cc-primary')+'</div>');
        dialog.querySelector('[name=wlName]').select();
        return;
      }
      const title=input.value.trim();
      input.setCustomValidity(!title?'Enter a workspace name.':taken(title)?'Choose another name.':'');
      if(!input.reportValidity())return;
      let n=Date.now();
      while(plans['desk-'+n])n++;
      const key='desk-'+n;
      register(key,'blank',title);
      attach('inbox',plans[key]);
      clearHash();
      choose(key,-1);
    }
    commitGallery({mode:'widgets',selected,appearances:new Map([...selected].map(key=>[key,finishOf(key)]))});
  }

  work.addEventListener('input',e=>{
    if(e.target.id==='wl-search'){query=e.target.value;results();}
  });
  work.addEventListener('change',e=>{
    if(e.target.id==='wl-area'){area=e.target.value;results();}
    if(e.target.id==='wl-sort'){order=e.target.value;results();}
    if(e.target.id==='wl-available'){available=e.target.checked;results();}
  });
  work.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&node('options')&&!node('options').hidden){e.preventDefault();filters(false);}
  });
  dialog.addEventListener('keydown',e=>{
    if(e.target.name==='wlName'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();install();}
  });
  root.addEventListener('click',e=>{
    const d=e.target.closest('button')?.dataset;
    if(!d||screen!=='packs'||!node('results'))return;
    if('wlFilter' in d)return filters(node('options').hidden);
    if(d.wlStyle){
      style=d.wlStyle;
      results();
      node('status').textContent=(style==='basic'?'Basic':'3D')+' for new selections. '+selected.size+' selected.';
      return;
    }
    if(d.wlFlip){
      chosenStyles.set(d.wlFlip,finishOf(d.wlFlip).style==='basic'?'3d':'basic');
      results();
      work.querySelector('[data-wl-flip="'+d.wlFlip+'"]').focus({preventScroll:true});
      return;
    }
    if(d.wlTone){
      const item=e.target.closest('.wl-item'),key=item.querySelector('[data-wl-pick]').dataset.wlPick;
      finishes.set(key,d.wlTone);
      item.style.setProperty('--object-accent',tones[d.wlTone][1]);
      for(const b of item.querySelectorAll('[data-wl-tone]'))b.setAttribute('aria-pressed',String(b.dataset.wlTone===d.wlTone));
      return;
    }
    if(d.wlArea)return browse('all',d.wlArea);
    if(d.wlTab)return browse(d.wlTab);
    if('wlReset' in d){
      order=node('sort').value='featured';available=node('available').checked=false;
      filters(false);return browse('all');
    }
    if('wlReview' in d)return browse(category==='picked'?'all':'picked');
    if('wlClear' in d){selected.clear();chosenStyles.clear();return browse('all');}
    if('wlAdd' in d||'wlCreate' in d)return install();
    if(d.wlPick){
      const key=d.wlPick;
      const previousStyle=finishOf(key).style;
      if(selected.has(key)){selected.delete(key);chosenStyles.delete(key);}
      else{selected.add(key);chosenStyles.set(key,style);}
      if(category==='picked'||previousStyle!==style)results();
      else{
        const b=e.target.closest('[data-wl-pick]'),on=selected.has(key);
        const already=target?.desk?.panels.flat().includes(key);
        b.setAttribute('aria-pressed',String(on));
        b.querySelector('.wl-mark').innerHTML=(on?'<small>Selected</small>':already?'<small>Add another</small>':'')+icon(on?'tick':'plus');
        selectionStatus(node('results').querySelectorAll('[data-wl-pick]').length);
      }
      (work.querySelector('[data-wl-pick="'+key+'"]')||work.querySelector('[data-wl-tab=picked]')).focus({preventScroll:true});
    }
  });
  return {begin,draw};
})();
