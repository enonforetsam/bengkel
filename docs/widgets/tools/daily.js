/* Bengkel daily notes: one editable page per local day plus that day's Quick
   capture notes, read straight from p.pages. Nothing is copied or sent. */
widgetTools.set('daily',(()=>{
  const NAME=60,DEFAULT='Daily notes',EXCERPT=140,SHOWN=100;
  const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const okDate=s=>typeof s==='string'&&/^(?:19|2\d)\d\d-/.test(s)&&validLifeDate(s);
  const parts=s=>s.split('-').map(Number);
  const shift=(s,n)=>{const [y,m,d]=parts(s);return lifeDate(new Date(y,m-1,d+n,12))};
  function show(s,year){
    const [y,m,d]=parts(s),o=new Date(y,m-1,d,12);
    return DAYS[o.getDay()]+' '+d+' '+MONTHS[m-1]+(year||y!==new Date().getFullYear()?' '+y:'');
  }
  const dayOf=c=>okDate(c.day)?c.day:lifeDate();
  const can=()=>!draft&&!!p.live&&!lifeProblem;
  const pages=()=>p.pages&&typeof p.pages==='object'?p.pages:{};
  const pageFor=day=>{
    const all=pages();
    return Object.keys(all).find(id=>isChild(id)&&!isFolder(id)&&all[id]?.dailyDate===day)||'';
  };
  function captures(day){
    const all=pages();
    return Object.keys(all).filter(id=>{
      const g=all[id];
      return isChild(id)&&!isFolder(id)&&Number.isFinite(g?.capturedAt)&&lifeDate(new Date(g.capturedAt))===day;
    }).sort((a,b)=>all[a].capturedAt-all[b].capturedAt||(a<b?-1:1));
  }
  const clock=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
  const excerpt=g=>typeof g?.note==='string'?g.note.replace(/\s+/g,' ').trim().slice(0,EXCERPT):'';
  function clean(data){
    return {day:okDate(data?.day)&&data.day!==lifeDate()?data.day:''};
  }
  function view(c){
    const day=dayOf(c),ok=can(),id=pageFor(day),g=id?pages()[id]:null,ex=g?excerpt(g):'';
    const list=captures(day),limit=c.limit||SHOWN,more=list.length-limit;
    const dis=ok?'':' disabled';
    return '<div class="dy-page"><button type="button" class="plain dy-btn dy-primary" data-dy-write'+dis+'>'+(id?'Open daily note':'Write daily note')+'</button>'+
      (ex?'<p class="dy-excerpt">'+esc(ex)+'</p>':'<p class="dy-hint">'+(id?'Your daily note is blank.':'No daily note yet.')+'</p>')+'</div>'+
      '<div class="dy-caps"><h4 class="dy-h">Captured <span class="dy-count">'+list.length+'</span></h4>'+
      (list.length?'<ul class="dy-list" aria-label="Captured on '+esc(show(day,true))+'">'+list.slice(0,limit).map(k=>
        '<li><button type="button" class="plain dy-item" data-dy-item="'+k+'"'+dis+'><time class="dy-time">'+clock(pages()[k].capturedAt)+'</time>'+
        '<span class="dy-title">'+esc(String(pages()[k].title||'Untitled').slice(0,120))+'</span></button></li>').join('')+'</ul>'+
        (more>0?'<button type="button" class="plain dy-btn" data-dy-more>Show '+Math.min(SHOWN,more)+' more</button>':'')
        :'<p class="dy-hint">No captures on this date.</p>')+'</div>'+
      (ok?'':'<p class="dy-hint">'+esc(lifeProblem||'Open pages from the main workspace.')+'</p>');
  }
  function head(c){
    const day=dayOf(c),today=day===lifeDate();
    return (today?'Today · ':'')+show(day);
  }
  function body(c,solid,caption){
    const day=dayOf(c);
    return '<div class="dy-root" data-dy-root><b class="dy-caption">'+esc(String(caption||DEFAULT).slice(0,NAME))+'</b>'+
      '<time class="dy-date" data-dy-label datetime="'+day+'">'+esc(head(c))+'</time>'+
      '<div class="dy-nav" role="group" aria-label="Choose day">'+
      '<button type="button" class="plain dy-btn dy-step" data-dy-prev aria-label="Previous day">‹</button>'+
      '<button type="button" class="plain dy-btn" data-dy-today>Today</button>'+
      '<button type="button" class="plain dy-btn dy-step" data-dy-next aria-label="Next day">›</button>'+
      '<input class="dy-input" type="date" data-dy-date aria-label="Go to date" min="1900-01-01" max="2999-12-31" value="'+day+'"></div>'+
      '<p class="dy-msg" data-dy-error role="alert"></p>'+
      '<div class="dy-view" data-dy-view>'+view(c)+'</div></div>';
  }
  const last=new WeakMap();
  // Repaint label and view only; the date input keeps focus and typing.
  function sync(panel,c,force){
    const r=panel.querySelector('[data-dy-root]');
    if(!r)return;
    const day=dayOf(c),lab=r.querySelector('[data-dy-label]'),inp=r.querySelector('[data-dy-date]'),v=r.querySelector('[data-dy-view]');
    if(lab.textContent!==head(c)){lab.textContent=head(c);lab.setAttribute('datetime',day)}
    if(inp&&document.activeElement!==inp&&inp.value!==day){inp.value=day;inp.removeAttribute('aria-invalid')}
    const html=view(c);
    if(!force&&last.get(v)===html)return;
    const a=document.activeElement,keep=a&&v.contains(a)?(a.dataset.dyItem?'[data-dy-item="'+a.dataset.dyItem+'"]':a.hasAttribute('data-dy-write')?'[data-dy-write]':''):'';
    v.innerHTML=html;last.set(v,html);
    if(keep)v.querySelector(keep)?.focus({preventScroll:true});
  }
  function render(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.dy-caption')?.textContent);
    const v=panel.querySelector('[data-dy-view]');last.set(v,v.innerHTML);
    panel.querySelector(sel||'[data-dy-today]')?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    if(!('dyDate' in el.dataset))return false;
    const err=panel.querySelector('[data-dy-error]'),v=el.value;
    if(!okDate(v)){
      el.setAttribute('aria-invalid','true');err.textContent='Enter a valid date.';return false;
    }
    el.removeAttribute('aria-invalid');err.textContent='';
    c.limit=SHOWN;c.day=v===lifeDate()?'':v;sync(panel,c);return true;
  }
  function open(id){
    if(!isChild(id)||!pages()[id])return false;
    showNotes('page/'+id,'read','#pg-input');return false;
  }
  function press({panel,content:c},el){
    const d=el.dataset;
    if(!panel.querySelector('[data-dy-root]'))return false;
    if('dyMore' in d){
      c.limit=(c.limit||SHOWN)+SHOWN;sync(panel,c,true);
      const shown=panel.querySelectorAll('[data-dy-item]');
      shown[c.limit-SHOWN]?.focus();return false;
    }
    const go=n=>{
      const to=shift(dayOf(c),n);
      if(!okDate(to))return false;
      c.limit=SHOWN;c.day=to===lifeDate()?'':to;render(panel,c,n<0?'[data-dy-prev]':'[data-dy-next]');return true;
    };
    if('dyPrev' in d)return go(-1);
    if('dyNext' in d)return go(1);
    if('dyToday' in d){c.limit=SHOWN;c.day='';render(panel,c,'[data-dy-today]');return true}
    if('dyItem' in d)return can()?open(d.dyItem):false;
    if('dyWrite' in d){
      const err=panel.querySelector('[data-dy-error]');
      if(!can()){err.textContent=lifeProblem||'Pages are not available here.';return false}
      const day=dayOf(c);
      flushPageSave();
      let id=pageFor(day);
      if(!id){
        id='page-'+lifeId();
        const page={...newPageDesk(),title:show(day,true),parent:'',note:'',dailyDate:day,editedAt:Date.now()};
        if(!storePages({...p.pages,[id]:page})){
          err.textContent=lifeProblem||'Could not create the page.';return false;
        }
        announce('Created page for '+show(day,true));
      }
      err.textContent='';
      return open(id);
    }
    return false;
  }
  // Minute tick: catch day rollover and new captures unless focus is inside.
  function tick(panel,c){
    if(!panel.querySelector('[data-dy-root]')||panel.contains(document.activeElement))return;
    refresh(panel,c);
  }
  function refresh(panel,c){
    const n=panel.querySelectorAll('[data-dy-item]').length;
    sync(panel,{...c,limit:Math.max(SHOWN,Math.ceil(n/SHOWN)*SHOWN)});
  }
  const sample='<svg class="daily-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<path d="M16 16h44" stroke-width="4" opacity=".9"/><path d="M16 30h26" opacity=".35"/>'+
    '<rect x="16" y="42" width="128" height="18" rx="4" fill="currentColor" stroke="none" opacity=".85"/>'+
    '<path d="M16 72h110M16 86h74" opacity=".3"/></svg>';
  return {
    title:'Daily notes',symbol:'week',help:'Open one page for each day and see what you captured that day.',
    aliases:'daily notes journal diary day page today log captures date',
    drawing:['M10 10h60M10 24h30','M10 34h60v12H10z','M10 56h50M10 68h34'],
    sample,clean,body,input,press,tick,refresh
  };
})());
