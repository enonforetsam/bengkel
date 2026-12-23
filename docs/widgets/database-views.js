// Stateless renderers. The parent owns the active view, transient navigation
// and all mutations, so two copies of a database can show different slices.
const dbViews=(()=>{
  const btn=(act,html,cls,attrs='')=>'<button type="button" class="dbv-'+cls+'" data-db-act="'+act+'" '+attrs+'>'+html+'</button>';
  const hint=s=>'aria-label="'+esc(s)+'" title="'+esc(s)+'"';
  const attr=(k,v)=>'data-'+k+'="'+esc(v)+'" ';
  const record=(row,html,cls,attrs='')=>btn('row',html,cls,attr('id',row.id)+attrs);
  const name=row=>row.values.title||'Untitled';
  const shorten=(s,max=120)=>s.length>max?s.slice(0,max-1)+'…':s;
  const glyph={title:'file',text:'note',select:'layers',number:'chart',date:'week',checkbox:'tick',url:'link'};
  const more=(db,limit)=>db.storage&&limit>=4096?'<small>Use a table or list view to browse the rest.</small>':
    btn('more','Show more'+icon('down'),'more');
  const missing=field=>'<div class="dbv-missing"><p>Choose '+field+' for this view.</p>'+
    btn('edit-view',icon('layout')+'Edit view','edit')+'</div>';
  const local=iso=>new Date(iso+'T12:00:00');
  const dateLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const monthLabel=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric'});
  const dayLabel=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short'});
  function tone(field,value){
    if(value===''||value==null)return 'none';
    if(field.type==='checkbox')return value==='true'?'green':'none';
    return ['blue','gold','green','violet','pink'][field.options.indexOf(value)%5]||'none';
  }
  function valueText(field,value){
    if(field.type==='checkbox')return value?'Checked':'Unchecked';
    if(field.type==='date'&&value)return dateLabel.format(local(value));
    return shorten(String(value??''));
  }
  function cell(row,field){
    const value=row.values[field.id],label=field.name+' · '+name(row);
    const attrs=attr('db-cell',row.id)+attr('field',field.id)+hint(label);
    if(field.type==='checkbox')return '<label class="dbv-tick"><input type="checkbox" '+attrs+(value?' checked':'')+'></label>';
    if(field.type==='select')return selectCell(attrs,field,value||'');
    const text=valueText(field,value);
    return record(row,'<span>'+esc(text||'—')+'</span>','cell',hint((text||'Empty')+' · '+label));
  }
  function selectCell(attrs,field,current){
    const options=field.type==='checkbox'?[['false','Unchecked'],['true','Checked']]:
      [['','Unassigned'],...field.options.map(s=>[s,s])];
    return '<select class="dbv-select" data-tone="'+tone(field,current)+'" '+attrs+'>'+
      options.map(([v,label])=>'<option value="'+esc(v)+'"'+(current===v?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
  }
  function heading(field,sort){
    const index=sort.findIndex(s=>s.field===field.id),attrField=attr('field',field.id);
    const dir=index<0?'':sort[index].direction==='asc'?'ascending':'descending';
    const arrow=dir?icon(dir==='ascending'?'up':'down')+(sort.length>1?'<small>'+(index+1)+'</small>':''):'';
    return '<th scope="col"'+(index===0?' aria-sort="'+dir+'"':'')+'><div>'+
      btn('sort',icon(glyph[field.type])+'<span>'+esc(field.name)+'</span>'+arrow,'sort',
        attrField+hint('Sort by '+field.name+(dir?' · '+dir:'')))+
      btn('edit-field',icon('down'),'field',attrField+hint('Edit field '+field.name))+'</div></th>';
  }
  function table(db,view,rows,fields){
    const heads=fields.map(f=>heading(f,view.sort)).join('');
    const body=rows.map(row=>'<tr>'+fields.map(f=>'<td data-kind="'+f.type+'">'+cell(row,f)+'</td>').join('')+
      '<td></td></tr>').join('');
    return '<div class="dbv-scroll" tabindex="0" role="region" aria-label="Scrollable table">'+
      '<table aria-label="'+esc(db.name+' · '+view.name)+'"><thead><tr>'+heads+
      '<th scope="col">'+btn('add-field',icon('plus')+'Field','add',hint('Add field'))+'</th></tr></thead>'+
      '<tbody>'+body+'</tbody></table></div>';
  }

  // Keep field names available even when the same value appears twice.
  function details(row,fields){
    const pairs=[];
    for(const field of fields){
      const value=row.values[field.id];
      if(value==null||value==='')continue;
      const text=shorten(valueText(field,value),56);
      const tag=field.type==='select'?' data-tone="'+tone(field,value)+'"':'';
      pairs.push('<span title="'+esc(field.name+' · '+text)+'"'+tag+'><span>'+esc(field.name)+'</span> '+esc(text)+'</span>');
    }
    return pairs.length?'<span class="dbv-info">'+pairs.join('')+'</span>':'';
  }
  const summary=(row,fields)=>'<span class="dbv-copy"><strong>'+esc(name(row))+'</strong>'+details(row,fields)+'</span>';
  const list=(rows,fields)=>'<div class="dbv-list">'+rows.map(row=>
    record(row,summary(row,fields)+icon('right'),'line')).join('')+'</div>';
  function board(db,view,rows,fields,limit,counts){
    const field=db.fields.find(f=>f.id===view.group);
    if(!field)return missing('a select or checkbox field to group records');
    const check=field.type==='checkbox';
    const buckets=new Map((check?['false','true']:field.options).map(option=>[option,[]]));
    for(const [group,items] of rows)buckets.set(group,items);
    if(!buckets.size)buckets.set('',[]);
    const lanes=[...buckets].map(([value,items])=>{
      const total=counts?.get(value)??items.length;
      const title=check?(value==='true'?'Checked':'Unchecked'):value||'Unassigned';
      const cards=items.slice(0,limit).map(i=>{
        const row=db.rows[i];
        const sel=attr('db-cell',row.id)+attr('field',field.id)+hint('Move '+name(row)+' · '+field.name);
        return '<div class="dbv-card">'+record(row,summary(row,fields),'open')+selectCell(sel,field,value)+'</div>';
      }).join('');
      return '<div class="dbv-lane"><div class="dbv-group">'+
        '<b data-tone="'+tone(field,value)+'">'+esc(title)+'</b><span>'+total+'</span>'+
        btn('add-row',icon('plus'),'plus',attr('group',value)+hint('Add record to '+title))+'</div>'+
        cards+(total>limit&&items.length>=limit?more(db,limit):'')+'</div>';
    });
    return '<div class="dbv-board" role="region" tabindex="0" aria-label="Grouped by '+esc(field.name)+'">'+lanes.join('')+'</div>';
  }

  function calendar(db,view,rows,fields,state,limit,totals){
    const field=db.fields.find(f=>f.id===view.date);
    if(!field)return missing('a date field');
    const now=lifeDate(),month=state.month||now.slice(0,7);
    const first=month+'-01',start=local(first);
    const selected=state.day===''?'':state.day?.startsWith(month+'-')?state.day:
      now.startsWith(month+'-')?now:first;
    const counts=totals||new Map(Array.from(rows,([date,items])=>[date,items.length]));
    const agenda=rows.get(selected)||[],total=counts.get(selected)||0;
    const step=(delta,arrow,label)=>{
      const next=local(first);
      next.setMonth(next.getMonth()+delta);
      const valid=next.getFullYear()>=1000&&next.getFullYear()<=9999;
      const day=valid?lifeDate(next):first;
      return btn('month',icon(arrow),'step',attr('month',day.slice(0,7))+attr('day',day)+hint(label)+(valid?'':' disabled'));
    };
    const nav='<div class="dbv-month"><b aria-live="polite">'+monthLabel.format(start)+'</b>'+
      step(-1,'left','Previous month')+btn('month','Today','today',attr('month',now.slice(0,7))+attr('day',now))+
      step(1,'right','Next month')+'</div>';
    const leading=(start.getDay()+6)%7;
    const length=new Date(start.getFullYear(),start.getMonth()+1,0).getDate();
    const cells=['Mo','Tu','We','Th','Fr','Sa','Su'].map(s=>'<span aria-hidden="true">'+s+'</span>');
    for(let i=0;i<leading;i++)cells.push('<span></span>');
    for(let n=1;n<=length;n++){
      const day=month+'-'+String(n).padStart(2,'0'),count=counts.get(day)||0;
      const label=dateLabel.format(local(day))+(count?' · '+count+(count===1?' record':' records'):'');
      cells.push(btn('day','<span>'+n+(count?'<i></i>':'')+'</span>','day',
        attr('day',day)+hint(label)+' aria-pressed="'+(day===selected)+'"'+(day===now?' aria-current="date"':'')));
    }
    const undated=counts.get('')||0;
    const picker='<div>'+nav+'<div class="dbv-days" role="group" aria-label="'+esc(field.name)+'">'+cells.join('')+'</div>'+
      (undated||selected===''?btn('day','Undated · '+undated,'undated',attr('day','')+'aria-pressed="'+!selected+'"'):'')+'</div>';
    const title=selected?dayLabel.format(local(selected)):'Undated';
    const top='<div class="dbv-summary"><b aria-live="polite">'+title+' · '+total+'</b>'+
      btn('add-row',icon('plus')+'Add record','add',attr('day',selected))+'</div>';
    const items=agenda.length?list(agenda.slice(0,limit).map(i=>db.rows[i]),fields)+(total>limit&&agenda.length>=limit?more(db,limit):''):
      '<p>'+(selected?'No records on this day.':'All records have a date.')+'</p>';
    return '<div class="dbv-calendar">'+picker+'<div class="dbv-agenda">'+top+items+'</div></div>';
  }
  function render(db,view,rows,state={},counts){
    const visible=db.fields.filter(f=>!view.hidden.includes(f.id));
    if(view.type==='table')return table(db,view,rows,visible);
    const fields=visible.filter(f=>f.id!=='title');
    const limit=state.limit||24;
    if(view.type==='board')return board(db,view,rows,fields.filter(f=>f.id!==view.group),limit,counts);
    if(view.type==='calendar')return calendar(db,view,rows,fields.filter(f=>f.id!==view.date),state,limit,counts);
    return list(rows,fields);
  }
  return {render};
})();
