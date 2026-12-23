/* Bengkel water: glasses per local day. State is a personal target plus a
   bounded map of local YYYY-MM-DD dates to glass counts. Nothing is written
   until the user acts; a new day simply reads as an empty glass. */
widgetTools.set('water',(()=>{
  const KEEP=60,MAXN=99,pad=n=>String(n).padStart(2,'0');
  const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const todayKey=()=>keyOf(new Date());
  const whole=(v,min,max,fb)=>Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):fb;
  function valid(k){
    const m=typeof k==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
    return !!m&&+m[1]>=1900&&+m[1]<=2999&&keyOf(new Date(+m[1],+m[2]-1,+m[3]))===k;
  }
  function clean(data){
    const raw=data&&typeof data.days==='object'&&data.days&&!Array.isArray(data.days)?data.days:{},days={};
    const horizon=new Date();
    horizon.setDate(horizon.getDate()+2);
    const latest=keyOf(horizon);
    Object.keys(raw).filter(k=>valid(k)&&k<=latest).sort().slice(-KEEP).forEach(k=>{
      const n=whole(raw[k],0,MAXN,0);
      if(n)days[k]=n;
    });
    return {target:whole(data?.target,1,24,8),days};
  }
  function week(){
    const t=new Date();
    return Array.from({length:7},(_,i)=>{
      const d=new Date(t.getFullYear(),t.getMonth(),t.getDate()-(6-i));
      return {key:keyOf(d),dow:d.toLocaleDateString(undefined,{weekday:'narrow'}),long:d.toLocaleDateString(undefined,{weekday:'long'}),today:i===6};
    });
  }
  const xl=y=>26+14*(y-16)/118,xr=y=>94-14*(y-16)/118,r1=n=>Math.round(n*10)/10;
  const bubbles=[[52,118,2.6],[66,104,2],[58,88,1.6],[70,74,2.2],[50,60,1.5],[62,46,1.8]];
  // Faceted glass in a 120x150 box; water level follows f (0 to 1).
  function glass(f){
    const yt=r1(134-Math.min(1,Math.max(0,f))*108),a=r1(xl(yt)),b=r1(xr(yt));
    const water=f>0?'<path class="water-fill" d="M'+a+' '+yt+'C'+r1(a+(b-a)/3)+' '+(yt-5)+' '+r1(a+(b-a)*2/3)+' '+(yt+5)+' '+b+' '+yt+'L80 134H40z"/>'+
      (yt<120?'<path class="water-deep" d="M'+r1(xl(yt+9))+' '+(yt+9)+'C'+r1(a+(b-a)/3)+' '+(yt+4)+' '+r1(a+(b-a)*2/3)+' '+(yt+14)+' '+r1(xr(yt+9))+' '+(yt+9)+'L80 134H40z"/>':'')+
      bubbles.filter(p=>p[1]>yt+8).map(p=>'<circle class="water-bub" cx="'+p[0]+'" cy="'+p[1]+'" r="'+p[2]+'"/>').join(''):'';
    return '<path class="water-body" d="M26 16h68l-14 118H40z"/>'+water+
      '<path class="water-facet" d="M34 20h8l6 110h-6zM84 20h-5l-6 110h4z"/><path class="water-glint" d="M31 24l7 98"/>'+
      '<path class="water-edge" d="M26 16h68l-14 118H40zM26 16q34 8 68 0"/><path class="water-base" d="M40 134h40l1 6H39z"/>';
  }
  const meter=(c,k)=>c.days[k]||0;
  function history(c){
    const w=week(),top=Math.max(c.target,...w.map(d=>meter(c,d.key)));
    return w.map(d=>{
      const n=meter(c,d.key),h=n?Math.max(6,Math.round(n/top*100)):0;
      return '<span class="water-day'+(n>=c.target?' water-met':'')+(d.today?' water-now':'')+'" role="img" aria-label="'+esc(d.long+(d.today?' (today)':'')+': '+n+' of '+c.target)+'">'+
        '<i class="water-bar'+(n?' water-recorded':'')+'" style="--h:'+h+'%"></i><b>'+n+'</b><em>'+esc(d.dow)+'</em></span>';
    }).join('');
  }
  function figure(c){
    const n=meter(c,todayKey());
    return '<span class="water-n">'+n+'</span><span class="water-of">of '+c.target+' glass'+(c.target===1?'':'es')+' today</span>';
  }
  function body(c){
    const n=meter(c,todayKey());
    return '<div class="water-root" data-water-root data-water-today="'+todayKey()+'">'+
      '<div class="water-top"><svg class="water-glass" data-water-glass viewBox="0 0 120 150" role="img" aria-label="Water glass" focusable="false">'+glass(n/c.target)+'</svg>'+
      '<div class="water-side"><p class="water-figure" data-water-figure role="status">'+figure(c)+'</p>'+
      '<div class="common-actions"><button type="button" class="plain water-btn water-add" data-water-add'+(n>=MAXN?' disabled':'')+'>Add glass</button>'+
      '<button type="button" class="plain water-btn" data-water-undo'+(n?'':' disabled')+'>Undo</button></div></div></div>'+
      '<label class="common-field water-target"><small>Daily target (1 to 24 glasses)</small><input type="number" inputmode="numeric" required min="1" max="24" step="1" data-water-target value="'+c.target+'"></label>'+
      '<div class="water-hist" data-water-hist role="group" aria-label="Last seven days">'+history(c)+'</div></div>';
  }
  function paint(panel,c){
    const root=panel.querySelector('[data-water-root]');
    if(!root)return;
    const n=meter(c,todayKey()),undo=root.querySelector('[data-water-undo]');
    root.dataset.waterToday=todayKey();
    root.querySelector('[data-water-glass]').innerHTML=glass(n/c.target);
    root.querySelector('[data-water-figure]').innerHTML=figure(c);
    root.querySelector('[data-water-hist]').innerHTML=history(c);
    root.querySelector('[data-water-add]').disabled=n>=MAXN;
    undo.disabled=!n;
    return root;
  }
  function input({panel,content:c},el){
    if(!el.matches('[data-water-target]'))return false;
    if(!el.value.trim())return false;
    c.target=whole(Number(el.value),1,24,c.target);
    if(Number(el.value)!==c.target)el.value=String(c.target);
    paint(panel,c);
    return true;
  }
  function press({panel,content:c},el){
    const k=todayKey(),n=meter(c,k);
    if(el.matches('[data-water-add]')){
      if(n>=MAXN){paint(panel,c);return false}
      c.days[k]=n+1;
      if(Object.keys(c.days).length>KEEP)c.days=clean(c).days;
    }else if(el.matches('[data-water-undo]')){
      if(!n){paint(panel,c);return false}
      if(n>1)c.days[k]=n-1;else delete c.days[k];
    }else return false;
    const root=paint(panel,c);
    if(root)root.querySelector('[data-water-target]').value=String(c.target);
    if(el.disabled)root?.querySelector('.water-btn:enabled')?.focus({preventScroll:true});
    return true;
  }
  // A new local day shows an empty glass; repaint only when the date changed.
  function tick(panel,c){
    const root=panel.querySelector('[data-water-root]');
    if(!root||root.dataset.waterToday===todayKey())return;
    paint(panel,clean(c));
  }
  const sample='<svg class="water-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<svg x="4" y="0" width="80" height="100" viewBox="0 0 120 150">'+glass(.62)+'</svg>'+
    [3,5,8,6,8,4,5].map((n,i)=>'<rect class="'+(n>=8?'water-fill':'water-deep')+'" x="'+(94+i*9)+'" y="'+(80-n*7)+'" width="6" height="'+n*7+'" rx="2"/>').join('')+
    '<path class="water-edge" d="M92 82h66"/></svg>';
  return {
    title:'Water tracker',symbol:'tick',help:'Add a glass each time you drink and watch the seven-day history.',
    aliases:'water tracker glasses drink hydration daily intake cups habit target',
    drawing:['M24 6h32l-4 44H28z','M26 24q7-4 14 0t14 0l-2 26H28z','M24 6h32l-4 44H28zM30 14l2 30M28 8q12 3 24 0'],
    sample,clean,body,input,press,tick
  };
})());
