/* Bengkel wheel: a decision wheel. State is the option labels (2 to 8), the
   winning index (-1 for none) and a turn count. The wheel's rotation is always
   derived from those, so a saved winner reloads already under the pointer. */
widgetTools.set('wheel',(()=>{
  const MIN=2,MAX=8,PI=Math.PI;
  const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  function clean(data){
    let options=Array.isArray(data?.options)?data.options.slice(0,MAX).map(o=>text(o,40)):['',''];
    while(options.length<MIN)options.push('');
    const win=Number.isInteger(data?.win)&&data.win>=0&&data.win<options.length&&options.every(o=>o.trim())?data.win:-1;
    const turns=Number.isInteger(data?.turns)?Math.min(9999,Math.max(0,data.turns)):0;
    return {options,win,turns};
  }
  const name=(c,i)=>c.options[i].trim()||'Option '+(i+1);
  const centre=(c,i)=>(i+.5)*360/c.options.length;
  const rotation=c=>c.turns*360-(c.win>=0?centre(c,c.win):0);
  const r2=n=>Math.round(n*100)/100;
  const pt=(cx,cy,r,a)=>r2(cx+r*Math.sin(a*PI/180))+' '+r2(cy-r*Math.cos(a*PI/180));
  const wedge=(cx,cy,r,a0,a1)=>'M'+cx+' '+cy+'L'+pt(cx,cy,r,a0)+'A'+r+' '+r+' 0 0 1 '+pt(cx,cy,r,a1)+'Z';
  const cut=(s,n)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s;
  function sectors(c){
    const n=c.options.length,step=360/n,big=n<=4;
    let out='';
    for(let i=0;i<n;i++){
      const mid=(i+.5)*step,label=name(c,i);
      out+='<g class="wheel-sector wheel-c'+i+(i===c.win?' wheel-win':'')+'" data-wheel-sector="'+i+'"><title>'+esc(label)+'</title>'+
        '<path d="'+wedge(100,100,94,i*step,(i+1)*step)+'"/>'+
        '<text transform="rotate('+r2(mid-90)+' 100 100)" x="153" y="100" dy=".35em" text-anchor="middle" font-size="'+(big?13:11)+'">'+esc(cut(label,big?7:8))+'</text></g>';
    }
    return out+'<circle class="wheel-hub" cx="100" cy="100" r="12"/>';
  }
  const ready=c=>c.options.every(o=>o.trim());
  const result=c=>!ready(c)?'<span class="wheel-hint">Fill in each option to spin.</span>':c.win<0?'<span class="wheel-hint">Spin to choose one.</span>':
    '<span class="wheel-chip wheel-c'+c.win+'" aria-hidden="true"></span><small>Winner</small><strong>'+esc(name(c,c.win))+'</strong>';
  function list(c){
    const n=c.options.length;
    return c.options.map((o,i)=>'<div class="wheel-row"><span class="wheel-chip wheel-c'+i+'" aria-hidden="true"></span>'+
      '<input data-wheel-option="'+i+'" maxlength="40" autocomplete="off" aria-label="Option '+(i+1)+'" placeholder="Option '+(i+1)+'" value="'+esc(o)+'">'+
      '<button type="button" class="plain" data-wheel-remove="'+i+'" aria-label="Remove option '+(i+1)+'"'+(n<=MIN?' disabled':'')+'>'+icon('close')+'</button></div>').join('')+
      '<div class="common-actions"><button type="button" class="plain" data-wheel-add'+(n>=MAX?' disabled':'')+'>'+icon('plus')+'Add option</button>'+
      '<button type="button" class="plain" data-wheel-clear'+(c.win<0?' disabled':'')+'>'+icon('undo')+'Clear result</button></div>';
  }
  function body(c){
    return '<div class="wheel-root" data-wheel-root>'+
      '<div class="wheel-stage"><svg class="wheel-pointer" viewBox="0 0 30 34" width="30" height="34" aria-hidden="true" focusable="false"><path d="M15 33 3 6a13 13 0 0 1 24 0Z"/></svg>'+
      '<div class="wheel-window"><div class="wheel-turn" data-wheel-disc style="transform:rotate('+rotation(c)+'deg)"><svg viewBox="0 0 200 200" role="img" aria-label="Decision wheel"><g data-wheel-sectors>'+sectors(c)+'</g></svg></div></div></div>'+
      '<p class="wheel-result" data-wheel-result role="status" aria-live="polite" data-wheel-winner="'+c.win+'">'+result(c)+'</p>'+
      '<button type="button" class="plain wheel-spin" data-wheel-spin'+(ready(c)?'':' disabled')+'>'+icon('target')+'Spin the wheel</button>'+
      '<div class="wheel-list" data-wheel-list>'+list(c)+'</div></div>';
  }
  function paint(panel,c,all){
    const root=panel.querySelector('[data-wheel-root]');
    if(!root)return;
    root.querySelector('[data-wheel-sectors]').innerHTML=sectors(c);
    root.querySelector('[data-wheel-disc]').style.transform='rotate('+rotation(c)+'deg)';
    const out=root.querySelector('[data-wheel-result]');
    out.innerHTML=result(c);out.dataset.wheelWinner=c.win;
    root.querySelector('[data-wheel-spin]').disabled=!ready(c);
    const clear=root.querySelector('[data-wheel-clear]');
    if(clear)clear.disabled=c.win<0;
    if(all)root.querySelector('[data-wheel-list]').innerHTML=list(c);
  }
  // Uniform pick without modulo bias.
  function pick(n){
    const g=globalThis.crypto?.getRandomValues;
    if(!g)return Math.floor(Math.random()*n);
    const a=new Uint32Array(1),limit=Math.floor(4294967296/n)*n;
    do g.call(globalThis.crypto,a);while(a[0]>=limit);
    return a[0]%n;
  }
  function input({panel,content:c},el){
    if(!el.matches('[data-wheel-option]'))return false;
    const i=+el.dataset.wheelOption;
    if(!(i>=0&&i<c.options.length))return false;
    c.options[i]=text(el.value,40);c.win=-1;
    paint(panel,c,false);
    return true;
  }
  function press({panel,content:c},el){
    const d=el.dataset,focus=sel=>panel.querySelector(sel)?.focus();
    if(d.wheelSpin!==undefined){
      if(!ready(c))return false;
      c.win=pick(c.options.length);
      c.turns+=2+pick(2);
      if(c.turns>9999)c.turns=3;
      paint(panel,c,false);
      return true;
    }
    if(d.wheelAdd!==undefined){
      if(c.options.length>=MAX)return true;
      c.options.push('');c.win=-1;
      paint(panel,c,true);
      focus('[data-wheel-option="'+(c.options.length-1)+'"]');
      return true;
    }
    if(d.wheelRemove!==undefined){
      const i=+d.wheelRemove;
      if(c.options.length<=MIN||!(i>=0&&i<c.options.length))return true;
      c.options.splice(i,1);c.win=-1;
      paint(panel,c,true);
      focus('[data-wheel-option="'+Math.min(i,c.options.length-1)+'"]');
      return true;
    }
    if(d.wheelClear!==undefined){
      c.win=-1;
      paint(panel,c,false);
      focus('[data-wheel-spin]');
      return true;
    }
    return false;
  }
  // Static miniature: six flat sectors, tick marks for labels, fixed pointer.
  const sample='<svg class="wheel-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    [0,1,2,3,4,5].map(i=>'<path class="wheel-s wheel-c'+i+'" d="'+wedge(80,54,40,i*60,i*60+60)+'"/>'+
      '<path class="wheel-tick" d="M'+pt(80,54,17,i*60+30)+'L'+pt(80,54,32,i*60+30)+'"/>').join('')+
    '<circle class="wheel-ring" cx="80" cy="54" r="40"/><circle class="wheel-dot" cx="80" cy="54" r="7"/>'+
    '<path class="wheel-flag" d="M80 20 72 5a9 9 0 0 1 16 0Z"/></svg>';
  return {
    title:'Decision wheel',symbol:'target',help:'Enter up to eight options and spin to pick one.',
    aliases:'decision wheel spinner spin random pick choose chooser picker raffle lottery draw lucky dice coin flip decide options',
    drawing:['M40 6a22 22 0 1 1 0 44a22 22 0 1 1 0-44z','M40 28V6a22 22 0 0 1 19 11zM40 28 21 39a22 22 0 0 1 0-22z','M40 28 59 39M40 28V50M34 1h12l-6 7z'],
    sample,clean,body,input,press
  };
})());
