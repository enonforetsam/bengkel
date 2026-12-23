/* Bengkel recent notes: a read-only view of the newest existing pages.
   Nothing is copied. The only stored value is how many rows are shown. */
widgetTools.set('recent',(()=>{
  const STEP=6,MAX=600,NOTE=20000;
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const flat=(v,n)=>str(v,n*4).replace(/\s+/g,' ').trim().slice(0,n);
  const stamp=v=>Number.isFinite(v)&&v>0&&v<8640000000000000?v:0;
  const key=s=>flat(s,400).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function clean(data){
    const n=Number.isSafeInteger(data?.limit)?data.limit:STEP;
    return {limit:Math.min(MAX,Math.max(STEP,n-n%STEP))};
  }
  const norm=c=>Object.assign(c,clean(c));
  // Newest first. Equal or missing times: the page added later comes first.
  function notes(){
    const out=[];
    Object.keys(p.pages||{}).forEach((id,i)=>{
      const pg=p.pages[id];
      if(!pg||!isChild(id)||isFolder(id))return;
      out.push({id,pg,i,t:Math.max(stamp(pg.editedAt),stamp(pg.capturedAt))});
    });
    return out.sort((a,b)=>(b.t&&1)-(a.t&&1)||b.t-a.t||b.i-a.i);
  }
  function title(pg){
    const t=flat(pg.title,80)||flat(str(pg.note,400).split('\n').find(l=>l.trim()),80);
    return t||'Untitled note';
  }
  function excerpt(pg,name){
    const lines=str(pg.note,NOTE).replace(/\r\n?/g,'\n').split('\n').map(l=>l.replace(/^\s*(?:(?:[>#*+-]+|\d+[.)]|\[[ xX]\])\s+)+/,'').trim()).filter(Boolean);
    const seen=key(name),keep=lines.filter(l=>{const k=key(l);return k&&k!==seen});
    let text=keep[0]||'';
    if(key(text).startsWith(seen)&&seen.length>2&&text.length>name.length+3)text=text.slice(name.length).replace(/^[\s:\-–—.,]+/,'');
    text=flat(text,200);
    return text.length>90?text.slice(0,89).trimEnd()+'…':text;
  }
  function kind(pg){
    return pg.dailyDate?'Daily note':stamp(pg.capturedAt)?'Quick capture':'';
  }
  function when(t){
    if(!t)return null;
    const d=new Date(t),n=new Date();
    if(Number.isNaN(d.getTime()))return null;
    const time=d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const same=d.toDateString()===n.toDateString();
    const day=same?'Today':d.toLocaleDateString([],{day:'numeric',month:'short',year:d.getFullYear()===n.getFullYear()?undefined:'numeric'});
    const pad=x=>String(x).padStart(2,'0');
    return {text:day+', '+time,iso:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
  }
  const btn=(attr,label,cls)=>'<button type="button" class="plain rc-btn'+(cls?' '+cls:'')+'" data-rc-'+attr+'>'+label+'</button>';
  function row({id,pg,t}){
    const name=title(pg),ex=excerpt(pg,name),w=when(t),k=kind(pg);
    const meta=[k?'<span>'+esc(k)+'</span>':'',w?'<time datetime="'+w.iso+'">'+esc(w.text)+'</time>':''].filter(Boolean).join('<i aria-hidden="true">·</i>');
    return '<li class="rc-li"><button type="button" class="plain rc-item" data-rc-item="'+esc(id)+'" aria-label="Open note: '+esc(name)+'">'+
      '<strong class="rc-title">'+esc(name)+'</strong>'+(ex?'<span class="rc-ex">'+esc(ex)+'</span>':'')+
      (meta?'<small class="rc-meta">'+meta+'</small>':'')+'</button></li>';
  }
  function body(c,solid,caption){
    c=norm(c||{});
    const head=(sum)=>'<div class="rc-head"><h3 class="rc-caption">'+esc(caption||'Recent notes')+'</h3><p class="rc-sum" role="status">'+sum+'</p></div>';
    if(!p.live)return '<div class="rc-root" data-rc-root>'+head('Your own notes appear here')+'</div>';
    const all=notes(),shown=all.slice(0,c.limit),more=all.length-shown.length;
    if(!all.length){
      return '<div class="rc-root" data-rc-root>'+head('No notes yet')+
        '<div class="rc-empty"><p>Jot something down and it will show up here.</p>'+btn('capture','Quick capture','rc-primary')+'</div></div>';
    }
    return '<div class="rc-root" data-rc-root>'+head(all.length+(all.length===1?' note':' notes'))+
      '<ul class="rc-list" aria-label="Recent notes, newest first">'+shown.map(row).join('')+'</ul>'+
      '<div class="rc-bar">'+(more>0&&c.limit<MAX?btn('more','Show '+Math.min(STEP,more)+' more'):'')+btn('all','All notes')+'</div></div>';
  }
  function paint(panel,c,sel){
    const cap=panel.querySelector('.rc-caption')?.textContent;
    panel.innerHTML=body(c,false,cap);
    if(sel)(panel.querySelector(sel)||panel.querySelector('[data-rc-all]'))?.focus({preventScroll:true});
  }
  // Called after a capture or edit: redraw from the live pages, keep the caption.
  function refresh(panel,c){
    if(!panel?.isConnected||!panel.querySelector('[data-rc-root]'))return;
    const keep=panel.contains(document.activeElement)?document.activeElement.closest('[data-rc-item]')?.dataset.rcItem:'';
    paint(panel,c,keep?'[data-rc-item="'+keep+'"]':null);
  }
  function press({panel,content:c},el){
    if(!panel.querySelector('[data-rc-root]')||draft||!p.live)return false;
    norm(c);
    const d=el.dataset;
    if('rcCapture' in d){openQuickCapture();return false}
    if('rcAll' in d){showNotes('');return false}
    if(d.rcItem){
      const id=d.rcItem;
      if(isChild(id)&&!isFolder(id)&&p.pages[id])showNotes('page/'+id,'read','#pg-input');
      else{announce('That note is no longer here.');paint(panel,c,'[data-rc-all]')}
      return false;
    }
    if('rcMore' in d){
      const before=notes().slice(0,c.limit).length;
      c.limit=clean({limit:c.limit+STEP}).limit;
      const next=notes()[before];
      paint(panel,c,next?'[data-rc-item="'+next.id+'"]':'[data-rc-all]');
      return true;
    }
    return false;
  }
  const sample='<svg class="recent-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    [14,42,70].map((y,i)=>'<path d="M16 '+y+'h'+(i===1?58:76)+'" stroke-width="3.5" opacity=".85"/><path d="M16 '+(y+10)+'h'+(i===2?70:104)+'" opacity=".4"/>'+
      '<path d="M120 '+y+'h24" opacity=".5"/>'+(i<2?'<path d="M16 '+(y+21)+'h128" stroke-width="1" opacity=".25"/>':'')).join('')+'</svg>';
  return {
    title:'Recent notes',symbol:'book',help:'See your newest notes and quick captures, and open any in one tap.',
    aliases:'recent notes latest newest last edited captures quick capture daily pages history jump back resume',
    drawing:['M12 10h22a6 6 0 0 1 6 6v34a5 5 0 0 0-5-5H12z','M68 10H46a6 6 0 0 0-6 6v34a5 5 0 0 1 5-5h23z','M20 20h12M20 28h12M48 20h12'],
    sample,clean,body,press,refresh
  };
})());
