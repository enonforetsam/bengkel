/* Bengkel converter: length, mass and temperature on a printed slide-rule scale.
   State is the category, two unit ids and the raw value draft (kept as typed). */
widgetTools.set('converter',(()=>{
  const U={
    length:[['mm','Millimetre',.001],['cm','Centimetre',.01],['m','Metre',1],['km','Kilometre',1000],['in','Inch',.0254],['ft','Foot',.3048],['yd','Yard',.9144],['mi','Mile',1609.344]],
    mass:[['mg','Milligram',1e-6],['g','Gram',.001],['kg','Kilogram',1],['t','Tonne',1000],['oz','Ounce',.028349523125],['lb','Pound',.45359237]],
    temp:[['C','Celsius'],['F','Fahrenheit'],['K','Kelvin']]
  };
  const DEF={length:['in','cm'],mass:['lb','kg'],temp:['C','F']};
  const CATS=[['length','Length'],['mass','Mass'],['temp','Temp']];
  const has=(cat,id)=>U[cat].some(u=>u[0]===id);
  function clean(data){
    const cat=typeof data?.cat==='string'&&Object.hasOwn(U,data.cat)?data.cat:'length';
    let from=data?.from,to=data?.to;
    if(!has(cat,from))from=DEF[cat][0];
    if(!has(cat,to))to=DEF[cat][1];
    return {cat,from,to,value:typeof data?.value==='string'?data.value.slice(0,24):'1'};
  }
  const zero={K:0,C:-273.15,F:-459.67};
  function temperature(v,from,to){
    if(to==='K')return from==='C'?v+273.15:(v+459.67)/1.8;
    if(from==='K')return to==='C'?v-273.15:(v-273.15)*1.8+32;
    return from==='C'?v*1.8+32:(v-32)/1.8;
  }
  function tidy(n,digits=9){
    const rounded=Number(n.toPrecision(digits));
    return Number.isFinite(rounded)?rounded:n;
  }
  function fmt(n){
    n=tidy(n)||0;
    const a=Math.abs(n);
    return a>=1e15||(a&&a<1e-6)?n.toExponential():n.toLocaleString(undefined,{maximumSignificantDigits:9});
  }
  function calc(c){
    const s=c.value.trim();
    if(!s)return {msg:'Type a number to convert.'};
    const grouped=/^[+-]?\d{1,3}(,\d{3})+\.\d*(e[+-]?\d+)?$/i.test(s);
    const t=grouped?s.replace(/,/g,''):s.replace(',','.');
    if(!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t))return {msg:'That is not a number yet.'};
    const v=Number(t),L=U[c.cat];
    if(!isFinite(v))return {msg:'That number is too large.'};
    if(!v&&/[1-9]/.test(t.split(/e/i)[0]))return {msg:'That number is too small.'};
    let r=v;
    if(c.cat==='temp'){
      if(v<zero[c.from])return {msg:'Colder than absolute zero.'};
      if(c.from!==c.to){
        r=v===zero[c.from]?zero[c.to]:temperature(v,c.from,c.to);
        if(Math.abs(r)<1e-12)r=0;
      }
    }else if(c.from!==c.to){
      r=v*(L.find(u=>u[0]===c.from)[2]/L.find(u=>u[0]===c.to)[2]);
      if(v&&!r)return {msg:'That result is too small.'};
    }
    if(!isFinite(r))return {msg:'That result is too large.'};
    return {r,text:fmt(r),raw:String(tidy(r,15))};
  }
  // Ruler ticks: a log (slide-rule) scale for lengths and masses, linear -50..100 for temperature.
  function ticks(temp,w,top,bot){
    let d='';
    if(temp)for(let i=0;i<=30;i++){const x=(i/30*w).toFixed(1),h=i%5?.45:1;d+='M'+x+' '+top+'v'+((bot-top)*h).toFixed(1)}
    else for(let i=10;i<=100;i++){const x=(Math.log10(i/10)*w).toFixed(1),h=i%10?(i%5?.4:.65):1;d+='M'+x+' '+top+'v'+((bot-top)*h).toFixed(1)}
    return d;
  }
  function pos(c,r){
    if(c.cat==='temp')return Math.min(1,Math.max(0,(r+50)/150));
    return r?((Math.log10(Math.abs(r))%1)+1)%1:0;
  }
  function out(c){
    const o=calc(c),temp=c.cat==='temp',unit=U[c.cat].find(u=>u[0]===c.to);
    const x=o.msg?null:(6+pos(c,o.r)*188).toFixed(1);
    const mark=x?'<g transform="translate('+x+' 0)"><path class="converter-pin" d="M0 6v28"/><path class="converter-flag" d="M-5 0h10l-5 8z"/></g>':'';
    return '<p class="converter-result" data-converter-result role="status" aria-live="polite">'+(o.msg?'<span class="converter-msg">'+o.msg+'</span>':
      '<strong data-converter-number>'+esc(o.text)+'</strong><span class="converter-unit">'+(temp&&c.to!=='K'?'°':'')+esc(unit[0])+'</span>')+'</p>'+
      '<svg class="converter-ruler" viewBox="0 0 200 40" aria-hidden="true" focusable="false"><rect class="converter-plate" x="0" y="8" width="200" height="30" rx="4"/>'+
      '<path class="converter-ticks" transform="translate(6 8)" d="'+ticks(temp,188,0,16)+'"/>'+mark+'</svg>'+
      '<small class="converter-cap">'+(temp?'Scale runs from −50 to 100.':'The ruler shows the first digits on a scale of 1 to 10.')+'</small>';
  }
  function opts(c,cur){
    return U[c.cat].map(u=>'<option value="'+u[0]+'"'+(u[0]===cur?' selected':'')+'>'+u[1]+' ('+u[0]+')</option>').join('');
  }
  function inner(c){
    return '<div class="converter-cats" role="group" aria-label="Quantity">'+CATS.map(k=>'<button type="button" class="plain converter-cat" data-converter-cat="'+k[0]+'" aria-pressed="'+(k[0]===c.cat)+'">'+k[1]+'</button>').join('')+'</div>'+
      '<label class="common-field"><small>Value</small><input data-converter-value inputmode="decimal" autocomplete="off" maxlength="24" placeholder="Number…" value="'+esc(c.value)+'"></label>'+
      '<div class="converter-units"><label class="common-field"><small>From</small><select data-converter-from>'+opts(c,c.from)+'</select></label>'+
      '<button type="button" class="plain converter-swap" data-converter-swap aria-label="Swap units">⇄</button>'+
      '<label class="common-field"><small>To</small><select data-converter-to>'+opts(c,c.to)+'</select></label></div>'+
      '<div class="converter-out" data-converter-out>'+out(c)+'</div>';
  }
  const body=c=>'<div class="converter-root" data-converter-root>'+inner(c)+'</div>';
  function input({panel,content:c},el){
    if(el.matches('[data-converter-value]'))c.value=el.value.slice(0,24);
    else if(el.matches('[data-converter-from],[data-converter-to]')){
      if(!has(c.cat,el.value))return false;
      c[el.matches('[data-converter-from]')?'from':'to']=el.value;
    }else return false;
    const o=panel.querySelector('[data-converter-out]');
    if(o)o.innerHTML=out(c);
    return true;
  }
  function press({panel,content:c},el){
    const root=panel.querySelector('[data-converter-root]');
    let sel;
    if(el.dataset.converterCat){
      const k=el.dataset.converterCat;
      if(!Object.hasOwn(U,k))return false;
      if(k!==c.cat){c.cat=k;[c.from,c.to]=DEF[k]}
      sel='[data-converter-cat="'+k+'"]';
    }else if(el.matches('[data-converter-swap]')){
      const o=calc(c);
      [c.from,c.to]=[c.to,c.from];
      if(!o.msg)c.value=o.raw.slice(0,24);
      sel='[data-converter-swap]';
    }else return false;
    if(root){root.innerHTML=inner(c);root.querySelector(sel)?.focus({preventScroll:true})}
    return true;
  }
  const rule=(w,ox,oy,h)=>'<path d="'+ticks(false,w,0,h)+'" transform="translate('+ox+' '+oy+')"/>';
  const sample='<svg class="converter-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<text class="converter-s-num" x="80" y="40" text-anchor="middle">2.54</text><text class="converter-s-unit" x="80" y="56" text-anchor="middle">cm  ←  1 in</text>'+
    '<rect class="converter-plate" x="6" y="64" width="148" height="28" rx="4"/><g class="converter-ticks">'+rule(136,12,64,16)+'</g>'+
    '<g transform="translate(12 64)"><path class="converter-pin" d="M0 -6v26" transform="translate(55 0)"/><path class="converter-flag" d="M-5 -8h10l-5 8z" transform="translate(55 0)"/></g></svg>';
  return {
    title:'Unit converter',symbol:'table',help:'Pick a quantity, type a number and swap units to convert both ways.',
    aliases:'unit converter convert length mass weight temperature metric imperial inches centimetres kilograms pounds celsius fahrenheit kelvin ruler',
    drawing:['M8 18h64v22H8z','M40 8l6 9H34z','M12 40v-8M20 40v-5M28 40v-8M36 40v-5M44 40v-8M52 40v-5M60 40v-8M68 40v-5'],
    sample,clean,body,input,press
  };
})());
