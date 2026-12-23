paths.noteFind='M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6';
  paths.noteNew='M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M17 3l4 4-10 10H7v-4zM15 5l4 4';
  // Update every visible copy without re-rendering text inputs or the page editor.
  function refreshNoteWidgets(){
    if(draft||!['dashboard','page','records'].includes(screen))return;
    for(const panel of work.querySelectorAll('[data-common-kind=daily],[data-common-kind=recent]')){
      const key=panel.closest('[data-widget]')?.dataset.widget;
      if(!key)continue;
      const tool=widgetTools.get(panel.dataset.commonKind);
      tool.refresh(panel,tool.clean(currentSettings()[key]?.content));
    }
  }
  function noteShortcuts(){
    if(!p.live||draft)return '';
    const key=navigator.platform.includes('Mac')?'⌘':'Ctrl+';
    const entry=(type,glyph,name,shortcut)=>'<button class="na-entry" type="button" aria-haspopup="dialog" data-open-'+type+' title="'+name+' ('+key+shortcut+')">'+
      icon(glyph)+'<span>'+name+'</span><kbd aria-hidden="true">'+key+shortcut+'</kbd></button>';
    return '<div class="na-shortcuts">'+entry('search','noteFind','Search', 'K')+entry('capture','noteNew','Quick capture',key==='⌘'?'⇧O':'Shift+O')+'</div>';
  }
  nav.addEventListener('click',e=>{
    const el=e.target.closest('[data-open-capture],[data-open-search]');
    if(!el||draft||dialog.open||!p.live)return;
    root.classList.remove('expanded');
    if('openSearch' in el.dataset)openUniversalSearch();else openQuickCapture();
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||!(e.ctrlKey||e.metaKey)||e.altKey||!p?.live||draft||dialog.open||welcome.open||get('edit'))return;
    if(e.key==='Enter'&&e.target.matches('[data-cap-text]')){
      e.preventDefault();e.target.closest('.common-tool').querySelector('[data-cap-save]').click();
    }else if(e.shiftKey&&e.code==='KeyO'){
      e.preventDefault();openQuickCapture();
    }
  });
  (()=>{
    const shell=(caption,content)=>'<div class="na-widget"><strong class="na-title">'+esc(caption)+'</strong>'+content+'</div>';
    const sample='<svg viewBox="0 0 160 100" fill="none" stroke="currentColor" aria-hidden="true"><path d="M24 25h90M24 43h112M24 61h85" stroke-width="3"/></svg>';
    widgetTools.set('capture',{
      title:'Quick capture',symbol:'noteNew',help:'Write a note in place and find it in All notes.',aliases:'inbox jot write ideas quick note',
      drawing:['M11 13h41v36H11zM20 23h22M20 30h15M38 44l17-17 4 4-17 17-6 2z'],sample,
      clean:d=>({draft:typeof d?.draft==='string'?d.draft.slice(0,20000):''}),
      body:(c,solid,title)=>shell(title||'Quick capture',
        '<textarea data-cap-text aria-label="Write a note" rows="3" maxlength="20000" placeholder="Write a thought or paste a link…">\n'+esc(c.draft)+'</textarea>'+
        '<div class="na-end"><span role="status" data-cap-status>'+(c.draft?'Draft':'Saves to All notes')+'</span><button type="button" class="cc-primary" data-cap-save>Save note</button></div>'),
      input({content:c,panel},el){
        if(!('capText' in el.dataset))return;
        c.draft=el.value;panel.querySelector('[data-cap-status]').textContent=c.draft?'Draft':'Saves to All notes';return true;
      },
      press({content:c,panel},el){
        if(!('capSave' in el.dataset))return;
        const text=panel.querySelector('[data-cap-text]'),status=panel.querySelector('[data-cap-status]');
        flushPageSave();
        const value=text.value;c.draft='';
        const result=saveQuickCapture(value);
        if(result.error){c.draft=value;status.textContent=result.error;text.focus();return;}
        text.value='';pageMenu();refreshNoteWidgets();
        status.innerHTML='<button class="plain" type="button" data-page-open="'+result.id+'">Open saved note</button>';
        text.focus();
      }
    });
    widgetTools.set('search',{
      title:'Universal search',symbol:'noteFind',help:'Find a note, task or widget and open the original.',aliases:'find all workspace notes pages search',
      drawing:['M43 25a14 14 0 1 1-28 0 14 14 0 0 1 28 0M40 36l15 15'],sample,clean:()=>({}),
      body:(c,solid,title)=>shell(title||'Universal search',
        '<button data-find-open type="button" class="na-find" aria-haspopup="dialog">'+icon('noteFind')+'<span>Search this workspace</span></button>'+
        '<small>Notes, tasks, pages and widgets</small>'),
      press(ctx,el){if('findOpen' in el.dataset)openUniversalSearch();}
    });
  })();
