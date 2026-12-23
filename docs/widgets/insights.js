// One page-local snapshot. CSV rows stay in the file. A draft task opens the
// usual work item editor so the user chooses a module and confirms the write.
const insightsWidget=(()=>{
  const limit=6;
  const text=(s,n=400)=>typeof s==='string'?s.trim().slice(0,n).replace(/[\ud800-\udbff]$/,''):'';
  function clean(data){
    const raw=Array.isArray(data?.metrics)?data.metrics:[];
    const metrics=raw.slice(0,limit).map(m=>({
      label:text(m?.label,80),value:text(m?.value,80),detail:text(m?.detail,180)
    })).filter(m=>m.label);
    return {question:text(data?.question),source:text(data?.source),metrics,next:text(data?.next)};
  }
  function body(content){
    const {question,source,metrics,next}=clean(content);
    const facts=metrics.map(m=>'<div><dt>'+esc(m.label)+'</dt><dd>'+
      (m.value?'<strong>'+esc(m.value)+'</strong>':'<em>Awaiting data</em>')+
      (m.detail?'<small>'+esc(m.detail)+'</small>':'')+'</dd></div>').join('');
    const actions=button('ins-edit','',icon('pencil')+(facts?'Edit or refresh':'Add measures'),'cc-outline')+
      (next&&p.live&&p.sources.some(k=>!p.paused.includes(k))?
        button('ins-task','',icon('plus')+'Draft task','plain'):'');
    return '<div class="ins-snapshot">'+
      (question?'<b class="ins-question">'+esc(question)+'</b>':'')+
      (facts?'<dl>'+facts+'</dl>':'<span>Enter figures or import a daily CSV to track up to six measures.</span>')+
      (source?'<small>'+esc(source)+'</small>':'')+
      (next?'<div class="ins-next"><b>Next step</b>'+esc(next)+'</div>':'')+
      '<div class="ins-actions">'+actions+'</div></div>';
  }

  function measure(m={}){
    return '<div class="ins-measure">'+field('metric','Measure',m.label,80,true)+field('value','Value',m.value,80)+
      '<button type="button" data-ins-remove class="plain" aria-label="Remove measure">'+icon('close')+'</button>'+
      field('detail','Detail',m.detail,180)+'</div>';
  }
  function edit(panel){
    const desk=pageDesk(),before=desk.settings.insights;
    const {question,source,metrics,next}=clean(before?.content);
    const area=(name,label,value)=>'<label>'+label+'<textarea name="'+name+'" maxlength="400" rows="2">'+esc(value)+'</textarea></label>';
    modal('Project insights','<form id="ins-editor">'+area('question','What do you want to learn?',question)+
      '<label>Import a daily CSV<input data-ins-file type="file" accept=".csv,text/csv"></label>'+
      '<small>Up to 1 MiB. Include a date column (YYYY-MM-DD) and daily counts such as visits or orders. Only the measures you save enter this workspace.</small>'+
      '<div class="ins-import" hidden></div><div class="ins-fields">'+
      area('source','Source and dates',source)+
      '<small>Leave the value empty for anything you plan to measure.</small>'+
      '<div class="ins-measures">'+metrics.map(measure).join('')+'</div>'+
      button('ins-add','',icon('plus')+'Add measure','cc-outline')+area('next','Next step',next)+'</div>'+
      '<div class="ins-footer"><div role="alert"></div><div class="actions">'+
      button('close','','Cancel','cc-outline')+'<button data-ins-save class="cc-primary" type="submit">Save insights</button></div></div></form>');
    const form=dialog.querySelector('#ins-editor'),q=s=>form.querySelector(s);
    const rows=q('.ins-measures'),add=q('[data-ins-add]'),file=q('[data-ins-file]'),review=q('.ins-import');
    const error=msg=>q('[role=alert]').textContent=msg;
    const count=()=>{add.hidden=rows.children.length>=limit};
    count();
    add.onclick=()=>{
      if(rows.children.length>=limit)return;
      rows.insertAdjacentHTML('beforeend',measure());count();
      rows.lastElementChild.querySelector('input').focus();
    };
    rows.onclick=e=>{
      const remove=e.target.closest('[data-ins-remove]');
      if(!remove)return;
      remove.closest('.ins-measure').remove();count();add.focus();
    };
    function importing(active){
      file.disabled=active;
      q('[data-ins-save]').disabled=active;
      q('.ins-fields').hidden=active;
      review.hidden=!active;
      if(!active)review.replaceChildren();
    }
    file.onchange=async()=>{
      const selected=file.files[0];if(!selected)return;
      file.value='';error('');importing(true);
      review.textContent='Checking the CSV…';
      try{
        if(selected.size>1048576)throw Error('Use a CSV up to 1 MiB.');
        const report=brainMetrics.read(await selected.text());
        if(!form.isConnected||!dialog.open)return;
        const label='CSV · '+report.period+' · '+report.coverage;
        review.innerHTML='<b>'+esc(label)+'</b><small>Choose up to six measures to replace the current figures and source. Check your question and next step before saving.</small>'+
          report.metrics.map((m,i)=>'<label><input type="checkbox" value="'+i+'"'+(i<limit?' checked':'')+'>'+
            '<span>'+esc(m.label)+' · <b>'+esc(m.value)+'</b><small>'+esc(m.detail)+'</small></span></label>').join('')+
          report.observations.map(v=>'<small>'+esc(v)+'</small>').join('')+
          '<div class="actions">'+button('ins-back','','Keep current','plain')+
          button('ins-use','','Use selected','cc-outline')+'</div>';
        q('[data-ins-back]').onclick=()=>{error('');importing(false);file.focus()};
        q('[data-ins-use]').onclick=()=>{
          const chosen=[...review.querySelectorAll('input:checked')];
          if(!chosen.length||chosen.length>limit)return error('Choose one to six measures.');
          rows.innerHTML=chosen.map(el=>measure(report.metrics[Number(el.value)])).join('');
          form.elements.namedItem('source').value=label;
          error('');count();importing(false);form.elements.namedItem('source').focus();
        };
        q('.ins-import input').focus();
      }catch(e){importing(false);error(e.message);file.focus()}
    };
    form.onsubmit=e=>{
      e.preventDefault();
      if(!review.hidden)return;
      if(draft||desk!==pageDesk()||desk.settings.insights!==before||!work.contains(panel))
        return error('This page changed. Reopen Insights to edit it.');
      const data=new FormData(form);
      const list=Array.from(rows.children,row=>({
        label:row.querySelector('[name=metric]').value.trim(),
        value:row.querySelector('[name=value]').value,
        detail:row.querySelector('[name=detail]').value
      }));
      if(list.some(m=>!m.label))return error('Name each measure or remove it.');
      const content=clean({question:data.get('question'),source:data.get('source'),next:data.get('next'),metrics:list});
      desk.settings.insights={...before,content};
      if(!save()){
        if(before)desk.settings.insights=before;else delete desk.settings.insights;
        return error('Could not save these insights. Check workspace storage.');
      }
      dialog.close();
      panel.outerHTML=body(content);
      work.querySelector('[data-ins-edit]')?.focus({preventScroll:true});
    };
  }
  work.addEventListener('click',e=>{
    const el=e.target.closest('[data-ins-edit],[data-ins-task]');
    if(!el||draft)return;
    if(el.hasAttribute('data-ins-edit'))return edit(el.closest('.ins-snapshot'));
    const {question,source,next}=clean(pageDesk().settings.insights?.content);
    const preferred=p.sources.findIndex(k=>k==='inbox'&&!p.paused.includes(k));
    const index=preferred>=0?preferred:p.sources.findIndex(k=>!p.paused.includes(k));
    if(!p.live||index<0||!next)return;
    flushPageSave();
    openRecord(null,index);
    const fields=get('edit').elements;
    fields.namedItem('title').value=text(next,180);
    fields.namedItem('note').value=[question,next.length>180?next:'',source].filter(Boolean).join('\n');
  });
  return {clean,body};
})();
