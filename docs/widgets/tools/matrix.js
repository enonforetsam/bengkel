/* Bengkel matrix: an Eisenhower grid. State is a bounded task list; each task
   sits in one of four quadrants (0 Do, 1 Schedule, 2 Delegate, 3 Drop). */
widgetTools.set('matrix',(()=>{
  const MAX=24,LEN=60;
  const Q=[
    {n:'Do',h:'Urgent and important. Today.',m:'<circle cx="12" cy="12" r="9"/><path class="matrix-cut" d="M13 5l-5 8h4l-1 6 5-8h-4z"/>'},
    {n:'Schedule',h:'Important, not urgent. Give it a date.',m:'<rect x="3" y="5" width="18" height="16" rx="3"/><path class="matrix-cut" d="M3 10h18M8 3v4M16 3v4"/>'},
    {n:'Delegate',h:'Urgent, less important. Hand it on.',m:'<path d="M3 12l18-8-6 17-3-7z"/>'},
    {n:'Drop',h:'Neither. Let it go.',m:'<circle cx="12" cy="12" r="9"/><path class="matrix-cut" d="M8 8l8 8M16 8l-8 8"/>'}
  ];
  const quad=v=>typeof v==='string'&&/^[0-3]$/.test(v)?Number(v):Number.isInteger(v)&&v>=0&&v<4?v:0;
  const options=n=>Q.map((q,i)=>'<option value="'+i+'"'+(i===n?' selected':'')+'>'+q.n+'</option>').join('');
  const nextId=used=>{let n=1;while(used.has(n))n++;return n};
  const canAdd=c=>c.items.length<MAX&&!!c.draft.trim();
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items.slice(0,MAX*2):[],seen=new Set(),items=[];
    for(const t of raw){
      const text=typeof t?.text==='string'?t.text.replace(/\s+/g,' ').trim().slice(0,LEN):'';
      let id=Number.isSafeInteger(t?.id)&&t.id>0?t.id:0;
      if(!text||items.length>=MAX)continue;
      if(!id||seen.has(id))id=nextId(seen);
      seen.add(id);
      items.push({id,text,q:quad(t.q),done:t.done===true});
    }
    return {items,q:quad(data?.q),draft:typeof data?.draft==='string'?data.draft.slice(0,LEN):''};
  }
  const motif=i=>'<svg class="matrix-motif" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+Q[i].m+'</svg>';
  function quads(c){
    return Q.map((q,i)=>{
      const list=c.items.filter(t=>t.q===i);
      return '<section class="matrix-quad matrix-q'+i+'" data-matrix-quad="'+i+'" aria-label="'+q.n+'">'+
        '<header class="matrix-head">'+motif(i)+'<h4>'+q.n+'</h4><span class="matrix-count">'+list.length+'</span></header>'+
        '<p class="matrix-hint">'+q.h+'</p>'+
        (list.length?'<ul class="matrix-list">'+list.map(t=>{
          return '<li class="matrix-task" data-matrix-id="'+t.id+'"'+(t.done?' data-matrix-checked':'')+'>'+
            '<button type="button" class="plain matrix-btn matrix-check" data-matrix-done="'+t.id+'" aria-pressed="'+t.done+'" aria-label="'+esc((t.done?'Reopen ':'Finish ')+t.text)+'"><span aria-hidden="true">'+(t.done?'✓':'')+'</span></button>'+
            '<span class="matrix-text">'+esc(t.text)+'</span>'+
            '<span class="matrix-acts"><select data-matrix-move="'+t.id+'" aria-label="'+esc('Move '+t.text+' to')+'">'+options(i)+'</select>'+
            '<button type="button" class="plain matrix-btn" data-matrix-del="'+t.id+'" aria-label="'+esc('Remove '+t.text)+'" title="Remove">'+'×'+'</button></span></li>';
        }).join('')+'</ul>':'<p class="matrix-empty">Nothing here yet.</p>')+'</section>';
    }).join('');
  }
  function foot(c){
    const open=c.items.filter(t=>!t.done).length;
    if(c.items.length>=MAX)return '24 tasks · Remove a task to add another.';
    return c.items.length?open+' open · '+(c.items.length-open)+' done · '+c.items.length+' of '+MAX:'Choose a priority and add your first task.';
  }
  function body(c){
    return '<div class="matrix-root" data-matrix-root>'+
      '<div class="matrix-form"><label class="common-field"><small>Task</small><input data-matrix-text maxlength="'+LEN+'" placeholder="Short task…" value="'+esc(c.draft)+'"></label>'+
      '<label class="common-field"><small>Priority</small><select data-matrix-select>'+options(c.q)+'</select></label>'+
      '<button type="button" class="plain matrix-btn matrix-add" data-matrix-add'+(canAdd(c)?'':' disabled')+'>Add task</button></div>'+
      '<div class="matrix-axes" aria-hidden="true"><span>Urgent</span><span>Less urgent</span></div>'+
      '<div class="matrix-grid" data-matrix-grid>'+quads(c)+'</div>'+
      '<p class="matrix-foot" data-matrix-foot role="status">'+foot(c)+'</p></div>';
  }
  function paint(panel,c){
    const r=panel.querySelector('[data-matrix-root]');
    if(!r)return null;
    r.querySelector('[data-matrix-grid]').innerHTML=quads(c);
    r.querySelector('[data-matrix-foot]').textContent=foot(c);
    r.querySelector('[data-matrix-add]').disabled=!canAdd(c);
    r.querySelector('[data-matrix-text]').value=c.draft;
    return r;
  }
  function input({panel,content:c},el){
    if(el.matches('[data-matrix-text]'))c.draft=el.value.slice(0,LEN);
    else if(el.matches('[data-matrix-select]'))c.q=quad(el.value);
    else if(el.matches('[data-matrix-move]')){
      const t=c.items.find(x=>String(x.id)===el.dataset.matrixMove);
      if(!t)return false;
      t.q=quad(el.value);
      paint(panel,c)?.querySelector('[data-matrix-move="'+t.id+'"]')?.focus();
    }else return false;
    panel.querySelector('[data-matrix-add]').disabled=!canAdd(c);
    return true;
  }
  function press({panel,content:c},el){
    const d=el.dataset,r=panel.querySelector('[data-matrix-root]');
    if(!r)return false;
    const t=c.items.find(x=>String(x.id)===(d.matrixDone||d.matrixDel));
    let sel='[data-matrix-text]';
    if('matrixAdd' in d){
      const text=(r.querySelector('[data-matrix-text]').value||'').replace(/\s+/g,' ').trim().slice(0,LEN);
      if(!text||c.items.length>=MAX)return false;
      c.items.push({id:nextId(new Set(c.items.map(x=>x.id))),text,q:c.q,done:false});
      c.draft='';
    }else if(!t)return false;
    else if(d.matrixDone){t.done=!t.done;sel='[data-matrix-done="'+t.id+'"]'}
    else c.items=c.items.filter(x=>x!==t);
    paint(panel,c)?.querySelector(sel)?.focus({preventScroll:true});
    return true;
  }
  const bars=(x,y,w,n)=>Array.from({length:n},(_,i)=>'<rect x="'+x+'" y="'+(y+i*9)+'" width="'+(i%2?w-12:w)+'" height="4" rx="2" class="matrix-sb"/>').join('');
  const sample='<svg class="matrix-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    [[4,4,0],[82,4,1],[4,52,2],[82,52,3]].map(([x,y,i])=>'<g class="matrix-q'+i+'"><rect x="'+x+'" y="'+y+'" width="74" height="44" rx="8" class="matrix-sq matrix-q'+i+'"/>'+
      '<circle cx="'+(x+12)+'" cy="'+(y+12)+'" r="5" class="matrix-sd matrix-q'+i+'"/>'+
      '<rect x="'+(x+22)+'" y="'+(y+9)+'" width="28" height="6" rx="3" class="matrix-sh"/>'+bars(x+10,y+22,54,i===3?2:3)+'</g>').join('')+'</svg>';
  return {
    title:'Priority matrix',symbol:'table',help:'Sort tasks into Do, Schedule, Delegate and Drop.',
    aliases:'priority matrix eisenhower urgent important do schedule delegate drop tasks quadrant prioritise',
    drawing:['M8 6h30v22H8zM42 6h30v22H42zM8 32h30v18H8zM42 32h30v18H42z','M14 12a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM48 12h18v8H48zM14 38h18v6H14zM54 36l10 6-10 6z','M40 4v48M6 29h68'],
    sample,clean,body,input,press
  };
})());
