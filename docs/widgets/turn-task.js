/* Bengkel turn-task */
function turnTaskButton(id){
  return '<button type="button" class="cursor-interaction tt-btn" data-turn-task="'+esc(String(id))+'">'+icon('tick')+'<span>Turn into task</span></button>';
}
(function(){
  const MAX=180,LINES=200;
  let busy=false;
  const clean=readableTaskText;
  // Takes text that is already readable (see clean); never cleans twice.
  const clip=s=>{s=String(s||'');return s.length>MAX?s.slice(0,MAX-1)+'…':s};
  // The title "Turn into task" suggests for a raw line, shared with page-live.
  turnTaskButton.titleFor=raw=>{
    let text=String(raw||'');
    try{text=wikiPlainText(text,linkLabel(noteIndex(false).resolve));}catch(e){}
    return clip(clean(text));
  };
  const reason=id=>{
    if(!p||!p.live)return 'Tasks are only available in a live workspace.';
    if(draft)return 'Finish editing the layout first.';
    if(lifeProblem)return lifeProblem;
    if(editing)return 'Save or close the open item first.';
    if(!p.sources.includes('inbox'))return 'Add the Inbox tool to use tasks.';
    if(p.paused.includes('inbox'))return 'Inbox is paused. Resume it to add tasks.';
    if(!p.pages||!p.pages[id])return 'Save this page first.';
    return '';
  };
  // Human text for a wiki link: its label, else the title of the note it
  // resolves to, else a readable name. Never an ID, path or bracket.
  const internal=s=>/^(?:page|work|lead|memory)\//i.test(s)||/^page-[a-f0-9]{32}$/i.test(s)||/^[a-f0-9]{16,}$/i.test(s);
  function linkLabel(resolve){
    return (target,alias,path)=>{
      if(alias)return alias;
      let n=null;
      try{n=resolve(target);}catch(e){}
      const t=n&&String(n.title||'').trim();
      if(t)return t;
      if(internal(target))return 'Linked note';
      const name=String(path||target).split('#',1)[0].split(/[\\/]/).pop().replace(/\.md$/i,'').trim();
      return name&&!internal(name)?name:'Linked note';
    };
  }
  function sourceText(id){
    const page=p.pages[id];
    let doc='',sel='',caret='',raw='';
    try{
      const el=document.getElementById('pg-input');
      const view=el&&pageCM.EditorView.findFromDOM(el);
      if(view&&((screen==='page'&&currentPage===id)||(screen==='notes'&&work.querySelector('.pg-status')?.dataset.pageStatus===id))){
        const st=view.state,m=st.selection.main;
        raw=st.sliceDoc(0,st.doc.length);
        const label=linkLabel(noteIndex(false).resolve);
        doc=wikiPlainText(raw,label);
        if(!m.empty)sel=wikiPlainText(raw,label,m.from,m.to);
        else{
          const ln=st.doc.lineAt(m.head);
          if(ln.text.trim())caret=clean(wikiPlainText(raw,label,ln.from,ln.to));
        }
      }
    }catch(e){doc='';sel='';caret=''}
    if(!doc){
      raw=typeof page.note==='string'?page.note:'';
      doc=wikiPlainText(raw,linkLabel(noteIndex(false).resolve));
    }
    return {doc,sel,caret};
  }
  // The note may be the source marker alone, or the marker followed by
  // extra notes. Either way it belongs to the same task source.
  const sameSource=(note,link)=>typeof note==='string'&&note.startsWith(link);
  function open(id,opener){
    const why=reason(id);
    if(why){announce(why);return;}
    const owner=p,src=sourceText(id);
    const lines=src.doc.split('\n').map(clean).filter(Boolean).slice(0,LINES);
    const pageName=String(pageTitle(id)||'Untitled').trim();
    const opts=[];
    if(src.sel.trim())opts.push(['Selected text',clip(clean(src.sel))]);
    if(src.caret&&lines.length>1&&!opts.length)opts.push(['Current line',clip(src.caret)]);
    lines.forEach((l,i)=>l!==src.caret||lines.length===1?opts.push([(i+1)+'. '+(l.length>60?l.slice(0,59)+'…':l),clip(l)]):null);
    if(!opts.length)opts.push(['Page title',clip(clean(pageName))||'Untitled']);
    const link='[[page/'+id+'|Source note]]';
    modal('Turn into task',
      '<form class="tt-form" novalidate>'+
      (opts.length>1?'<label>Source line<select data-turn-line>'+opts.map((o,i)=>'<option value="'+i+'">'+esc(o[0])+'</option>').join('')+'</select></label>':'')+
      '<label>Task title<input data-turn-title maxlength="180" required autocomplete="off" value="'+esc(opts[0][1])+'"></label>'+
      '<label>Due date<input type="date" data-turn-date value="'+lifeDate()+'" min="1000-01-01" max="9999-12-31" required aria-describedby="tt-date-error"></label>'+
      '<p class="tt-error" id="tt-date-error" role="alert" data-turn-date-error></p>'+
      '<p class="tt-note">The task will link back to “'+esc(pageName||'this page')+'”.</p>'+
      '<p class="tt-status" role="status" data-turn-status></p>'+
      '<div class="tt-actions"><button type="button" class="cursor-interaction plain" data-turn-cancel>Cancel</button>'+
      '<button type="button" class="cursor-interaction plain tt-copy" data-turn-copy hidden>'+icon('tick')+'<span>Add a separate copy</span></button>'+
      '<button type="submit" class="cursor-interaction tt-save" data-turn-save>'+icon('tick')+'<span>Add task</span></button></div></form>');
    const form=dialog.querySelector('.tt-form');
    if(!form)return;
    const title=form.querySelector('[data-turn-title]'),date=form.querySelector('[data-turn-date]'),
      pick=form.querySelector('[data-turn-line]'),status=form.querySelector('[data-turn-status]'),
      save_=form.querySelector('[data-turn-save]');
    const dateErr=form.querySelector('[data-turn-date-error]');
    const dateOk=()=>{dateErr.textContent='';date.removeAttribute('aria-invalid');};
    date.addEventListener('input',dateOk);
    date.addEventListener('change',dateOk);
    let dirty=false;
    title.addEventListener('input',()=>{dirty=true;status.textContent='';});
    pick?.addEventListener('change',()=>{
      // A typed title is never overwritten by changing the source line.
      if(!title.value.trim())dirty=false;
      if(!dirty)title.value=opts[+pick.value]?.[1]||'';
      else status.textContent='Title kept. Edit it or reset by clearing it.';
    });
    form.querySelector('[data-turn-cancel]').addEventListener('click',()=>dialog.close());
    // Escape and the header X ask before discarding an edited title or date.
    // Cancel stays a plain discard. Listeners remove themselves.
    const initial={title:title.value,date:date.value};
    const edited=()=>title.value!==initial.title||date.value!==initial.date;
    const live=()=>dialog.open&&form.isConnected;
    const confirmed=()=>!edited()||confirm('Discard your unsaved changes?');
    // Chromium can fire a second, non-cancelable cancel after a dismissed
    // confirmation. Handle the key once before the native close request.
    const escape=e=>{
      if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||!live())return;
      e.preventDefault();
      if(!e.repeat&&confirmed())dialog.close();
    };
    dialog.addEventListener('keydown',escape);
    const off=()=>{
      dialog.removeEventListener('keydown',escape);
      dialog.removeEventListener('cancel',onCancel);
      dialog.removeEventListener('click',onX,true);
    };
    const onCancel=e=>{if(!live())return off();if(!confirmed())e.preventDefault();};
    const onX=e=>{
      if(!live())return off();
      if(e.target.closest?.('.dialog-head [data-close]')&&!confirmed()){e.preventDefault();e.stopImmediatePropagation();}
    };
    dialog.addEventListener('cancel',onCancel);
    dialog.addEventListener('click',onX,true);
    dialog.addEventListener('close',off,{once:true});
    const copy=form.querySelector('[data-turn-copy]');
    const resetCopy=()=>{copy.hidden=true;};
    title.addEventListener('input',resetCopy);
    date.addEventListener('input',resetCopy);
    date.addEventListener('change',resetCopy);
    pick?.addEventListener('change',resetCopy);
    copy.addEventListener('click',()=>{force=true;try{form.requestSubmit();}finally{force=false;}});
    let force=false;
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(busy)return;
      const t=title.value.trim().slice(0,MAX),d=date.value;
      const fail=m=>{status.textContent=m;};
      if(p!==owner)return fail('Workspace changed. Reopen the note to continue.');
      const again=reason(id);
      if(again)return fail(again);
      if(!t){fail('Add a title.');title.focus();return;}
      dateOk();
      if(!d||!validLifeDate(d)){
        dateErr.textContent=!d&&!date.validity.badInput?'Choose a due date.':'Enter a valid due date.';
        date.setAttribute('aria-invalid','true');
        date.focus();return;
      }
      const due=d,inbox=moduleIndex('inbox');
      // Open (not completed) tasks with the same source marker and title,
      // whatever their date. Rescheduling never hides a duplicate.
      const twins=p.rows.filter(r=>r.mod===inbox&&r.stage!==2&&r.title===t&&sameSource(r.note,link));
      if(twins.some(r=>r.date===due)){
        copy.hidden=true;
        fail('This task is already open for '+dayLabel(due)+'.');return;
      }
      if(twins.length&&!force){
        const when=dayLabel(twins[0].date);
        copy.querySelector('span').textContent='Add a separate copy for '+dayLabel(due);
        copy.hidden=false;
        fail('Already open, due '+when+'. The existing task was not changed. To keep both, use “Add a separate copy”.');
        return;
      }
      copy.hidden=true;
      busy=true;save_.disabled=true;
      let row=null;
      try{
        row=addLifeRow('inbox',t,link,'',due);
        if(!save()){
          p.rows=p.rows.filter(r=>r.id!==row.id);
          fail(lifeProblem||'Could not save the task. Try again.');
          busy=false;save_.disabled=false;return;
        }
      }catch(err){
        if(row)p.rows=p.rows.filter(r=>r.id!==row.id);
        fail('Could not add the task. Try again.');
        busy=false;save_.disabled=false;return;
      }
      busy=false;
      dialog.close();render();announce('Task added for '+dayLabel(row.date));
    });
    title.focus();title.select();
  }
  work.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-turn-task]');
    if(!b||!work.contains(b))return;
    e.preventDefault();open(b.dataset.turnTask,b);
  });
})();
