// Board positions belong to one desk. Content always comes from the live
// page, widget or work record. The viewport is deliberately device-local.
const infinityBoard=(()=>{
  const max=160, limit=1000000;
  const current=()=>p?.boards?.[pageKey()];
  const active=()=>['dashboard','records','page'].includes(screen)&&!draft&&workshopEngine.available&&!!current()?.active;
  const values=({id,x,y,w,h})=>({id,x,y,w,h});
  const same=(a,b)=>a&&b&&a.id===b.id&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;
  const findItem=(board,id)=>board.items.find(i=>i.id===id);
  const widgetKeys=desk=>desk.panels.flat();
  const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  const rect=i=>i&&validInt(i.id,1,2147483647)&&validInt(i.x,-limit,limit)&&validInt(i.y,-limit,limit)&&
    validInt(i.w,300,1800)&&validInt(i.h,200,1800);
  const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  const entry=(key,kind,id,x,y,w,h)=>({key,kind,id,x,y,w,h,manual:false,locked:false});
  const at=(v,min,max)=>Math.min(max,Math.max(min,v));
  const snap=n=>Math.round(n/8)*8;
  const sourceOK=src=>['claude','codex','paste','manual'].includes(src);
  const fail=msg=>{throw Error(msg||'Invalid Infinity Board data.')};
  function verify(config){
    const boards=config.boards;
    if(boards===undefined)return;
    if(!boards||typeof boards!=='object'||Array.isArray(boards))fail();
    for(const [page,b] of Object.entries(boards)){
      if(page&&!Object.hasOwn(config.pages||{},page))fail();
      if(typeof b?.active!=='boolean'||!Array.isArray(b.items)||b.items.length>max||
        !validInt(b.next,1,2147483647)||!Array.isArray(b.history)||b.history.length>8)fail();
      const keys=new Set(widgetKeys(page?config.pages[page]:config)), seen=new Set(),ids=new Set();
      for(const i of b.items){
        if(!rect(i)||i.id>=b.next||ids.has(i.id)||typeof i.key!=='string'||typeof i.locked!=='boolean'||typeof i.manual!=='boolean')fail();
        const token=i.kind+':'+i.key;
        if(seen.has(token))fail();
        ids.add(i.id);seen.add(token);
        if(i.kind==='widget'){if(!keys.has(i.key))fail()}
        else if(i.kind==='note'){if(!isChild(page)||i.key!==page)fail()}
        else if(i.kind==='page'){if(!isChild(i.key)||i.key===page)fail()}
        else if(i.kind!=='record'||!/^[a-zA-Z0-9_-]{1,100}$/.test(i.key))fail();
      }
      if(workshopEngine.available)workshopEngine.board(b.items,b.items);
      else if(b.items.some((a,j)=>b.items.slice(j+1).some(z=>overlap(a,z))))fail();
      for(const r of b.history){
        if(!sourceOK(r?.source)||typeof r.request!=='string'||!/^[0-9a-f]{32}$/.test(r.request)||
          !Array.isArray(r.changes)||!r.changes.length||r.changes.length>(r.source==='manual'?max:24))fail();
        const touched=new Set();
        for(const c of r.changes){
          if(!rect(c?.before)||!rect(c.after)||c.before.id!==c.after.id||typeof c.manual!=='boolean'||touched.has(c.before.id))fail();
          touched.add(c.before.id);
        }
      }
    }
  }
  function seed(desk,page,meta){
    const b={active:true,next:1,items:[],history:[]};
    const placements=workspaceDesign.seed(desk,meta);
    if(placements.length+Number(isChild(page))>max)fail('Use a page with at most 159 widgets.');
    const offset=isChild(page)?432:0;
    if(offset)b.items.push(entry(page,'note',b.next++,0,0,408,464));
    for(const t of placements){
      const i=entry(t.key,'widget',b.next++,offset+t.col*184,t.row*376,t.span*184-24,352);
      i.locked=t.locked;
      b.items.push(i);
    }
    workshopEngine.board(b.items,b.items);
    return b;
  }
  function provision(config){
    config.boards={};
    for(const [id,d] of [['',config],...Object.entries(config.pages)]){
      config.boards[id]=seed(d,id,config.design[id]);
    }
  }
  function spaceFor(items,x,y,w,h){
    x=at(snap(x),-limit,limit);y=at(snap(y),-limit,limit);
    const free=(x,y)=>Math.abs(x)<=limit&&Math.abs(y)<=limit&&!items.some(t=>overlap({x,y,w,h},t));
    if(free(x,y))return {x,y};
    // A first-fit search never nudges the work already on the board.
    for(const t of items){
      for(const [a,b] of [[t.x+t.w+24,t.y],[t.x,t.y+t.h+24],[t.x-w-24,t.y],[t.x,t.y-h-24]]){
        if(free(a,b))return {x:a,y:b};
      }
    }
    fail('Make some space on this board first.');
  }
  function reconcile(board,desk){
    const keys=new Set(widgetKeys(desk)),items=board.items.filter(i=>i.kind!=='widget'||keys.has(i.key));
    for(const i of items)if(i.kind==='widget')keys.delete(i.key);
    if(!keys.size&&items.length===board.items.length)return board;
    let next=board.next;
    for(const key of keys){
      if(items.length>=max)break;
      const [w,h]=cardFor(key).key==='database'?[832,544]:[432,352];
      const {x,y}=spaceFor(items,0,0,w,h);
      items.push(entry(key,'widget',next++,x,y,w,h));
    }
    return {...board,items,next,history:board.history.filter(r=>r.changes.every(c=>items.some(i=>i.id===c.after.id)))};
  }
  function saved(){
    if(!p.boards)return;
    for(const [page,b] of Object.entries(p.boards)){
      if(page&&!Object.hasOwn(p.pages,page))delete p.boards[page];
      else p.boards[page]=reconcile(b,page?p.pages[page]:p);
    }
    return Object.keys(p.boards).length?p.boards:undefined;
  }
  function duplicate(copies){
    const out={...p.boards};
    for(const [key,next] of copies){
      const original=out[key];
      if(!original)continue;
      const items=original.items.map((t,j)=>({...t,id:j+1,key:['page','note'].includes(t.kind)&&copies.has(t.key)?copies.get(t.key):t.key}));
      out[next]={items,active:original.active,next:items.length+1,history:[]};
    }
    return out;
  }
  function restore(config){
    verify(config);
    p.boards=config.boards||{};
  }
  function write(next){
    if(lifeProblem)fail(lifeProblem);
    const old=p.boards;
    p.boards={...old,[pageKey()]:next};
    if(!save()){p.boards=old;fail(lifeProblem||'Could not save this board. Back up this workspace and retry.')}
  }
  let viewport,gesture,review,applying=false;
  const locked=t=>t.locked||t.kind==='widget'&&!!p.design?.[pageKey()]?.locks?.includes(t.key);
  function rowFor(i){
    const r=find(i.key);
    return r&&!p.paused.includes(p.sources[r.mod])?r:null;
  }
  function unavailable(i){
    return i.kind==='page'?!Object.hasOwn(p.pages,i.key):i.kind==='record'?!rowFor(i):i.kind==='widget'&&suspended(i.key);
  }
  function label(i){
    if(unavailable(i))return i.kind==='widget'?'Paused widget':'Unavailable reference';
    if(i.kind==='widget')return describe(i.key).title;
    if(i.kind==='note')return 'Page note';
    return i.kind==='page'?pageTitle(i.key):rowFor(i).title;
  }
  function snapshot(){
    if(!active()||!viewport?.stage?.isConnected)return null;
    const b=current(),page=pageKey();
    const items=b.items.map(i=>({...values(i),kind:i.kind==='widget'?cardFor(i.key).key:i.kind,
      label:label(i),selected:viewport.selected.has(i.id),locked:locked(i)||unavailable(i),manual:i.manual}));
    const stamp=JSON.stringify([lifeRevision,items]);
    if(!review||review.b!==b||review.page!==page||review.owner!==p||review.stamp!==stamp)
      review={owner:p,page,b,stamp,token:lifeId(),since:Date.now()};
    const catalogue=p.live&&!widgetKeys(pageDesk()).length&&items.length<max?
      [...cards.values()].filter(c=>c.sources.every(k=>modules.has(k)&&!p.paused.includes(k))).map(({key,title})=>({key,title})):undefined;
    return {token:review.token,items,catalogue};
  }
  function checkedSnapshot(token){
    const s=snapshot();
    if(!s||s.token!==token||lifeWriting||lifeNext||lifeProblem||pageSaveTimer)fail('The board changed. Start a fresh design.');
    if(Date.now()-review.since>600000)fail('This design expired. Start a new request.');
    return s;
  }
  function preview(token,changes){
    const s=checkedSnapshot(token);
    if(!Array.isArray(changes)||!changes.length||changes.length>24)fail('Choose 1 to 24 items.');
    const edits=new Map();
    for(const c of changes){
      if(!rect(c)||Object.keys(c).length!==5||edits.has(c.id)||!s.items.some(t=>t.id===c.id))fail('Check the proposed item IDs, sizes and positions.');
      edits.set(c.id,c);
    }
    const after=s.items.map(t=>({...t,...edits.get(t.id)}));
    workshopEngine.board(s.items,after);
    if(after.every((t,j)=>same(t,s.items[j])))fail('These items are already in those positions. Try a different arrangement.');
    return after;
  }
  // An empty widget collection can get a first set from the public catalogue.
  // Existing notes and pins are obstacles only. Their contents never leave here.
  function previewNew(token,tiles){
    const s=checkedSnapshot(token),b=current(),seen=new Set();
    if(!s.catalogue||!Array.isArray(tiles)||!tiles.length||tiles.length>6||tiles.length+b.items.length>max)
      fail('Choose up to six widgets for an empty page with room for them.');
    const added=tiles.map((t,j)=>{
      const id=b.next+j,card=s.catalogue.find(c=>c.key===t?.key);
      if(!card||seen.has(t.key)||Object.keys(t).length!==5||!rect({...t,id}))fail('Choose distinct available widgets with valid sizes.');
      seen.add(t.key);
      const names=cards.get(t.key).sources.filter(k=>!p.sources.includes(k)).map(k=>modules.get(k).def[0]);
      return {...values({...t,id}),kind:t.key,label:card.title,manual:false,locked:false,selected:false,modules:names};
    });
    workshopEngine.board(added,added);
    if(added.some(t=>s.items.some(i=>overlap(i,t)))){
      const left=Math.min(...added.map(t=>t.x)),top=Math.min(...added.map(t=>t.y));
      const w=Math.max(...added.map(t=>t.x+t.w))-left,h=Math.max(...added.map(t=>t.y+t.h))-top;
      const spot=spaceFor(s.items,left,top,w,h);
      for(const t of added){t.x+=spot.x-left;t.y+=spot.y-top}
    }
    const after=s.items.concat(added);
    workshopEngine.board(after,after);
    return {after,added};
  }
  async function applyNew(token,tiles,{source,request}){
    if(applying||!sourceOK(source)||source==='manual'||!/^[0-9a-f]{32}$/.test(request))fail('Invalid board request.');
    const {added}=previewNew(token,tiles),b=current(),owner=p,page=pageKey(),desk=pageDesk();
    const sources=new Set(p.sources),panels=[[],[],[]];
    for(const t of added){
      for(const k of cards.get(t.kind).sources)sources.add(k);
      panels[newWidgetColumn(panels)].push(t.kind);
    }
    const items=b.items.concat(added.map(t=>entry(t.kind,'widget',t.id,t.x,t.y,t.w,t.h)));
    const boards={...saved(),[page]:{...b,next:b.next+added.length,items}};
    const fields={boards,sources:[...sources]};
    if(page)fields.pages={...p.pages,[page]:{...desk,panels}};
    else fields.panels=panels;
    applying=true;
    try{
      await workspaceDesign.persist(fields,lifeRevision);
      for(const k of sources)attach(k,owner);
      desk.panels=panels;
      owner.boards=boards;
      if(p===owner&&pageKey()===page&&active()){
        render();fit();
        announce('Added '+added.length+(added.length===1?' widget':' widgets')+' to this page');
      }
    }finally{applying=false}
  }
  function recorded(board,after,source,request){
    const changes=[],items=board.items.map((t,j)=>{
      const dest=after[j];
      if(same(t,dest))return t;
      changes.push({before:values(t),after:values(dest),manual:t.manual});
      return {...t,...values(dest),manual:source==='manual'||t.manual};
    });
    return {...board,items,history:[...board.history,{source,request,changes}].slice(-8)};
  }
  async function apply(token,changes,{source,request,allowed=[]}){
    if(applying)fail('An arrangement is already saving.');
    if(!sourceOK(source)||source==='manual'||!/^[0-9a-f]{32}$/.test(request))fail('Invalid board request.');
    const after=preview(token,changes),board=current();
    if(board.history.some(r=>r.request===request))fail('This arrangement has already been applied.');
    for(const t of board.items){
      if(t.manual&&!allowed.includes(t.id)&&changes.some(c=>c.id===t.id&&!same(t,c)))fail('Allow this manual position once to continue.');
    }
    const owner=p,page=pageKey(),boards={...saved(),[page]:recorded(board,after,source,request)};
    applying=true;
    try{
      await workspaceDesign.persist({boards},lifeRevision);
      owner.boards=boards;
      if(p===owner&&pageKey()===page&&active()){
        viewport.selected.clear();render();fit();
        announce('Board arranged. Undo restores the previous positions.');
      }
    }finally{applying=false}
  }
  function move(moves){
    const b=current(),before=b.items.map(t=>({...t,locked:locked(t)}));
    const after=workshopEngine.board(before,before.map(t=>moves.get(t.id)||t));
    if(after.every((t,j)=>same(t,b.items[j])))return;
    write(recorded(b,after,'manual',lifeId()));
    repaint();
  }
  function undo(index){
    const b=current(),r=b.history[index];
    if(!r)return;
    const items=b.items.slice();
    for(const c of r.changes){
      const j=items.findIndex(i=>i.id===c.before.id);
      if(j<0||!same(items[j],c.after)||locked(items[j]))fail('A moved item changed or is locked. Nothing was undone.');
      items[j]={...items[j],...values(c.before),manual:c.manual};
    }
    workshopEngine.board(items,items);
    write({...b,items,history:b.history.filter((_,j)=>j!==index)});
    repaint();fit();announce('Previous positions restored');
  }
  const symbols={infinity:'M12 12C9 7 7 6 5 6a6 6 0 0 0 0 12c3 0 5-3 7-6 2-3 4-6 7-6a6 6 0 0 1 0 12c-2 0-4-1-7-6Z',
    size:'M10 20 20 10m-3 10 3-3M4 16V4h12',outline:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
    unlock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0m-4 8v3',minus:'M4 12h16',fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M9 9h6v6H9z'};
  const glyph=k=>symbols[k]?'<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[k]+'"/></svg>':icon(k);
  const cmd=(k,text,g,cls='plain')=>'<button type="button" data-ib="'+k+'" class="'+cls+'"'+
    (g?' aria-label="'+esc(text)+'" title="'+esc(text)+'"':'')+'>'+(g?glyph(g):'')+'<span>'+text+'</span></button>';
  const small=(k,text,g)=>'<button type="button" data-ib="'+k+'" class="plain" aria-label="'+text+'" title="'+text+'">'+glyph(g)+'</button>';
  const trigger=()=>workshopEngine.available?'<button type="button" class="plain ib-switch" data-ib="board" title="Infinity Board" aria-label="Infinity Board">'+glyph('infinity')+'<span>Infinity Board</span></button>':'';
  function actions(here){
    return cmd('grid','Grid','home','cc-outline')+
      '<button type="button" data-library="" class="cc-outline" aria-label="Add widget" title="Add widget">'+icon('plus')+'<span>Add widget</span></button>'+
      newPageButton(here)+cmd('design','Design with AI','templates','cc-primary');
  }
  const ibq=sel=>work.querySelector(sel);
  const dlg=sel=>dialog.querySelector(sel);
  const viewportKey=()=>['bengkel.infinity.v1',p.key,pageKey(),narrow()?'small':'large'].join('.');
  function camera(){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(viewportKey()))}catch{}
    if(!saved||!Number.isFinite(saved.x)||!Number.isFinite(saved.y)||!Number.isFinite(saved.z)||
      Math.abs(saved.x)>limit+5000||Math.abs(saved.y)>limit+5000||saved.z<.00001||saved.z>2)return {x:0,y:0,z:1,outline:narrow(),fresh:true};
    return {x:saved.x,y:saved.y,z:saved.z,outline:!!saved.outline};
  }
  function remember(){
    if(!viewport)return;
    const {key,x,y,z,outline}=viewport;
    try{localStorage.setItem(key,JSON.stringify({x,y,z,outline}))}catch{}
  }
  const node=id=>ibq('[data-ib-id="'+id+'"]');
  function itemMarkup(t,n){
    const title=label(t),paused=unavailable(t),pin=['page','record'].includes(t.kind);
    const btn=(k,g,text,pressed)=>'<button type="button" class="plain" data-ib-'+k+'="'+t.id+'" title="'+esc(text)+'" aria-label="'+esc(text)+'"'+
      (pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+glyph(g)+'</button>';
    let content;
    if(paused)content='<p class="ib-missing">'+(pin?'This source was removed or paused.':'Resume the module to see this widget.')+'</p>';
    else if(t.kind==='widget')content=widget(t.key,0,n,1);
    else if(t.kind==='note')content=pageWriting(t.key);
    else{
      const row=t.kind==='record'?rowFor(t):null;
      const excerpt=(row?row.note:p.pages[t.key].note)||'';
      content='<div class="ib-reference"><small>'+icon(row?'layers':'file')+esc(row?p.modules[row.mod]?.[0]:'Linked page')+'</small>'+
        button(row?'item':'page-open',t.key,esc(title)+icon('arrow'),'plain')+
        (excerpt?'<p>'+esc(excerpt.slice(0,350))+'</p>':'')+'</div>';
    }
    const miniature=t.kind==='widget'&&!paused?widgetCharacter.picture(cardFor(t.key).key,true):'';
    return '<section class="ib-item" data-ib-id="'+t.id+'" aria-label="'+esc(title)+'">'+
      '<div class="ib-bar"><button type="button" class="plain" data-ib-grip="'+t.id+'" aria-label="Move '+esc(title)+'" title="Drag or use arrows to move. Alt + arrows resizes.">'+
      icon('grip')+'<span>'+String(n+1).padStart(2,'0')+'</span></button>'+
      btn('select','tick','Select '+title+' for arrangement',false)+'<span class="ib-spacer"></span>'+
      (pin?btn('unpin','minus','Unpin '+title):'')+btn('lock',locked(t)?'lock':'unlock',(locked(t)?'Unlock ':'Lock ')+title,locked(t))+
      btn('edit','layout','Position and size of '+title)+'</div>'+
      '<div class="ib-scroller">'+content+'</div>'+
      '<button type="button" data-ib-zoom="'+t.id+'" class="plain ib-peek" aria-label="Zoom in to '+esc(title)+'">'+
        (miniature||icon(t.kind==='record'?'pin':'file'))+'<span>'+esc(title)+'</span></button>'+
      btn('resize','size','Resize '+title)+'</section>';
  }
  function deck(){
    const b=current();
    p.boards[pageKey()]=reconcile(b,pageDesk());
    const items=current().items;
    return '<section class="ib-shell" aria-label="Infinity Board">'+
      '<div class="ib-toolbar"><strong>'+glyph('infinity')+' Infinity Board</strong>'+
      '<div class="ib-group">'+cmd('pin','Pin','pin')+cmd('undo','Undo','undo')+
      '<button type="button" data-ib="history" class="plain" title="Recent arrangements" aria-label="Recent arrangements">'+icon('clock')+'</button></div>'+
      '<div class="ib-group ib-showmap">'+small('minus','Zoom out','minus')+cmd('actual','100%')+small('plus','Zoom in','plus')+cmd('fit','Fit','fit')+'</div>'+
      cmd('outline','Outline','outline','cc-outline')+cmd('spatial','Spatial view','infinity','cc-outline')+'</div>'+
      '<div class="ib-filter"><input type="search" aria-label="Find a board item" placeholder="Find a board item"></div>'+
      '<div class="ib-stage" tabindex="0" aria-label="Board items. Drag the background to pan. Use the arrow keys on a grip to move an item.">'+
      '<div class="ib-pan" aria-hidden="true"></div><div class="ib-world">'+items.map(itemMarkup).join('')+'</div>'+
      (!items.length?'<div class="ib-empty">'+glyph('infinity')+'<h2>A board for this page</h2><p>Pin a page or a work item here, or choose Add widget above.</p>'+cmd('pin','Pin a reference','pin','cc-outline')+'</div>':'')+'</div>'+
      '<div class="ib-foot"><span class="ib-count"></span><span class="ib-tip"></span><span class="ib-selection"></span></div></section>';
  }
  function detach(){
    if(!viewport)return;
    viewport.observer?.disconnect();remember();gesture=null;review=null;viewport=null;
  }
  function mount(){
    const stage=ibq('.ib-stage');
    viewport={...camera(),key:viewportKey(),stage,world:ibq('.ib-world'),selected:new Set()};
    viewport.observer=new ResizeObserver(()=>{if(stage===viewport?.stage)transform()});
    viewport.observer.observe(stage);
    repaint();
    if(viewport.fresh)fit(true);
    else transform();
  }
  function transform(){
    const v=viewport;
    if(!v)return;
    const {stage,world,outline}=v;
    const dx=stage.clientWidth/2-v.x*v.z,dy=stage.clientHeight/2-v.y*v.z;
    world.style.transform=outline?'none':'translate('+dx+'px,'+dy+'px) scale('+v.z+')';
    stage.dataset.zoom=String(v.z);
    stage.style.setProperty('--ib-z',v.z);
    stage.classList.toggle('ib-overview',!outline&&v.z<.5);
    stage.style.backgroundPosition=dx+'px '+dy+'px';
    stage.style.backgroundSize=at(v.z*24,12,44)+'px '+at(v.z*24,12,44)+'px';
    ibq('[data-ib=actual] span').textContent=(v.z<.01?'<1':Math.round(v.z*100))+'%';
    ibq('[data-ib=plus]').disabled=v.z>=2;
    ibq('[data-ib=minus]').disabled=v.z<=.08;
  }
  function fit(initial=false){
    const v=viewport,list=current()?.items;
    if(!v||!list?.length)return;
    const left=Math.min(...list.map(t=>t.x)),top=Math.min(...list.map(t=>t.y));
    const width=Math.max(...list.map(t=>t.x+t.w))-left,height=Math.max(...list.map(t=>t.y+t.h))-top;
    const w=Math.max(80,v.stage.clientWidth-56),h=Math.max(120,v.stage.clientHeight-52);
    const z=Math.min(1,w/width,h/height);
    v.z=initial?Math.max(.62,z):z;
    v.x=left+Math.min(width,w/v.z)/2;v.y=top+Math.min(height,h/v.z)/2;
    transform();remember();
  }
  function zoom(z,cx=0,cy=0){
    const v=viewport,next=at(z,.08,2);
    v.x+=cx*(1/v.z-1/next);v.y+=cy*(1/v.z-1/next);
    v.z=next;transform();remember();
  }
  function focusItem(i){
    if(!viewport||!i)return;
    const v=viewport;
    if(v.outline){node(i.id)?.scrollIntoView({block:'nearest'});return}
    v.z=at(Math.min((v.stage.clientWidth-24)/i.w,(v.stage.clientHeight-24)/i.h),.65,1);
    v.x=i.x+Math.min(i.w,(v.stage.clientWidth-24)/v.z)/2;
    v.y=i.y+Math.min(i.h,(v.stage.clientHeight-24)/v.z)/2;
    transform();remember();
  }
  function reveal(key){
    if(!active()||!viewport)return false;
    const item=current().items.find(t=>t.kind==='widget'&&t.key===key);
    if(!item)return false;
    focusItem(item);
    return true;
  }
  function position(el,t){
    Object.assign(el.style,{left:t.x+'px',top:t.y+'px',width:t.w+'px',height:t.h+'px'});
  }
  function repaint(){
    const v=viewport,b=current(),outline=v.outline;
    v.stage.closest('.ib-shell').classList.toggle('ib-list',outline);
    for(const t of b.items){
      const el=node(t.id);
      if(!el)continue;
      position(el,t);
      const pinned=locked(t),mark=v.selected.has(t.id);
      el.classList.toggle('ib-picked',mark);
      el.classList.toggle('ib-fixed',pinned);
      const lock=el.querySelector('[data-ib-lock]');
      lock.innerHTML=glyph(pinned?'lock':'unlock');
      lock.setAttribute('aria-pressed',String(pinned));
      lock.setAttribute('aria-label',lock.title=(pinned?'Unlock ':'Lock ')+label(t));
      el.querySelector('[data-ib-select]').setAttribute('aria-pressed',String(mark));
      if(!outline)el.hidden=false;
    }
    const n=v.selected.size;
    ibq('.ib-count').textContent=b.items.length+(b.items.length===1?' item':' items');
    ibq('.ib-tip').textContent=outline?'Reading order follows this page.':'Drag the background to pan · Drag a grip to move';
    ibq('.ib-selection').innerHTML=n?cmd('clear',n+' selected ×')+(n>1?cmd('align','Align tops'):''):'';
    ibq('[data-ib=undo]').disabled=ibq('[data-ib=history]').disabled=!b.history.length;
    transform();
  }
  const warn=e=>announce(e.message||'Unable to move this item.');
  const itemId=el=>Number(el.closest('[data-ib-id]')?.dataset.ibId);
  const groupFor=t=>viewport.selected.has(t.id)?current().items.filter(x=>viewport.selected.has(x.id)):[t];
  function proposed(t,dx,dy,resize){
    const moves=new Map();
    for(const i of resize?[t]:groupFor(t)){
      if(locked(i))fail('Unlock the selected items before moving them.');
      moves.set(i.id,resize?{...i,w:at(i.w+dx,300,1800),h:at(i.h+dy,200,1800)}:{...i,x:i.x+dx,y:i.y+dy});
    }
    return moves;
  }
  function start(e){
    const v=viewport;
    if(!v||v.outline||gesture||e.button!==0||e.isPrimary===false||!v.stage.contains(e.target))return;
    const grip=e.target.closest('[data-ib-grip],[data-ib-resize]');
    if(!grip&&e.target!==v.stage&&!e.target.matches('.ib-pan'))return;
    const t=grip&&findItem(current(),itemId(grip));
    if(t&&locked(t))return announce('This position is locked.');
    const el=grip||v.stage;
    el.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,el,startX:e.clientX,startY:e.clientY,x:v.x,y:v.y,t,resize:grip?.hasAttribute('data-ib-resize')};
    v.stage.classList.add('ib-dragging');
    if(grip)grip.focus({preventScroll:true});
    e.preventDefault();
  }
  function drag(e){
    const g=gesture,v=viewport;
    if(!g||g.id!==e.pointerId)return;
    const dx=(e.clientX-g.startX)/v.z,dy=(e.clientY-g.startY)/v.z;
    if(!g.t){
      v.x=at(g.x-dx,-limit,limit);v.y=at(g.y-dy,-limit,limit);transform();return;
    }
    try{
      g.moves=proposed(g.t,snap(dx),snap(dy),g.resize);
      for(const [id,t] of g.moves)position(node(id),t);
      const blocked=current().items.some(i=>!g.moves.has(i.id)&&[...g.moves.values()].some(t=>overlap(i,t)));
      for(const [id] of g.moves)node(id).classList.toggle('ib-blocked',blocked);
    }catch(error){end(null);warn(error)}
  }
  function end(e){
    const g=gesture;
    if(!g||e&&e.pointerId!==g.id)return;
    gesture=null;
    const confirm=e?.type==='pointerup';
    if(g.el.hasPointerCapture(g.id))g.el.releasePointerCapture(g.id);
    viewport.stage.classList.remove('ib-dragging');
    if(!g.t){
      if(!confirm){viewport.x=g.x;viewport.y=g.y;transform()}
      remember();return;
    }
    if(!g.moves)return;
    for(const [id] of g.moves)node(id).classList.remove('ib-blocked');
    try{if(confirm)move(g.moves)}catch(error){warn(error)}
    repaint();
  }
  work.addEventListener('pointerdown',start);
  work.addEventListener('pointermove',drag);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])work.addEventListener(type,end);
  work.addEventListener('wheel',e=>{
    const v=viewport;
    if(!v||v.outline||!v.stage.contains(e.target)||gesture)return;
    if(e.ctrlKey||e.metaKey){
      e.preventDefault();
      const r=v.stage.getBoundingClientRect();
      zoom(v.z*Math.exp(-e.deltaY*.008),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
    }else if(e.shiftKey||e.deltaX||e.target.matches('.ib-pan')){
      if(e.target.closest('.ib-scroller')&&!e.shiftKey)return;
      e.preventDefault();
      v.x=at(v.x+(e.deltaX||(e.shiftKey?e.deltaY:0))/v.z,-limit,limit);
      if(!e.shiftKey)v.y=at(v.y+e.deltaY/v.z,-limit,limit);
      transform();remember();
    }
  },{passive:false});
  work.addEventListener('keydown',e=>{
    if(!viewport||dialog.open)return;
    if(gesture&&e.key==='Escape'){e.preventDefault();end(null);return}
    const g=e.target.closest('[data-ib-grip],[data-ib-resize]');
    if(!g&&e.target!==viewport.stage)return;
    const vec={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!vec)return;
    e.preventDefault();e.stopPropagation();
    const [dx,dy]=vec.map(n=>n*(e.shiftKey?48:8));
    if(!g){
      viewport.x+=dx*6/viewport.z;viewport.y+=dy*6/viewport.z;
      transform();remember();return;
    }
    const t=findItem(current(),itemId(g));
    try{
      move(proposed(t,dx,dy,e.altKey||g.hasAttribute('data-ib-resize')));
      const now=findItem(current(),t.id);
      announce(label(now)+' · '+now.x+', '+now.y+' · '+now.w+' × '+now.h);
    }catch(error){warn(error)}
  });
  work.addEventListener('focusin',e=>{
    if(!viewport||viewport.outline||gesture)return;
    const item=e.target.closest('[data-ib-id]');
    if(!item)return;
    const r=e.target.getBoundingClientRect(),v=viewport.stage.getBoundingClientRect();
    if(r.bottom<=v.top||r.top>=v.bottom||r.right<=v.left||r.left>=v.right)focusItem(findItem(current(),itemId(item)));
  });
  work.addEventListener('input',e=>{
    if(!viewport||!e.target.matches('.ib-filter input'))return;
    const query=e.target.value.trim().toLowerCase();
    let n=0;
    for(const t of current().items){
      const hidden=!label(t).toLowerCase().includes(query);
      node(t.id).hidden=hidden;if(!hidden)n++;
    }
    ibq('.ib-count').textContent=n?n+' of '+current().items.length:'No matching items';
  });
  function edit(t){
    const field=(name,text,min,max)=>'<label>'+text+'<input type="number" required name="'+name+'" min="'+min+'" max="'+max+'" step="1" value="'+t[name]+'"></label>';
    modal('Position and size','<form id="ib-place"><p>'+esc(label(t))+'</p><div class="ib-fields">'+
      field('x','Left',-limit,limit)+field('y','Top',-limit,limit)+field('w','Width',300,1800)+field('h','Height',200,1800)+
      '</div><p>Only this item moves. Use whole pixels and leave room for its neighbours.</p><p role="alert"></p>'+
      '<div class="ib-group">'+button('close','','Cancel','plain')+cmd('locate','Show on board','target','cc-outline')+
      (locked(t)?'<span>Position locked</span>':'<button type="submit" class="cc-primary">Apply</button>')+'</div></form>');
    dlg('[data-ib=locate]').onclick=()=>{dialog.close();viewport.outline=false;repaint();focusItem(t)};
    dlg('#ib-place').onsubmit=e=>{
      e.preventDefault();
      const next=values(t);
      for(const [k,val] of new FormData(e.target))next[k]=Number(val);
      try{move(new Map([[t.id,next]]));dialog.close();focusItem(next)}
      catch(error){dlg('#ib-place [role=alert]').textContent=error.message}
    };
  }
  function pin(){
    const b=current();
    if(b.items.length>=max)return announce('This board is full. Unpin a reference first.');
    modal('Pin to Infinity Board','<p>Link a page or work item from this workspace. Changes stay with the original.</p>'+
      '<input type="search" id="ib-search" placeholder="Search pages and work" aria-label="Search pages and work"><div class="ib-results"></div>');
    const field=dlg('#ib-search'),results=dlg('.ib-results'),used=new Set(b.items.map(i=>i.kind+':'+i.key));
    const matches=[];
    function filter(){
      matches.length=0;
      const q=field.value.trim().toLowerCase();
      const add=(kind,key,title)=>{
        if(!used.has(kind+':'+key)&&title.toLowerCase().includes(q))matches.push({kind,key,title});
      };
      for(const key of railKeys()){
        if(isChild(key)&&key!==pageKey())add('page',key,pageTitle(key));
        if(matches.length>=40)break;
      }
      for(const r of p.rows){
        if(matches.length>=60)break;
        if(!p.paused.includes(p.sources[r.mod]))add('record',r.id,r.title);
      }
      results.innerHTML=matches.map(({kind,title},j)=>button('ib-pin',j,icon(kind==='page'?'file':'layers')+
        '<span>'+esc(title)+'</span><small>'+(kind==='page'?'Page':'Work item')+'</small>'+icon('plus'),'plain')).join('')||
        '<p>No unpinned matches. Try a different search or create a page.</p>';
    }
    field.oninput=filter;filter();
    results.onclick=e=>{
      const btn=e.target.closest('[data-ib-pin]');
      if(!btn||b!==current())return;
      const {kind,key}=matches[+btn.dataset.ibPin],v=viewport;
      try{
        const {x,y}=spaceFor(b.items,v.x-180,v.y-112,360,224);
        const t=entry(key,kind,b.next,x,y,360,224);
        write({...b,next:b.next+1,items:b.items.concat(t)});
        dialog.close();render();focusItem(t);announce('Reference pinned');
      }catch(error){warn(error)}
    };
  }
  function design(){
    flushPageSave();review=null;
    return boardDesigner.open();
  }
  function history(){
    const list=current().history;
    modal('Recent arrangements','<p>Undo changes only the positions and sizes in that arrangement. Other edits stay in place.</p>'+
      '<div class="ib-results">'+list.map((r,j)=>button('ib-restore',j,
        icon('undo')+({claude:'Claude Code',codex:'Codex',manual:'Manual',paste:'Pasted proposal'})[r.source]+
        '<span>'+r.changes.length+' moved or resized</span>Undo','plain')).reverse().join('')+'</div><p id="ib-error" role="alert"></p>');
    dlg('.ib-results').onclick=e=>{
      const btn=e.target.closest('[data-ib-restore]');
      if(!btn)return;
      try{undo(+btn.dataset.ibRestore);dialog.close()}catch(error){dlg('#ib-error').textContent=error.message}
    };
  }
  function toggle(on){
    if(draft||work.querySelector('#cc-edit'))fail('Finish editing before switching views.');
    flushPageSave();
    const desk=pageDesk(),page=pageKey();
    const board=current()||seed(desk,page,p.design?.[page]);
    write({...board,active:on});
    render();
    ibq(on?'[data-ib=grid]':'[data-ib=board]')?.focus({preventScroll:true});
  }
  work.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(!el||draft||applying)return;
    const v=viewport,d=el.dataset,k=d.ib;
    try{
      if(k==='board'||k==='grid')return toggle(k==='board');
      if(!v||!active())return;
      const b=current(),t=findItem(b,itemId(el));
      if(k==='design')return design();
      if(k==='undo')return undo(b.history.length-1);
      if(k==='history')return history();
      if(k==='pin')return pin();
      if(k==='clear'){v.selected.clear();return repaint()}
      if(k==='align'){
        const items=b.items.filter(i=>v.selected.has(i.id)),y=Math.min(...items.map(t=>t.y));
        return move(new Map(items.map(t=>[t.id,{...values(t),y}])));
      }
      if(k==='outline'||k==='spatial'){
        v.outline=k==='outline';ibq('.ib-filter input').value='';
        repaint();remember();ibq(v.outline?'.ib-filter input':'[data-ib=outline]').focus({preventScroll:true});return;
      }
      if(k==='fit')return fit();
      if(k==='plus'||k==='minus'||k==='actual')return zoom(k==='actual'?1:v.z*(k==='plus'?1.25:.8));
      if(!t)return;
      if('ibZoom' in d){focusItem(t);node(t.id).querySelector('[data-ib-grip]').focus({preventScroll:true});return}
      if('ibEdit' in d||(!e.detail&&('ibGrip' in d||'ibResize' in d)))return edit(t);
      if('ibSelect' in d){
        if(v.selected.has(t.id))v.selected.delete(t.id);else v.selected.add(t.id);
        return repaint();
      }
      if('ibLock' in d){
        if(t.kind==='widget'&&p.design?.[pageKey()]?.locks?.includes(t.key))fail('This widget is locked in Grid. Unlock it there first.');
        write({...b,items:b.items.map(i=>i===t?{...i,locked:!i.locked}:i)});
        return repaint();
      }
      if('ibUnpin' in d){
        if(locked(t))fail('Unlock this reference before unpinning it.');
        write({...b,items:b.items.filter(i=>i!==t),history:b.history.filter(r=>!r.changes.some(c=>c.after.id===t.id))});
        render();announce('Reference unpinned. The original is unchanged.');return;
      }
      if('whMove' in d){
        e.stopImmediatePropagation();whClose(false);return edit(t);
      }
    }catch(error){warn(error)}
  },true);
  const hasRoom=(n,id=pageKey())=>(p?.boards?.[id]?.items.length||0)+n<=max;
  return {actions,trigger,active,verify,restore,saved,provision,duplicate,deck,mount,detach,design,snapshot,preview,apply,previewNew,applyNew,reveal,hasRoom,reconcile};
})();
