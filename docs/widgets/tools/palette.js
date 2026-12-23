/* Bengkel palette: five editable paint chips in a fan, with a harmonious shuffle. */
widgetTools.set('palette',(()=>{
  const HEX=/^#[0-9a-f]{6}$/i;
  const START=['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51'];
  const hex=v=>typeof v==='string'&&HEX.test(v)?v.toLowerCase():'';
  function clean(data){
    const list=Array.isArray(data?.colours)?data.colours:[];
    return {
      name:typeof data?.name==='string'?data.name.slice(0,40):'',
      colours:START.map((fallback,i)=>hex(list[i])||fallback)
    };
  }
  // Light chips get dark text and the other way round (WCAG relative luminance).
  function tone(h){
    const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});
    return .2126*r+.7152*g+.0722*b>.179?'light':'dark';
  }
  function fromHsl(h,s,l){
    s/=100;l/=100;
    const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);
    const f=n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1))));
    return '#'+[f(0),f(8),f(4)].map(n=>n.toString(16).padStart(2,'0')).join('');
  }
  // A new family: one base hue, a rule (analogous, split, triad or tetrad) and
  // a lightness ramp, so the five chips always sit well together.
  function family(){
    const pick=n=>Math.floor(Math.random()*n),base=pick(360);
    const rules=[[0,22,44,-22,180],[0,150,210,30,-30],[0,120,240,20,140],[0,90,180,270,45]];
    const hues=rules[pick(rules.length)],sat=42+pick(36);
    const lights=[22+pick(8),40+pick(8),62+pick(8),76+pick(6),52+pick(10)];
    return hues.map((d,i)=>fromHsl((base+d+360)%360,sat-(i===3?10:0),lights[i]));
  }
  const chip=(h,i)=>'<span class="palette-chip" data-palette-chip="'+i+'" data-tone="'+tone(h)+'" style="--chip:'+h+'"><i aria-hidden="true"></i><b>'+h.slice(1).toUpperCase()+'</b></span>';
  const row=(h,i)=>'<div class="palette-row" data-palette-row="'+i+'">'+
    '<input type="color" data-palette-colour="'+i+'" value="'+h+'" aria-label="Swatch '+(i+1)+' colour">'+
    '<code class="palette-hex" data-palette-hex="'+i+'" tabindex="0" aria-label="Swatch '+(i+1)+' hex code">'+h+'</code></div>';
  function body(c){
    return '<figure class="palette-fan" role="img" aria-label="Fan of five paint chips">'+
        c.colours.map(chip).join('')+
        '<figcaption><small>Colour palette</small><strong data-palette-title>'+esc(c.name||'Untitled palette')+'</strong></figcaption></figure>'+
      '<label class="common-field"><small>Palette name</small><input data-palette-name maxlength="40" placeholder="Untitled palette" value="'+esc(c.name)+'"></label>'+
      '<div class="palette-rows">'+c.colours.map(row).join('')+'</div>'+
      '<div class="common-actions"><button type="button" class="plain" data-palette-shuffle>'+icon('undo')+'Shuffle colours</button></div>';
  }
  // Repaint one swatch without replacing any element, so focus stays put.
  function paint(panel,c,i){
    const h=c.colours[i],ch=panel.querySelector('[data-palette-chip="'+i+'"]');
    if(ch){ch.style.setProperty('--chip',h);ch.dataset.tone=tone(h);ch.querySelector('b').textContent=h.slice(1).toUpperCase()}
    const code=panel.querySelector('[data-palette-hex="'+i+'"]'),pick=panel.querySelector('[data-palette-colour="'+i+'"]');
    if(code)code.textContent=h;
    if(pick&&pick.value!==h)pick.value=h;
  }
  function input({panel,content:c},el){
    if(el.hasAttribute('data-palette-name')){
      c.name=el.value.slice(0,40);
      const t=panel.querySelector('[data-palette-title]');
      if(t)t.textContent=c.name||'Untitled palette';
      return true;
    }
    if(el.hasAttribute('data-palette-colour')){
      const i=Number(el.dataset.paletteColour),h=hex(el.value);
      if(!Number.isInteger(i)||i<0||i>4||!h)return false;
      c.colours[i]=h;paint(panel,c,i);
      return true;
    }
    return false;
  }
  function press({panel,content:c},el){
    if(!el.hasAttribute('data-palette-shuffle'))return false;
    c.colours=family();
    c.colours.forEach((_,i)=>paint(panel,c,i));
    return true;
  }
  const chips=['#2f4858','#33658a','#86bbd8','#f6ae2d','#f26419'];
  const fan=chips.map((h,i)=>'<g transform="rotate('+(i*13-26)+' 80 98)"><rect x="66" y="22" width="28" height="76" rx="4" fill="'+h+'"/><circle cx="80" cy="31" r="3" fill="#fff" opacity=".8"/></g>').join('');
  return {
    title:'Colour palette',symbol:'file',
    help:'Choose five colours or shuffle a matching set.',
    aliases:'colour color palette swatch swatches hex paint chips theme scheme brand design',
    drawing:['M14 46L24 12L36 14L28 48ZM30 48L34 10L46 10L44 48ZM48 48L50 10L62 12L60 48Z','M20 44L28 14L36 15L30 46ZM38 46L40 12L50 12L48 46ZM54 46L56 14L66 15L58 46Z','M10 50H70M40 8V4M40 14a2 2 0 1 0 .1 0'],
    clean,body,input,press,
    sample:'<svg viewBox="0 4 160 108" width="160" height="100" aria-hidden="true" focusable="false">'+fan+'<circle cx="80" cy="98" r="6" fill="var(--ink)"/></svg>'
  };
})());
