/* Bengkel worldclock: a hand-drawn day/night dial for one city from a curated
   whitelist. State is only the city key; time is derived from Intl on each paint,
   so daylight saving is handled by the platform and nothing time-based is saved. */
widgetTools.set('worldclock',(()=>{
  const CITIES=[
    ['kuala-lumpur','Kuala Lumpur','Asia/Kuala_Lumpur'],['singapore','Singapore','Asia/Singapore'],
    ['jakarta','Jakarta','Asia/Jakarta'],['bangkok','Bangkok','Asia/Bangkok'],
    ['hong-kong','Hong Kong','Asia/Hong_Kong'],['shanghai','Shanghai','Asia/Shanghai'],
    ['tokyo','Tokyo','Asia/Tokyo'],['seoul','Seoul','Asia/Seoul'],
    ['mumbai','Mumbai','Asia/Kolkata'],['dubai','Dubai','Asia/Dubai'],
    ['istanbul','Istanbul','Europe/Istanbul'],['cairo','Cairo','Africa/Cairo'],
    ['nairobi','Nairobi','Africa/Nairobi'],['johannesburg','Johannesburg','Africa/Johannesburg'],
    ['lagos','Lagos','Africa/Lagos'],['london','London','Europe/London'],
    ['paris','Paris','Europe/Paris'],['berlin','Berlin','Europe/Berlin'],
    ['reykjavik','Reykjavik','Atlantic/Reykjavik'],['sao-paulo','São Paulo','America/Sao_Paulo'],
    ['new-york','New York','America/New_York'],['chicago','Chicago','America/Chicago'],
    ['denver','Denver','America/Denver'],['los-angeles','Los Angeles','America/Los_Angeles'],
    ['mexico-city','Mexico City','America/Mexico_City'],['honolulu','Honolulu','Pacific/Honolulu'],
    ['auckland','Auckland','Pacific/Auckland'],['sydney','Sydney','Australia/Sydney']
  ];
  const BY=Object.fromEntries(CITIES.map(([k,label,zone])=>[k,{label,zone}]));
  const FALLBACK='kuala-lumpur';
  const MONTHS='January February March April May June July August September October November December'.split(' ');
  const pad=n=>String(n).padStart(2,'0'),r1=n=>Math.round(n*10)/10;
  const clean=data=>({city:typeof data?.city==='string'&&Object.hasOwn(BY,data.city)?data.city:FALLBACK});

  function formatter(zone){
    const base={timeZone:zone,hourCycle:'h23',weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'};
    try{return new Intl.DateTimeFormat('en-GB',{...base,timeZoneName:'shortOffset'})}catch{}
    try{return new Intl.DateTimeFormat('en-GB',base)}catch{}
    return null;
  }
  // Everything the dial and the words need, for one city at one moment.
  function view(c,now=new Date()){
    const fmt=formatter(BY[c.city].zone);
    if(!fmt)return {h:0,m:0,f:0,time:'–:–',day:'Time zone unavailable',date:'',offset:'',rel:'Choose another city.',phase:'day',part:''};
    const p=Object.fromEntries(fmt.formatToParts(now).map(x=>[x.type,x.value]));
    const h=(+p.hour||0)%24,m=+p.minute||0,f=h+m/60;
    const mon=MONTHS.indexOf(p.month);
    const diff=mon<0?0:Math.round((Date.UTC(+p.year,mon,+p.day)-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/864e5);
    const rel=Math.abs(diff)>1?Math.abs(diff)+' days '+(diff>0?'ahead of you':'behind you'):diff===0?'same date as you':diff>0?'a day ahead of you':'a day behind you';
    return {
      h,m,f,time:pad(h)+':'+pad(m),day:p.weekday||'',date:(p.day||'')+' '+(p.month||'')+' '+(p.year||''),
      offset:(p.timeZoneName||'').replace('GMT','UTC'),rel,
      part:h<5?'Night':h<12?'Morning':h<17?'Afternoon':h<21?'Evening':'Night',
      phase:f>=5.5&&f<8?'dawn':f>=8&&f<17.5?'day':f>=17.5&&f<19.5?'dusk':'night'
    };
  }

  // Dial artwork in a 200x200 box: ring and ticks, a sky disc, a sun or moon on
  // an arc, two hills, then the hands with a paper halo so they read on any sky.
  const ticks=Array.from({length:12},(_,i)=>'<path class="worldclock-tick'+(i%3?'':' worldclock-tick-q')+'" d="M100 '+(i%3?7:6)+'v'+(i%3?7:12)+'" transform="rotate('+i*30+' 100 100)"/>').join('');
  const stars='<g class="worldclock-stars"><circle cx="64" cy="52" r="1.8"/><circle cx="126" cy="46" r="1.4"/><circle cx="146" cy="76" r="1.8"/><circle cx="84" cy="80" r="1.2"/><circle cx="52" cy="88" r="1.4"/><circle cx="108" cy="66" r="1.2"/></g>';
  const clouds='<g class="worldclock-clouds"><path d="M44 74h34a7 7 0 0 0-3-12 10 10 0 0 0-18-2 8 8 0 0 0-13 14z"/><path d="M118 62h28a6 6 0 0 0-2-10 8 8 0 0 0-15-1 7 7 0 0 0-11 11z"/></g>';
  const hills='<path class="worldclock-hill-b" d="M27.2 128C55 112 82 120 108 126S158 116 174.8 122A78 78 0 0 1 27.2 128z"/>'+
    '<path class="worldclock-hill-f" d="M38.5 148C65 136 92 144 118 150S150 138 164.4 144A78 78 0 0 1 38.5 148z"/>';
  function orb(f){
    const sun=f>=6&&f<18,t=sun?(f-6)/12:((f+6)%24)/12;
    const x=r1(100-52*Math.cos(Math.PI*t)),y=r1(112-58*Math.sin(Math.PI*t));
    return sun?'<g class="worldclock-sun" transform="translate('+x+' '+y+')"><circle class="worldclock-glow" r="16"/><circle r="10.5"/></g>'
      :'<g class="worldclock-moon" transform="translate('+x+' '+y+')"><circle r="10"/><circle class="worldclock-crater" cx="-3" cy="-2" r="2.4"/><circle class="worldclock-crater" cx="3.5" cy="3.5" r="1.8"/></g>';
  }
  function dial(v){
    const hour=r1((v.h%12+v.m/60)*30),min=v.m*6;
    return '<circle class="worldclock-ring" cx="100" cy="100" r="97"/>'+ticks+
      '<circle class="worldclock-sky" cx="100" cy="100" r="78"/>'+stars+clouds+orb(v.f)+hills+
      '<g class="worldclock-hand worldclock-hand-h" transform="rotate('+hour+' 100 100)"><path class="worldclock-halo" d="M100 100V54"/><path d="M100 100V54"/></g>'+
      '<g class="worldclock-hand worldclock-hand-m" transform="rotate('+min+' 100 100)"><path class="worldclock-halo" d="M100 100V28"/><path d="M100 100V28"/></g>'+
      '<circle class="worldclock-pin" cx="100" cy="100" r="5"/>';
  }
  const label=(c,v)=>'Analogue clock for '+BY[c.city].label+' showing '+v.time;
  const meta=v=>[v.offset,v.rel].filter(Boolean).join(' · ');

  function body(c,solid){
    const v=view(c);
    return '<div class="worldclock-root" data-worldclock-root data-phase="'+v.phase+'">'+
      (solid?liveDeskClock.render(BY[c.city].label,v):'<svg class="worldclock-dial" viewBox="0 0 200 200" role="img" data-worldclock-dial aria-label="'+esc(label(c,v))+'">'+dial(v)+'</svg>')+
      '<div class="worldclock-read"><div class="worldclock-clockline"><time class="worldclock-time" data-worldclock-time>'+v.time+'</time>'+
      '<span class="worldclock-part" data-worldclock-part>'+v.part+'</span></div>'+
      '<p class="worldclock-date"><strong data-worldclock-day>'+esc(v.day)+'</strong> <span data-worldclock-date>'+esc(v.date)+'</span></p>'+
      '<small class="worldclock-meta" data-worldclock-meta>'+esc(meta(v))+'</small></div>'+
      '<label class="common-field"><small>City</small><select data-worldclock-city>'+
      CITIES.map(([k,name])=>'<option value="'+k+'"'+(k===c.city?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label></div>';
  }
  function paint(panel,c){
    const root=panel.querySelector('[data-worldclock-root]');
    if(!root)return;
    const v=view(c),set=(sel,text)=>{const el=root.querySelector(sel);if(el&&el.textContent!==text)el.textContent=text};
    root.dataset.phase=v.phase;
    const svg=root.querySelector('[data-worldclock-dial]');
    if(root.closest('[data-widget]')?.dataset.finish==='3d')liveDeskClock.paint(root,BY[c.city].label,v);
    else{
      svg.innerHTML=dial(v);
      svg.setAttribute('aria-label',label(c,v));
    }
    set('[data-worldclock-time]',v.time);set('[data-worldclock-part]',v.part);
    set('[data-worldclock-day]',v.day);set('[data-worldclock-date]',v.date);set('[data-worldclock-meta]',meta(v));
  }
  function input({panel,content:c},el){
    if(!el.matches('[data-worldclock-city]'))return false;
    c.city=clean({city:el.value}).city;
    paint(panel,c);
    return true;
  }
  // Called each minute; reads the clock only, never writes state.
  const tick=(panel,c)=>paint(panel,clean(c));

  const sv={h:21,m:40,f:21+40/60};
  const sample='<svg class="worldclock-sample" data-phase="night" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<g transform="translate(4 18) scale(.32)">'+dial(sv)+'</g>'+
    '<text class="worldclock-s-time" x="76" y="50">21:40</text>'+
    '<text class="worldclock-s-day" x="77" y="64">TUE 22 DEC</text>'+
    '<text class="worldclock-s-city" x="77" y="77">Tokyo · UTC+9</text>'+
    '<path class="worldclock-s-rule" d="M77 55h74"/></svg>';
  return {
    title:'World clock',symbol:'clock',help:'See the local time and date in another city.',
    aliases:'world clock time zone timezone city local time analogue digital day night utc dst london tokyo new york sydney kuala lumpur',
    drawing:['M18 28a22 22 0 1 1 44 0a22 22 0 1 1-44 0z','M19 34c8-6 14-2 21 0s14 4 21-1A22 22 0 0 1 19 34z','M40 28V15M40 28l8 5M40 3v3M40 50v3M15 28h3M62 28h3'],
    sample,clean,body,input,tick
  };
})());
