  const backupScene=step=>'<svg class="bg-scene" viewBox="0 0 116 104" aria-hidden="true">'+
      '<circle cx="56" cy="52" r="48" fill="var(--soft)"/>'+
      '<path d="M12 35h34l8 8h46v44H12z" fill="var(--primary)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'+
      '<g class="bg-sheet"><path d="M32 17h34l15 15v46H32z" fill="var(--paper)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'+
      '<path d="M66 17v15h15M42 43h28m-28 8h17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'+
      '<path d="M42 26h8v5h-8zm10 0h6v8h-6zm-10 7h8v5h-8zm10 3h6v2h-6z" fill="var(--primary)"/></g>'+
      '<path d="M12 87l5-32q1-3 4-3h24l7 7h51l-5 28z" fill="var(--paper)" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'+
      '<path d="M13 86l4-23h84l-4 23z" fill="var(--primary)" opacity=".22"/>'+
      '<circle cx="88" cy="76" r="18" fill="var(--primary)" stroke="var(--paper)" stroke-width="3"/>'+
      '<path d="'+['M88 67v14m-6-6 6 6 6-6','M83 75v-4a5 5 0 0 1 10 0v4m-12 0h14v9h-14z','M80 76l5 5 10-11'][step]+
      '" fill="none" stroke="var(--bt-on-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // A local walkthrough. Only the reviewed import path can change the library.
  function backupGuide(fromData){
    modal('Local backup guide','<div id="backup-guide"></div>');
    const guide=dialog.querySelector('#backup-guide');
    const action=(key,label,style='',pressed)=>button('bg',key,label,style,pressed);
    const names=['Download','Store','Check'];
    let requested=null,checked=null,mode='manual';
    const prompt='Let me choose a Bengkel JSON file and a private local folder. Make a dated copy there. Don’t inspect the contents, upload or overwrite files. Tell me the new file path.';
    const intro=(step,title,body)=>'<div class="bg-intro">'+backupScene(step)+'<div><h3 tabindex="-1">'+title+'</h3><p>'+body+'</p></div></div>';
    const actions=items=>'<div class="bg-actions">'+items+'</div>';
    const note=text=>'<p class="bg-note">'+icon('lock')+text+'</p>';
    const card=(glyph,title,detail)=>'<div class="bg-card">'+icon(glyph)+'<div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div></div>';
    const back=action('back',icon('left')+'Back');
    async function sameFile(a,b,current){
      if(a.size!==b.size)return false;
      const block=1024*1024;
      for(let i=0;i<a.size;i+=block){
        if(!current())return false;
        const [x,y]=await Promise.all([a,b].map(async f=>new Uint8Array(await f.slice(i,i+block).arrayBuffer())));
        if(x.length!==y.length)return false;
        for(let j=0;j<x.length;j++)if(x[j]!==y[j])return false;
      }
      return true;
    }
    function downloadStep(){
      return intro(0,'Keep a separate copy',lifeHost?'Your workspace lives in a local database. A backup lets you take it to another device.':
        'Bengkel saves in this browser. Clearing site data can erase your work.')+
        card('file',p.title,'One workspace · JSON backup')+
        '<p>Download a copy to store yourself or with help from a desktop AI agent.</p>'+
        note('Keep this file private. It can include notes, customer records, images and chat history.')+
        (p.live?'':'<small>This example leaves out the simulated till and sample leads.</small>')+
        button('daily-backups','guide',icon('clock')+'Daily folder backups'+icon('right'),'cc-outline')+
        '<p role="alert"></p>'+
        actions(action('exit',icon('left')+(fromData?'Data & kits':'Settings'))+action('download',icon('drawer')+'Download backup','cc-primary'));
    }
    function storeStep(){
      return intro(1,'Choose a private folder',requested?'Find <b>'+esc(requested.name)+'</b> in Downloads or your chosen folder.':'Start with a Bengkel JSON file you already downloaded.')+
        '<div class="bg-modes" role="group" aria-label="How to store your copy">'+
        action('manual',icon('person')+'By myself','',mode==='manual')+action('ai',icon('bubble')+'With AI','',mode==='ai')+'</div>'+
        (mode==='manual'?'<ol><li>Open Finder, File Explorer or Files on your phone.</li>'+
          '<li>Copy the JSON file into a folder like <b>Bengkel Backups</b>. Choose a folder outside cloud sync to keep it local.</li>'+
          '<li>Keep the date and <b>.json</b> ending. Make a fresh copy after important edits.</li></ol>':
          '<div class="bg-ai"><p>On the computer with the file, paste this into a trusted agent with file access. Never attach the backup to a chat.</p>'+
          '<textarea id="bg-prompt" aria-label="Instructions for your desktop agent" readonly rows="4">'+esc(prompt)+'</textarea>'+
          '<div class="bg-copy">'+action('copy','Copy instructions','cc-outline')+'<small role="status">Only the instructions are copied.</small></div></div>')+
        actions(back+action('next','Check the file'+icon('right'),'cc-primary'));
    }
    function checkStep(){
      return intro(2,'Try opening your backup','Select the JSON file from your backup folder. Bengkel checks it on this device without restoring it.')+
        '<label class="bg-pick">'+icon('file')+'Choose a JSON file<input id="bg-file" type="file" accept=".json,application/json"></label>'+
        '<p role="alert"></p><div role="status"></div>'+
        '<p>To recover work later, go to <b>Settings → Data & kits</b>, choose the backup and select <b>Restore copy</b>. Your original stays in place.</p>'+
        '<small>This file won’t update on its own. Download a new copy after important changes.</small>'+
        actions(back+'<button type="button" data-bg="restore" class="cc-outline" hidden>Review restore</button>'+action('done','Done','cc-primary'));
    }
    function show(step,focusMode=false){
      checked=null;
      guide.innerHTML='<div class="bg-steps" role="group" aria-label="Backup steps">'+
        names.map((name,i)=>action(String(i),'<b>'+(i+1)+'</b>'+name,'',i===step)).join('')+'</div>'+
        '<div class="bg-content">'+[downloadStep,storeStep,checkStep][step]()+'</div>';
      if(focusMode)guide.querySelector('[data-bg="'+mode+'"]').focus({preventScroll:true});
      else{
        guide.querySelector('h3').focus({preventScroll:true});
        dialog.scrollTop=0;
      }
    }
    guide.addEventListener('click',async event=>{
      const key=event.target.closest('[data-bg]')?.dataset.bg;
      if(key===undefined)return;
      if(key==='exit')return fromData?lifeData():preferences();
      if(key==='done')return dialog.close();
      if(key==='back')return show(guide.querySelector('#bg-file')?1:0);
      if(key==='next')return show(2);
      if(key==='manual'||key==='ai'){mode=key;return show(1,true);}
      if(key==='download'){
        const trigger=event.target.closest('[data-bg]'),error=guide.querySelector('[role=alert]');
        error.textContent='';
        trigger.disabled=true;
        const label=trigger.innerHTML;
        trigger.textContent='Preparing backup…';
        try{
          const result=await dbArchive.download();
          if(!dialog.open||!guide.isConnected)return;
          requested=result;
          if(trigger.isConnected)show(1);
        }catch{
          trigger.disabled=false;trigger.innerHTML=label;
          error.textContent='Could not prepare this backup. Keep the workspace open and try again.';
        }
        return;
      }
      if(key==='copy'){
        const field=guide.querySelector('#bg-prompt'),status=guide.querySelector('[role=status]');
        try{
          await navigator.clipboard.writeText(prompt);
          status.textContent='Copied. Paste into your desktop agent.';
        }catch{
          if(!dialog.open||!field.isConnected)return;
          field.focus();field.select();
          status.textContent='Select Copy on your device, or press ⌘C or Ctrl+C.';
        }
        return;
      }
      if(key==='restore'&&checked)return lifeReviewRestore(checked);
      if(/^[012]$/.test(key))show(Number(key));
    });
    guide.addEventListener('change',async event=>{
      const picker=event.target;
      if(picker.id!=='bg-file'||!picker.files.length)return;
      const file=picker.files[0],error=guide.querySelector('[role=alert]'),status=guide.querySelector('[role=status]');
      const restore=guide.querySelector('[data-bg=restore]');
      const current=()=>dialog.open&&picker.isConnected&&picker.files[0]===file;
      checked=null;restore.hidden=true;error.textContent='';
      status.textContent='Checking file…';
      try{
        const data=await dbArchive.open(file,(read,size)=>{
          if(!current())throw new DOMException('Cancelled','AbortError');
          status.textContent='Checking file… '+Math.floor(read*100/size)+'%';
        });
        if(!current())return;
        if(data.format!=='bengkel.workspace/3')throw Error('Choose a workspace backup.');
        if(requested)status.textContent='Comparing files…';
        const matches=requested&&await sameFile(requested.file,file,current);
        if(!current())return;
        checked=data;
        status.innerHTML=card('tick',data.title,matches?'Matches the copy you just downloaded.':requested?
          'This backup opens, but it differs from the one you just downloaded.':'Bengkel can read this backup.');
        restore.hidden=false;
      }catch{
        if(!current())return;
        status.textContent='';picker.value='';
        error.textContent='This file didn’t pass the check. Choose a Bengkel workspace JSON backup or download a new copy.';
      }
    });
    dialog.addEventListener('close',()=>{checked=null;requested=null;},{once:true});
    show(0);
  }
  dialog.addEventListener('click',event=>{
    const entry=event.target.closest('[data-backup-guide]');
    if(entry)backupGuide(entry.dataset.backupGuide==='data');
  });
