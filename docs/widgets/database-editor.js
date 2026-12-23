// Saved views describe the presentation of a database. Keep the draft inside
// this dialog so cancelling a change never rewrites any view or record.
const dbEditor=(()=>{
  const types=[['table','Table'],['list','List'],['board','Board'],['calendar','Calendar']];
  const sections=[['filters','Filters'],['sort','Sort'],['fields','Fields']];
  const needsValue=op=>!['empty','filled','checked','unchecked'].includes(op);
  const options=(items,current)=>items.map(([value,label])=>
    '<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(label)+'</option>').join('');
  const select=(name,label,items,current)=>'<select name="'+name+'" aria-label="'+esc(label)+'">'+options(items,current)+'</select>';
  const remove=kind=>'<button type="button" class="tool" data-dbe-remove="'+kind+'" aria-label="Remove '+kind+'" title="Remove '+kind+'">'+icon('close')+'</button>';
  function open(db,view,isNew,onSave,initialSection=''){
    const draft=structuredClone(view),limits=dbModel.limits;
    const fields=db.fields.map(f=>[f.id,f.name]);
    const fieldById=id=>db.fields.find(f=>f.id===id);
    const fieldChoices=types=>db.fields.filter(f=>types.includes(f.type)).map(f=>[f.id,f.name]);
    const groups=fieldChoices(['select','checkbox']),dates=fieldChoices(['date']);
    const choices=db.fields.map(f=>'<label><input type="checkbox" name="visible" value="'+esc(f.id)+'"'+
      (f.id==='title'?' checked disabled':draft.hidden.includes(f.id)?'':' checked')+'><span>'+esc(f.name)+'</span></label>').join('');
    modal(isNew?'New view':'Edit view',`
      <form id="dbe-form" novalidate>
        <div class="dbe-main">
          <label>View name<input name="name" type="text" value="${esc(draft.name)}" maxlength="${limits.name}" required></label>
          <label>Layout${select('type','Layout',types,draft.type)}</label>
        </div>
        <label hidden data-dbe-for="board">Group by${select('group','Group by',groups,draft.group)}</label>
        <label hidden data-dbe-for="calendar">Date field${select('date','Date field',dates,draft.date)}</label>
        <div id="dbe-help" role="status"></div>
        <div class="dbe-sections" role="group" aria-label="View settings">
          ${sections.map(([id,name])=>'<button type="button" data-dbe-section="'+id+'" aria-controls="dbe-'+id+'">'+name+'<span></span></button>').join('')}
        </div>
        <div id="dbe-filters" hidden>
          <div class="dbe-bar">
            <small>Show records that match</small>
            ${select('match','Match filters',[['all','All filters'],['any','Any filter']],draft.match)}
          </div>
          <div class="dbe-lines"></div>
          ${button('dbe-add','filters',icon('plus')+'Add filter','plain')}
        </div>
        <div id="dbe-sort" hidden>
          <small>Sort in this order, starting with the first field.</small>
          <div class="dbe-lines"></div>
          ${button('dbe-add','sort',icon('plus')+'Add sort','plain')}
        </div>
        <div id="dbe-fields" hidden>
          <small>Choose which fields to show. The name stays visible.</small>
          <div class="dbe-checks">${choices}</div>
        </div>
        <div class="dbe-footer">
          <div id="dbe-error" role="alert"></div>
          <div class="actions">${button('close','','Cancel','plain')}
            <button type="submit" class="cc-primary" data-dbe-save>${isNew?'Create view':'Save view'}</button>
          </div>
        </div>
      </form>`);
    const form=dialog.querySelector('#dbe-form');
    const q=s=>form.querySelector(s),all=s=>[...form.querySelectorAll(s)];
    const control=(name,root=form)=>root.querySelector('[name="'+name+'"]');
    const save=q('[data-dbe-save]'),error=q('#dbe-error');
    const filters=q('#dbe-filters .dbe-lines'),sort=q('#dbe-sort .dbe-lines');
    function section(id){
      for(const [key] of sections){
        q('#dbe-'+key).hidden=key!==id;
        q('[data-dbe-section="'+key+'"]').setAttribute('aria-pressed',String(key===id));
      }
    }
    function layout(){
      const type=control('type').value;
      q('[data-dbe-for=board]').hidden=type!=='board'||!groups.length;
      q('[data-dbe-for=calendar]').hidden=type!=='calendar'||!dates.length;
      const help=type==='board'&&!groups.length?'Add a Select or Checkbox field to group records on a board.':
        type==='calendar'&&!dates.length?'Add a Date field to place records on a calendar.':'';
      q('#dbe-help').textContent=help;
      save.disabled=!!help;
    }
    function valueInput(field,op,value){
      if(!needsValue(op))return '';
      if(field.type==='select')return select('filter-value','Filter value',field.options.map(o=>[o,o]),value);
      const type=['number','date'].includes(field.type)?field.type:'text';
      return '<input name="filter-value" aria-label="Filter value" type="'+type+'" value="'+esc(value)+'" required placeholder="Value" '+
        (type==='number'?'step="any"':'maxlength="'+(limits[field.type]||limits.text)+'"')+'>';
    }
    function addFilter({field,op,value}){
      const f=fieldById(field);
      filters.insertAdjacentHTML('beforeend','<div class="dbe-line">'+
        select('filter-field','Filter field',fields,field)+select('filter-op','Condition',dbModel.operators(f.type),op)+
        valueInput(f,op,value)+remove('filter')+'</div>');
    }
    function addSort({field,direction}){
      sort.insertAdjacentHTML('beforeend','<div class="dbe-line">'+select('sort-field','Sort field',fields,field)+
        select('sort-direction','Direction',[['asc','Ascending'],['desc','Descending']],direction)+remove('sort')+'</div>');
    }
    function update(){
      const used=new Set(all('[name=sort-field]').map(s=>s.value));
      for(const el of all('[name=sort-field]')){
        for(const option of el.options)option.disabled=!option.selected&&used.has(option.value);
      }
      q('[data-dbe-add=sort]').disabled=used.size>=Math.min(limits.sort,fields.length);
      q('[data-dbe-add=filters]').disabled=filters.childElementCount>=limits.filters;
      q('[data-dbe-section=filters] span').textContent=filters.childElementCount||'';
      q('[data-dbe-section=sort] span').textContent=sort.childElementCount||'';
    }
    draft.filters.forEach(addFilter);
    draft.sort.forEach(addSort);
    section(sections.some(([id])=>id===initialSection)?initialSection:'filters');
    layout();update();
    form.addEventListener('input',()=>{error.textContent=''});
    form.addEventListener('change',event=>{
      const el=event.target;
      if(el.name==='type')return layout();
      if(el.name==='sort-field')return update();
      if(!['filter-field','filter-op'].includes(el.name))return;
      const line=el.closest('.dbe-line');
      const field=fieldById(control('filter-field',line).value);
      const op=control('filter-op',line),input=control('filter-value',line);
      if(el.name==='filter-field'){
        op.innerHTML=options(dbModel.operators(field.type));
        input?.remove();
      }else if(needsValue(op.value)===!!input)return;
      else input?.remove();
      op.insertAdjacentHTML('afterend',valueInput(field,op.value,''));
    });
    form.addEventListener('click',event=>{
      const action=event.target.closest('button')?.dataset;
      if(!action)return;
      if(action.dbeSection)return section(action.dbeSection);
      if(action.dbeAdd==='filters'){
        addFilter({field:'title',op:dbModel.operators('title')[0][0],value:''});
        filters.lastElementChild.firstElementChild.focus();
      }else if(action.dbeAdd==='sort'){
        const used=all('[name=sort-field]').map(s=>s.value);
        addSort({field:fields.find(([id])=>!used.includes(id))[0],direction:'asc'});
        sort.lastElementChild.firstElementChild.focus();
      }else if(action.dbeRemove){
        const line=event.target.closest('.dbe-line');
        const next=line.nextElementSibling||line.previousElementSibling;
        const add=line.parentNode.nextElementSibling;
        line.remove();
        update();
        (next?.firstElementChild||add).focus();
      }else return;
      error.textContent='';
      update();
    });
    function invalid(message,input){
      error.textContent=message;
      if(input?.closest('#dbe-filters'))section('filters');
      input?.focus();
    }
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(save.disabled)return;
      const name=control('name');
      draft.name=name.value.trim();
      if(!draft.name)return invalid('Enter a name for this view.',name);
      if(db.views.some(v=>v.id!==draft.id&&v.name.toLowerCase()===draft.name.toLowerCase()))
        return invalid('A view with this name already exists. Choose a different name.',name);
      draft.type=control('type').value;
      draft.group=draft.type==='board'?control('group').value:'';
      draft.date=draft.type==='calendar'?control('date').value:'';
      draft.match=control('match').value;
      draft.hidden=all('[name=visible]:not(:checked)').map(el=>el.value);
      draft.sort=[...sort.children].map(line=>({field:control('sort-field',line).value,direction:control('sort-direction',line).value}));
      draft.filters=[];
      for(const line of filters.children){
        const field=control('filter-field',line).value,op=control('filter-op',line).value;
        const input=control('filter-value',line),value=input?.value.trim()||'';
        if(input&&(!value||!input.validity.valid||input.type==='number'&&value.length>limits.number))
          return invalid('Enter a valid filter value for '+fieldById(field).name+'.',input);
        draft.filters.push({field,op,value});
      }
      try{onSave(draft)}catch(e){invalid(e.message)}
    });
  }
  return {open};
})();
