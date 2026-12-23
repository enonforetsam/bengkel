/* Bengkel habit: a rolling seven-day garden for one habit. State is the habit
   name plus a sorted, bounded list of local YYYY-MM-DD dates that were ticked. */
widgetTools.set('habit',(()=>{
  const LIMIT=400,pad=n=>String(n).padStart(2,'0');
  const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const todayKey=()=>keyOf(new Date());
  function valid(k){
    const m=typeof k==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
    if(!m||+m[1]<1900||+m[1]>2999)return false;
    const d=new Date(+m[1],+m[2]-1,+m[3]);
    return keyOf(d)===k;
  }
  function clean(data){
    const raw=Array.isArray(data?.days)?data.days:[];
    const horizon=new Date();
    horizon.setDate(horizon.getDate()+2);
    const latest=keyOf(horizon);
    const days=[...new Set(raw.slice(-LIMIT*2).filter(k=>valid(k)&&k<=latest))].sort().slice(-LIMIT);
    return {name:typeof data?.name==='string'?data.name.slice(0,60):'',days};
  }
  // The seven local dates ending today, oldest first. Date(y,m,d-i) ignores DST.
  function week(){
    const t=new Date();
    return Array.from({length:7},(_,i)=>{
      const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-(6-i));
      return {key:keyOf(d),dow:d.toLocaleDateString(undefined,{weekday:'short'}),long:d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'}),num:d.getDate(),today:i===6,i};
    });
  }
  function streak(c){
    const set=new Set(c.days),t=new Date();
    let n=0,back=set.has(keyOf(t))?0:1;
    for(;;back++){
      if(!set.has(keyOf(new Date(t.getFullYear(),t.getMonth(),t.getDate()-back))))return n;
      n++;
    }
  }
  const petals=[0,72,144,216,288].map(a=>'<ellipse cx="20" cy="11" rx="4.2" ry="6.5" transform="rotate('+a+' 20 18)"/>').join('');
  const sprig='<path class="habit-stem" d="M20 48V22"/><path class="habit-leaf" d="M20 40c-8 0-11-5-11-9 7 0 11 3 11 9zM20 33c7 0 10-4 10-8-7 0-10 3-10 8z"/>'+
    '<g class="habit-petals">'+petals+'</g><circle class="habit-eye" cx="20" cy="18" r="3.5"/>';
  const seed='<circle class="habit-ring" cx="20" cy="22" r="8"/><circle class="habit-seed" cx="20" cy="46" r="2.6"/>';
  function garden(c){
    const set=new Set(c.days);
    return week().map(d=>{
      const on=set.has(d.key);
      return '<button type="button" class="plain habit-day habit-c'+(d.i%3)+'" data-habit-day="'+d.key+'"'+(d.today?' data-habit-is-today':'')+
        ' aria-pressed="'+on+'" aria-label="'+esc(d.long+(d.today?' (today)':'')+': '+(on?'done':'not done'))+'">'+
        '<svg viewBox="0 0 40 56" aria-hidden="true" focusable="false">'+(on?sprig:seed)+'<rect class="habit-soil" x="4" y="48" width="32" height="4" rx="2"/></svg>'+
        '<span class="habit-dow">'+(d.today?'Today':esc(d.dow))+'</span><span class="habit-num">'+d.num+'</span></button>';
    }).join('');
  }
  function stats(c){
    const done=week().filter(d=>c.days.includes(d.key)).length,s=streak(c);
    return '<span><strong>'+done+'</strong> of 7 days</span><span><strong>'+s+'</strong>-day streak</span>';
  }
  function body(c){
    return '<div class="habit-root" data-habit-root data-habit-today="'+todayKey()+'">'+
      '<label class="common-field"><small>Habit</small><input data-habit-name maxlength="60" placeholder="Name your habit…" value="'+esc(c.name)+'"></label>'+
      '<div class="habit-garden" data-habit-garden role="group" aria-label="Last seven days">'+garden(c)+'</div>'+
      '<p class="habit-stats" data-habit-stats role="status">'+stats(c)+'</p>'+
      '<small>Choose a day to plant or remove a flower.</small></div>';
  }
  function paint(panel,c,focus){
    const root=panel.querySelector('[data-habit-root]');
    if(!root)return;
    root.dataset.habitToday=todayKey();
    root.querySelector('[data-habit-garden]').innerHTML=garden(c);
    root.querySelector('[data-habit-stats]').innerHTML=stats(c);
    if(focus)[...root.querySelectorAll('[data-habit-day]')].find(b=>b.dataset.habitDay===focus)?.focus({preventScroll:true});
  }
  function input({content:c},el){
    if(!el.matches('[data-habit-name]'))return false;
    c.name=el.value.slice(0,60);
    return true;
  }
  function press({panel,content:c},el){
    const key=el.dataset.habitDay;
    if(!key||!week().some(d=>d.key===key))return false;
    const i=c.days.indexOf(key);
    if(i<0)c.days=[...c.days,key].sort().slice(-LIMIT);
    else c.days.splice(i,1);
    paint(panel,c,key);
    return true;
  }
  // A new local day moves the window; repaint only when the date changed.
  function tick(panel,c){
    const root=panel.querySelector('[data-habit-root]');
    if(!root||root.dataset.habitToday===todayKey())return;
    const had=root.contains(document.activeElement)&&document.activeElement.dataset.habitDay;
    paint(panel,clean(c),had);
  }
  const bloom=(x,h,cls,today)=>'<g transform="translate('+x+' 0)" class="habit-c'+cls+'"><path class="habit-stem" d="M0 80V'+(80-h)+'"/>'+
    '<path class="habit-leaf" d="M0 '+(72-h/4)+'c-9 0-12-5-12-9 8 0 12 3 12 9zM0 '+(66-h/3)+'c8 0 11-4 11-8-8 0-11 3-11 8z"/>'+
    '<g class="habit-petals" transform="translate(0 '+(80-h-4)+') scale(.9)">'+
    [0,72,144,216,288].map(a=>'<ellipse cx="0" cy="-6" rx="4" ry="6.2" transform="rotate('+a+')"/>').join('')+'</g>'+
    '<circle class="habit-eye" cx="0" cy="'+(80-h-4)+'" r="3.2"/>'+(today?'<rect class="habit-today" x="-9" y="88" width="18" height="3" rx="1.5"/>':'')+'</g>';
  const seedMark=(x,today)=>'<g transform="translate('+x+' 0)"><circle class="habit-seed" cx="0" cy="78" r="2.6"/><circle class="habit-ring" cx="0" cy="60" r="7"/>'+(today?'<rect class="habit-today" x="-9" y="88" width="18" height="3" rx="1.5"/>':'')+'</g>';
  const heights=[34,0,44,38,0,50,56];
  const sample='<svg class="habit-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<rect class="habit-soil" x="6" y="80" width="148" height="4" rx="2"/>'+
    heights.map((h,i)=>{const x=14+i*22;return h?bloom(x,h,i%3,i===6):seedMark(x,false)}).join('')+'</svg>';
  return {
    title:'Habit tracker',symbol:'tick',help:'Grow a flower for each day you keep a habit.',
    aliases:'habit tracker streak daily routine check in garden seven days week consistency',
    drawing:['M6 40c8-6 18-8 34-6s26 0 34 6v10H6z','M40 14a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM30 20a5 5 0 1 1 0 10zM50 20a5 5 0 1 0 0 10zM40 30a5 5 0 1 1 0 10z','M40 40v10M40 46c-6 0-8-3-8-6M40 46c6 0 8-3 8-6M6 52h68'],
    sample,clean,body,input,press,tick
  };
})());
