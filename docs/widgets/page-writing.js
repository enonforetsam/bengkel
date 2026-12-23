  // Typing mutates the current page immediately. Only serializing the workspace
  // is delayed. Navigation flushes before the active workspace can change.
  let pageSaveTimer;
  function flushPageSave(){
    if(!pageSaveTimer)return;
    clearTimeout(pageSaveTimer);
    pageSaveTimer=undefined;
    save();
    lifeStatus();
  }
  function queuePageSave(){
    const pending=!!pageSaveTimer;
    clearTimeout(pageSaveTimer);
    pageSaveTimer=setTimeout(flushPageSave,350);
    if(!pending)lifeStatus();
  }
  window.addEventListener('pagehide',flushPageSave);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)flushPageSave();
  });

  // Keep the stored name valid even when the user skips the title.
  const untitledPage='Untitled';
  function pageTitleField(){
    return '<span class="pg-title"><span aria-hidden="true"></span>'+
      '<textarea id="pg-title" rows="1" maxlength="48" autocomplete="off" aria-label="Page title" '+
      'placeholder="'+untitledPage+'" enterkeyhint="next"></textarea></span>';
  }
  function setPageTitleField(field,name){
    field.value=name===untitledPage?'':name;
    field.previousElementSibling.textContent=field.value||untitledPage;
  }
  // A quick capture's generated title is its own plain first line. While both
  // match exactly, that line stands in as the visible title in every view and
  // the separate name field is hidden (display:none). Stored title, body and
  // source are untouched; Page settings renames explicitly.
  function capturedTitleMatches(id){
    const page=p.pages[id],text=page?.note;
    if(!page?.capturedAt||typeof text!=='string')return false;
    const first=text.split(/\r\n|\r|\n/,1)[0],title=page.title;
    return !!first&&first===title&&first===first.trim()&&title!==untitledPage&&
      !/^(?:#{1,6}\s|[-*+>]\s|\d+[.)]\s|\[[ xX]\]\s)/.test(first);
  }
  // Rename changes the page name independently from the editable first line.
  function syncCapturedTitle(id){
    const on=capturedTitleMatches(id);
    for(const el of work.querySelectorAll('.nb-reader,.pg-identity,.pg-writing'))el.classList.toggle('pg-dup',on);
    const button=work.querySelector('.nb-reader [data-nb-edit],.pg-identity h1 [data-page-edit]');
    if(button&&button.hasAttribute('data-capture-rename')!==on){
      button.toggleAttribute('data-capture-rename',on);
      const label=on?'Rename page':'Page settings';
      button.setAttribute('aria-label',label);
      button.title=on?'Rename the page without changing the note text':label;
      button.innerHTML=on||button.hasAttribute('data-nb-edit')?icon('pencil')+label:icon('more');
    }
    const heading=work.querySelector('.pg-identity h1:has(#pg-title)');
    if(heading){
      if(on)heading.setAttribute('aria-label','Page name: '+p.pages[id].title);
      else heading.removeAttribute('aria-label');
    }
  }
  function mountPageTitle(id,body,current,onRename,onCommit){
    const field=work.querySelector('#pg-title');
    if(!field)return;
    let changed=false,pinnedTitle=false;
    setPageTitleField(field,pageTitle(id));
    field.oninput=()=>{
      if(!current())return;
      // Keep pasted text on one logical line. The field wraps visually.
      if(field.value.includes('\n'))field.value=field.value.replace(/\n+/g,' ');
      field.previousElementSibling.textContent=field.value||untitledPage;
      const title=field.value.trim()||untitledPage;
      if(title===p.pages[id].title)return;
      // Capture incoming links before the first meaningful change, in the
      // same save as the title. A click away can unmount this editor before blur.
      if(!pinnedTitle&&pinName(title)!==pinName(p.pages[id].title)){
        const next=pinPageLinks(id,{...p.pages,[id]:{...p.pages[id],title}},body);
        if(!next){setPageTitleField(field,p.pages[id].title);announce(pinLimit);return;}
        next[id]=p.pages[id];
        p.pages=next;
        pinnedTitle=true;
      }
      p.pages[id].title=title;p.pages[id].editedAt=Date.now();
      changed=true;
      queuePageSave();
      // Keep the same DOM nodes so typing never interrupts a click or drag.
      const row=nav.querySelector('[data-rail-id="'+id+'"]');
      function label(selector,prefix){
        row?.querySelector(selector)?.setAttribute('aria-label',prefix+title);
      }
      if(row)row.querySelector('.entry span').textContent=title;
      label('[data-page-icon]','Change icon for ');
      label('[data-page-fold]','Subpages of ');
      label('[data-rail-grip]','Move ');
      label('[data-rail-add]','Add subpage inside ');
      label('[data-rail-more]','More actions for ');
      if(pageKey()===id)breadcrumb.rename(title);
      sidebarPins.renamePage(id,title);
      work.querySelector('.pg-identity .pg-icon')?.setAttribute('aria-label','Change icon for '+title);
      syncCapturedTitle(id);
      onRename?.(title);
    };
    function startWriting(){
      body.focus();
    }
    field.onkeydown=event=>{
      if(event.isComposing||event.keyCode===229)return;
      if(event.key==='Enter'){
        event.preventDefault();startWriting();
      }else if(event.key==='Escape'){
        event.preventDefault();event.stopPropagation();field.blur();
      }else if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='s'){
        event.preventDefault();flushPageSave();
      }
    };
    // Some phone keyboards emit a line break without sending a keydown.
    field.onbeforeinput=event=>{
      if(!event.isComposing&&['insertLineBreak','insertParagraph'].includes(event.inputType)){
        event.preventDefault();startWriting();
      }
    };
    field.onblur=()=>{
      if(!current())return;
      flushPageSave();
      if(field.value!==field.value.trim())setPageTitleField(field,pageTitle(id));
      if(!changed)return;
      changed=false;
      pinnedTitle=false;
      afterPageBlur(()=>{if(current())onCommit();});
    };
  }

  // Keep the hit target stable until the pointer action has finished.
  function afterPageBlur(callback){
    if(!document.querySelector(':active:not(body,html)'))return requestAnimationFrame(callback);
    const finish=()=>{
      document.removeEventListener('pointerup',finish,true);
      document.removeEventListener('pointercancel',finish,true);
      requestAnimationFrame(callback);
    };
    document.addEventListener('pointerup',finish,true);
    document.addEventListener('pointercancel',finish,true);
  }

  function pageWriting(id,reference){
    const text='<div class="pg-writing"><div class="pg-note nb-prose"></div></div>';
    const status='<span class="pg-status" data-page-status="'+id+'" role="status"></span>';
    if(reference)return text+status;
    return '<section class="nb-preview pg-document" aria-label="Page content">'+text+
      '<div class="pg-bar">'+turnTaskButton(id)+button('notes','page/'+id,icon('book')+'Read in All notes','plain')+
      status+'</div></section>';
  }
  function pageSaveStatus(){
    const status=work.querySelector('.pg-status');
    if(!status)return;
    const length=p.pages[status.dataset.pageStatus]?.note.length||0;
    const state=lifeProblem?'Not saved':pageSaveTimer||lifeWriting||lifeNext?'Saving…':'Saved';
    const label=(length>=19500?length.toLocaleString()+' / 20,000 · ':'')+state;
    if(status.textContent!==label)status.textContent=label;
  }

  // Existing notes open with an empty continuation line. It becomes real
  // only when text follows it. Keep imported line endings on unchanged lines.
  function pageDocument(source){
    const normalized=source.replace(/\r\n?/g,'\n');
    const extra=normalized.length>0&&!normalized.endsWith('\n');
    const doc=normalized+(extra?'\n':'');
    const base={gap:extra?normalized.length:-1,breaks:source.includes('\r')?source.match(/\r\n?|\n/g):null};
    const lines=pageCM.StateField.define({
      create:()=>base,
      update(old,tr){
        if(!tr.docChanged)return old;
        if(tr.newDoc.length===doc.length&&tr.newDoc.toString()===doc)return base;
        let {gap,breaks}=old;
        if(gap<0&&!breaks)return old;
        const changes=[];
        tr.changes.iterChanges((from,to,a,b,inserted)=>{
          if(from<=gap&&to>gap)gap=-1;
          if(breaks){
            const before=tr.startState.doc;
            const start=before.lineAt(from).number;
            changes.push([start-1,before.lineAt(to).number-start,inserted.lines-1]);
          }
        });
        if(breaks){
          breaks=breaks.slice();
          for(const [start,count,added] of changes.reverse())breaks.splice(start,count,...Array(added).fill('\n'));
        }
        return {gap:gap<0?-1:tr.changes.mapPos(gap,1),breaks};
      }
    });
    function markdown(state){
      const {gap,breaks}=state.field(lines);
      let text=state.doc.toString();
      if(gap>=0&&gap===text.length-1)text=text.slice(0,-1);
      let i=0;
      return breaks?text.replace(/\n/g,()=>breaks[i++]||'\n'):text;
    }
    return {doc,lines,markdown};
  }

  // Focusing the raw contenteditable can put the browser caret at offset zero
  // before the editor's first frame. Sync the document selection immediately.
  function focusPageWriting(){
    const input=work.querySelector('#pg-input');
    if(input)pageCM.EditorView.findFromDOM(input)?.focus();
  }
  // Select the first passage matching a search (whole phrase first, then the earliest word)
  // and scroll it into view, including inside outer scrolling containers. Never edits the note.
  function focusPageMatch(query){
    const input=work.querySelector('#pg-input');
    const view=input&&pageCM.EditorView.findFromDOM(input);
    if(!view)return false;
    const text=view.state.doc.toString(),low=text.toLowerCase();
    const words=[...new Set(String(query||'').toLowerCase().split(/\s+/).filter(Boolean))].slice(0,8);
    if(!words.length||low.length!==text.length)return false;
    let from=-1,len=0;
    const phrase=words.join(' '),whole=low.indexOf(phrase);
    if(whole>=0){from=whole;len=phrase.length;}
    else for(const w of words){
      const i=low.indexOf(w);
      if(i>=0&&(from<0||i<from)){from=i;len=w.length;}
    }
    if(from<0)return false;
    view.dispatch({selection:{anchor:from,head:from+len},effects:pageCM.EditorView.scrollIntoView(from,{y:'center'})});
    view.focus();
    // The editor's own scroller may not be the one that scrolls; also reveal the line in any outer container.
    requestAnimationFrame(()=>{
      if(!view.dom.isConnected)return;
      try{
        const at=view.domAtPos(from).node;
        (at.nodeType===1?at:at.parentElement)?.scrollIntoView({block:'center',inline:'nearest'});
      }catch{}
    });
    return true;
  }
  let closePageEditor;
  function mountPageWriting(id=pageKey(),reference,onText,onFormat,onRename){
    const host=work.querySelector('.pg-writing .pg-note');
    if(!host)return;
    closePageEditor?.();
    const owner=p,source=pageDocument(p.pages[id].note);
    const current=()=>host.isConnected&&owner===p&&p.pages[id]&&!draft;
    let index,commands,changed=false;
    const link=reference||((target,label)=>noteReference((index??=noteIndex(false)).resolve,target,label,true));
    const {EditorView,EditorState,Prec,keymap,history,historyKeymap,defaultKeymap,placeholder}=pageCM;
    const view=new EditorView({
      parent:host,
      doc:source.doc,
      selection:{anchor:source.doc.length},
      extensions:[
        source.lines,history(),liveMarkdown(link),EditorView.lineWrapping,
        placeholder('Start writing or type / for commands'),
        EditorView.contentAttributes.of({id:'pg-input','aria-label':'Page text',spellcheck:'true'}),
        EditorState.transactionFilter.of(tr=>{
          if(!tr.docChanged||tr.newDoc.length<=20000&&!tr.startState.field(source.lines).breaks||
             source.markdown(tr.state).length<=20000)return tr;
          announce('This would exceed 20,000 characters. Try a smaller section.');
          return [];
        }),
        // Only expand an explicit space typed on a new line. Pasted notes
        // and code samples keep their literal brackets.
        EditorState.transactionFilter.of(tr=>{
          if(!tr.docChanged||!tr.isUserEvent('input.type')||!tr.newSelection.main.empty)return tr;
          const at=tr.newSelection.main.head;
          if(at<3||tr.newDoc.sliceString(at-1,at)!==' ')return tr;
          const line=tr.newDoc.lineAt(at);
          if(line.to!==at||!/^\[ ?\] $/.test(line.text)||inPageCode(tr.newDoc.sliceString(0,at)))return tr;
          return [tr,{sequential:true,changes:{from:line.from,to:at,insert:'- [ ] '},selection:{anchor:line.from+6}}];
        }),
        Prec.highest(EditorView.domEventHandlers({
          keydown(event){
            if(event.isComposing||event.keyCode===229)return false;
            if(commands.keydown(event))return true;
            if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='s'){
              flushPageSave();return true;
            }
            if(event.key==='Escape'){
              event.stopPropagation();view.contentDOM.blur();return true;
            }
            return false;
          },
          beforeinput:event=>commands.beforeInput(event)
        })),
        keymap.of([...historyKeymap,...defaultKeymap]),
        EditorView.updateListener.of(update=>{
          if(!current())return;
          if(update.docChanged){
            const note=source.markdown(update.state);
            if(note!==p.pages[id].note){
              p.pages[id].note=note;p.pages[id].editedAt=Date.now();
              changed=true;
              syncCapturedTitle(id);
              onText?.(note);
              queuePageSave();
              if(note.length>=19500||work.querySelector('.pg-status')?.textContent.includes('/'))pageSaveStatus();
            }
          }
          commands?.update(update);
        })
      ]
    });
    const input=view.contentDOM;
    commands=pageCommands(view,id,current);
    mountPageTitle(id,view,current,onRename,()=>{
      onFormat?.();
      index=null;
      view.dispatch({effects:refreshPageLinksEffect.of(null)});
    });
    input.addEventListener('blur',()=>{
      commands.close();
      flushPageSave();
      if(changed)afterPageBlur(()=>{
        if(current()&&changed){changed=false;onFormat?.();}
      });
    });
    const surface=host.closest('.pg-writing');
    surface.onclick=event=>{
      if(event.target===surface||event.target===host)view.focus();
    };
    // A reader, a grid and a board share this one editor. Release its
    // observers whenever its host is replaced, even on a workspace switch.
    const observer=new MutationObserver(()=>{if(!host.isConnected)closePageEditor?.();});
    observer.observe(work,{childList:true,subtree:true});
    closePageEditor=()=>{
      closePageEditor=null;
      observer.disconnect();
      commands.close();
      view.destroy();
    };
    syncCapturedTitle(id);
    pageSaveStatus();
  }
