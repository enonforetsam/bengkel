  // Layout preferences belong to the workspace. The three portable kit lanes stay intact.
  // Existing pond desks follow the theme. A deliberate Koi pond choice can pin it.
  const backgrounds={pond:'Theme',koi:'Koi pond',lake:'KL lake',plain:'Plain',custom:'My photo'};
  function syncBackgroundChoices(){
    // Appearance can be changed while either background picker is open.
    for(const chooser of document.querySelectorAll('#cc-body select[data-background],#cc-dialog .pc-scenes')){
      const menu=chooser.matches('select');
      const option=key=>chooser.querySelector(menu?'option[value='+key+']':'[data-scene-choice='+key+']');
      const pinned=menu?chooser.value==='koi':option('koi').getAttribute('aria-pressed')==='true';
      const separate=pinned||document.documentElement.hasAttribute('data-motif');
      option('koi').hidden=!separate;
      option('pond').lastChild.textContent=separate?backgrounds.pond:backgrounds.koi;
    }
  }
  window.addEventListener('bengkel-themechange',syncBackgroundChoices);
  const layouts={left:'Wide left',even:'Equal',right:'Wide right',grid:'Free grid'};
  const spanNames={2:'One third',3:'Half',4:'Two thirds',6:'Full width'};
  const spanLabels={2:'⅓',3:'½',4:'⅔',6:'Full'};
  const layoutDefaults={
    student:{type:'grid',top:true},
    teacher:{type:'even'},
    tutor:{type:'left'},
    builder:{type:'grid',spans:{review:4,tests:2,requests:3,usage:3}},
    shop:{type:'left'},
    small:{type:'right',top:true},
    entrepreneur:{type:'left',top:true},
    freelance:{type:'grid',top:true,spans:{scope:3,balance:3,hours:6}}
  };
  const customBodies={
    study:studentWidget,reading:studentWidget,due:studentWidget,revision:studentWidget,
    classroom:teacherWidget,handouts:teacherWidget,assessment:teacherWidget,catchup:teacherWidget,
    timetable:tutorWidget,lesson:tutorWidget,availability:tutorWidget,fees:tutorWidget,
    batches:commerceWidget,funnel:commerceWidget,orders:commerceWidget,dues:commerceWidget,
    supplies:commerceWidget,social:commerceWidget,brand:commerceWidget,leads:commerceWidget,
    review:studioWidget,proofs:studioWidget,scope:studioWidget,balance:studioWidget,hours:studioWidget,
    tests:studioWidget,requests:studioWidget,usage:studioWidget,
    pos:counterWidget,sales:counterWidget,stock:counterWidget,receipts:counterWidget,
    campaign:generalWidget,research:generalWidget,next:generalWidget,week:generalWidget
  };

  let draftLayout=null;
  function readLayout(raw,panels){
    const spans={};
    for(const k of panels.flat()){
      const span=raw?.spans?.[k];
      if(Number.isInteger(span)&&Object.hasOwn(spanNames,span))spans[k]=span;
    }
    const background=typeof raw?.background==='string'&&Object.hasOwn(backgrounds,raw.background)?raw.background:'pond';
    const type=typeof raw?.type==='string'&&Object.hasOwn(layouts,raw.type)?raw.type:'left';
    const layout={background:background==='custom'&&!p.appearance?.wallpaper?'pond':background,
      type,top:raw?.top===true,spans,...(raw?.byRow===true?{byRow:true}:{})};
    const cells=gridCells({...layout,cells:raw?.cells},panels);
    return cells?{...layout,cells}:layout;
  }
  // A reviewed grid can contain intentional holes. Only accept numeric, ordered
  // placements matching the saved widget order. A manual reorder or a resize
  // that closes an existing gap returns to normal CSS auto-placement.
  function gridCells(layout,panels){
    if(!layout.cells||layout.type!=='grid'||layout.byRow||layout.top||panels[2].length)return;
    const cells={};
    let end=0;
    for(const key of panels.flat()){
      const {row,col}=layout.cells[key]||{},span=layout.spans[key];
      if(!Number.isInteger(row)||row<0||row>=100||!Number.isInteger(col)||col<0||
        !Object.hasOwn(spanNames,span)||col+span>6||row*6+col<end)return;
      cells[key]={row,col};
      end=row*6+col+span;
    }
    return cells;
  }
  const presetLayout=(role,panels)=>readLayout(layoutDefaults[role],panels);
  // Existing desks keep their saved positions. Upgrade unchanged example defaults only.
  function savedLayout(cfg){
    const original={
      student:[['study','reading'],['due','revision'],[]],
      teacher:[['classroom','handouts'],['assessment','catchup'],[]],
      tutor:[['timetable','lesson'],['availability','fees'],[]],
      entrepreneur:[['social','brand'],['leads','funnel'],[]],
      small:[['orders','batches'],['supplies','dues'],[]],
      freelance:[['proofs','scope'],['balance','hours'],[]]
    };
    if(!cfg.panels)return defaultLayout();
    if(!cfg.layout&&!p.live&&!p.profile&&!Object.keys(p.settings).length&&
      JSON.stringify(p.panels)===JSON.stringify(original[p.starter]||presets[p.starter])){
      p.panels=defaultPanels();
      return defaultLayout();
    }
    return readLayout(cfg.layout,p.panels);
  }
  function defaultLayout(){
    return presetLayout(p.profile?'blank':p.starter,defaultPanels());
  }
  const layoutNow=()=>draftLayout||pageDesk().layout;
  const laneOrder=layout=>layout.top?[2,0,1]:[0,1,2];
  const tileSpan=(layout,key,index)=>layout.spans[key]??(index===2?6:2);
  function placementLabel(layout,key,col){
    return layout.type==='grid'?spanNames[tileSpan(layout,key,col)]:['Left','Right',layout.top?'Top':'Bottom'][col];
  }
  function layoutEditor(){
    queueMicrotask(syncBackgroundChoices);
    const {type,top,background}=draftLayout;
    const scenes=Object.entries(backgrounds).filter(([id])=>id!=='custom'||p.appearance?.wallpaper).map(([id,label])=>
      '<option value="'+id+'"'+(id===background?' selected':'')+'>'+label+'</option>').join('');
    const choices=Object.entries(layouts).map(([id,label])=>
      button('composition',id,'<span class="wl-sketch wl-'+id+'" aria-hidden="true"><i></i><i></i><i></i></span>'+label,'wl-mode',type===id)
    ).join('');
    const placement=type==='grid'?'':`<label class="wl-position">Full width
      <select data-wide-position><option value="below">Below columns</option><option value="above" ${top?'selected':''}>Above columns</option></select></label>`;
    const hint=type==='grid'?'<span class="wl-resize-hint">Drag a bottom corner to resize. </span>':'Choose a widget width to switch to Free grid. ';
    return `<div class="wl-tools">
      <div class="wl-modes" role="group" aria-label="Layout">${choices}</div>
      ${placement}
      <label class="wl-position">Background <select data-background>${scenes}</select></label>
      ${button('library','',icon('plus')+'Add widget','cc-outline')}
      <small>${hint}Use the grips or arrows to reorder.</small></div>`;
  }
  function widgetPosition(key,title,col){
    const grid=draftLayout.type==='grid';
    const span=grid?tileSpan(draftLayout,key,col):null;
    const position=grid?'':`<select data-width="${key}" aria-label="Position of ${title}">${options(['Left','Right','Full width'],col)}</select>`;
    const sizes=Object.entries(spanLabels).map(([n,label])=>{
      const active=+n===span;
      const name=spanNames[n]+(grid?'':' in Free grid');
      return `<button type="button" data-size="${n}"${active?' data-width="'+key+'"':''} aria-pressed="${active}" aria-label="${name}" title="${name}">${label}</button>`;
    }).join('');
    const edges=grid?`<span class="wl-resize" data-edge="left" aria-hidden="true" title="Drag to resize"></span>
      <span class="wl-resize" data-edge="right" aria-hidden="true" title="Drag to resize"></span>`:'';
    return `<div class="wl-placement">${position}<div class="wl-sizes" role="group" aria-label="Width of ${title}">${sizes}</div></div>${edges}`;
  }

  // A column preset reads down each column. Keep the original column slots
  // when laying those pairs out across rows, so switching back is reversible.
  function widgetSlots(cols,layout){
    // Pair before filtering paused widgets so their neighbours stay in order.
    const paired=layout.type==='grid'&&layout.byRow;
    const source=paired&&!draft?pageDesk().panels:cols;
    const slots=source.map((col,i)=>col.map((key,index)=>({key,i,index})));
    if(!paired)return laneOrder(layout).flatMap(i=>slots[i]);
    const pairs=[];
    for(let n=0;n<Math.max(slots[0].length,slots[1].length);n++){
      if(slots[0][n])pairs.push(slots[0][n]);
      if(slots[1][n])pairs.push(slots[1][n]);
    }
    const order=layout.top?slots[2].concat(pairs):pairs.concat(slots[2]);
    return draft?order:order.filter(slot=>!suspended(slot.key));
  }
  // Seed the first grid from the preset. Later edits affect only the chosen
  // widget, including when the user returns to a previously customised grid.
  function startGrid(key,span){
    const {type,spans}=draftLayout;
    if(!Object.keys(spans).length){
      const left=type==='even'?3:type==='left'?4:2;
      draftLayout.byRow=true;
      for(const i of [0,1]){
        draft[i].forEach((id,n)=>{
          const partner=draft[1-i][n];
          if(!partner)spans[id]=6;
          else if(partner===key)spans[id]=span===6?6:6-span;
          else spans[id]=i===0?left:6-left;
        });
      }
    }
    draftLayout.type='grid';
  }
  function newWidgetColumn(cols){
    const layout=layoutNow();
    if(layout.type!=='grid')return cols[0].length<=cols[1].length?0:1;
    if(!layout.byRow)return 1;
    // Append after the last pair, even with uneven columns.
    const difference=cols[0].length-cols[1].length;
    return difference===0||difference>1?0:1;
  }
  function widgetDeck(cols,counter){
    const layout=layoutNow();
    if(layout.type==='grid'){
      const items=widgetSlots(cols,layout);
      const cells=gridCells(layout,draft||pageDesk().panels);
      return '<div class="wl-tiles">'+items.map(({key,i},n)=>widget(key,i,n,items.length,tileSpan(layout,key,i),cells?.[key])).join('')+'</div>';
    }
    const area=col=>cols[col].length?'<div class="column">'+cols[col].map((id,i)=>widget(id,col,i,cols[col].length)).join('')+'</div>':'';
    const single=!cols[0].length||!cols[1].length;
    const split=`<div class="deck wl-${layout.type} ${counter?'counter':''} ${single?'single':''}">${area(0)}${area(1)}</div>`;
    return layout.top?area(2)+split:split+area(2);
  }
  // Order follows the DOM, including at phone widths. Keep widths with their widget on a move.
  function moveTile(key,where,after){
    let slots=widgetSlots(draft,draftLayout);
    const items=slots.map(slot=>slot.key);
    const start=items.indexOf(key);
    if(start<0)return;
    if(where==='remove'){
      // Closing a gap in just one column would reorder subsequent pairs.
      const {i,index}=slots[start];
      draft[i].splice(index,1);
      delete draftLayout.spans[key];
      items.splice(start,1);
      slots=widgetSlots(draft,draftLayout);
    }else{
      const end=after?items.indexOf(after):start+(where==='earlier'?-1:1);
      if(end<0||end>=items.length||start===end)return;
      for(const {key,i} of slots)draftLayout.spans[key]=tileSpan(draftLayout,key,i);
      items.splice(start,1);
      items.splice(end,0,key);
    }
    slots.forEach(({i,index},n)=>{draft[i][index]=items[n]});
  }
  function resizeWidget(key,span){
    if(!draft||!Object.hasOwn(spanNames,span))return;
    if(draftLayout.type!=='grid')startGrid(key,span);
    draftLayout.spans[key]=span;
    dashboard();
    const active=work.querySelector('[data-width="'+key+'"]');
    active?.focus({preventScroll:true});
    active?.scrollIntoView({block:'nearest'});
  }
  function previewSize(tile,span){
    tile.dataset.span=span;
    for(const button of tile.querySelectorAll('[data-size]')){
      button.setAttribute('aria-pressed',button.dataset.size===span);
    }
  }
  // Native drag and drop handles mouse reordering. Pointer capture keeps touch
  // reordering and grid resizing active even when a widget wraps to another row.
  work.addEventListener('pointerdown',start=>{
    const handle=start.target.closest('.handles .grip,.wl-resize');
    if(!handle||!draft||!start.isPrimary||start.button!==0)return;
    const edge=handle.dataset.edge;
    if(!edge&&start.pointerType==='mouse')return;
    start.preventDefault();
    const tile=handle.closest('[data-widget]'),key=tile.dataset.widget;
    const initial=tile.dataset.span;
    const step=edge?(tile.parentElement.clientWidth+parseFloat(getComputedStyle(tile.parentElement).columnGap))/6:0;
    const hint=document.createElement('span');
    hint.className='wl-feedback';
    hint.setAttribute('aria-hidden','true');
    hint.textContent=edge?spanNames[initial]:tile.querySelector('h3').textContent.trim();
    root.append(hint);
    tile.classList.add(edge?'wl-sizing':'wl-moving');
    if(!edge)handle.draggable=false;
    handle.setPointerCapture(start.pointerId);
    const controller=new AbortController(),options={signal:controller.signal,capture:true};
    let frame,target;
    function preview(event){
      cancelAnimationFrame(frame);
      if(!tile.isConnected)return finish(false);
      const x=event.clientX,y=event.clientY;
      hint.style.left='clamp(68px,'+x+'px,100vw - 68px)';
      hint.style.top=Math.max(74,y)+'px';
      if(edge){
        const width=Number(initial)+(x-start.clientX)/step*(edge==='left'?-1:1);
        const span=width<2.5?2:width<3.5?3:width<5?4:6;
        // Preview only. Keep the saved layout and the edit draft intact until drop.
        if(span!==Number(tile.dataset.span)){
          previewSize(tile,String(span));
          hint.textContent=spanNames[span];
        }
      }else{
        const over=document.elementFromPoint(x,y)?.closest('[data-widget]');
        if(target!==over){
          target?.classList.remove('over');
          target=over;
          if(target&&target!==tile)target.classList.add('over');
        }
        // Scroll while holding at the edge so a finger can cross tall widgets.
        const dy=y<64?-10:y>innerHeight-64?10:0;
        if(dy&&event!==start)frame=requestAnimationFrame(()=>{
          const before=scrollY;
          window.scrollBy(0,dy);
          if(scrollY!==before)preview(event);
        });
      }
    }
    function finish(accept){
      controller.abort();
      cancelAnimationFrame(frame);
      hint.remove();
      tile.classList.remove('wl-sizing','wl-moving');
      target?.classList.remove('over');
      if(!edge)handle.draggable=true;
      if(handle.hasPointerCapture(start.pointerId))handle.releasePointerCapture(start.pointerId);
      if(!draft||!tile.isConnected)return;
      if(edge){
        if(!accept)previewSize(tile,initial);
        else if(tile.dataset.span!==initial)resizeWidget(key,Number(tile.dataset.span));
      }else if(accept&&target&&target!==tile){
        const other=target.dataset.widget;
        arrange(key,draft.findIndex(col=>col.includes(other)),other);
      }
    }
    preview(start);
    document.addEventListener('pointermove',event=>{
      if(event.pointerId===start.pointerId)preview(event);
    },options);
    for(const name of ['pointerup','pointercancel','lostpointercapture']){
      document.addEventListener(name,event=>{
        if(event.pointerId!==start.pointerId)return;
        if(name==='pointerup'&&tile.isConnected)preview(event);
        finish(name==='pointerup');
      },options);
    }
    window.addEventListener('blur',()=>finish(false),{signal:controller.signal});
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.stopPropagation();event.preventDefault();finish(false)}
    },options);
  });
  work.addEventListener('keydown',e=>{
    const size=e.target.closest('.wl-sizes [data-size]');
    if(!size||e.ctrlKey||e.altKey||e.metaKey)return;
    const next=e.key==='ArrowRight'?size.nextElementSibling:e.key==='ArrowLeft'?size.previousElementSibling:null;
    if(next){e.preventDefault();next.click()}
  });
  work.addEventListener('click',e=>{
    const size=e.target.closest('.wl-sizes [data-size]');
    if(size)return resizeWidget(size.closest('[data-widget]').dataset.widget,Number(size.dataset.size));
    const type=e.target.closest('[data-composition]')?.dataset.composition;
    if(!draft||!type||!Object.hasOwn(layouts,type))return;
    if(type==='grid'&&draftLayout.type!=='grid')startGrid();
    else draftLayout.type=type;
    dashboard();
    work.querySelector('[data-composition="'+type+'"]').focus({preventScroll:true});
  });
  work.addEventListener('change',e=>{
    if(!draft)return;
    if(e.target.matches('select[data-width]'))return arrange(e.target.dataset.width,e.target.value);
    if(e.target.matches('[data-background]')&&Object.hasOwn(backgrounds,e.target.value)){
      draftLayout.background=e.target.value;
      work.querySelector('.headline').dataset.scene=draftLayout.background;
      paintWallpaper(draftLayout.background);
      return;
    }
    if(!e.target.matches('[data-wide-position]'))return;
    draftLayout.top=e.target.value==='above';
    dashboard();
    work.querySelector('[data-wide-position]').focus({preventScroll:true});
  });
