/* Bengkel mood: a private seven-day strip of drawn faces. State is the selected
   local date plus entries {YYYY-MM-DD:{m:0-5,note}}, bounded to the latest 90 days. */
widgetTools.set('mood',(()=>{
  const LIMIT=90,NAMES=['','Rainy','Cloudy','Okay','Bright','Radiant'],pad=n=>String(n).padStart(2,'0');
  const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const todayKey=()=>keyOf(new Date());
  function valid(k){
    const m=typeof k==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
    return !!m&&+m[1]>=1900&&+m[1]<=2999&&keyOf(new Date(+m[1],+m[2]-1,+m[3]))===k;
  }
  // The seven local dates ending today, oldest first.
  function week(){
    const t=new Date();
    return Array.from({length:7},(_,i)=>{
      const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-(6-i));
      return {key:keyOf(d),dow:d.toLocaleDateString(undefined,{weekday:'short'}),long:d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}),num:d.getDate(),today:i===6};
    });
  }
  function clean(data){
    const raw=data&&typeof data.entries==='object'&&data.entries&&!Array.isArray(data.entries)?data.entries:{},now=todayKey(),entries={};
    const horizon=new Date();
    horizon.setDate(horizon.getDate()+2); // Keep entries across the international date line.
    const maxKey=keyOf(horizon);
    Object.keys(raw).filter(k=>valid(k)&&k<=maxKey).sort().slice(-LIMIT).forEach(k=>{
      const e=raw[k],m=Number.isInteger(e?.m)&&e.m>=0&&e.m<=5?e.m:0,note=typeof e?.note==='string'?e.note.slice(0,140):'';
      if(m||note)entries[k]={m,note};
    });
    const sel=typeof data?.sel==='string'&&week().some(d=>d.key===data.sel)?data.sel:now;
    return {sel,entries};
  }
  // Flat faces on a 40x40 grid; colour comes from the .mood-mN class.
  const eyes='<circle cx="14" cy="17" r="2"/><circle cx="26" cy="17" r="2"/>';
  const parts=[
    '',
    '<path class="mood-drop" d="M33 4c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z"/>'+eyes+'<path class="mood-line" d="M13 29q7-6 14 0"/>',
    eyes+'<path class="mood-line" d="M14 27q6-3 12 0"/>',
    eyes+'<path class="mood-line" d="M14 26h12"/>',
    eyes+'<path class="mood-line" d="M13 24q7 7 14 0"/>',
    '<path class="mood-line" d="M11 18q3-4 6 0M23 18q3-4 6 0"/><path class="mood-mouth" d="M12 23q8 11 16 0z"/><path class="mood-line" d="M20 1v3M33 7l-2 2M7 7l2 2"/>'
  ];
  const face=m=>'<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">'+(m?'<circle class="mood-disc mood-m'+m+'" cx="20" cy="21" r="15"/>'+parts[m]:'<circle class="mood-empty" cx="20" cy="21" r="14"/>')+'</svg>';
  const entry=(c,k)=>c.entries[k]||{m:0,note:''};
  function strip(c){
    return week().map(d=>{
      const e=entry(c,d.key),sel=d.key===c.sel;
      return '<button type="button" class="plain mood-day" data-mood-day="'+d.key+'" aria-pressed="'+sel+'"'+(d.today?' data-mood-is-today':'')+
        (e.note?' data-mood-has-note':'')+' aria-label="'+esc(d.long+(d.today?' (today)':'')+': '+(e.m?NAMES[e.m]:e.note?'Note':'no entry'))+'">'+face(e.m)+
        '<span class="mood-dow">'+(d.today?'Today':esc(d.dow))+'</span><span class="mood-num">'+d.num+'</span></button>';
    }).join('');
  }
  function detail(c){
    const d=week().find(x=>x.key===c.sel)||week()[6],e=entry(c,d.key);
    return '<p class="mood-date" role="status">'+esc(d.long)+' · <strong>'+(e.m?NAMES[e.m]:'How was it?')+'</strong></p>'+
      '<div class="mood-picks" role="group" aria-label="Mood">'+[1,2,3,4,5].map(m=>
        '<button type="button" class="plain mood-pick" data-mood-pick="'+m+'" aria-pressed="'+(e.m===m)+'">'+face(m)+'<span>'+NAMES[m]+'</span></button>').join('')+'</div>'+
      '<label class="common-field"><small>Note (optional)</small><textarea data-mood-note data-mood-date="'+d.key+'" rows="2" maxlength="140" autocomplete="off" placeholder="A few words…">\n'+esc(e.note)+'</textarea></label>'+
      '<div class="common-actions"><button type="button" class="plain mood-clear" data-mood-clear'+(e.m||e.note?'':' disabled')+'>Clear this day</button></div>';
  }
  function body(c){
    return '<div class="mood-root" data-mood-root data-mood-today="'+todayKey()+'"><div class="mood-strip" data-mood-strip role="group" aria-label="Last seven days">'+strip(c)+
      '</div><div class="mood-detail" data-mood-detail>'+detail(c)+'</div><small>Entries are saved with this page and included in backups.</small></div>';
  }
  function paint(panel,c,focus){
    const root=panel.querySelector('[data-mood-root]');
    if(!root)return;
    root.dataset.moodToday=todayKey();
    root.querySelector('[data-mood-strip]').innerHTML=strip(c);
    if(focus!=='note'){
      root.querySelector('[data-mood-detail]').innerHTML=detail(c);
      const sel=focus&&[...root.querySelectorAll('button')].find(b=>b.matches(focus));
      sel?.focus({preventScroll:true});
    }
  }
  const save=(c,k,e)=>{
    if(e.m||e.note)c.entries[k]=e;else delete c.entries[k];
    const keys=Object.keys(c.entries).sort();
    keys.slice(0,Math.max(0,keys.length-LIMIT)).forEach(x=>delete c.entries[x]);
    const first=new Date();
    first.setDate(first.getDate()-6);
    if(k<keyOf(first)||k>todayKey())c.sel=todayKey();
  };
  function input({panel,content:c},el){
    if(!el.matches('[data-mood-note]'))return false;
    if(!valid(el.dataset.moodDate))return false;
    c.sel=el.dataset.moodDate;
    const hadNote=!!entry(c,c.sel).note;
    save(c,c.sel,{m:entry(c,c.sel).m,note:el.value.slice(0,140)});
    if(hadNote!==!!el.value)paint(panel,c,'note');
    const b=panel.querySelector('[data-mood-clear]');
    if(b)b.disabled=!c.entries[el.dataset.moodDate];
    return true;
  }
  function press({panel,content:c},el){
    if(el.dataset.moodDay){
      if(!week().some(d=>d.key===el.dataset.moodDay))return false;
      c.sel=el.dataset.moodDay;
      paint(panel,c,'[data-mood-day="'+c.sel+'"]');
      return true;
    }
    const date=panel.querySelector('[data-mood-note]')?.dataset.moodDate;
    if(!valid(date))return false;
    c.sel=date;
    const e=entry(c,c.sel);
    if(el.dataset.moodPick){
      const m=+el.dataset.moodPick;
      if(!Number.isInteger(m)||!(m>=1&&m<=5))return false;
      const note=panel.querySelector('[data-mood-note]')?.value.slice(0,140)??e.note;
      save(c,c.sel,{m:e.m===m?0:m,note});
      paint(panel,c,'[data-mood-pick="'+m+'"]');
      return true;
    }
    if(el.matches('[data-mood-clear]')){
      save(c,c.sel,{m:0,note:''});
      paint(panel,c,'[data-mood-day="'+c.sel+'"]');
      return true;
    }
    return false;
  }
  // A new local day moves the seven-day window; repaint only when the date changed.
  function tick(panel,c){
    const root=panel.querySelector('[data-mood-root]');
    if(!root||root.dataset.moodToday===todayKey())return;
    const k=clean(c),a=document.activeElement,day=root.querySelector('[data-mood-note]').dataset.moodDate;
    if(week().some(d=>d.key===day))k.sel=day;
    if(root.contains(a)&&a.matches('[data-mood-note]')){
      k.sel=day; // Keep the current editor and cursor, even if this date just left the strip.
      paint(panel,k,'note');
      return;
    }
    const focus=root.contains(a)&&a.dataset.moodPick?'[data-mood-pick="'+a.dataset.moodPick+'"]':
      root.contains(a)?'[data-mood-day="'+k.sel+'"]':'';
    paint(panel,k,focus);
  }
  const mini=[2,0,3,1,4,3,5].map((m,i)=>{
    const x=6+i*21.5,y=m?18:22;
    return '<g transform="translate('+x+' '+y+') scale(.5)">'+(m?'<circle class="mood-disc mood-m'+m+'" cx="20" cy="21" r="15"/>'+parts[m]:'<circle class="mood-empty" cx="20" cy="21" r="14"/>')+'</g>'+
      '<rect class="mood-bar" x="'+(x+3)+'" y="48" width="14" height="3" rx="1.5"/>';
  }).join('');
  const sample='<svg class="mood-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+mini+
    '<rect class="mood-today" x="127" y="56" width="21" height="3" rx="1.5"/>'+
    [0,1,2,3,4].map(i=>'<g transform="translate('+(10+i*29)+' 66) scale(.45)"><circle class="mood-disc mood-m'+(i+1)+'" cx="20" cy="21" r="15"/>'+parts[i+1]+'</g>').join('')+
    '<rect class="mood-bar" x="10" y="88" width="104" height="3" rx="1.5"/><rect class="mood-bar" x="10" y="94" width="64" height="3" rx="1.5"/></svg>';
  return {
    title:'Mood journal',symbol:'week',help:'Pick a face for each of the last seven days and add a few words.',
    aliases:'mood journal diary feelings emotions daily check in faces reflection week log',
    drawing:['M10 50h60v4H10zM40 6a19 19 0 1 0 0 38 19 19 0 0 0 0-38z','M33 22a2.5 2.5 0 1 1 0 .1zM47 22a2.5 2.5 0 1 1 0 .1z','M31 33q9 8 18 0M8 52h64'],
    sample,clean,body,input,press,tick
  };
})());
