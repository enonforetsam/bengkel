/* Bengkel quick-capture */
  const quickCapture=(()=>{
    const LIMIT=20000,NAME=48,PREFIX='bengkel.quick-capture.draft.v1.',memory=new Map();
    let saving=false;
    const fmt=n=>n.toLocaleString('en');

    // Verbatim draft per live workspace key: sessionStorage first, in-memory fallback.
    // Drafts never touch app records (p.pages) until a successful save.
    const draftKey=owner=>PREFIX+String(owner&&owner.key!=null?owner.key:'');
    const draftStore=()=>{try{return window.sessionStorage||null;}catch(e){return null;}};
    function readDraft(owner){
      const k=draftKey(owner);
      try{const s=draftStore();if(s){const v=s.getItem(k);if(typeof v==='string')return v;}}catch(e){}
      return memory.get(k)||'';
    }
    function writeDraft(owner,text){
      const k=draftKey(owner);
      if(!text){clearDraft(owner);return;}
      memory.set(k,text);
      try{const s=draftStore();if(s)s.setItem(k,text);}catch(e){}
    }
    function clearDraft(owner){
      const k=draftKey(owner);
      memory.delete(k);
      try{const s=draftStore();if(s)s.removeItem(k);}catch(e){}
    }

    // First non-empty line, tidied, trimmed to a valid centre name (never splits an emoji).
    function titleFor(body){
      const line=(body.split(/\r\n|\r|\n/).find(l=>l.trim())||'')
        .replace(/^\s*(?:#{1,6}\s+|[-*+>]\s+|\d+[.)]\s+|\[[ xX]\]\s+)+/,'').replace(/\s+/g,' ').trim();
      let title=line;
      if(title.length>NAME){
        title='';
        for(const ch of line){if((title+ch).length>NAME-1)break;title+=ch;}
        title=title.trimEnd()+'…';
      }
      if(!validCentreName(title))title='Quick note';
      return title;
    }

    function blocked(){
      if(draft)return 'Finish editing the layout first.';
      if(!p||!p.live)return 'Quick capture works in your live workspace.';
      if(lifeProblem)return lifeProblem;
      return '';
    }

    // Synchronous save only: no UI, no navigation, no refresh.
    function save(text){
      if(typeof text!=='string')return {error:'Write a note first.'};
      if(!text.trim())return {error:'Write a note first.'};
      if(text.length>LIMIT)return {error:'Notes can be up to '+fmt(LIMIT)+' characters. This one is '+fmt(text.length)+'.'};
      const stop=blocked();
      if(stop)return {error:stop};
      try{
        flushPageSave();
        const id='page-'+lifeId();
        const page={...newPageDesk(),title:titleFor(text),parent:'',note:text,capturedAt:Date.now()};
        if(storePages({...p.pages,[id]:page})===false)return {error:lifeProblem||'Could not save this note. Your text is kept.'};
        return {id};
      }catch(e){
        return {error:lifeProblem||'Could not save this note. Your text is kept.'};
      }
    }

    function refresh(){
      pageMenu();
      if(screen==='notes')refreshPageLinks();
      refreshNoteWidgets();
    }

    function open(){
      const open=dialog.open&&dialog.querySelector('[data-qc-text]');
      if(open){open.focus();return;}
      const stop=blocked();
      if(stop)return announce(stop);
      const owner=p;
      modal('Quick capture','<form class="qc" novalidate>'+
        '<label class="qc-label" for="qc-text">Note</label>'+
        '<textarea id="qc-text" class="qc-text" data-qc-text rows="8" spellcheck="true" autocomplete="off" '+
        'placeholder="Write anything. Saved as a note." aria-describedby="qc-count qc-error"></textarea>'+
        '<div class="qc-meta"><small id="qc-error" class="qc-error" role="alert" data-qc-error></small>'+
        '<small id="qc-count" class="qc-count" data-qc-count></small></div>'+
        '<div class="actions qc-actions"><button type="button" class="plain" data-qc-cancel title="Discard this draft and close">Cancel</button>'+
        '<button type="submit" class="cc-primary" data-qc-save>Save note</button></div>'+
        '<small class="qc-hint">Closing keeps your draft. Cancel discards it.</small></form>');
      const form=dialog.querySelector('.qc'),box=form.querySelector('[data-qc-text]'),
        count=form.querySelector('[data-qc-count]'),err=form.querySelector('[data-qc-error]');
      box.value=readDraft(owner);
      const tally=()=>{
        const n=box.value.length;
        count.textContent=fmt(n)+' / '+fmt(LIMIT);
        count.classList.toggle('qc-near',n>LIMIT*0.9&&n<=LIMIT);
        count.classList.toggle('qc-over',n>LIMIT);
      };
      tally();
      box.addEventListener('input',()=>{
        writeDraft(owner,box.value);
        err.textContent='';box.removeAttribute('aria-invalid');tally();
      });
      const submit=()=>{
        if(saving)return;
        const fail=m=>{err.textContent=m;box.setAttribute('aria-invalid','true');box.focus();};
        if(owner!==p)return fail('The workspace changed. Reopen Quick capture to see your draft.');
        saving=true;
        let result;
        try{result=save(box.value);}finally{saving=false;}
        if(result.error)return fail(result.error);
        clearDraft(owner);
        dialog.close();
        refresh();
        announce('Note saved');
      };
      form.addEventListener('submit',e=>{e.preventDefault();submit();});
      box.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.isComposing){e.preventDefault();submit();}
      });
      form.querySelector('[data-qc-cancel]').addEventListener('click',()=>{
        clearDraft(owner);dialog.close();
      });
      box.focus();
      box.setSelectionRange(box.value.length,box.value.length);
    }
    return {open,save};
  })();
  function openQuickCapture(){return quickCapture.open();}
  function saveQuickCapture(text){return quickCapture.save(text);}
