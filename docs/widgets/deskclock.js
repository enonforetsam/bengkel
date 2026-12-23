/* deskclock.js: the World Clock as the 3D digital desk clock from editions/worldclock.svg.
   The static art is edited as a string: the printed city, date, offset and the four
   drawn digits are cut out and replaced by live ones. The sun, sky and stars follow
   the city's phase. Nothing here runs a timer or listens to events; paint is called by
   the native tick. */
const liveDeskClock=(()=>{
  const W=20,H=36,T=4,ORIGIN=[0,24,60,84];
  // Seven-segment digits: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g middle.
  const LIT={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','-':'g'};
  const hz=(o,y)=>{const a=o+4,b=o+W-4,t=T/2;return 'M'+a+' '+y+'L'+(a+t)+' '+(y-t)+'H'+(b-t)+'L'+b+' '+y+'L'+(b-t)+' '+(y+t)+'H'+(a+t)+'Z'};
  const vt=(x,y0,y1)=>{const t=T/2;return 'M'+x+' '+y0+'L'+(x+t)+' '+(y0+t)+'V'+(y1-t)+'L'+x+' '+y1+'L'+(x-t)+' '+(y1-t)+'V'+(y0+t)+'Z'};
  const SEG={
    a:o=>hz(o,2),b:o=>vt(o+W-2,4.5,17),c:o=>vt(o+W-2,19,31.5),
    d:o=>hz(o,H-2),e:o=>vt(o+2,19,31.5),f:o=>vt(o+2,4.5,17),g:o=>hz(o,H/2)
  };
  const path=(ch,o)=>[...(LIT[ch]||'')].map(k=>SEG[k](o)).join('');

  function digits(time){
    const m=/^(\d\d):(\d\d)$/.exec(time||'');
    const chars=m?[m[1][0],m[1][1],m[2][0],m[2][1]]:['-','-','-','-'];
    const off=chars.map((_,i)=>path('8',ORIGIN[i])).join('');
    const on=chars.map((ch,i)=>path(ch,ORIGIN[i])).join('');
    return '<path class="dc-off" d="'+off+'" fill="#f7fff7" opacity=".09"/>'+
      '<path class="dc-glow" d="'+on+'" fill="#f7fff7" stroke="#f7fff7" stroke-width="2.2" stroke-linejoin="round" opacity=".16"/>'+
      '<path class="dc-on" d="'+on+'" fill="#f7fff7"/>'+
      '<circle class="dc-colon" cx="52" cy="11" r="2.3" fill="#f7fff7"/><circle class="dc-colon" cx="52" cy="25" r="2.3" fill="#f7fff7"/>';
  }
  function labels(city,v){
    const name=String(city==null?'':city).toUpperCase();
    const fs=Math.round(7.1*Math.min(1,13/Math.max(name.length,1))*100)/100;
    const dd=String(v.date||'').split(' ');
    const date=v.date?[String(v.day||'').slice(0,3).toUpperCase(),dd[0],(dd[1]||'').slice(0,3).toUpperCase()].filter(Boolean).join(' '):'';
    const off=String(v.offset||'').replace(/^UTC(?=[+\-−])/,'UTC ');
    return '<ellipse class="dc-dot" cx="21" cy="23" rx="2.1" ry="2.1" fill="var(--object-accent,#f04423)"/>'+
      '<text x="28" y="25.5" font-size="'+fs+'" fill="#e4ecee" letter-spacing=".7" font-weight="600">'+esc(name)+'</text>'+
      '<text x="19" y="94" font-size="7" fill="#cdd0cf" letter-spacing=".95">'+esc(date)+
      (off?'<tspan dx="9" font-size="6.5" fill="#ff9c5c" letter-spacing=".45">'+esc(off)+'</tspan>':'')+'</text>';
  }
  const FONT='Helvetica Neue,Arial,sans-serif';
  const moon='<g class="dc-moon"><circle cx="153" cy="52" r="20" fill="#e8dfc8" opacity=".1"/><circle cx="153" cy="52" r="13" fill="#e8dfc8"/>'+
    '<circle cx="148.5" cy="48" r="2.6" fill="#cfc5aa"/><circle cx="157.5" cy="56" r="1.9" fill="#cfc5aa"/><circle cx="156" cy="46" r="1.2" fill="#cfc5aa"/></g>';

  function swap(s,from,to){return s.indexOf(from)<0?s:s.replace(from,()=>to)}

  function compose(city,v){
    let s=String(widgetFinish.art('worldclock')||'');
    const dyn='<g data-dc-labels font-family="'+FONT+'">'+labels(city,v)+'</g>'+
      '<g data-dc-digits transform="translate(20 38)" stroke-linejoin="round">'+digits(v.time)+'</g>';
    const gs=s.indexOf('<g font-family="Helvetica Neue');
    const ds=s.indexOf('<g transform="translate(20 38) scale(.91 1.08)"');
    const endMark='<ellipse cx="48" cy="25" rx="2.25" ry="2.25" fill="#f7fff7"/></g>';
    const de=ds<0?-1:s.indexOf(endMark,ds);
    if(gs>=0&&ds>gs&&de>0)s=s.slice(0,gs)+dyn+s.slice(de+endMark.length);
    else{ // Template changed: draw the live face over the old one rather than show nothing.
      const face='<g transform="matrix(1 .045 -.014 1 16 42)"><rect x="9" y="9" width="178" height="99" rx="17" fill="#0d1114"/>'+dyn+'</g>';
      s=s.indexOf('</svg>')<0?s+face:s.replace('</svg>',()=>face+'</svg>');
    }
    s=swap(s,'<ellipse cx="153" cy="65" rx="22" ry="22" fill="url(#worldclock-sun)"/>','<ellipse class="dc-sun" cx="153" cy="65" rx="22" ry="22" fill="url(#worldclock-sun)"/>'+moon);
    s=swap(s,'<rect x="9" y="9" width="178" height="99" rx="17" fill="url(#worldclock-sky)"/>','<rect class="dc-sky" x="9" y="9" width="178" height="99" rx="17" fill="url(#worldclock-sky)"/>');
    s=swap(s,'<path d="M96 27h1M','<path class="dc-stars" d="M96 27h1M');
    return s;
  }

  function render(city,v){
    v=v||{};
    return '<div class="deskclock" data-deskclock data-phase="'+esc(v.phase||'day')+'">'+widgetFinish.unique(compose(city,v))+'</div>';
  }

  // Rewrites only what changed, so a quiet minute costs nothing.
  function paint(root,city,v){
    const box=root&&root.querySelector('[data-deskclock]');
    if(!box)return;
    v=v||{};
    if(box.dataset.phase!==(v.phase||'day'))box.dataset.phase=v.phase||'day';
    const put=(sel,html)=>{
      const g=box.querySelector(sel);
      if(g&&g.getAttribute('data-dc-key')!==html){g.innerHTML=html;g.setAttribute('data-dc-key',html)}
    };
    put('[data-dc-labels]',labels(city,v));
    put('[data-dc-digits]',digits(v.time));
  }
  return {render,paint};
})();
