/* Bengkel bookshelf: up to ten books as patterned spines, each with a page count and a bookmark.
   State: books [{title,pages,page,s}], sel (selected index), draft (unsaved add form), ask (remove confirmation). */
widgetTools.set('bookshelf',(()=>{
  const MAX=10,STYLES=6,int=(v,lo,hi,d)=>{
    const n=typeof v==='number'?v:typeof v==='string'&&/^-?\d+$/.test(v)?Number(v):NaN;
    return Number.isFinite(n)?Math.min(hi,Math.max(lo,Math.floor(n))):d;
  };
  function clean(data){
    const raw=Array.isArray(data?.books)?data.books.slice(0,MAX).filter(b=>typeof b?.title==='string'&&b.title.trim()):[];
    const books=raw.map((b,i)=>{
      const pages=int(b?.pages,1,9999,1);
      return {title:(typeof b?.title==='string'?b.title:'').slice(0,80),pages,page:int(b?.page,0,pages,0),s:int(b?.s,0,STYLES-1,i%STYLES)};
    });
    const d=data?.draft;
    return {books,sel:books.length?int(data?.sel,0,books.length-1,0):-1,ask:false,
      draft:{title:typeof d?.title==='string'?d.title.slice(0,80):'',pages:typeof d?.pages==='string'?d.pages.replace(/\D/g,'').slice(0,4):''}};
  }
  const pct=b=>Math.floor(b.page*100/b.pages),ok=c=>c.books.length<MAX&&c.draft.title.trim()&&Number(c.draft.pages)>0;
  function spines(c){
    if(!c.books.length)return '<div class="bookshelf-empty"><svg viewBox="0 0 80 40" aria-hidden="true" focusable="false"><rect class="bookshelf-ghost" x="10" y="8" width="12" height="32" rx="2"/><rect class="bookshelf-ghost" x="26" y="14" width="12" height="26" rx="2"/><rect class="bookshelf-ghost" x="42" y="4" width="12" height="36" rx="2"/><path class="bookshelf-lean" d="M58 40l4-30 10 2-4 28z"/></svg><p>Your shelf is empty. Add the book you are reading below.</p></div>';
    return '<div class="bookshelf-row" role="group" aria-label="Books on the shelf">'+c.books.map((b,i)=>
      '<button type="button" class="plain bookshelf-spine bookshelf-s'+b.s+'" data-bookshelf-pick="'+i+'" aria-pressed="'+(i===c.sel)+'" style="height:'+(52+Math.round(Math.min(b.pages,800)/800*34))+'px" aria-label="'+esc(b.title||'Untitled')+', '+pct(b)+' percent read">'+
      '<i class="bookshelf-fill" style="height:'+pct(b)+'%"></i><span>'+esc(b.title||'Untitled')+'</span></button>').join('')+'</div><div class="bookshelf-plank"></div>';
  }
  function readout(b){
    const p=pct(b),w=p/100*2,l=Math.min(w,1)*50,r=Math.max(w-1,0)*50,done=b.page>=b.pages;
    return '<svg viewBox="0 0 120 56" aria-hidden="true" focusable="false"><path class="bookshelf-pg" d="M8 8q26-6 52 2v42q-26-8-52-2zM60 10q26-8 52-2v42q-26-6-52 2z"/>'+
      '<path class="bookshelf-ink" d="M14 18q20-4 40 2M14 26q20-4 40 2M14 34q20-4 40 2M66 20q20-6 40-2M66 28q20-6 40-2M66 36q20-6 40-2"/>'+
      '<path class="bookshelf-done" d="M8 52h'+l.toFixed(1)+'M60 52h'+r.toFixed(1)+'"/><path class="bookshelf-ribbon" d="M60 10v44l-4-5-4 5V12z"/></svg>'+
      '<p class="bookshelf-title">'+esc(b.title||'Untitled')+'</p><p class="bookshelf-meta" role="status"><strong>'+(done?'Finished':'p. '+b.page)+'</strong> '+(done?b.pages+' pages':'of '+b.pages)+' · '+p+'%</p>';
  }
  function detail(c){
    const b=c.books[c.sel];
    if(!b)return '';
    const tail=c.ask?'<p class="bookshelf-ask" role="alert">Remove “'+esc(b.title||'Untitled')+'” from the shelf?</p><div class="common-actions"><button type="button" class="plain bookshelf-btn bookshelf-danger" data-bookshelf-yes>Remove book</button><button type="button" class="plain bookshelf-btn" data-bookshelf-no>Keep it</button></div>':
      '<div class="common-actions"><button type="button" class="plain bookshelf-btn" data-bookshelf-step="-1" aria-label="Back one page">−1</button><button type="button" class="plain bookshelf-btn" data-bookshelf-step="1" aria-label="Forward one page">+1</button><button type="button" class="plain bookshelf-btn" data-bookshelf-step="10" aria-label="Forward ten pages">+10</button><button type="button" class="plain bookshelf-btn" data-bookshelf-remove>Remove</button></div>';
    return '<div class="bookshelf-read" data-bookshelf-read>'+readout(b)+'</div>'+
      '<label class="common-field"><small>Current page</small><input type="number" inputmode="numeric" min="0" max="'+b.pages+'" data-bookshelf-page value="'+b.page+'"></label>'+
      '<input class="bookshelf-slide" type="range" min="0" max="'+b.pages+'" value="'+b.page+'" data-bookshelf-slide aria-label="Reading progress">'+tail;
  }
  function body(c){
    return '<div class="bookshelf-root" data-bookshelf-root><div data-bookshelf-shelf>'+spines(c)+'</div><div class="bookshelf-detail" data-bookshelf-detail>'+detail(c)+'</div>'+
      '<div class="bookshelf-form"><label class="common-field"><small>Book title</small><input data-bookshelf-title maxlength="80" placeholder="Title…" value="'+esc(c.draft.title)+'"></label>'+
      '<label class="common-field"><small>Total pages</small><input data-bookshelf-pages inputmode="numeric" maxlength="4" placeholder="320" value="'+esc(c.draft.pages)+'"></label>'+
      '<div class="common-actions"><button type="button" class="plain bookshelf-btn bookshelf-add" data-bookshelf-add'+(ok(c)?'':' disabled')+'>Add to shelf</button></div>'+
      '<small data-bookshelf-note>'+(c.books.length>=MAX?'The shelf is full: remove a book to add another.':c.books.length+' of '+MAX+' places used. Choose a spine to update it.')+'</small></div></div>';
  }
  function paint(panel,c,focus,full){
    const root=panel.querySelector('[data-bookshelf-root]');
    if(!root)return;
    const row=root.querySelector('.bookshelf-row'),offset=row?.scrollLeft||0;
    root.querySelector('[data-bookshelf-shelf]').innerHTML=spines(c);
    const next=root.querySelector('.bookshelf-row'),selected=next?.querySelector('[aria-pressed=true]');
    if(next){
      next.scrollLeft=offset;
      if(selected&&full){
        const box=selected.getBoundingClientRect(),view=next.getBoundingClientRect();
        if(box.left<view.left+4||box.right>view.right-4)next.scrollLeft+=box.left-view.left+(box.width-view.width)/2;
      }
    }
    const read=root.querySelector('[data-bookshelf-read]'),b=c.books[c.sel];
    if(full||!read||!b)root.querySelector('[data-bookshelf-detail]').innerHTML=detail(c);
    else read.innerHTML=readout(b);
    root.querySelector('[data-bookshelf-add]').disabled=!ok(c);
    root.querySelector('[data-bookshelf-note]').textContent=c.books.length>=MAX?'The shelf is full: remove a book to add another.':c.books.length+' of '+MAX+' places used. Choose a spine to update it.';
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    const b=c.books[c.sel];
    if(el.matches('[data-bookshelf-title]'))c.draft.title=el.value.slice(0,80);
    else if(el.matches('[data-bookshelf-pages]')){
      c.draft.pages=el.value.replace(/\D/g,'').slice(0,4);
      if(el.value!==c.draft.pages)el.value=c.draft.pages;
    }else if(b&&el.matches('[data-bookshelf-page],[data-bookshelf-slide]')){
      if(el.value==='')return false;
      b.page=int(el.value,0,b.pages,0);
      if(el.value!==String(b.page))el.value=b.page;
      const other=panel.querySelector(el.matches('[data-bookshelf-page]')?'[data-bookshelf-slide]':'[data-bookshelf-page]');
      if(other)other.value=b.page;
    }else return false;
    if(el.matches('[data-bookshelf-title],[data-bookshelf-pages]'))panel.querySelector('[data-bookshelf-add]').disabled=!ok(c);
    else paint(panel,c);
    return true;
  }
  function press({panel,content:c},el){
    const b=c.books[c.sel],d=el.dataset;
    if(d.bookshelfPick!==undefined){
      const i=int(d.bookshelfPick,0,MAX-1,-1);
      if(i<0||i>=c.books.length)return false;
      c.sel=i;c.ask=false;paint(panel,c,'[data-bookshelf-pick="'+i+'"]',true);return true;
    }
    if(d.bookshelfAdd!==undefined){
      if(!ok(c))return false;
      c.books.push({title:c.draft.title.trim().slice(0,80),pages:int(c.draft.pages,1,9999,1),page:0,s:c.books.length?(c.books[c.books.length-1].s+1)%STYLES:0});
      c.sel=c.books.length-1;c.ask=false;c.draft={title:'',pages:''};
      panel.querySelectorAll('[data-bookshelf-title],[data-bookshelf-pages]').forEach(f=>{f.value=''});
      paint(panel,c,'[data-bookshelf-title]',true);return true;
    }
    if(!b)return false;
    if(d.bookshelfStep!==undefined){
      b.page=int(b.page+int(d.bookshelfStep,-10,10,0),0,b.pages,0);
      panel.querySelector('[data-bookshelf-page]').value=b.page;panel.querySelector('[data-bookshelf-slide]').value=b.page;
      paint(panel,c);return true;
    }
    if(d.bookshelfRemove!==undefined){c.ask=true;paint(panel,c,'[data-bookshelf-no]',true);return true}
    if(d.bookshelfNo!==undefined){c.ask=false;paint(panel,c,'[data-bookshelf-remove]',true);return true}
    if(d.bookshelfYes!==undefined&&c.ask){
      c.books.splice(c.sel,1);c.ask=false;c.sel=c.books.length?Math.min(c.sel,c.books.length-1):-1;
      paint(panel,c,'[data-bookshelf-title]',true);return true;
    }
    return false;
  }
  const spine=(x,h,w,fill,deco)=>'<g transform="translate('+x+' '+(86-h)+')"><rect width="'+w+'" height="'+h+'" rx="2" style="fill:var(--'+fill+')"/>'+deco+'</g>';
  const band=(y,w)=>'<rect x="0" y="'+y+'" width="'+w+'" height="3" style="fill:var(--paper)" opacity=".8"/>';
  const dots=w=>[10,18,26].map(y=>'<circle cx="'+w/2+'" cy="'+y+'" r="2" style="fill:var(--paper)"/>').join('');
  const sample='<svg viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    spine(14,58,18,'primary',band(8,18)+band(14,18))+spine(34,70,16,'sienna',dots(16))+spine(52,52,20,'green',band(10,20)+band(40,20))+
    spine(74,64,15,'deep',band(6,15)+dots(15))+spine(91,56,19,'ink',band(12,19)+band(18,19))+
    '<g transform="rotate(14 128 86)">'+spine(112,66,17,'primary',dots(17))+'</g>'+
    '<path d="M44 16v12l-3-3-3 3V16z" style="fill:var(--sienna)"/><rect x="8" y="86" width="144" height="5" rx="2.5" style="fill:var(--rule)"/>'+
    '<rect x="8" y="94" width="144" height="3" rx="1.5" style="fill:var(--soft)"/><rect x="8" y="94" width="92" height="3" rx="1.5" style="fill:var(--green)"/></svg>';
  return {
    title:'Bookshelf',symbol:'note',help:'Add a book, pick its spine and move the bookmark as you read.',
    aliases:'bookshelf books reading list library pages progress bookmark novel read shelf',
    drawing:['M8 44h64v6H8z','M14 14h10v30H14zM28 20h9v24h-9zM41 10h11v34H41zM56 18h10v26H56z','M19 20h0M19 26h0M46 18v10M46 32h0M8 50h64'],
    sample,clean,body,input,press
  };
})());
