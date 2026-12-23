/* instruments.js: live 3D Focus timer, Countdown and Goal tracker.
   Each drawing is the shipped product SVG with its static figures swapped for
   live shapes. Real text stays in HTML so it can be read, selected and tested. */
const liveInstruments=(()=>{
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,Number.isFinite(n)?n:0));
  const round=n=>Math.round(n*100)/100;
  const art=kind=>widgetFinish.art(kind)||'';
  const size=s=>[...String(s)].length;
  // Replacers are functions so that "$" in a drawing is never read as a pattern.
  const swap=(svg,find,put)=>svg.replace(find,()=>put);
  const ACCENT='var(--object-accent,#f04423)';

  // ---- Focus: the dial window shows the time, an arc and a hand show elapsed.
  function focusSvg(elapsed){
    const e=round(clamp(elapsed,0,100));
    let s=art('focus');
    // Four fixed digit rollers become one plain window; the span overlays it.
    s=swap(s,/<rect x="-32" y="-34"[\s\S]*<text x="25\.25"[^>]*>0<\/text>/,
      '<rect x="-32" y="-34" width="64" height="23" rx="1.5" fill="url(#focus-roller)"/>');
    // Sample arc becomes a faint track plus the live elapsed arc.
    s=swap(s,/<path d="M0-70A70[^>]*>/,
      '<circle r="70" fill="none" stroke="#141617" stroke-opacity=".12" stroke-width="3.3"/>'+
      '<circle class="inst-arc" r="70" fill="none" stroke="'+ACCENT+'" stroke-width="3.3" transform="rotate(-90)" pathLength="100" stroke-dasharray="'+e+' 100"/>');
    // The fixed hand is removed and redrawn beneath the window so it never hides the time.
    s=swap(s,/<g transform="rotate\(-30\)">[\s\S]*?<\/g>/,'');
    const hand='<g class="inst-hand" transform="rotate('+round(e*3.6)+')">'+
      '<path d="M-2 12H2L1-62H-1Z" fill="#161313" opacity=".28" transform="translate(2 2)"/>'+
      '<path d="M-2 12H2L1-62H-1Z" fill="'+ACCENT+'"/>'+
      '<circle cy="-62" r="2.6" fill="'+ACCENT+'" stroke="#fffefa" stroke-width=".8"/></g>';
    const at=s.indexOf('<rect x="-35" y="-36"');
    return at<0?s:s.slice(0,at)+hand+s.slice(at);
  }
  function focus(c,v){
    const time=String(v.time);
    return '<div class="common-dial" data-inst="focus">'+widgetFinish.unique(focusSvg(v.elapsed))+
      '<span class="common-big" data-common-time data-digits="'+time.length+'">'+esc(time)+'</span></div>';
  }
  function paint(panel,v){
    const dial=panel?.querySelector('.common-dial');
    if(!dial||!v)return;
    const time=String(v.time),t=dial.querySelector('[data-common-time]'),e=round(clamp(v.elapsed,0,100));
    if(t){if(t.textContent!==time)t.textContent=time;t.dataset.digits=time.length}
    dial.querySelector('.inst-arc')?.setAttribute('stroke-dasharray',e+' 100');
    dial.querySelector('.inst-hand')?.setAttribute('transform','rotate('+round(e*3.6)+')');
  }

  // ---- Countdown: one wide flip card with split line; the day count is live text.
  const CARD='<g transform="translate(38 56)">'+
    '<rect width="155" height="92" rx="5.3" fill="#060606"/>'+
    '<rect y="1" width="155" height="44.4" rx="4.7" fill="url(#countdown-up)" stroke="#494b4c" stroke-width=".6"/>'+
    '<rect y="46.8" width="155" height="43.6" rx="4.7" fill="url(#countdown-lo)" stroke="#383a3a" stroke-width=".6"/>'+
    '<path d="M3 3H152M3 48H152" stroke="#fff" stroke-opacity=".13" stroke-width=".6"/>'+
    '<path d="M.2 46H154.8" stroke="#090a0b" stroke-width="2.1"/>'+
    '<path d="M3 47.4H152" stroke="#fff" stroke-opacity=".16" stroke-width=".7"/>'+
    ['-1','150'].map(x=>'<g transform="translate('+x+' 40.8)"><rect y=".65" width="6" height="11" rx="1.5" fill="#090a0b"/>'+
      '<rect width="6" height="10.4" rx="1.5" fill="url(#countdown-pin)" stroke="#0b0c0d" stroke-width=".4"/>'+
      '<path d="M.5 5.4H5.5" stroke="#17191a" stroke-width=".8"/></g>').join('')+
    '</g>\n';
  function countdown(c,v){
    const has=!!v.date,big=String(v.big||'–');
    const label=v.title?'<small class="inst-label">'+esc(v.title)+'</small>':'';
    const svg=swap(art('countdown'),/<g transform="translate\(38 56\)">[\s\S]*?(?=<rect x="34" y="52" width="163")/,CARD);
    return '<div class="inst-count" data-state="'+(has?'set':'empty')+'">'+label+
      '<div class="inst-art">'+widgetFinish.unique(svg)+
        '<div class="inst-face"><strong class="common-big" data-len="'+size(big)+'">'+esc(big)+'</strong></div></div>'+
      (has?'<span class="inst-unit">'+esc(v.unit)+'</span><time class="inst-date">'+esc(v.date)+'</time>'
        :'<div class="common-start inst-hint"><p>Choose a date to start counting.</p></div>')+
      '</div>';
  }

  // ---- Goal: the dart tip closes on the bullseye while a ring fills clockwise.
  function goalSvg(pct){
    const p=clamp(pct,0,100),k=1-p/100,ox=round(-50*k),oy=round(37*k);
    let s=art('goal');
    const ring='M118 29.25A84 68.75 0 0 1 118 166.75A84 68.75 0 0 1 118 29.25';
    s=swap(s,/<ellipse cx="118" cy="98" rx="88" ry="72" fill="url\(#goal-gloss\)"\/>/,
      '<path d="'+ring+'" fill="none" stroke="#fffdf8" stroke-opacity=".22" stroke-width="4.4"/>'+
      '<path class="inst-ring" d="'+ring+'" fill="none" stroke="'+ACCENT+'" stroke-width="4.4" pathLength="100" stroke-dasharray="'+round(p)+' 100"/>'+
      '<ellipse cx="118" cy="98" rx="88" ry="72" fill="url(#goal-gloss)"/>');
    s=swap(s,/<ellipse cx="124" cy="104"/,'<g class="inst-dart" transform="translate('+ox+' '+oy+')"><ellipse cx="124" cy="104"');
    const end=s.lastIndexOf('</svg>');
    return end<0?s:s.slice(0,end)+'</g>'+s.slice(end);
  }
  function goal(c,v){
    const pct=Math.round(clamp(v.pct,0,100)),progress=String(v.progress),target=String(v.target);
    return '<div class="inst-goal" data-reached="'+(pct>=100)+'">'+
      '<small class="inst-label">'+(c.name?esc(c.name):'Name your goal below')+'</small>'+
      '<div class="inst-board">'+widgetFinish.unique(goalSvg(pct))+'</div>'+
      '<strong class="common-big" data-len="'+size(progress)+'">'+esc(progress)+' <span>of '+esc(target)+'</span></strong>'+
      '<progress aria-label="Goal progress" value="'+pct+'" max="100"></progress>'+
      '<small class="inst-note">'+pct+'% · '+esc(v.note)+'</small></div>';
  }

  function render(kind,c,view){
    if(kind==='focus')return focus(c,view||{});
    if(kind==='countdown')return countdown(c,view||{});
    if(kind==='goal')return goal(c,view||{});
    return '';
  }
  return {render,paint};
})();
