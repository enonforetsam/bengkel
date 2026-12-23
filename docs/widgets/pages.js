  // The centre owns the records. Individual module views and child pages own
  // only their layout, widget preferences, and page text. IDs never use titles.
  let currentPage='';
  const isChild=id=>typeof id==='string'&&/^page-[a-f0-9]{32}$/.test(id);
  const isFolder=id=>isChild(id)&&p.pages[id]?.kind==='folder';
  paths.folder='M3 5a1 1 0 0 1 1-1h5l2.5 3H20a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z';
  paths.folderPlus=paths.folder+'M9 13.5h6M12 10.5v6';
  const pageKey=()=>screen==='records'?p.sources[p.active]||'all':screen==='page'?currentPage:'';
  const newPageDesk=()=>({panels:[[],[],[]],settings:{},layout:readLayout({type:'grid',background:'plain'},[])});
  function pageDesk(){
    const id=pageKey();
    return id?(p.pages[id]??=newPageDesk()):p;
  }
  function pageTitle(id){
    return !id?p.title:id==='all'?'All work':p.pages[id]?.title||modules.get(id)?.def[0]||'Page';
  }
  const pageTools={'@notes':'All notes','@browse':'Kit marketplace','@create':'Create kit','@packs':'Template packs','@studio':'Project studio','@runs':'Agent runs','@data':'Data & kits'};
  function checkPages(cfg){
    if(cfg.pages===undefined)return;
    const pages=cfg.pages,roots=new Set(['','all',...cfg.sources]);
    if(!pages||Array.isArray(pages)||typeof pages!=='object')throw Error('Invalid pages');
    // Follow each chain once. A corrupt backup cannot introduce recursive navigation.
    const checked=new Set(roots);
    for(const [id,desk] of Object.entries(pages)){
      if(!id||!roots.has(id)&&!isChild(id)||!Array.isArray(desk?.panels)||desk.panels.length!==3||
         !desk.panels.every(Array.isArray))throw Error('Invalid page layout');
      const keys=desk.panels.flat();
      if(desk.kind==='folder'&&(!isChild(id)||keys.length||desk.note||cfg.boards?.[id]))throw Error('Invalid folder');
      if(new Set(keys).size!==keys.length||!keys.every(k=>typeof k==='string'&&cardFor(k)&&
        cardFor(k).sources.every(src=>roots.has(src))))throw Error('Invalid page widgets');
      if(!isChild(id))continue;
      if(!validCentreName(desk.title)||typeof desk.parent!=='string'||
         typeof desk.note!=='string'||desk.note.length>20000)throw Error('Invalid page');
      const path=new Set();
      for(let k=id;!checked.has(k);k=pages[k].parent){
        if(!isChild(k)||!Object.hasOwn(pages,k)||path.has(k))throw Error('Invalid page parent');
        path.add(k);
      }
      path.forEach(k=>checked.add(k));
    }
  }
  function loadPages(cfg){
    checkPages(cfg);
    for(const [id,desk] of Object.entries(cfg.pages||{})){
      const panels=desk.panels,settings={};
      for(const key of panels.flat())if(desk.settings?.[key])settings[key]=cleanSettings(desk.settings[key],key);
      p.pages[id]={panels,settings,layout:readLayout(desk.layout,panels)};
      if(isChild(id)){
        Object.assign(p.pages[id],{parent:desk.parent,title:desk.title.trim(),note:desk.note});
        if(Number.isSafeInteger(desk.capturedAt)&&desk.capturedAt>0&&desk.capturedAt<8640000000000000&&!desk.kind)p.pages[id].capturedAt=desk.capturedAt;
        if(Number.isSafeInteger(desk.editedAt)&&desk.editedAt>0&&desk.editedAt<8640000000000000&&!desk.kind)p.pages[id].editedAt=desk.editedAt;
        if(!desk.kind&&validLifeDate(desk.dailyDate))p.pages[id].dailyDate=desk.dailyDate;
        if(desk.kind==='folder')p.pages[id].kind='folder';
        if(!desk.parent&&['@pinned','@more'].includes(desk.section))p.pages[id].section=desk.section;
      }
    }
    if(Array.isArray(cfg.railOrder))p.railOrder=railKeys(cfg.railOrder);
    for(const [id,glyph] of Object.entries(cfg.pageIcons||{})){
      if((id==='all'||p.sources.includes(id)||Object.hasOwn(pageTools,id)||Object.hasOwn(p.pages,id))&&
          badgePicker.has(glyph))p.pageIcons[id]=glyph;
    }
  }
  function pagePath(id){
    const parts=[];
    while(id){
      parts.push(id);
      id=p.pages[id]?.parent;
    }
    return parts.reverse();
  }
  function openPage(id,widget=''){
    if(!id)return go('dashboard',-1,'','',widget);
    if(isChild(id)&&p.pages[id])return go('page',-1,id,isFolder(id)?'.pg-folder-title':undefined,widget);
    if(id==='all'||p.sources.includes(id))go('records',moduleIndex(id),'','',widget);
  }
  function updatePageHistory(to,index,child){
    if(lifeFollowingLink)return;
    const id=pageKey();
    const next=to==='page'?child:to==='records'?p.sources[index??p.active]||'all':'';
    // Keep the previous module in Back history when opening one of its children.
    // Fresh centre links and the gallery's own hash keep their original behaviour.
    const nested=location.hash.startsWith('#centre-')&&location.hash.includes('/');
    if(!nested&&!child&&!currentPage&&(!next||next==='all'))return;
    const address=key=>'#centre-'+p.key+(key?'/'+key:'');
    try{
      if(next&&id!==next&&location.hash!==address(id))history.replaceState(null,'',address(id));
      if(location.hash!==address(next))history.pushState(null,'',address(next));
    }catch{} // Some offline file viewers block history changes.
  }

  function updateRailCentre(){
    const name=p.title;
    const single=person.options.length<2;
    person.disabled=single;
    person.hidden=single;
    get('persona').innerHTML=centreBadge(p.appearance,true)+'<strong>'+esc(name)+'</strong>'+(single?'':icon('switcher'));
    const trigger=nav.querySelector('[data-rail-centre]');
    if(trigger)trigger.innerHTML=railCentreImage();
  }
  const railCentreImage=()=>p.appearance.glyph||p.appearance.logo||p.appearance.mark||p.appearance.emoji?
    centreBadge(p.appearance,true):icon('home');
  function pageImage(id){
    const glyph=p.pageIcons[id],m=modules.get(id);
    if(glyph)return badgePicker.image(glyph);
    if(isFolder(id))return icon('folder');
    return icon(m?moduleIcons[m.role][m.index]:({'@notes':'book','@browse':'shop','@create':'plus','@packs':'templates','@studio':'board','@runs':'runFlow','@data':'box',all:'layers'})[id]||'file');
  }
  function pageIconButton(id){
    const name=id?pageTools[id]||pageTitle(id):'Command centre';
    const action=id?'data-page-icon="'+id+'"':'data-rail-centre';
    return '<button type="button" class="pg-icon" '+action+' aria-haspopup="dialog" aria-expanded="false" '+
      'title="'+(draft?'Finish editing the layout to change icons':'Change icon')+'" aria-label="Change icon for '+esc(name)+'" '+
      (draft?'disabled':'')+'>'+(id?pageImage(id):railCentreImage())+'</button>';
  }
  function changePageIcon(trigger){
    if(draft)return;
    const id=trigger.dataset.pageIcon,owner=p;
    badgePicker.open(trigger,{glyph:p.pageIcons[id]},glyph=>{
      if(p!==owner||!trigger.isConnected)return 'This page has changed. Reopen the picker.';
      const icons={...p.pageIcons};
      if(glyph)icons[id]=glyph;
      else delete icons[id];
      if(!storePages(p.pages,icons)){
        return lifeProblem||'Could not save this icon. Try again.';
      }
      // Do not re-render open record forms or in-progress widget controls.
      root.querySelectorAll('[data-page-icon="'+id+'"],[data-page-mark="'+id+'"]').forEach(el=>el.innerHTML=pageImage(id));
      announce(glyph?'Icon updated':'Original icon restored');
    },'Choose icon for '+(pageTools[id]||pageTitle(id)));
  }

  const foldedPages=new WeakMap();
  function folded(){
    if(!foldedPages.has(p))foldedPages.set(p,new Set());
    return foldedPages.get(p);
  }
  // The designer can link folded pages, but must not offer hidden modules.
  function visibleRailKeys(){
    const keys=railKeys().filter(id=>!p.paused.includes(id));
    // All work already shows the whole task list on a new desk.
    if(p.sources.length===1&&p.sources[0]==='inbox'&&pageKey()!=='inbox'&&!keys.some(id=>railGroup(id)==='inbox'))
      return keys.filter(id=>id!=='inbox');
    return keys;
  }
  function railTree(){
    const here=pageKey(),children=new Map();
    for(const key of visibleRailKeys()){
      const parent=railGroup(key);
      if(!children.has(parent))children.set(parent,[]);
      children.get(parent).push(key);
    }
    function row(id,label,action,value,current=false,depth=0){
      const toggle=children.has(id)&&id?'<button type="button" class="pg-fold" data-page-fold="'+id+'" '+
        'aria-expanded="'+!folded().has(id)+'" aria-label="'+(isFolder(id)?'Contents of ':'Subpages of ')+esc(label)+'">'+icon('right')+'</button>':'';
      const grip=!draft&&(isChild(id)||modules.has(id))?railGrip(id,label):'';
      return '<div class="pg-row'+(isFolder(id)?' pg-folder':'')+'" data-rail-id="'+id+'" style="--pg-depth:'+Math.min(4,depth)+'">'+pageIconButton(id)+
        button(action,value,'<span>'+esc(label)+'</span>','entry',current)+toggle+(draft?'':railActions(id,label))+grip+'</div>';
    }
    function branch(parent,level=0){
      const stack=[];
      function descend(key,depth){
        const next=children.get(key)||[];
        for(let i=next.length-1;i>=0;i--)stack.push({id:next[i],depth});
      }
      descend(parent,level);
      let html='';
      while(stack.length){
        const {id,depth}=stack.pop();
        html+=isChild(id)?row(id,pageTitle(id),'page-open',id,here===id,depth):
          row(id,id==='runs'?'Code agent runs':pageTitle(id),'module',moduleIndex(id),here===id,depth);
        if(!folded().has(id))descend(id,depth+1);
      }
      return html;
    }
    return {row,branch,children};
  }
  function pageMenu(){
    closeRailActions?.();
    const here=pageKey(),{row,branch,children}=railTree();
    if(here&&children.get('@more')?.includes(pagePath(here)[0]))shownModules.add(p);
    const expanded=shownModules.has(p);
    nav.innerHTML=row('','Command centre','desk','',screen==='dashboard')+
      noteShortcuts()+
      row('@notes',pageTools['@notes'],'notes','',screen==='notes')+
      row('all','All work','module',-1,here==='all')+(folded().has('all')?'':branch('all',1))+
      button('pk-widgets','',icon('home')+'Widget library','wl-rail')+
      '<div class="rail-heading pg-section" data-pin-drop>Pinned'+
        '<button type="button" data-widget-picker aria-haspopup="dialog" aria-label="Pin a widget, page or note" title="Pin a widget, page or note">'+
        icon('plus')+'</button></div><div class="rail-pins"></div>'+
      '<div class="rail-heading pg-section" data-rail-group="">Pages<span class="pg-creators">'+
        '<button type="button" data-folder-new="" title="New folder" aria-label="New folder" aria-haspopup="dialog">'+icon('folderPlus')+'</button>'+
        button('page-new','',icon('plus')+'New page','entry pg-add')+'</span></div>'+branch('')+
      (children.has('@pinned')?'<div class="rail-heading rail-favourites" data-rail-group="@pinned">'+
        railGroups['@pinned']+'</div>'+branch('@pinned'):'')+
      (children.has('@more')?'<button type="button" data-rail-more-modules data-rail-group="@more" '+
        'aria-expanded="'+expanded+'" aria-controls="rail-modules">'+icon('right')+
        railGroups['@more']+'</button><div id="rail-modules"'+(expanded?'':' hidden')+'>'+branch('@more')+'</div>':'');
    sidebarPins.refresh();
    breadcrumb.draw(here);
  }

  // Keep a single set of page buttons. Move the oldest ancestors into the
  // disclosure first so the nearest parent stays one click away when it fits.
  const breadcrumb=(()=>{
    const place=get('place');
    let fold,more,parents;
    function close(restore=false){
      if(!parents||parents.hidden)return;
      parents.hidden=true;
      more.setAttribute('aria-expanded','false');
      if(restore)more.focus({preventScroll:true});
    }
    function fit(){
      if(!fold||!place.clientWidth)return;
      const active=document.activeElement;
      const list=fold.parentElement,current=list.lastElementChild;
      fold.hidden=false;
      fold.after(...parents.children);
      // Measure the complete trail once, with the current title capped by CSS.
      current.style.flexShrink='0';
      const items=Array.from(list.children).slice(2,-1);
      const width=el=>el.getBoundingClientRect().width;
      const widths=items.map(width);
      const available=width(list)-width(list.firstElementChild)-width(current);
      let needed=widths.reduce((sum,width)=>sum+width,0);
      let count=0;
      if(needed>available){
        needed+=width(fold);
        while(count<items.length&&needed>available)needed-=widths[count++];
      }
      current.style.flexShrink='';
      parents.append(...items.slice(0,count));
      fold.hidden=!count;
      if(!count)close();
      if((active===more&&!count)||(parents.hidden&&parents.contains(active)))
        (count?more:list.querySelector('.pg-home')).focus({preventScroll:true});
      else if(place.contains(active)&&active!==document.activeElement)active.focus({preventScroll:true});
    }
    new ResizeObserver(fit).observe(place);
    const dismiss=e=>{if(!fold?.contains(e.target))close()};
    document.addEventListener('pointerdown',dismiss);
    document.addEventListener('focusin',dismiss);
    place.addEventListener('keydown',e=>{
      if(!fold?.contains(e.target))return;
      if(e.key==='Escape'&&!parents.hidden){
        e.preventDefault();e.stopPropagation();close(true);return;
      }
      const links=[...parents.querySelectorAll('button')],i=links.indexOf(e.target);
      const next={ArrowDown:i+1,ArrowUp:i<=0?links.length-1:i-1,Home:0,End:links.length-1}[e.key];
      if(next===undefined||!links.length)return;
      e.preventDefault();
      if(parents.hidden)more.click();
      links[next%links.length].focus();
    });
    function rename(title){
      const current=place.querySelector('[aria-current=page]');
      current.textContent=current.title=title;
      if(fold)requestAnimationFrame(fit);
    }
    function draw(here){
      const tool=pageTools['@'+screen];
      const linked=!!here||screen==='notes'||screen==='studio';
      const title=here?pageTitle(here):tool||(['map','layers'].includes(screen)?'Architecture map':'Command centre');
      place.classList.toggle('pg-breadcrumb',linked);
      fold=more=parents=null;
      if(!linked){
        place.innerHTML='<strong aria-current="page">'+esc(title)+'</strong>';
        return;
      }
      const separator=icon('right');
      const path=pagePath(here).slice(0,-1);
      place.innerHTML='<ol role="list"><li><button type="button" class="pg-up pg-home" data-page-open="" '+
        'aria-label="Command centre" title="Command centre">'+icon('house')+'<span>Command centre</span></button>'+separator+'</li>'+
        '<li class="pg-overflow" hidden><button type="button" class="pg-more" aria-expanded="false" '+
        'aria-label="Show parent pages" aria-controls="pg-parents" title="Show parent pages">'+icon('more')+'</button>'+
        '<ol class="pg-parents" id="pg-parents" role="list" hidden></ol>'+separator+'</li>'+
        path.map(id=>{
          const name=esc(pageTitle(id));
          return '<li><button type="button" class="pg-up" data-page-open="'+esc(id)+'" title="'+name+'">'+name+'</button>'+separator+'</li>';
        }).join('')+'<li class="pg-here"><span aria-current="page" title="'+esc(title)+'">'+esc(title)+'</span></li></ol>';
      if(!path.length)return;
      fold=place.querySelector('.pg-overflow');
      more=fold.querySelector('button');
      parents=fold.querySelector('ol');
      more.onclick=()=>{
        if(!parents.hidden)return close(true);
        parents.hidden=false;
        more.setAttribute('aria-expanded','true');
        parents.querySelector('button').focus({preventScroll:true});
      };
      fit();
    }
    return {draw,rename};
  })();
  function newPageButton(id){
    const label=id&&!isFolder(id)?'New subpage':'New page';
    return '<button type="button" data-page-new="'+id+'" class="cc-outline" title="'+label+'">'+icon('file')+'<span>'+label+'</span></button>';
  }
  function pageHeading(id){
    const title=esc(pageTitle(id)),child=isChild(id);
    if(draft)return '<div class="bk-identity"><div><h1>Edit layout</h1><p>'+title+'</p></div></div>';
    const dup=child&&!isFolder(id)&&capturedTitleMatches(id);
    return '<div class="bk-identity pg-identity'+(dup?' pg-dup':'')+'">'+pageIconButton(id)+'<div><h1'+
      (dup?' aria-label="Page name: '+title+'"':'')+'>'+
      (child?pageTitleField()+tool('page-edit',id,'more','Page settings'):title)+'</h1>'+
      (child?'':'<p>'+esc(p.title)+'</p>')+'</div></div>';
  }
  const childrenOf=id=>railKeys().filter(k=>isChild(k)&&p.pages[k].parent===id);
  function pageLinks(id){
    const keys=childrenOf(id).filter(key=>id||(!p.pages[key]?.capturedAt&&!p.pages[key]?.dailyDate));
    let html=isChild(id)&&!draft?pageWriting(id):'';
    if(keys.length)html+='<nav class="pg-links" aria-label="Pages">'+keys.map(key=>
      button('page-open',key,'<i data-page-mark="'+key+'">'+pageImage(key)+'</i><span>'+esc(pageTitle(key))+'</span>'+icon('right'),'pg-link')
    ).join('')+'</nav>';

    return html;
  }

  function folderView(id){
    const items=childrenOf(id),counts=new Map();
    for(const child of Object.values(p.pages)){
      if(child.parent)counts.set(child.parent,(counts.get(child.parent)||0)+1);
    }
    const folders=items.filter(isFolder).length,pages=items.length-folders;
    const summary=[folders&&noteCount(folders,'folder'),pages&&noteCount(pages,'page')].filter(Boolean).join(' · ');
    const rows=items.map(key=>{
      const entry=p.pages[key],folder=isFolder(key);
      const preview=folder?noteCount(counts.get(key)||0,'item'):
        entry.note.trim().split('\n',1)[0].replace(/^#{1,6}\s+/,'').slice(0,160);
      const widgets=entry.panels.flat().length;
      const detail=preview||(widgets?noteCount(widgets,'widget'):'Page');
      return button('page-open',key,'<i data-page-mark="'+key+'">'+pageImage(key)+'</i>'+
        '<span><b>'+esc(entry.title)+'</b><small>'+esc(detail)+'</small></span>'+icon('right'),
        'pg-file'+(folder?' pg-directory':''));
    }).join('');
    paintWallpaper();
    work.innerHTML='<div class="headline" data-scene="plain"><div class="bk-identity pg-identity pg-directory">'+pageIconButton(id)+
      '<div><h1 class="pg-folder-title" tabindex="-1"><span>'+esc(pageTitle(id))+'</span>'+
      tool('page-edit',id,'more','Folder settings')+'</h1><p>'+(summary||'Folder')+'</p></div></div>'+
      '<div class="actions">'+button('folder-new',id,icon('folderPlus')+'New folder','plain')+newPageButton(id)+'</div></div>'+
      '<nav data-folder-view="'+id+'" aria-label="Folder contents">'+(rows||
        '<div class="pg-folder-empty">'+icon('folder')+'<h2>This folder is empty</h2>'+
        '<p>Create a page here or drag pages and folders onto this folder in the sidebar.</p></div>')+'</nav>';
    get('status').textContent=pageTitle(id)+' · '+noteCount(items.length,'item');
  }

  function newFolder(parent=''){
    if(draft)return announce('Finish editing the layout first.');
    const owner=p;
    modal('New folder','<form class="pg-editor">'+field('title','Folder name','',48,true)+
      '<small role="alert"></small><div class="actions">'+button('close','','Cancel','plain')+
      '<button type="submit" class="cc-primary">Create folder</button></div></form>');
    const form=dialog.querySelector('.pg-editor'),input=form.elements.title;
    input.focus();
    form.onsubmit=e=>{
      e.preventDefault();
      const title=input.value.trim(),error=message=>form.querySelector('[role=alert]').textContent=message;
      if(!validCentreName(title)){input.focus();return error('Enter a folder name.');}
      if(owner!==p||parent&&!isFolder(parent))return error('The destination changed. Reopen this folder.');
      const id='page-'+lifeId();
      const folder={...newPageDesk(),kind:'folder',title,parent,note:''};
      if(!storePages({...p.pages,[id]:folder}))return error(lifeProblem||'Could not create this folder.');
      openPage(id);
    };
  }

  function createPage(parent='',inNotes=false){
    if(draft)return announce('Finish editing the layout first.');
    if(!leaveEdit())return;
    flushPageSave();
    const id='page-'+lifeId();
    const page={...newPageDesk(),title:untitledPage,parent,note:'',editedAt:Date.now()};
    if(!storePages({...p.pages,[id]:page}))return announce(lifeProblem||'Could not create this page.');
    editBase=null;
    if(inNotes)showNotes('page/'+id,'read','#pg-title');
    else go('page',-1,id,'#pg-title');
  }

  function editPage(id,afterSave=openPage){
    if(draft){announce('Finish editing the layout first.');return}
    const previous=p.pages[id],owner=p,folder=isFolder(id);
    const current=previous.parent;
    const choices=['','all',...p.sources,...Object.keys(p.pages).filter(isChild)].filter(k=>
      (!p.paused.includes(k)||k===current)&&!pagePath(k).includes(id));
    const locations=choices.map(k=>'<option value="'+k+'" '+(k===current?'selected':'')+'>'+
      esc(k?pagePath(k).map(pageTitle).join(' / '):'Command centre')+'</option>').join('');
    modal(folder?'Folder settings':'Page settings',
      '<form class="pg-editor">'+field('title',folder?'Folder name':'Page name',previous.title,48,true)+
      '<label>Inside<select name="parent">'+locations+'</select></label>'+
      (folder?'':'<label>Note (optional)<textarea name="note" rows="4" maxlength="20000" placeholder="Write Markdown or link to [[Another note]]">'+
      '</textarea></label>')+'<small role="alert"></small><div class="actions">'+
      button('page-remove',id,folder?'Delete folder':'Delete page','plain')+button('close','','Cancel','plain')+
      '<button type="submit" class="cc-primary">Save changes</button></div></form>');
    const form=dialog.querySelector('.pg-editor');
    if(!folder)form.elements.note.value=previous.note;
    const original=form.elements.note?.value;
    form.elements.title.focus();
    // Escape and the header X ask before throwing away edits. The explicit
    // Cancel button stays a plain discard. Listeners remove themselves.
    const initial={title:form.elements.title.value,parent:form.elements.parent.value,note:original};
    let saved=false;
    const edited=()=>!saved&&(form.elements.title.value!==initial.title||form.elements.parent.value!==initial.parent||
      (!folder&&form.elements.note.value!==initial.note));
    const live=()=>dialog.open&&form.isConnected;
    const confirmed=()=>!edited()||confirm('Discard your unsaved changes?');
    // Chromium can fire a second, non-cancelable cancel after a dismissed
    // confirmation. Handle the key once before the native close request.
    const escape=e=>{
      if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||!live())return;
      e.preventDefault();
      if(!e.repeat&&confirmed())dialog.close();
    };
    dialog.addEventListener('keydown',escape);
    const off=()=>{
      dialog.removeEventListener('keydown',escape);
      dialog.removeEventListener('cancel',onCancel);
      dialog.removeEventListener('click',onX,true);
    };
    const onCancel=e=>{if(!live())return off();if(!confirmed())e.preventDefault();};
    const onX=e=>{
      if(!live())return off();
      if(e.target.closest?.('.dialog-head [data-close]')&&!confirmed()){e.preventDefault();e.stopImmediatePropagation();}
    };
    dialog.addEventListener('cancel',onCancel);
    dialog.addEventListener('click',onX,true);
    dialog.addEventListener('close',off,{once:true});
    form.onsubmit=event=>{
      event.preventDefault();
      const fields=new FormData(form),title=fields.get('title').trim(),target=fields.get('parent');
      const error=message=>form.querySelector('[role=alert]').textContent=message;
      if(!title){form.elements.title.focus();return error(folder?'Enter a folder name.':'Enter a page name.');}
      if(p!==owner||!choices.includes(target))return error('The workspace changed. Reopen settings.');
      const note=folder||fields.get('note')===original?previous.note:fields.get('note');
      const next={...previous,title,parent:target,note};
      if(!folder&&(previous.title!==title||previous.note!==note))next.editedAt=Date.now();
      if(previous.parent!==target)delete next.section;
      const pages=folder?{...p.pages,[id]:next}:pinPageLinks(id,{...p.pages,[id]:next});
      if(!pages)return error(pinLimit);
      if(!storePages(pages))return error(lifeProblem||'Could not save changes.');
      saved=true;
      pagePath(target).forEach(k=>folded().delete(k));
      afterSave(id);
      announce(folder?'Folder updated':'Page updated');
    };
  }

  // Resolve once, while the old title is still unique. Keep the displayed
  // labels and leave literal Markdown (code, fences and escapes) alone.
  const pinName=s=>s.trim().normalize().toLowerCase();
  const pinLimit='A linked page is too long to update safely. Shorten it before renaming this page.';
  function pinEdits(text,pin,oldTitle){
    const edits=[];
    for(const hit of wikiLinkRanges(text)){
      if(pinName(hit.target)!==pinName(oldTitle)||/^(?:page|work|lead|memory)\//i.test(hit.target)||
         pin.resolve(hit.target)!==pin.note)continue;
      const inner=text.slice(hit.at+2,hit.end-2),bar=inner.indexOf('|');
      const path=(bar<0?inner:inner.slice(0,bar)).trim(),alias=bar<0?'':inner.slice(bar+1);
      const frag=path.includes('#')?path.slice(path.indexOf('#')):'';
      edits.push({from:hit.at,to:hit.end,insert:'[['+pin.key+frag+'|'+(alias.trim()?alias:path)+']]'});
    }
    return edits;
  }
  function pinPageLinks(id,pages,editor=null){
    const oldTitle=p.pages[id]?.title;
    if(!oldTitle||isFolder(id)||!pages[id]||pinName(oldTitle)===pinName(pages[id].title))return pages;
    const index=noteIndex(false),key='page/'+id;
    const pin={key,note:index.byKey.get(key),resolve:index.resolve};
    if(!pin.note||pin.resolve(oldTitle)!==pin.note)return pages;
    let out=pages,self=[];
    for(const [target,desk] of Object.entries(pages)){
      if(!isChild(target)||isFolder(target)||!desk.note?.includes('[['))continue;
      const live=target===id&&editor;
      const edits=pinEdits(live?editor.state.doc.toString():desk.note,pin,oldTitle);
      if(!edits.length)continue;
      if(desk.note.length+edits.reduce((n,e)=>n+e.insert.length-(e.to-e.from),0)>20000)return null;
      if(live){self=edits;continue;}
      let note=desk.note;
      for(const e of edits.reverse())note=note.slice(0,e.from)+e.insert+note.slice(e.to);
      if(out===pages)out={...pages};
      out[target]={...desk,note};
    }
    if(self.length)editor.dispatch({changes:self});
    return out;
  }

  function storePages(pages,pageIcons=p.pageIcons,railOrder=p.railOrder,pins=p.pins,boards=p.boards){
    const previous={pages:p.pages,pageIcons:p.pageIcons,railOrder:p.railOrder,pins:p.pins,boards:p.boards};
    Object.assign(p,{pages,pageIcons,railOrder,pins,boards:{...boards}});
    if(save())return true;
    Object.assign(p,previous);
    if(lifeStore.desks[p.key])Object.assign(lifeStore.desks[p.key].config,previous,{pins:p.pins.map(i=>p.sources[i])});
    return false;
  }
  function removePage(id){
    const page=p.pages[id];
    if(!page||!isChild(id))return;
    const folder=isFolder(id);
    // Follow-ups widgets move to the Command centre. Everything else on the page goes with it.
    const WIDGET_CAP=100,plural=(n,w)=>n+' '+w+(n===1?'':'s');
    const kept=folder?[]:widgetTools.get('followups').held(page);
    const openItems=kept.reduce((n,k)=>n+k.open,0),doneItems=kept.reduce((n,k)=>n+k.done,0);
    const others=folder?0:page.panels.flat().length-kept.length;
    const room=WIDGET_CAP-p.panels.flat().length,blocked=kept.length>Math.max(room,0);
    let message=folder?'The contents of <b>'+esc(page.title)+'</b> will move up one level. All pages and notes will be kept.':
      'The note and layout for <b>'+esc(page.title)+'</b> will be deleted. Its subpages will move up one level. Workspace records will stay in All work.';
    if(kept.length)message+='</p><p><b>Kept:</b> '+plural(kept.length,'Follow-ups widget')+' with '+plural(openItems,'open item')+' and '+
      plural(doneItems,'completed item')+' will move to the Command centre. Open items stay in All work.';
    if(others)message+='</p><p><b>Deleted with this page:</b> '+plural(others,'other widget')+' and their data.';
    if(blocked)message+='</p><p role="alert"><b>Cannot delete yet.</b> The Command centre has room for '+plural(Math.max(room,0),'more widget')+
      ' ('+WIDGET_CAP+' in total), but '+plural(kept.length,'Follow-ups widget')+' need to move there. Remove some widgets from the Command centre first. Nothing was changed.';
    modal(folder?'Delete this folder?':'Delete this page?', '<p>'+message+'</p>'+
      '<div class="actions">'+button('close','','Cancel','plain')+(blocked?'':button('page-delete',id,folder?'Delete folder':'Delete page','cc-primary'))+'</div>');
    const confirm=dialog.querySelector('[data-page-delete]');
    if(!confirm)return;
    confirm.onclick=()=>{
      const moving=folder?[]:widgetTools.get('followups').held(p.pages[id]||page);
      if(moving.length&&draft)return modal('Could not delete page','<p>Finish editing the layout first. Nothing was changed.</p>');
      if(moving.length>Math.max(WIDGET_CAP-p.panels.flat().length,0))return modal('Could not delete page','<p>The Command centre has no room for '+
        plural(moving.length,'Follow-ups widget')+' ('+WIDGET_CAP+' widgets at most). Remove some widgets there first. Nothing was changed.</p>');
      const pages={...p.pages},icons={...p.pageIcons};
      for(const [key,desk] of Object.entries(pages))if(desk.parent===id)pages[key]={...desk,parent:page.parent,section:page.section};
      delete pages[id];delete icons[id];
      const before={panels:p.panels,settings:p.settings,layout:p.layout};
      if(moving.length){
        const panels=p.panels.map(col=>col.slice()),settings={...p.settings},layout={...p.layout,spans:{...p.layout.spans}};
        const used=new Set(panels.flat());
        for(const {key,col} of moving){
          let next=key;
          while(used.has(next)||Object.hasOwn(settings,next))next=key.replace(/-[0-9a-f]{32}$/,'')+'-'+lifeId();
          used.add(next);
          panels[col].push(next);
          if(page.settings?.[key])settings[next]=structuredClone(page.settings[key]);
          if(page.layout?.spans?.[key]!==undefined)layout.spans[next]=page.layout.spans[key];
        }
        // Saved grid cells only describe the old widget order, so let the grid place all widgets.
        delete layout.cells;
        Object.assign(p,{panels,settings,layout});
      }
      if(!storePages(pages,icons,p.railOrder.filter(key=>key!==id))){
        Object.assign(p,before);
        if(lifeStore.desks[p.key])Object.assign(lifeStore.desks[p.key].config,before);
        return modal('Could not delete page','<p>'+esc(lifeProblem)+' Nothing was changed.</p>');
      }
      if(pageKey()===id)openPage(page.parent);
      else{
        dialog.close();
        pageMenu();
        refreshPageLinks();
        if(moving.length)render();
        nav.querySelector('.entry[aria-pressed="true"]')?.focus({preventScroll:true});
      }
      announce(folder?'Folder deleted':moving.length?'Page deleted. Follow-ups moved to the Command centre':'Page deleted');
    };
  }
  root.addEventListener('click',e=>{
    const trigger=e.target.closest('button');
    if(!trigger)return;
    const d=trigger.dataset;
    if('pageIcon' in d)return changePageIcon(trigger);
    if('folderNew' in d)return newFolder(d.folderNew);
    if('pageNew' in d)return createPage(d.pageNew);
    if(d.pageEdit)return editPage(d.pageEdit);
    if(d.pageRemove)return removePage(d.pageRemove);
    if('pageOpen' in d)return openPage(d.pageOpen);
    if(d.pageFold){
      const hidden=folded(),id=d.pageFold;
      if(hidden.has(id))hidden.delete(id);else hidden.add(id);
      pageMenu();
      nav.querySelector('[data-page-fold="'+id+'"]')?.focus({preventScroll:true});
    }
  });
