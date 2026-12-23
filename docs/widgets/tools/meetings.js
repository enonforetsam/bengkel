/* Bengkel meeting notes: dated records with notes and an optional next step.
   Dates are local YYYY-MM-DD strings. Nothing is sent anywhere; "Add to tasks"
   creates one Bengkel inbox task per meeting and links it by id. */
widgetTools.set('meetings',(()=>{
  const MAX=100,TITLE=80,NOTES=5000,OWNER=40,ACTION=160;
  const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const line=(v,n)=>str(v,n*4).replace(/\s+/g,' ').trim().slice(0,n);
  const text=(v,n)=>str(v,n).replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
  const dateOk=s=>typeof s==='string'&&s>='1000-01-01'&&s<='9999-12-31'&&validLifeDate(s);
  const dd=s=>dateOk(s)?s:'';
  const blank=()=>({id:0,title:'',date:'',notes:'',action:'',owner:'',due:''});
  function show(s){
    const d=new Date(s+'T12:00:00');
    return DAYS[d.getDay()]+' '+d.getDate()+' '+MONTHS[d.getMonth()]+(d.getFullYear()===new Date().getFullYear()?'':' '+d.getFullYear());
  }
  function clean(data){
    const raw=Array.isArray(data?.items)?data.items.slice(0,MAX*2):[],seen=new Set(),items=[];
    let next=1;
    for(const t of raw){
      const title=line(t?.title,TITLE);
      if(!title||items.length>=MAX)continue;
      let id=Number.isSafeInteger(t.id)&&t.id>0&&t.id<1e9?t.id:0;
      if(!id||seen.has(id)){while(seen.has(next))next++;id=next}
      seen.add(id);
      const action=line(t.action,ACTION);
      items.push({id,title,date:dateOk(t.date)?t.date:lifeDate(),notes:text(t.notes,NOTES),action,
        owner:action?line(t.owner,OWNER):'',due:action?dd(t.due):'',
        task:typeof t.task==='string'&&/^[\w-]{1,80}$/.test(t.task)?t.task:'',
        sent:typeof t.task==='string'&&typeof t.sent==='string'?t.sent.slice(0,30000):''});
    }
    const d=data?.draft,open=data?.open===true,id=open&&seen.has(d?.id)?d.id:0;
    return {items,open,read:seen.has(data?.read)?data.read:0,
      draft:open?{id,title:str(d?.title,TITLE),date:dd(d?.date),notes:text(d?.notes,NOTES),
        action:str(d?.action,ACTION),owner:str(d?.owner,OWNER),due:dd(d?.due)}:blank()};
  }
  // Saved content may predate clean(); repair it in place before using it.
  const norm=c=>Object.assign(c,clean(c));
  const newest=c=>c.items.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.id-a.id);
  const taskRow=t=>t.task?p.rows.find(r=>r.id===t.task)||null:null;
  const taskWant=(t,row)=>({title:t.action.slice(0,180),
    note:('Meeting: '+t.title+' ('+show(t.date)+')'+(t.owner?'\nOwner: '+t.owner:'')+(t.notes?'\n\n'+t.notes:'')).slice(0,20000),
    date:t.due||(row&&row.date)||lifeDate()});
  const snap=r=>JSON.stringify({title:r.title,note:r.note,date:r.date});
  // Task state: '' none, 'missing' deleted elsewhere, 'differs' out of sync, 'ok' matches.
  function taskState(t){
    if(!t.task)return '';
    const row=taskRow(t);
    if(!row)return 'missing';
    if(!line(t.action,ACTION))return 'kept';
    const w=taskWant(t,row);
    return row.title===w.title&&row.note===w.note&&row.date===w.date?'ok':'differs';
  }
  const canWrite=()=>p.live&&!lifeProblem&&p.sources.includes('inbox')&&!p.paused.includes('inbox')&&!draft;
  const canTask=t=>(!t.task||taskState(t)==='missing')&&!!t.action&&canWrite();
  function confirmUpdate(t,row){
    const edited=!t.sent||t.sent!==snap(row);
    const msg='Update the linked task from this meeting?\n\nOK replaces the task\'s title, notes/owner and due date with this meeting\'s next step. The task keeps its place, status and links.'+
      (row.stage===2?'\n\nThis task is already completed; it stays completed.':'')+
      (edited?'\n\nThe task was changed after it was added; those changes will be replaced.':'')+
      '\n\nCancel keeps the task as it is (separate from this meeting).';
    return typeof confirm==='function'&&confirm(msg);
  }
  function syncTask(t,ask){
    const row=taskRow(t);
    if(!row||!canWrite())return false;
    // No next step: never write; the existing task stays exactly as it is.
    if(!line(t.action,ACTION)||!taskWant(t,row).title.trim())return false;
    if(ask&&!confirmUpdate(t,row))return false;
    const w=taskWant(t,row);
    row.title=w.title;row.note=w.note;row.date=w.date;row.day=lifeDay(w.date);
    t.sent=snap(row);return true;
  }
  const btn=(a,label,cls,x)=>'<button type="button" class="plain mt-btn'+(cls?' '+cls:'')+'" data-mt-'+a+(x?' '+x:'')+'>'+label+'</button>';
  const field=(k,label,attrs,v)=>'<label class="common-field mt-f-'+k+'"><small>'+label+'</small><input data-mt-'+k+' '+attrs+' value="'+esc(v)+'"></label>';
  const dateAttrs='type="date" min="1000-01-01" max="9999-12-31"';

  function row(c,t){
    const name=esc(t.title),isOpen=c.read===t.id,flat=t.notes.replace(/\s+/g,' ').trim();
    const dis=c.open?' disabled':'',ts=taskState(t),trow=taskRow(t);
    // No explicit date on the step: show the deadline the linked task keeps.
    const kept=t.action&&!t.due&&trow&&dateOk(trow.date)?'task due '+show(trow.date):'';
    const meta=[t.owner?'Owner · '+t.owner:'',t.due?'due '+show(t.due):kept].filter(Boolean).map(esc).join(' · ');
    return '<li class="mt-item" data-mt-id="'+t.id+'"><div class="mt-line"><time class="mt-date" datetime="'+t.date+'">'+show(t.date)+'</time>'+
      '<strong class="mt-title">'+name+'</strong></div>'+
      (isOpen?'<p class="mt-notes">'+(t.notes?esc(t.notes):'No notes.')+'</p>':flat?'<p class="mt-snip">'+esc(flat.length>100?flat.slice(0,99)+'…':flat)+'</p>':'')+
      (t.action?'<p class="mt-next"><b>Next</b> '+esc(t.action)+(meta?' <small>'+meta+'</small>':'')+'</p>':'')+
      '<div class="mt-acts">'+btn('open="'+t.id+'"',isOpen?'Hide notes':'Read notes','','aria-expanded="'+isOpen+'" aria-label="'+(isOpen?'Hide':'Read')+' notes: '+name+'"')+
      (t.task&&ts!=='missing'?'<span class="mt-linked" data-mt-linked="'+t.id+'" data-mt-state="'+ts+'">'+
        (ts==='kept'?'No next step · task kept unchanged':ts==='differs'?'Task differs from this step':trow&&trow.stage===2?'Task added · completed':'Task added · up to date')+'</span>'+
        (ts==='differs'&&canWrite()?btn('sync="'+t.id+'"','Update task','mt-go','aria-label="Update task: '+esc(t.action)+'"'):''):
       t.task&&ts==='missing'?'<span class="mt-linked" data-mt-linked="'+t.id+'" data-mt-state="missing">Task missing</span>'+(canTask(t)?btn('task="'+t.id+'"','Add to tasks','mt-go','aria-label="Add to tasks again: '+esc(t.action)+'"'):''):canTask(t)?btn('task="'+t.id+'"','Add to tasks','mt-go','aria-label="Add to tasks: '+esc(t.action)+'"'):'')+'</div>'+
      (isOpen?'<div class="mt-detail"><div class="mt-acts">'+
        btn('edit="'+t.id+'"','Edit','','aria-label="Edit '+name+'"'+dis)+
        btn('remove="'+t.id+'"','Remove','','aria-label="Remove '+name+'"'+dis)+
        '<span class="mt-confirm" data-mt-confirm hidden>Remove this meeting? '+btn('remove-yes="'+t.id+'"','Remove','mt-danger','aria-label="Confirm removal of '+name+'"')+btn('remove-no','Keep','')+'</span>'+
        '</div></div>':'')+'</li>';
  }
  function editor(c){
    const d=c.draft,editing=d.id>0;
    const it=editing?c.items.find(x=>x.id===d.id):null,keep=it&&taskRow(it)&&dateOk(taskRow(it).date)?taskRow(it):null;
    return '<div class="mt-edit" data-mt-editor role="group" aria-label="'+(editing?'Edit meeting':'New meeting')+'">'+
      '<div class="mt-fields">'+field('title','Title','maxlength="'+TITLE+'" autocomplete="off" placeholder="e.g. Kickoff with Acme"',d.title)+field('date','Date',dateAttrs,d.date)+'</div>'+
      '<label class="common-field mt-f-notes"><small>Notes</small><textarea data-mt-notes rows="5" maxlength="'+NOTES+'" placeholder="Discussed, decided, open questions…">\n'+esc(d.notes)+'</textarea></label>'+
      '<div class="mt-step" role="group" aria-label="Next step"><small class="mt-legend">Next step (optional)</small><div class="mt-fields">'+
        field('action','What happens next','maxlength="'+ACTION+'" autocomplete="off"',d.action)+
        field('owner','Owner','maxlength="'+OWNER+'" autocomplete="off"',d.owner)+field('due','Due',dateAttrs,d.due)+'</div>'+
        (keep?'<p class="mt-keep" data-mt-keep>The linked task is due '+esc(show(keep.date))+'. Clearing the due date keeps that date on the task; choose a date to replace it.</p>':'')+'</div>'+
      '<p class="mt-msg" data-mt-msg role="alert"></p><div class="mt-bar">'+
      btn('save',editing?'Save':'Add meeting','mt-primary')+btn('cancel','Cancel','')+'</div></div>';
  }
  function body(c,solid,caption){
    const n=c.items.length,full=n>=MAX,steps=c.items.filter(t=>t.action).length;
    const add=btn('new','+ New','mt-primary',full?'disabled':'');
    return '<div class="mt-root" data-mt-root><div class="mt-head"><div><h3 class="mt-caption">'+esc(caption||'Meeting notes')+'</h3>'+
      '<p class="mt-sum" role="status">'+(n?n+(n===1?' meeting · ':' meetings · ')+steps+' next '+(steps===1?'step':'steps'):'Nothing recorded yet')+'</p></div>'+
      (n&&!c.open?add:'')+'</div>'+
      (full?'<p class="mt-full" role="status">Full at '+MAX+' meetings. Remove one to add another.</p>':'')+
      (c.open?editor(c):n?'':'<div class="mt-empty"><p>Record what was discussed, decided and who does what next.</p>'+btn('new','Add your first meeting','mt-primary')+'</div>')+
      '<p class="mt-msg" data-mt-status role="status"></p>'+
      (n?'<ul class="mt-list" aria-label="Meetings, newest first">'+newest(c).map(t=>row(c,t)).join('')+'</ul>':'')+'</div>';
  }
  function paint(panel,c,sel){
    panel.innerHTML=body(c,false,panel.querySelector('.mt-caption')?.textContent);
    panel.querySelector(sel||'[data-mt-new]')?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    norm(c);
    const k=['title','date','notes','action','owner','due'].find(x=>el.matches('[data-mt-'+x+']'));
    if(!k||!c.open)return false;
    c.draft[k]=k==='notes'?text(el.value,NOTES):k==='date'||k==='due'?dd(el.value):str(el.value,{title:TITLE,action:ACTION,owner:OWNER}[k]);
    const msg=panel.querySelector('[data-mt-msg]');
    if(msg)msg.textContent='';
    return true;
  }
  function press({panel,content:c},el){
    const r=panel.querySelector('[data-mt-root]');
    if(!r)return false;
    norm(c);
    const d=el.dataset,id=Number(d.mtOpen||d.mtEdit||d.mtTask||d.mtSync||d.mtRemove||d.mtRemoveYes||0),t=c.items.find(x=>x.id===id);
    if('mtNew' in d){
      if(c.open||c.items.length>=MAX)return false;
      c.open=true;c.draft={...blank(),date:lifeDate()};
      paint(panel,c,'[data-mt-title]');return true;
    }
    if('mtCancel' in d){
      const was=c.draft.id;c.open=false;c.draft=blank();
      paint(panel,c,was?'[data-mt-edit="'+was+'"]':null);return true;
    }
    if('mtSave' in d){
      const q=s=>r.querySelector('[data-mt-'+s+']'),v=s=>q(s).value;
      const title=line(v('title'),TITLE),date=v('date'),action=line(v('action'),ACTION),owner=line(v('owner'),OWNER),due=v('due');
      const edit=c.items.find(x=>x.id===c.draft.id);
      const fail=(m,f)=>{q('msg').textContent=m;q(f).focus();return false};
      if(!title)return fail('Enter a meeting title.','title');
      if(!dateOk(date))return fail('Choose a valid date.','date');
      if(due&&!dateOk(due))return fail('Choose a valid due date.','due');
      if(!action&&(owner||due))return fail('Add the next step, or clear the owner and due date.','action');
      if(!edit&&c.items.length>=MAX)return fail('Full at '+MAX+' meetings. Remove one to add another.','title');
      const rec={title,date,notes:text(v('notes'),NOTES),action,owner,due};
      const saved=edit?Object.assign(edit,rec):{id:c.items.reduce((m,x)=>Math.max(m,x.id),0)+1,...rec,task:''};
      if(!edit)c.items.push(saved);
      c.open=false;c.draft=blank();c.read=saved.id;
      if(edit&&saved.task&&saved.action&&taskState(saved)==='differs')
        if(syncTask(saved,true)){render();return true}
      paint(panel,c,'[data-mt-open="'+saved.id+'"]');return true;
    }
    if('mtRemoveNo' in d){
      el.closest('[data-mt-confirm]').hidden=true;
      const b=r.querySelector('[data-mt-remove]');b.hidden=false;b.focus();return false;
    }
    if(!t)return false;
    if('mtOpen' in d){c.read=c.read===t.id?0:t.id;paint(panel,c,'[data-mt-open="'+t.id+'"]');return false}
    if('mtEdit' in d){
      if(c.open)return false;
      c.open=true;c.read=t.id;c.draft={id:t.id,title:t.title,date:t.date,notes:t.notes,action:t.action,owner:t.owner,due:t.due};
      paint(panel,c,'[data-mt-title]');return true;
    }
    if('mtRemove' in d){
      el.hidden=true;
      const box=el.parentElement.querySelector('[data-mt-confirm]');box.hidden=false;box.querySelector('[data-mt-remove-no]').focus();
      return false;
    }
    if('mtRemoveYes' in d){
      c.items=c.items.filter(x=>x!==t);c.read=0;
      paint(panel,c,c.items.length?null:'[data-mt-new]');return true;
    }
    if('mtSync' in d){
      if(!t.task||taskState(t)!=='differs')return false;
      if(!syncTask(t,true))return false;
      c.read=t.id;render();return true;
    }
    if('mtTask' in d){
      const status=r.querySelector('[data-mt-status]');
      if(!canTask(t)){status.textContent=lifeProblem||'Tasks are not available in this workspace.';return false}
      try{
        const w=taskWant(t,null),row=addLifeRow('inbox',w.title,w.note,'',t.due);
        t.task=String(row.id);t.sent=snap(row);
      }catch(e){status.textContent='Could not add the task. Try again.';return false}
      c.read=t.id;render();return true;
    }
    return false;
  }
  const sample='<svg class="meetings-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
    '<path d="M16 16h44" stroke-width="4" opacity=".9"/><rect x="108" y="9" width="36" height="14" rx="7" fill="currentColor" stroke="none" opacity=".85"/>'+
    [36,60].map(y=>'<path d="M16 '+y+'h22" opacity=".7"/><path d="M48 '+y+'h60M48 '+(y+9)+'h82" opacity=".4"/>').join('')+
    '<path d="M16 84h22M48 84h40" opacity=".4"/></svg>';
  return {
    title:'Meeting notes',symbol:'note',help:'Keep dated meeting notes with a next step you can turn into a task.',
    aliases:'meeting meetings notes minutes agenda decisions action items next step owner call standup catch up record log',
    drawing:['M14 8h40a4 4 0 0 1 4 4v36a4 4 0 0 1-4 4H14z','M24 20h24M24 28h24M24 36h14','M62 30l5 5 9-10'],
    sample,clean,body,input,press
  };
})());
