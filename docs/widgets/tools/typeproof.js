/* Bengkel typeproof: a typographic proof card. State is a headline plus four bounded
   numbers/enums; only validated values ever reach styles or attributes. */
widgetTools.set('typeproof',(()=>{
  const FONTS={display:['Display','var(--display)','"Space Grotesk", sans-serif'],body:['Body','var(--body)','"Plus Jakarta Sans", sans-serif'],mono:['Mono','var(--bt-mono)','"JetBrains Mono", ui-monospace, monospace']};
  const RANGES={size:[16,96,1,40,'px'],track:[-5,20,1,0,''],weight:[300,800,100,500,'']};
  const num=(v,k)=>{
    const [lo,hi,step,def]=RANGES[k];
    if(typeof v!=='number'&&!(typeof v==='string'&&/^-?\d{1,3}$/.test(v)))return def;
    const n=Math.round(Number(v)/step)*step;
    return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):def;
  };
  function clean(data){
    const d=data&&typeof data==='object'?data:{};
    return {text:typeof d.text==='string'?d.text.replace(/[\r\n]+/g,' ').slice(0,60):'Aa',
      font:typeof d.font==='string'&&Object.hasOwn(FONTS,d.font)?d.font:'display',size:num(d.size,'size'),track:num(d.track,'track'),weight:num(d.weight,'weight')};
  }
  const em=t=>(t/100).toFixed(2)+'em';
  const value=(c,k)=>k==='track'?em(c[k]):c[k]+RANGES[k][4];
  const family=c=>FONTS[c.font][1].slice(0,-1)+', '+FONTS[c.font][2]+')';
  const css=c=>'font-family: '+family(c)+';\nfont-size: '+c.size+'px;\nfont-weight: '+c.weight+';\nletter-spacing: '+em(c.track)+';';
  const style=c=>'font-family:'+FONTS[c.font][1]+';font-size:'+c.size+'px;font-weight:'+c.weight+';letter-spacing:'+em(c.track)+';';
  const range=(k,label,c)=>{
    const [lo,hi,step]=RANGES[k];
    return '<label class="common-field typeproof-ctl"><small>'+label+' <span data-typeproof-out="'+k+'">'+value(c,k)+'</span></small>'+
      '<input type="range" aria-label="'+label+'" aria-valuetext="'+value(c,k)+'" data-typeproof-'+k+' min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+c[k]+'"></label>';
  };
  function body(c){
    const fonts=Object.keys(FONTS).map(k=>'<button type="button" class="plain typeproof-font" data-typeproof-font="'+k+'" aria-pressed="'+(c.font===k)+'" style="font-family:'+FONTS[k][1]+'">'+FONTS[k][0]+'</button>').join('');
    return '<div class="typeproof-root" data-typeproof-root>'+
      '<div class="typeproof-sheet" data-typeproof-sheet>'+
      '<p class="typeproof-head" tabindex="0" data-typeproof-head style="'+style(c)+'">'+esc(c.text||'Aa')+'</p>'+
      '<span class="typeproof-meta" aria-hidden="true">'+c.size+' / '+c.weight+'</span></div>'+
      '<label class="common-field"><small>Headline</small><input data-typeproof-text maxlength="60" placeholder="Type a headline…" value="'+esc(c.text)+'"></label>'+
      '<div class="common-actions typeproof-fonts" role="group" aria-label="Typeface">'+fonts+'</div>'+
      range('size','Size',c)+range('track','Tracking',c)+range('weight','Weight',c)+
      '<textarea class="typeproof-css" data-typeproof-css readonly spellcheck="false" rows="6" aria-label="CSS snippet">'+esc(css(c))+'</textarea></div>';
  }
  function paint(panel,c,all){
    const r=panel.querySelector('[data-typeproof-root]');
    if(!r)return;
    const head=r.querySelector('[data-typeproof-head]');
    head.setAttribute('style',style(c));
    head.textContent=c.text||'Aa';
    r.querySelector('.typeproof-meta').textContent=c.size+' / '+c.weight;
    r.querySelector('[data-typeproof-css]').value=css(c);
    for(const k of Object.keys(RANGES)){
      r.querySelector('[data-typeproof-out="'+k+'"]').textContent=value(c,k);
      r.querySelector('[data-typeproof-'+k+']').setAttribute('aria-valuetext',value(c,k));
    }
    if(all)r.querySelectorAll('[data-typeproof-font]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.typeproofFont===c.font)));
  }
  function input({panel,content:c},el){
    if(el.matches('[data-typeproof-text]'))c.text=el.value.replace(/[\r\n]+/g,' ').slice(0,60);
    else{
      const k=Object.keys(RANGES).find(k=>el.hasAttribute('data-typeproof-'+k));
      if(!k)return false;
      c[k]=num(el.value,k);
    }
    paint(panel,c);
    return true;
  }
  function press({panel,content:c},el){
    const f=el.dataset.typeproofFont;
    if(!Object.hasOwn(FONTS,f))return false;
    c.font=f;
    paint(panel,c,true);
    el.focus({preventScroll:true});
    return true;
  }
  const t=(x,y,cls,s,txt)=>'<text x="'+x+'" y="'+y+'" class="'+cls+'" style="font-size:'+s+'px">'+txt+'</text>';
  const mark=(x,y)=>'<g class="typeproof-reg"><circle cx="'+x+'" cy="'+y+'" r="3.5"/><path d="M'+(x-6)+' '+y+'h12M'+x+' '+(y-6)+'v12"/></g>';
  const sample='<svg class="typeproof-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<rect class="typeproof-paper" x="22" y="6" width="116" height="88" rx="3"/>'+
    '<path class="typeproof-rule" d="M32 52h96M32 66h96M32 80h96"/>'+
    t(32,50,'typeproof-aa-s',44,'Aa')+t(86,36,'typeproof-sm',8,'Type')+t(86,48,'typeproof-sm',8,'specimen')+
    '<rect class="typeproof-bar" x="32" y="70" width="64" height="3"/><rect class="typeproof-bar" x="32" y="84" width="38" height="3"/>'+
    mark(12,12)+mark(148,88)+'</svg>';
  return {
    title:'Type specimen',symbol:'file',help:'Set a headline, try different fonts and copy the CSS.',
    aliases:'type typography font specimen proof headline letter spacing tracking weight css typeface',
    drawing:['M16 6h48v44H16z','M26 40V22l8-12 8 12v18h-5v-7h-6v7zM48 40h6v-4h-6z','M26 46h28M12 6v0M20 52h40'],
    sample,clean,body,input,press
  };
})());
