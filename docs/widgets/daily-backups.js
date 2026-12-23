  // Folder access belongs to this browser profile and library. It must never
  // travel with a restored workspace, shared kit or assistant request.
  const dailyBackups=(()=>{
    const access={mode:'readwrite'};
    let supported=false;
    try{supported=!!(window.showDirectoryPicker&&window.indexedDB&&navigator.locks&&crypto.subtle)}catch{}
    let record,db,channel,timer,started=false,running=false,paused=false,problem='',message='';
    const scope=()=>lifePending+(location.protocol==='file:'?location.pathname:'');
    const personal=key=>/^desk-[0-9]+$/.test(key);
    const pending=()=>lifeProblem||lifeWriting||lifeNext||pageSaveTimer||localStorage.getItem(lifePending);
    async function settings(value){
      if(!db){
        db=await new Promise((resolve,reject)=>{
          const open=indexedDB.open('bengkel-folder-backups',1);
          open.onupgradeneeded=()=>open.result.createObjectStore('folders');
          open.onsuccess=()=>resolve(open.result);
          open.onerror=open.onblocked=()=>reject(Error('settings'));
        });
        db.onversionchange=()=>{db.close();db=null};
      }
      const key=scope(),read=value===undefined;
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('folders',read?'readonly':'readwrite'),store=tx.objectStore('folders');
        const req=read?store.get(key):value?store.put(value,key):store.delete(key);
        tx.oncomplete=()=>resolve(read?req.result:value);
        tx.onerror=tx.onabort=()=>reject(Error('settings'));
      });
    }

    // Verify the actual bytes after close, including on a manual recheck. If a
    // prior file disappeared or was changed, preserve it and write a fresh one.
    async function digest(file){
      // Bound memory even when the desktop export contains large tables.
      const block=4*1024*1024,parts=[];
      for(let start=0;start<file.size;start+=block){
        const bytes=await file.slice(start,start+block).arrayBuffer();
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        parts.push(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''));
      }
      return parts.join('');
    }
    async function matches(handle,hash,size){
      const file=await handle.getFile();
      return file.size===size&&await digest(file)===hash;
    }
    async function writeCopy(key,desk,day,manual,revision){
      const {folder,copies}=record,previous=copies[key];
      const view=localStorage.getItem(lifePending+'.view.'+key);
      if(Object.hasOwn(views,view))desk.config.view=view;
      const file=await dbArchive.file(portableWorkspace(desk),revision);
      const hash=await digest(file);
      if(previous?.hash===hash){
        if(!manual&&record.day===day)return false;
        try{
          if(await matches(await folder.getFileHandle(previous.name),hash,file.size))return false;
        }catch(e){if(e.name!=='NotFoundError')throw e}
      }
      await dbArchive.open(file);
      const title=desk.title.replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,40)||'Workspace';
      const name='Bengkel-'+day+'-'+title+'-'+lifeId().slice(0,16)+'.json';
      const handle=await folder.getFileHandle(name,{create:true});
      const writer=await handle.createWritable();
      try{await writer.write(file);await writer.close()}
      catch(e){await writer.abort().catch(()=>{});throw e}
      if(!await matches(handle,hash,file.size))throw Error('verify');
      copies[key]={day,hash,name};
      record.last=Date.now();
      await settings(record);
      return true;
    }
    function due(day){
      if(record.day!==day)return true;
      if(record.revision===lifeRevision)return false;
      return Object.keys(lifeStore.desks).some(k=>personal(k)&&record.copies[k]?.day!==day);
    }
    async function backup(manual){
      if(!record)return;
      paused=await record.folder.queryPermission(access)!=='granted';
      if(paused)return;
      const day=lifeDate();
      if(!manual&&!due(day))return;
      if(pending()){
        message='Waiting for your changes to finish saving.';
        return;
      }
      // Read committed data, including workspaces that haven't been opened.
      const {revision,payload}=await lifeExchange();
      if(pending()||revision!==lifeRevision){
        message='Waiting for the latest saved version. Reload if another window saved first.';
        return;
      }
      const desks=Object.entries(payload?.desks||{}).filter(([key])=>personal(key));
      let count=0;
      for(const [key,desk] of desks){
        if(!manual&&record.copies[key]?.day===day)continue;
        try{if(await writeCopy(key,desk,day,manual,revision))count++}
        catch(e){
          if(e.name==='NotAllowedError')throw e;
          problem='Couldn’t verify every workspace. Check the folder and free space, then try again.';
        }
      }
      if(problem)return;
      record.day=day;record.revision=revision;
      await settings(record);
      message=!desks.length?'Ready for your first personal workspace.':count?
        (count===1?'1 new backup verified.':count+' new backups verified.'):manual?'Checked your files. No changes to back up.':'';
    }
    async function run(action='auto'){
      if(!supported||!lifeStarted||!lifePending||running)return;
      running=true;
      const panel=dialog.querySelector('#daily-backups');
      const userAction=action!=='auto'&&action!=='open';
      let folder;
      try{
        // Both prompts require a direct user gesture. Automatic checks only query.
        if(action==='choose')folder=await window.showDirectoryPicker({...access,id:'bengkel-backups'});
        if(action==='reconnect')await record.folder.requestPermission(access);
        if(panel&&userAction)paint(true);
        await navigator.locks.request('bengkel-backups:'+scope(),async()=>{
          if(action==='stop'){
            await settings(null);
            record=null;paused=false;problem='';
            message='Daily backups are off. Your files are still in the folder.';
            channel?.postMessage('changed');
            return;
          }
          record=await settings();
          paused=false;problem='';message='';
          if(folder&&(!record||!await record.folder.isSameEntry(folder))){
            record=await settings({folder,copies:{}});
            channel?.postMessage('changed');
          }
          await backup(action!=='auto'&&action!=='open');
        });
      }catch(e){
        if(e.name==='AbortError'&&action==='choose')return;
        if(record&&e.name==='NotAllowedError'&&action!=='choose')paused=true;
        else problem='Couldn’t access backup storage. Check your browser permissions or use a manual download.';
      }finally{
        running=false;
        paint(false);
        if(userAction&&panel?.isConnected&&dialog.open&&!dialog.contains(document.activeElement))
          panel.querySelector('.cc-primary')?.focus({preventScroll:true});
      }
    }
    function schedule(){
      if(!supported||!lifeStarted||!lifePending)return;
      if(!started){
        started=true;
        const wake=()=>{if(record)run()};
        if(window.BroadcastChannel){
          try{
            channel=new BroadcastChannel('bengkel-backups:'+scope());
            channel.onmessage=()=>run();
          }catch{}
        }
        window.addEventListener('focus',wake);
        document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
        setInterval(wake,60000);
        run();
      }else if(record&&!paused&&!lifeWriting&&!lifeNext&&!pageSaveTimer&&!lifeProblem&&due(lifeDate())){
        clearTimeout(timer);
        timer=setTimeout(()=>run(),1500);
      }
    }
    function paint(busy){
      let notice=document.getElementById('daily-warning');
      if(!notice&&record&&(paused||problem)){
        notice=document.createElement('button');
        notice.id='daily-warning';notice.type='button';
        notice.onclick=()=>show(false);
        document.getElementById('life-warning').after(notice);
      }
      if(notice){
        notice.hidden=!(record&&(paused||problem));
        notice.textContent=paused?'Daily backups paused · Reconnect folder':'Check daily backups';
      }
      const panel=dialog.querySelector('#daily-backups');
      if(!panel||!dialog.open)return;
      const prior=panel.contains(document.activeElement)?document.activeElement.dataset.daily:null;
      const action=(key,label,style='')=>button('daily',key,label,style);
      const heading=!supported?'Download a copy instead':!record?'Choose a folder once':
        paused?'Reconnect your folder':problem?'Check your backups':'Daily backups are on';
      const description=!supported?'This browser can’t save to a folder automatically. Try desktop Chrome or Edge, or use the manual guide.':
        !record?'Bengkel saves a dated file for each personal workspace, including future ones. Examples are skipped.':
        paused?'Your browser needs permission to write here again.':'All personal workspaces are included. Each changed workspace gets its own file.';
      const status=busy?'Checking your backups…':problem||message;
      const stamp=record?.last?new Date(record.last).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'';
      const back=panel.dataset.from==='guide'?'Backup guide':'Settings';
      const contents='<div class="daily-intro">'+backupScene(record&&!paused&&!problem?2:1)+
        '<div><h3>'+heading+'</h3><p>'+description+'</p></div></div>'+
        (record?'<div class="daily-folder">'+icon('drawer')+'<div><strong>'+esc(record.folder.name)+'</strong>'+
          '<small>'+(stamp?'Last verified copy · '+esc(stamp):'No verified copies yet')+'</small></div></div>':'')+
        (supported?'<div class="daily-detail">'+icon('clock')+'<p>'+(record?'Bengkel backs up changes once a day.':'The first backup starts right away. After that, Bengkel backs up changes once a day.')+' If Bengkel is closed, it catches up next time you open it.</p></div>'+
          '<div class="daily-detail">'+icon('lock')+'<p>'+(record?
            'Files are unencrypted. Turning backups off leaves earlier copies in place.':
            'Choose a private folder outside cloud sync. Files are unencrypted and may include notes, customer records and chats.')+'</p></div>'+
          (!record?'<small>If asked, allow access on every visit to keep backups automatic.</small>':''):'')+
        '<p role="status"'+(problem?' class="daily-error"':'')+'>'+esc(status)+'</p>'+
        (record?'<div class="daily-tools">'+action('choose','Change folder','cc-outline')+action('stop','Turn off','cc-outline')+'</div>':'')+
        action('closed',icon('clock')+'Back up when Bengkel is closed'+icon('right'),'daily-link')+
        '<div class="daily-actions">'+(supported||panel.dataset.from!=='guide'?action('back',icon('left')+back):'')+(!supported?
          action('guide','Manual backup','cc-primary'):!record?action('choose',icon('drawer')+'Choose folder','cc-primary'):
          paused?action('reconnect','Reconnect folder','cc-primary'):action('now',icon('drawer')+'Back up now','cc-primary'))+'</div>';
      if(panel.innerHTML===contents)return;
      panel.innerHTML=contents;
      if(busy)for(const control of panel.querySelectorAll('button'))control.disabled=true;
      if(prior&&!busy)(panel.querySelector('[data-daily="'+prior+'"]')||panel.querySelector('.cc-primary')).focus({preventScroll:true});
    }
    function show(guide){
      if(!lifePending)supported=false;
      modal('Daily backups','<div id="daily-backups" data-from="'+(guide?'guide':'settings')+'"></div>');
      paint(supported);
      run('open');
    }
    // This panel only explains setup. A webpage can't install a background job.
    function closedGuide(from,server=false){
      const tab=(id,label,active)=>button('daily',id,label,active?'cc-outline':'',active);
      const route=server?
        '<li>Use the private Workshop on your own Linux server. Keep it accessible through your SSH tunnel.</li>'+
        '<li>From the Bengkel repository on that server, run this as the Workshop user for the default data directory.'+
        '<code>python3 -I -B app/hermes/workshop_backups.py enable --folder &quot;$HOME/Bengkel Backups&quot;</code></li>'+
        '<li>Check the first copy on the server. The user’s systemd timer must stay active after logout. Use <b>status</b> or <b>disable</b> in place of <b>enable --folder …</b> to check or stop it.</li>':
        '<li>Open the installed Bengkel Workshop app on your Mac. Keep the app in a permanent location.</li>'+
        '<li>In the Mac menu bar, choose <b>Bengkel → Background backups… → Choose Folder…</b> Select a private folder outside cloud sync.</li>'+
        '<li>Check the first backup in the same menu. You can quit Bengkel. Stay signed in to your Mac or let it catch up at login.</li>';
      modal('Back up when Bengkel is closed','<div id="daily-closed" data-from="'+from+'">'+
        '<p>The installed Workshop can save a copy at 8 pm local time, even after you quit. Choose where your work lives.</p>'+
        '<div class="daily-tools" role="group" aria-label="Workshop location">'+
        tab('mac','On my Mac',!server)+tab('vps','On my VPS',server)+'</div>'+
        '<ol>'+route+'</ol>'+
        '<p><b>Moving from a browser?</b> Download each workspace in Data &amp; kits, then use <b>Restore copy</b> in the installed Workshop. Keep working there. Browser saves won’t sync across.</p>'+
        '<small>All personal workspaces from every profile in that installation are included. The files are unencrypted. Browser folder backups remain separate.</small>'+
        '<div class="daily-actions">'+button('daily','return',icon('left')+'Daily backups')+
        button('daily','done','Done','cc-primary')+'</div></div>');
    }
    dialog.addEventListener('click',event=>{
      const button=event.target.closest('[data-daily-backups],[data-daily]');
      if(!button)return;
      if(button.hasAttribute('data-daily-backups'))return show(button.dataset.dailyBackups==='guide');
      const action=button.dataset.daily;
      if(action==='closed')return closedGuide(button.closest('#daily-backups').dataset.from,!!document.querySelector('meta[name=bengkel-storage-only]'));
      if(action==='mac'||action==='vps'){
        closedGuide(button.closest('#daily-closed').dataset.from,action==='vps');
        return dialog.querySelector('[data-daily="'+action+'"]').focus();
      }
      if(action==='return')return show(button.closest('#daily-closed').dataset.from==='guide');
      if(action==='done')return dialog.close();
      if(action==='guide')return backupGuide(false);
      if(action==='back')return button.closest('#daily-backups').dataset.from==='guide'?backupGuide(false):preferences();
      run(action);
    });
    return {schedule};
  })();
