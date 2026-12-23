  // Sidebar order is presentation data. Module positions in p.sources and
  // p.modules are foreign keys used by records and must never be rearranged.
  const railGroups={'@pinned':'Favourites','@more':'More modules','':'Pages'};
  const shownModules=new WeakSet();
  // Shortcuts are references. A page and its All notes entry share an identity
  // but remember which view was used to pin it. Widget keys are local to a page.
  const sidebarPins=(()=>{
    const desk=id=>id===''?p:Object.hasOwn(p.pages,id)?p.pages[id]:null;
    const forNote=n=>({note:n.key});
    const idOf=pin=>pin.note||(pin.key?'widget/'+pin.page+'/'+pin.key:'page/'+pin.page);
    const findPin=pin=>p.sidebarPins.findIndex(item=>idOf(item)===idOf(pin));
    const has=pin=>findPin(pin)!==-1;
    const label=pin=>has(pin)?'Unpin from sidebar':'Pin to sidebar';
    function noteTitle(key){
      const [type,id]=key.split('/');
      if(type==='page'&&isChild(id)&&!isFolder(id))return p.pages[id]?.title;
      if(type==='work')return find(id)?.title;
      if(type==='lead'){
        const lead=p.retail.leads.find(item=>String(item.id)===id);
        if(lead?.note.trim())return lead.name;
      }
      if(type==='memory')return p.assist.memory.find(item=>item.id===id)?.text.trim().split('\n')[0].slice(0,64);
    }
    function valid(pins){
      if(!Array.isArray(pins))return [];
      const result=[],seen=new Set();
      for(const entry of pins){
        const {page,key,note}=entry||{};
        let pin;
        if(typeof note==='string'&&/^(page|work|lead|memory)\/[\w.-]{1,100}$/.test(note)&&noteTitle(note)){
          pin={note};
        }else if(typeof page==='string'){
          if(typeof key==='string'&&!isFolder(page)&&desk(page)?.panels.some(col=>col.includes(key)))pin={page,key};
          else if(key===undefined&&isChild(page)&&desk(page))pin={page};
        }
        if(!pin||seen.has(idOf(pin)))continue;
        seen.add(idOf(pin));
        result.push(pin);
      }
      return result;
    }
    function details({page,key,note}){
      if(note)return {title:noteTitle(note),mark:icon('note'),owner:'All notes'};
      if(!key)return {title:pageTitle(page),mark:'<i data-page-mark="'+page+'">'+pageImage(page)+'</i>',owner:isFolder(page)?'Folder':'Page'};
      const card=cardFor(key),cfg=desk(page).settings[key]||{};
      if(p.paused.includes(page)||p.paused.includes(cfg.source)||card.sources.some(k=>p.paused.includes(k)))return;
      const title=cfg.title||whDefaultTitle(card,cfg.source);
      const mark=cfg.emoji?whEmojiMark(cfg.emoji):icon(widgetSymbols[key]||card.symbol);
      return {title,mark,owner:page?pageTitle(page):'Command centre'};
    }
    function updateCurrentNote(n){
      const button=work.querySelector('[data-nb-pin]');
      if(button&&n){
        const pin=forNote(n);
        button.title=label(pin);
        button.setAttribute('aria-label',button.title);
        button.setAttribute('aria-pressed',String(has(pin)));
      }
      for(const link of nav.querySelectorAll('[data-open-note]')){
        link.setAttribute('aria-pressed',String(link.dataset.openNote===n?.key));
      }
    }
    // Describe every shortcut. Same-named page or note shortcuts that point at
    // different pages show their parent path; unique ones stay compact. The
    // hover title and accessible names always carry the full breadcrumb.
    function views(){
      const items=p.sidebarPins.map(pin=>{
        const item=details(pin);
        if(!item)return null;
        const {page,key,note}=pin,id=note?(note.startsWith('page/')?note.slice(5):''):key?'':page;
        const view={pin,item,ref:'',context:item.owner,sub:key&&page?item.owner:'',tip:'',name:''};
        if(key){
          const trail=page&&p.pages[page]?pagePath(page).map(pageTitle):[item.owner];
          view.context=trail.join(' / ');
          view.tip=item.title+' · '+view.context;
          view.name=item.title+', in '+view.context;
        }else if(id&&p.pages[id]){
          const trail=pagePath(id).map(pageTitle),parents=trail.slice(0,-1);
          view.ref='p:'+id;
          view.context=parents.length?parents.join(' / '):'Top level';
          view.tip=trail.join(' / ')+(note?' · All notes':'');
          view.name=item.title+', '+(parents.length?'in '+view.context:'top level')+(note?', All notes':'');
        }else{
          view.ref='n:'+(note||id);
          view.tip=item.title+' · '+item.owner;
          view.name=item.title+', '+item.owner;
        }
        return view;
      });
      const refs=new Map();
      for(const view of items){
        if(!view?.ref)continue;
        const name=view.item.title.trim().toLowerCase();
        (refs.get(name)||refs.set(name,new Set()).get(name)).add(view.ref);
      }
      for(const view of items){
        if(view?.ref&&refs.get(view.item.title.trim().toLowerCase()).size>1)view.sub=view.context;
      }
      return items;
    }
    // Patch text in place so focus, the caret and pointer targets survive.
    function relabel(box){
      const list=views();
      for(const row of box.querySelectorAll('.rail-shortcut')){
        const view=list[row.dataset.pinIndex];
        if(!view)continue;
        const link=row.querySelector('[data-open-pin]'),{title}=view.item;
        const label=link.querySelector('.rail-pin-title');
        if(label.textContent!==title)label.textContent=title;
        let small=link.querySelector('small');
        if(view.sub){
          if(!small){small=document.createElement('small');label.parentNode.append(small);}
          if(small.textContent!==view.sub)small.textContent=view.sub;
        }else small?.remove();
        link.title=view.tip;
        link.setAttribute('aria-label',view.name);
        row.querySelector('[data-unpin]').setAttribute('aria-label','Unpin '+title+' from '+view.context);
        row.querySelector('[data-pin-grip]')?.setAttribute('aria-label','Move pinned '+title+(view.sub?', '+view.sub:''));
      }
    }
    function refresh(){
      const box=nav.querySelector('.rail-pins');
      if(!box)return;
      p.sidebarPins=valid(p.sidebarPins);
      const list=views();
      const currentOf=({page,key,note})=>note?screen==='notes'&&noteSelections.get(p)?.key===note:
        pageKey()===page&&(key?widgetView.key===key:!widgetView.key);
      const sig=JSON.stringify([draft?1:0,p.sidebarPins.map((pin,i)=>list[i]?[idOf(pin),list[i].item.mark,currentOf(pin)]:0)]);
      if(box.dataset.sig===sig&&box.childElementCount)relabel(box);
      else{
        box.dataset.sig=sig;
        box.innerHTML=list.map((view,index)=>{
          if(!view)return '';
          const {page,key,note}=view.pin,{mark,title}=view.item;
          const name=esc(title);
          const attrs=note?'data-open-note="'+esc(note)+'"':'data-rail-page="'+esc(page)+'"'+(key?' data-rail-widget="'+esc(key)+'"':'');
          const remove=key?'data-unpin-widget="'+esc(key)+'" data-rail-page="'+esc(page)+'"':'';
          return '<div class="rail-shortcut" data-pin-index="'+index+'">'+
            '<button type="button" data-open-pin '+attrs+' aria-pressed="'+currentOf(view.pin)+'" title="'+esc(view.tip)+
            '" aria-label="'+esc(view.name)+'">'+mark+
            '<span><span class="rail-pin-title">'+name+'</span>'+(view.sub?'<small>'+esc(view.sub)+'</small>':'')+'</span></button>'+
            '<button type="button" data-unpin '+remove+' title="Unpin from sidebar" aria-label="Unpin '+name+' from '+esc(view.context)+'">'+icon('close')+'</button>'+
            (draft||p.sidebarPins.length<2?'':'<button type="button" data-pin-grip aria-haspopup="dialog" aria-label="Move pinned '+name+
              (view.sub?esc(', '+view.sub):'')+'" aria-keyshortcuts="ArrowUp ArrowDown" title="Drag to reorder or click for options">'+icon('grip')+'</button>')+'</div>';
        }).join('');
      }
      const selected=noteSelections.get(p)?.key;
      if(screen==='notes'&&selected)updateCurrentNote({key:selected});
    }
    // A rename (page or folder) can change this row, its twins or any
    // descendant's path, so relabel every shortcut without re-rendering.
    function renamePage(){
      const box=nav.querySelector('.rail-pins');
      if(box)relabel(box);
    }
    function commit(next){
      const before=p.sidebarPins;
      p.sidebarPins=next;
      if(!save()){
        p.sidebarPins=before;
        if(lifeStore.desks[p.key])lifeStore.desks[p.key].config.sidebarPins=before;
        announce(lifeProblem||'Could not save sidebar pins.');
        return false;
      }
      refresh();
      return true;
    }
    function toggle(pin){
      if(draft)return announce('Finish editing the layout first.');
      const remove=has(pin);
      if(!commit(remove?p.sidebarPins.filter(item=>idOf(item)!==idOf(pin)):p.sidebarPins.concat(pin)))return false;
      if(pin.key&&pageKey()===pin.page){
        const option=work.querySelector('[data-wh-pin="'+pin.key+'"]');
        if(option)option.innerHTML=icon('pin')+label(pin);
      }
      if(!dialog.open)announce(remove?'Unpinned from sidebar':'Pinned to sidebar');
      return true;
    }
    function picker(){
      if(draft)return announce('Finish editing the layout first.');
      const tabs=['Widgets','Pages','Notes'];
      modal('Pin to sidebar','<div class="rail-picker"><div class="rail-tabs" role="group" aria-label="Pin type">'+
        tabs.map(name=>button('pin-tab',name,name,'plain',name==='Widgets')).join('')+'</div>'+
        '<input type="search" aria-label="Find a widget, page or note" placeholder="Search widgets">'+
        '<div class="rail-choices"></div><small role="status"></small></div>'+
        '<div class="actions">'+button('close','','Done','cc-primary')+'</div>');
      const box=dialog.querySelector('.rail-picker'),search=box.querySelector('input'),list=box.querySelector('.rail-choices');
      const pages=railKeys().filter(isChild);
      let choices,notes,limit;
      function switchTab(tab){
        for(const b of box.querySelectorAll('[data-pin-tab]'))b.setAttribute('aria-pressed',String(b.dataset.pinTab===tab));
        if(tab==='Notes'){
          notes??=Array.from(noteIndex(false).byKey.values(),n=>({pin:forNote(n),title:n.title,owner:n.source}));
          choices=notes;
        }else if(tab==='Pages'){
          choices=pages.map(page=>({pin:{page},title:pageTitle(page),owner:pageTitle(p.pages[page].parent)}));
        }else{
          choices=[];
          for(const page of ['','all',...railKeys()]){
            if(isFolder(page))continue;
            for(const key of desk(page)?.panels.flat()||[]){
              const pin={page,key},item=details(pin);
              if(item)choices.push({pin,...item});
            }
          }
        }
        search.placeholder='Search '+tab.toLowerCase();
        search.value='';search.oninput();
        if(!narrow())search.focus();
      }
      function draw(){
        const query=search.value.trim().toLowerCase(),pins=new Set(p.sidebarPins.map(idOf));
        let html='',count=0;
        for(const [i,{pin,title,owner,mark}] of choices.entries()){
          if(query&&!(title+' '+owner).toLowerCase().includes(query))continue;
          if(++count>limit){html+=button('pin-more','','Show more','plain');break;}
          const attrs=pin.key?' data-pick-widget="'+pin.key+'" data-rail-page="'+pin.page+'"':'';
          html+='<button type="button" data-pin-choice="'+i+'"'+attrs+' aria-pressed="'+pins.has(idOf(pin))+'">'+
            (mark||(pin.note?icon('note'):details(pin).mark))+'<span>'+esc(title)+' <small>'+esc(owner)+'</small></span>'+icon('pin')+'</button>';
        }
        list.innerHTML=html||'<p>'+(query?'No matching items.':'Nothing to pin here yet.')+'</p>';
      }
      search.oninput=()=>{limit=80;draw();list.scrollTop=0;};
      box.onclick=e=>{
        const b=e.target.closest('button');
        if(!b)return;
        if(b.dataset.pinTab)return switchTab(b.dataset.pinTab);
        if('pinMore' in b.dataset){
          const first=limit;
          limit+=80;draw();
          list.children[first]?.focus();
        }else if('pinChoice' in b.dataset){
          const pin=choices[b.dataset.pinChoice].pin;
          if(toggle(pin))b.setAttribute('aria-pressed',String(has(pin)));
          else box.querySelector('[role=status]').textContent=lifeProblem||'Could not save sidebar pins.';
        }
      };
      switchTab('Widgets');
    }
    nav.addEventListener('click',e=>{
      const action=e.target.closest('[data-open-pin],[data-unpin],[data-widget-picker]');
      if(!action)return;
      if(action.hasAttribute('data-widget-picker'))return picker();
      const pin=p.sidebarPins[action.closest('.rail-shortcut').dataset.pinIndex];
      if(action.hasAttribute('data-unpin')){
        if(toggle(pin))nav.querySelector('[data-widget-picker]').focus({preventScroll:true});
        return;
      }
      if(draft||work.querySelector('form'))return announce('Finish or cancel your edits before opening a shortcut.');
      if(pin.note)showNotes(pin.note);
      else openPage(pin.page,pin.key);
    });
    const indexOf=row=>Number(row.dataset.pinIndex);
    const info=index=>details(p.sidebarPins[index]);
    function hit(index,el,y){
      // A null index is a page or folder coming from the tree. Include the
      // small gap below the last shortcut in the end-of-list drop target.
      const end=el.classList.contains('rail-pins');
      const target=end?el.lastElementChild:el.closest('.rail-shortcut');
      if(!target){
        const heading=end?nav.querySelector('[data-pin-drop]'):el.closest('[data-pin-drop]');
        if(index===null&&heading)return {target:heading,where:{pin:true,side:'inside'}};
        return;
      }
      const ref=indexOf(target),rect=target.getBoundingClientRect();
      if(ref===index)return;
      const fraction=(y-rect.top)/rect.height;
      const after=index!==null&&Math.abs(fraction-.5)<.08?ref>index:fraction>.5;
      return {target,where:{pin:true,ref,side:after?'after':'before'}};
    }
    // The tree and the shortcuts use the same insertion markers. Only the
    // shortcut array changes here, even when the source is a whole folder.
    function move(index,{ref,side},page){
      if(draft||ref!==undefined&&!p.sidebarPins[ref])return;
      if(index===ref)return announce('Already pinned here');
      const next=p.sidebarPins.slice(),anchor=next[ref];
      // Preserve the All notes destination if the page already has a reader pin.
      const item=index===-1?{page}:next.splice(index,1)[0];
      const target=anchor?next.indexOf(anchor)+(side==='after'?1:0):next.length;
      next.splice(target,0,item);
      if(target!==index&&!commit(next))return;
      const row=nav.querySelector('[data-pin-index="'+target+'"]');
      const control=row?.querySelector(page?'[data-open-pin]':'[data-pin-grip]');
      control?.focus({preventScroll:true});
      control?.scrollIntoView({block:'nearest'});
      announce((index===-1?'Pinned ':'')+info(target).title+' · Position '+(target+1)+' of '+next.length);
    }
    function pinPage(page,where){
      if(isChild(page)&&p.pages[page])move(findPin({page}),where,page);
    }
    function steps(index){
      const rows=[...nav.querySelectorAll('[data-pin-index]')].map(indexOf),at=rows.indexOf(index);
      const actions={};
      if(at>0)actions.ArrowUp={ref:rows[at-1],side:'before'};
      if(at+1<rows.length)actions.ArrowDown={ref:rows[at+1],side:'after'};
      return actions;
    }
    function options(index){
      const actions=steps(index);
      const controls=Object.keys(actions).map(key=>button('rail-step',key,key==='ArrowUp'?
        icon('up')+'Move up':icon('down')+'Move down','cc-outline')).join('');
      modal('Move '+info(index).title,'<div class="rail-options"><div class="rail-steps">'+controls+'</div></div>');
      dialog.querySelector('.rail-steps').onclick=e=>{
        const dest=actions[e.target.closest('[data-rail-step]')?.dataset.railStep];
        if(dest){dialog.close();move(index,dest);}
      };
    }
    nav.addEventListener('keydown',e=>{
      if(!e.target.matches('[data-pin-grip]')||e.altKey||e.metaKey||e.ctrlKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const index=indexOf(e.target.closest('.rail-shortcut')),dest=steps(index)[e.key];
      if(dest)move(index,dest);
    });
    return {valid,refresh,renamePage,updateCurrentNote,label,forNote,toggle,hit,move,pinPage,options,info,indexOf};
  })();
  nav.addEventListener('click',event=>{
    if(event.target.closest('[data-rail-note]'))return createPage('',true);
    const toggle=event.target.closest('[data-rail-more-modules]');
    if(!toggle)return;
    const open=!shownModules.has(p);
    if(open)shownModules.add(p);else shownModules.delete(p);
    toggle.setAttribute('aria-expanded',String(open));
    nav.querySelector('#rail-modules').hidden=!open;
  });
  function railKeys(order=p.railOrder){
    const known=new Set([...p.sources,...Object.keys(p.pages).filter(isChild)]);
    const keys=[];
    for(const id of order)if(known.delete(id))keys.push(id);
    return keys.concat([...known]);
  }
  function railGroup(id){
    if(!isChild(id))return pinned(moduleIndex(id))?'@pinned':'@more';
    const desk=p.pages[id];
    // Keep a paused module's pages reachable until the module is resumed.
    return p.paused.includes(desk.parent)?'':desk.parent||desk.section||'';
  }
  function railGrip(id,label){
    const hint=isChild(id)?'Drag to an edge to reorder or the middle to nest. Click for move options.':'Drag to move or click for options';
    return '<button type="button" data-rail-grip="'+id+'" aria-haspopup="dialog" aria-label="Move '+esc(label)+
      '" title="'+hint+'" aria-keyshortcuts="ArrowUp ArrowDown'+
      (isChild(id)?' ArrowLeft ArrowRight':'')+'">'+icon('grip')+'</button>';
  }

  (()=>{
    const groupName=key=>railGroups[key]||pageTitle(key);
    const isSection=key=>Object.hasOwn(railGroups,key);
    const grip=id=>nav.querySelector('[data-rail-grip="'+id+'"]');
    const movable=id=>isChild(id)?!!p.pages[id]:p.sources.includes(id)&&!p.paused.includes(id);
    function accepts(id,group){
      if(!isChild(id))return group==='@pinned'||group==='@more';
      if(isSection(group))return true;
      return (group==='all'||movable(group))&&!pagePath(group).includes(id);
    }
    function beside(id,ref,side){
      if(!movable(ref)||ref===id)return;
      const group=railGroup(ref);
      if(accepts(id,group))return {group,ref,side};
    }
    function inside(id,group){
      if(accepts(id,group))return {group,side:'inside'};
    }
    function siblings(id){
      const group=railGroup(id);
      return railKeys().filter(k=>!p.paused.includes(k)&&railGroup(k)===group);
    }
    function arrows(id){
      const peers=siblings(id),i=peers.indexOf(id);
      const prev=peers[i-1],parent=railGroup(id);
      return {
        ArrowUp:beside(id,prev,'before'),ArrowDown:beside(id,peers[i+1],'after'),
        ArrowRight:prev&&isChild(id)?inside(id,prev):null,
        ArrowLeft:isChild(id)&&parent?(isChild(parent)?beside(id,parent,'after'):inside(id,'')):null
      };
    }
    function describeDrop({group,ref,side,pin},shortcut){
      if(pin){
        if(ref===undefined)return 'Pin to sidebar';
        const position=side==='before'?'Before ':'After ';
        return (shortcut?position:'Pin '+position.toLowerCase())+sidebarPins.info(ref).title;
      }
      if(ref)return (side==='before'?'Before ':'After ')+pageTitle(ref);
      if(!group)return 'Move to top level';
      return (isSection(group)?'Move to ':'Inside ')+groupName(group);
    }
    function move(id,where){
      if(!where||draft||!movable(id))return;
      const {group,ref,side}=where;
      if(!accepts(id,group)||ref&&(!movable(ref)||ref===id||railGroup(ref)!==group))return;
      const order=railKeys().filter(k=>k!==id);
      const index=ref?order.indexOf(ref)+(side==='after'?1:0):order.length;
      order.splice(index,0,id);
      let pins=p.pins,pages=p.pages;
      if(isChild(id)){
        const desk={...pages[id],parent:isSection(group)?'':group};
        if(group&&isSection(group))desk.section=group;
        else delete desk.section;
        pages={...pages,[id]:desk};
      }else{
        const i=moduleIndex(id);
        if(pinned(i)!==(group==='@pinned'))pins=pinned(i)?pins.filter(n=>n!==i):pins.concat(i);
      }
      if(!storePages(pages,p.pageIcons,order,pins)){
        announce(lifeProblem||'Could not save sidebar changes.');
        return;
      }
      // Reveal the destination, preserving the moved branch's own disclosure.
      pagePath(id).slice(0,-1).forEach(key=>folded().delete(key));
      if(railGroup(pagePath(id)[0])==='@more')shownModules.add(p);
      // Preserve the current URL, unsaved inputs, focus view and widget state.
      pageMenu();
      if(!isChild(id)){
        const pin=work.querySelector('[data-pin="'+moduleIndex(id)+'"]');
        if(pin)pin.innerHTML=icon('pin')+(pinned(p.active)?'Unpin':'Pin');
        const field=get('layout')?.elements.namedItem('pin'+moduleIndex(id));
        if(field)field.checked=pinned(moduleIndex(id));
        if(screen==='layers')assembly();
      }else refreshPageLinks();
      const control=grip(id);
      control?.focus({preventScroll:true});
      control?.scrollIntoView({block:'nearest'});
      announce(pageTitle(id)+' moved '+(ref?side+' '+pageTitle(ref):'to '+groupName(group)));
    }

    // The grip doubles as a single-click alternative to dragging.
    function options(id){
      const choices=arrows(id);
      const labels={ArrowUp:'Move up',ArrowDown:'Move down',ArrowLeft:'Move out',ArrowRight:'Nest under previous'};
      const symbols={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
      const buttons=Object.entries(choices).filter(([,dest])=>dest).map(([key,dest])=>
        button('rail-step',key,icon(symbols[key])+labels[key],'cc-outline')).join('');
      const groups=Object.keys(railGroups);
      if(isChild(id))groups.push('all',...railKeys().filter(key=>movable(key)));
      const entries=groups.filter(key=>accepts(id,key)).map(key=>{
        const text=isSection(key)?groupName(key):pagePath(key).map(pageTitle).join(' / ');
        return '<option value="'+key+'" '+(key===railGroup(id)?'selected':'')+'>'+esc(text)+'</option>';
      }).join('');
      modal('Move '+pageTitle(id),'<div class="rail-options">'+(buttons?'<div class="rail-steps">'+buttons+'</div>':'')+
        '<label>Move to<select name="destination">'+entries+'</select></label><small>'+
        (isFolder(id)?'The folder and everything inside it will move together.':
          isChild(id)?'The page and its subpages will move together.':'The module keeps its records and pages.')+
        '</small><div class="actions">'+button('close','','Cancel','plain')+
        button('rail-send','','Move to end','cc-primary')+'</div></div>');
      const box=dialog.querySelector('.rail-options');
      const destination=box.querySelector('select');
      destination.onchange=()=>{
        box.querySelector('[data-rail-send]').textContent=destination.value===railGroup(id)?'Move to end':'Move';
      };
      box.onclick=e=>{
        const action=e.target.closest('[data-rail-step],[data-rail-send]');
        if(!action)return;
        const dest=action.dataset.railStep?choices[action.dataset.railStep]:inside(id,destination.value);
        dialog.close();
        move(id,dest);
      };
    }
    nav.addEventListener('click',event=>{
      const handle=event.target.closest('[data-rail-grip]');
      if(handle)options(handle.dataset.railGrip);
      const pin=event.target.closest('[data-pin-grip]');
      if(pin)sidebarPins.options(sidebarPins.indexOf(pin.closest('.rail-shortcut')));
    });
    nav.addEventListener('keydown',event=>{
      const id=event.target.dataset.railGrip;
      if(!id||event.ctrlKey||event.altKey||event.metaKey||!event.key.startsWith('Arrow'))return;
      event.preventDefault();
      const where=arrows(id)[event.key];
      if(where)move(id,where);
      else announce('No move in this direction. Press Enter for options.');
    });

    function* visibleBranch(row){
      yield row;
      if(!row.querySelector('[data-page-fold][aria-expanded=true]'))return;
      const seen=new Set([row.dataset.railId]);
      for(let el=row.nextElementSibling;el;el=el.nextElementSibling){
        const child=el.dataset.railId;
        if(!isChild(child)||!seen.has(p.pages[child].parent))break;
        seen.add(child);
        yield el;
      }
    }
    function hit(id,event,shortcut){
      let el=document.elementFromPoint(event.clientX,event.clientY);
      if(!el||!nav.contains(el))return;
      if(shortcut)return sidebarPins.hit(id,el,event.clientY);
      // A handle can travel through the indentation to the left of a nested row.
      if(el===nav||el.id==='rail-modules'){
        const bounds=nav.getBoundingClientRect();
        el=document.elementFromPoint(bounds.left+bounds.width/2,event.clientY);
        if(!el||!nav.contains(el))return;
      }
      if(isChild(id)&&el.closest('[data-pin-drop],.rail-pins'))return sidebarPins.hit(null,el,event.clientY);
      const row=el.closest('[data-rail-id]');
      if(!row){
        const slot=el.closest('[data-rail-group],[data-page-new],[data-modules]');
        if(!slot)return;
        const group=slot.dataset.railGroup??(slot.hasAttribute('data-modules')?'@more':'');
        return {target:slot,where:inside(id,group)};
      }
      const ref=row.dataset.railId;
      if(id===ref)return;
      if(ref===''||ref==='all')return {target:row,where:inside(id,ref)};
      if(!movable(ref))return;
      const rect=row.getBoundingClientRect(),fraction=(event.clientY-rect.top)/rect.height;
      let where;
      if(isChild(id)&&fraction>=.32&&fraction<=.68)where=inside(id,ref);
      else{
        // Dropping module labels dead-centre swaps adjacent rows in either direction.
        const after=Math.abs(fraction-.5)<.08?
          !!(grip(id).compareDocumentPosition(row)&Node.DOCUMENT_POSITION_FOLLOWING):fraction>.5;
        where=beside(id,ref,after?'after':'before');
      }
      // Draw below the whole branch, at the indentation of its parent row.
      let target=row;
      if(where?.side==='after')for(const child of visibleBranch(row))target=child;
      const offset=target===row?0:rect.left-target.getBoundingClientRect().left;
      return {target,where,offset};
    }

    let dragging=false,skipClick=false;
    // A touch tap opens Move on pointerup. The browser may then send its
    // click to the newly opened dialog (even the close button) under the tap.
    // A fresh press always starts a new interaction.
    document.addEventListener('pointerdown',()=>{skipClick=false;},true);
    document.addEventListener('click',event=>{
      if(skipClick&&event.detail){event.preventDefault();event.stopImmediatePropagation()}
      skipClick=false;
    },true);
    nav.addEventListener('dragstart',event=>{
      if(event.target.closest('[data-rail-id],.rail-shortcut'))event.preventDefault();
    });
    nav.addEventListener('pointerdown',start=>{
      const source=start.target.closest('[data-rail-id],.rail-shortcut');
      if(!source||draft||dragging||start.button!==0||!start.isPrimary||start.target.closest('.pg-fold,.rail-tools,[data-unpin]'))return;
      if(start.pointerType!=='mouse'&&!start.target.closest('[data-rail-grip],[data-pin-grip]'))return;
      const shortcut=source.hasAttribute('data-pin-index');
      const id=shortcut?sidebarPins.indexOf(source):source.dataset.railId;
      if(shortcut?!source.querySelector('[data-pin-grip]'):!movable(id))return;
      const owner=p,pointer=start.pointerId,rail=nav.closest('#rail');
      const controller=new AbortController(),listen={capture:true,signal:controller.signal};
      const treeDrag=!shortcut&&isChild(id);
      const reveals=[];
      let preview,marked,frame,last,hoverTimer,hoverRow,origins;
      // Borrow the normal row renderer so nested drops work during a peek.
      // Keep the captured pointer, scroll position and saved fold state intact.
      function hoverFolder(row){
        if(row===hoverRow)return;
        clearTimeout(hoverTimer);
        hoverRow=row;
        const fold=row?.querySelector('[data-page-fold][aria-expanded=false]');
        if(!fold)return;
        hoverTimer=setTimeout(()=>{
          if(!row.isConnected||!source.isConnected||owner!==p||draft)return finish();
          const fragment=document.createElement('template');
          const level=Number(row.style.getPropertyValue('--pg-depth'))+1;
          fragment.innerHTML=railTree().branch(row.dataset.railId,level);
          const children=[...fragment.content.children];
          row.after(fragment.content);
          fold.setAttribute('aria-expanded','true');
          reveals.push(()=>{
            children.forEach(child=>child.remove());
            fold.setAttribute('aria-expanded','false');
          });
          paint();
        },550);
      }
      function unmark(){
        marked?.removeAttribute('data-rail-drop');
        marked?.style.removeProperty('--rail-line-offset');
      }
      function track(event){
        last=event;
        if(!preview){
          if(Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)<6)return;
          dragging=true;skipClick=true;
          nav.setPointerCapture(pointer);
          preview=document.createElement('div');
          preview.className='rail-preview';
          preview.setAttribute('aria-hidden','true');
          const item=shortcut?sidebarPins.info(id):{mark:pageImage(id),title:pageTitle(id)};
          preview.innerHTML=item.mark+'<div><b>'+esc(item.title)+'</b><small></small></div>';
          root.append(preview);
          origins=treeDrag?[...visibleBranch(source)]:[source];
          origins.forEach(row=>row.classList.add('rail-origin'));
          if(treeDrag)nav.classList.add('rail-tree-drag');
          nav.classList.add('rail-dragging');
        }
        return paint();
      }
      function paint(){
        cancelAnimationFrame(frame);
        if(!source.isConnected||owner!==p||draft)return finish();
        const {clientX:x,clientY:y}=last;
        const {target,where,offset}=hit(id,last,shortcut)||{};
        unmark();
        marked=target;
        if(where)target.dataset.railDrop=where.side;
        if(offset)target.style.setProperty('--rail-line-offset',offset+'px');
        if(treeDrag)hoverFolder(where?.side==='inside'&&isFolder(where.group)?target:null);
        const description=where?describeDrop(where,shortcut):
          target?.classList.contains('rail-origin')?'Cannot move inside itself':'Release to cancel';
        preview.querySelector('small').textContent=description;
        preview.classList.toggle('rail-invalid',!where);
        const touch=start.pointerType!=='mouse';
        const bounds=rail.getBoundingClientRect();
        const beside=treeDrag&&bounds.right+preview.offsetWidth+16<=innerWidth;
        const left=touch?x-preview.offsetWidth/2:beside?Math.max(x+16,bounds.right+8):x+16;
        const top=touch?y-preview.offsetHeight-32:y+12;
        preview.style.left=Math.max(8,Math.min(left,innerWidth-preview.offsetWidth-8))+'px';
        preview.style.top=Math.max(8,Math.min(top,innerHeight-preview.offsetHeight-8))+'px';

        const distance=Math.min(innerHeight,bounds.bottom)-y,above=y-Math.max(0,bounds.top);
        const dy=above<48?-10:distance<48?10:0;
        if(dy&&x>=bounds.left&&x<=bounds.right&&y>=0&&y<=innerHeight){
          const scroll=rail.scrollHeight>rail.clientHeight+1?rail:document.scrollingElement;
          frame=requestAnimationFrame(()=>{
            const before=scroll.scrollTop;
            scroll.scrollTop+=dy;
            if(scroll.scrollTop!==before)paint();
          });
        }
        return where;
      }
      function finish(where){
        controller.abort();
        if(!preview)return;
        dragging=false;
        cancelAnimationFrame(frame);
        if(nav.hasPointerCapture(pointer))nav.releasePointerCapture(pointer);
        clearTimeout(hoverTimer);
        nav.classList.remove('rail-dragging','rail-tree-drag');
        origins.forEach(row=>row.classList.remove('rail-origin'));
        unmark();
        reveals.reverse().forEach(restore=>restore());
        preview.remove();
        if(!where||owner!==p||!source.isConnected)return;
        if(shortcut)sidebarPins.move(id,where);
        else if(where.pin)sidebarPins.pinPage(id,where);
        else move(id,where);
      }
      document.addEventListener('pointermove',event=>{
        if(event.pointerId===pointer)track(event);
      },listen);
      for(const name of ['pointerup','lostpointercapture','pointercancel']){
        document.addEventListener(name,event=>{
          if(name==='lostpointercapture'&&event.target!==nav)return;
          if(event.pointerId!==pointer)return;
          // Touch browsers can omit the synthetic click immediately after a drag.
          if(!preview&&name==='pointerup'&&start.pointerType==='touch'&&source.isConnected){
            finish();
            skipClick=true;
            (shortcut?sidebarPins.options:options)(id);
            return;
          }
          finish(preview&&name==='pointerup'?track(event):null);
        },listen);
      }
      document.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.preventDefault();event.stopPropagation();finish();}
      },listen);
      window.addEventListener('blur',()=>finish(),{signal:controller.signal});
    });
  })();
