// Only these names go into saved workspaces. CSS values never come from a backup.
const widgetFinish=(()=>{
  // Display colour, ink on a light surface and ink on a dark surface.
  const tones={
    signal:['Signal','#f04423','#b62d13','#ff9379'],
    ink:['Graphite','#373b43','#373b43','#d0d5dc'],
    mint:['Jade','#079b91','#00736b','#60ded2'],
    blue:['Cobalt','#365bc8','#365bc8','#9ebaff']
  };
  function clean(a){
    if(a&&(a.style==='basic'||a.style==='3d')&&typeof a.tone==='string'&&Object.hasOwn(tones,a.tone)){
      return {appearance:{style:a.style,tone:a.tone}};
    }
    return {};
  }
  function attrs(key,cell,span){
    const a=clean(currentSettings()[key]?.appearance).appearance;
    let fields='',css='';
    if(a){
      const [,accent,light,dark]=tones[a.tone];
      fields=' data-finish="'+a.style+'" data-tone="'+a.tone+'"';
      css='--object-accent:'+accent+';--wf-light:'+light+';--wf-dark:'+dark+';';
    }
    if(cell){
      fields+=' data-placed';
      css+='--desk-row:'+(cell.row+1)+';--desk-col:'+(cell.col+1)+';--desk-span:'+span;
    }
    return fields+(css?' style="'+css+'"':'');
  }
  function fields(cfg){
    const a=clean(cfg.appearance).appearance;
    const options=(entries,chosen)=>Object.entries(entries).map(([k,v])=>
      '<option value="'+k+'"'+(k===chosen?' selected':'')+'>'+v+'</option>').join('');
    const styles=a?{'3d':'3D',basic:'Basic'}:{auto:'Original','3d':'3D',basic:'Basic'};
    const colours=Object.fromEntries(Object.entries(tones).map(([k,[label]])=>[k,label]));
    return '<div class="wf-options"><label>Style<select name="widgetStyle">'+options(styles,a?.style||'auto')+'</select></label>'+
      '<label>Colour<span class="wf-choice"><i aria-hidden="true" style="background-color:'+ (a?tones[a.tone][1]:'var(--primary)') +'"></i><select name="widgetTone">'+
      options(a?colours:{auto:'Workspace',...colours},a?.tone||'auto')+'</select></span></label></div>';
  }
  function fromFields(){
    return clean({style:dialog.querySelector('[name=widgetStyle]').value,tone:dialog.querySelector('[name=widgetTone]').value});
  }
  function syncFields(e){
    const form=e.target.closest('.wf-options');
    if(!form)return;
    const style=form.querySelector('[name=widgetStyle]'),tone=form.querySelector('[name=widgetTone]');
    if(e.target===style){
      if(style.value==='auto')tone.value='auto';
      else if(tone.value==='auto')tone.value='signal';
    }else if(e.target===tone){
      if(tone.value==='auto')style.value='auto';
      else if(style.value==='auto')style.value='3d';
    }
    form.querySelector('i').style.backgroundColor=tones[tone.value]?.[1]||'var(--primary)';
  }
  dialog.addEventListener('change',syncFields);
  return {tones,clean,attrs,fields,fromFields,art:widgetCharacter.objectArt,unique:widgetCharacter.unique};
})();
