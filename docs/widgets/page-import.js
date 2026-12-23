  root.addEventListener('click',event=>{
    if(!event.target.closest('[data-import-pages]'))return;
    if(draft)return announce('Finish editing the layout first.');
    const owner=p;
    modal('Import pages',
      '<div class="pg-import"><p>Each file becomes an editable page in <b>'+esc(p.title)+'</b>. '+
      'Existing pages stay intact. Duplicate names get a number.</p>'+
      '<label>Markdown or plain text<input id="page-files" type="file" multiple accept=".md,.markdown,.txt" '+
      'aria-describedby="page-import-hint page-import-error"></label>'+
      '<small id="page-import-hint">Choose one or more UTF-8 files. Each page can hold up to 20,000 characters.</small>'+
      '<small role="status"></small><small id="page-import-error" role="alert"></small></div>');
    const picker=dialog.querySelector('#page-files');
    const status=dialog.querySelector('.pg-import [role=status]');
    const error=dialog.querySelector('#page-import-error');
    picker.onchange=async()=>{
      const files=[...picker.files];
      if(!files.length||picker.disabled)return;
      picker.disabled=true;
      error.textContent='';
      const fail=message=>{
        status.textContent='';
        error.textContent=message+' No pages were imported.';
        picker.value='';
        picker.disabled=false;
        picker.focus();
      };

      // Read the whole selection before committing a single workspace change.
      const decoder=new TextDecoder('utf-8',{fatal:true});
      const entries=[];
      let bytes=0;
      for(const file of files){
        const stem=file.name.replace(/\.(?:md|markdown|txt)$/i,'');
        if(stem===file.name)return fail(file.name+' needs a .md, .markdown or .txt extension.');
        const tooLong=()=>fail(file.name+' exceeds 20,000 characters. Split it into smaller files.');
        // At most three UTF-8 bytes per UTF-16 unit, plus a BOM. A Markdown file may
        // also carry a generated title line (2 + 48 units at 3 bytes, two CRLF pairs).
        if(file.size>(/\.(?:md|markdown)$/i.test(file.name)?60160:60003))return tooLong();
        bytes+=file.size;
        if(bytes>lifeLimit)return fail('This selection is too large to send at once. Import fewer files together.');
        status.textContent='Reading file '+(entries.length+1)+' of '+files.length+'…';
        let note;
        try{note=decoder.decode(await file.arrayBuffer());}
        catch{return fail('Could not read '+file.name+'. Choose a UTF-8 text file.');}
        if(!dialog.open||!picker.isConnected||p!==owner||draft)return;
        if(/[\x00-\x08\x0E-\x1F]/.test(note))return fail(file.name+' contains binary data. Choose a text file.');
        let name=stem.replace(/[\x00-\x1F]/g,' ').trim()||'Untitled';
        // A Markdown file opening with an H1 that matches its filename (spaces
        // and underscores alike) supplies the page title; that one line, plus
        // one separating blank line, is not repeated in the body. Others stay verbatim.
        const h1=/\.(?:md|markdown)$/i.test(file.name)&&/^\uFEFF?#[ \t]+([^\r\n]*?)[ \t]*(?:\r\n|\r|\n|$)(?:\r\n|\r|\n)?/.exec(note);
        const same=s=>s.replace(/[_\s]+/g,' ').trim().normalize().toLowerCase();
        let heading='';
        if(h1&&h1[1].length<=48&&h1[1].replace(/[\x00-\x1F]/g,' ').trim()&&same(h1[1])===same(name)){
          name=h1[1].replace(/[\x00-\x1F]/g,' ').trim();
          heading=h1[0];
        }
        // The 20,000 character limit applies to the body left after the
        // recognized title line is converted into the page name.
        if(note.length-heading.length>20000)return tooLong();
        entries.push({name,note,heading,file});
      }

      const pages={...p.pages},normal=name=>name.normalize().toLowerCase();
      const taken=new Set(Object.keys(pages).filter(isChild).map(id=>normal(pages[id].title)));
      let first;
      for(const {name,note,heading,file} of entries){
        let title;
        for(let n=1;;n++){
          const suffix=n===1?'':' ('+n+')';
          title=name.slice(0,48-suffix.length).replace(/[\uD800-\uDBFF]$/,'').trimEnd()+suffix;
          if(!taken.has(normal(title)))break;
        }
        taken.add(normal(title));
        const id='page-'+lifeId();
        first??=id;
        // Numbering a duplicate may truncate its title. Keep the full original
        // heading whenever it cannot be represented by the new page name.
        const body=heading&&title.startsWith(name)?note.slice(heading.length):note;
        // A numbered duplicate may keep its heading in the body; never truncate it.
        if(body.length>20000)return fail(file.name+' exceeds 20,000 characters. Split it into smaller files.');
        pages[id]={...newPageDesk(),title,parent:'',note:body};
      }
      const config={...lifeConfig(),pages};
      const desks={...lifeStore.desks,[p.key]:{title:p.title,starter:p.starter,config}};
      if(new Blob([JSON.stringify({...lifeStore,desks})]).size>lifeLimit-16384){
        return fail('There is not enough space in this library. Try fewer files.');
      }
      if(!storePages(pages))return fail(lifeProblem||'Could not save pages. Try again.');
      openPage(first);
      announce(entries.length===1?'Page imported':entries.length+' pages imported');
    };
  });
