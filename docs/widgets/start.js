  // First launch is intentionally independent of profile setup and assistants.
  const startThemes={
    clean:['Light','light','plain'],
    dark:['Dark','dark','plain'],
    koi:['Koi pond','light','pond'],
    lake:['KL lake','dark','lake'],
    bloom:['Wildflower','light','pond','bloom'],
    ribbon:['Pink Ribbon','light','pond','ribbon']
  };
  function themeGrid(active){
    const choices=Object.entries(startThemes).map(([key,[name]])=>
      button('start-theme',key,
        '<span class="start-view" aria-hidden="true"><i></i><i></i><i></i></span>'+
        '<span class="start-caption">'+name+icon(active===key?'tick':'arrow')+'</span>','start-choice',active?active===key:undefined)).join('');
    return '<div class="start-grid">'+choices+'</div>';
  }
  function startPicker(){
    welcome.classList.add('start-picker');
    welcome.innerHTML='<div class="brand">'+root.querySelector('#rail .brand').innerHTML+'</div>'+
      '<h1 id="ob-title">Choose a theme</h1><p>Pick one to start. You can change it in Settings.</p>'+
      themeGrid()+workspaceCreator.trigger('cc-outline wc-start')+
      button('start-widgets','',icon('home')+'Widget library','plain');
    welcome.querySelector('[data-start-widgets]').addEventListener('click',e=>{
      e.stopPropagation();
      packUI.openWidgets();
    });
    welcome.showModal();
  }
  function startWorkshop(choice){
    const look=startThemes[choice];
    closeSetup();
    if(p?.live){
      if(look)changeTheme(choice);
    }else{
      if(look)window.BengkelTheme.applyLook(look[1],look[3]);
      let name='My workshop',n=2;
      while(taken(name))name='My workshop '+n++;
      const key='desk-'+Date.now();
      register(key,'blank',name);
      openBlank(key,look?.[2]);
      save();
    }
    const heading=work.querySelector('.headline h1');
    if(heading){
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
    }
  }
  function openBlank(key,background='pond'){
    attach('inbox',plans[key]);
    choose(key,-1,()=>{
      p.panels=[['next'],['week'],[]];
      p.sidebarPins=[{page:'',key:'next'},{page:'',key:'week'}];
      p.layout.background=background;
    });
  }

  function themeChoices(){
    if(p.workspaceTheme)return modal('Workspace theme',
      '<p>These choices apply only to this workspace. Switch to the browser theme to use and customise shared settings.</p>'+
      themeGrid(p.workspaceTheme)+'<div class="actions">'+
      button('shared-theme','',icon('layout')+'Use browser theme','cc-outline')+'</div>');
    modal('Themes',themeGrid()+'<div class="actions">'+
      button('bt-open','',icon('layout')+'Customise theme','cc-outline')+'</div>');
  }
  // The Personalise editor can contain an unsaved name or photo. Keep it
  // intact if its Themes shortcut is used on a workspace with a local look.
  window.addEventListener('bengkel-workspacethemes',()=>{
    const editor=dialog.open&&dialog.querySelector('.pc-editor [role=status]');
    if(editor)editor.textContent='Finish editing, then open Settings → Themes to change this workspace’s theme.';
    else themeChoices();
  });
  function setWorkspaceLook(choice){
    const previous=p.workspaceTheme,pages=p.pages,entry=lifeStore.desks[p.key];
    const priorBackground=startThemes[previous][2];
    const background=choice?startThemes[choice][2]:'pond';
    // Update matching page scenery together. Individually chosen scenes and
    // private photos remain in their pages when switching the workspace look.
    p.workspaceTheme=choice;
    p.pages={...pages};
    for(const [id,page] of Object.entries(pages)){
      if(page.layout.background===priorBackground)p.pages[id]={...page,layout:{...page.layout,background}};
    }
    const layout=p.layout.background===priorBackground?{...p.layout,background}:p.layout;
    const problem=storeCentre(p.title,layout,p.appearance);
    if(problem){
      Object.assign(p,{workspaceTheme:previous,pages});
      if(entry)lifeStore.desks[p.key]=entry;
      else delete lifeStore.desks[p.key];
      return modal('Could not change theme','<p>'+esc(problem)+'</p>');
    }
    window.BengkelTheme.workspace(choice);
    dialog.close();render();
    if(choice)announce(startThemes[choice][0]+' applied to this workspace');
    else window.BengkelTheme.open();
  }
  dialog.addEventListener('click',e=>{
    if(p?.workspaceTheme&&e.target.closest('[data-shared-theme]'))setWorkspaceLook('');
  });
  function changeTheme(choice){
    if(p.workspaceTheme)return setWorkspaceLook(choice);
    const [name,mode,background,preset]=startThemes[choice];
    const problem=storeCentre(p.title,{...p.layout,background},p.appearance);
    if(problem)return modal('Could not change theme','<p>'+esc(problem)+'</p>');
    window.BengkelTheme.applyLook(mode,preset);
    dialog.close();render();
    announce(name+' theme applied');
  }

  function preferences(){
    const item=(action,symbol,label,value='')=>
      button(action,value,icon(symbol)+'<span>'+esc(label)+'</span>'+icon('right'),'pref-item');
    const group=(name,items)=>'<section><h3>'+name+'</h3>'+items+'</section>';
    const samples=Object.keys(templates).filter(k=>Object.hasOwn(lifeStore.desks,k));
    modal('Settings','<div class="pref-list">'+
      group('Workspace',item('themes','palette','Themes')+item('profile','person','My profile')+
        item('newdesk','addDesk','New workspace')+item('import-pages','importPages','Import pages')+
        item('life-data','box','Data & kits')+item('daily-backups','clock','Daily backups')+
        item('backup-guide','drawer','Backup guide'))+
      group('Tools',item('brain-connections','nodes','API connections')+item('life-studio','board','Project studio')+
        item('modules','plus','Add module')+item('pk-widgets','home','Widget library')+item('pk-browse','templates','Template packs')+
        (marketHosted?item('market','shop','Kit marketplace','browse')+item('market','plus','Create kit','create'):'')+
        item('run','runFlow','Agent runs')+(!['map','layers'].includes(screen)?item('map','nodes','Architecture map'):''))+
      (samples.length?group('Saved examples',samples.map(k=>item('example-desk','layers',plans[k].title,k)).join('')):'')+
      '</div>');
  }
  paths.palette='M12 3a9 9 0 1 0 0 18c3 0 3-3 2-4.5S14 14 16 14h2q3 0 3-3a9 9 0 0 0-9-8M7 11h.5M10 7h.5M15 8h.5M7 15h.5';
  paths.preferences='M4.5 9 3 7l3-3 2 1.5 2-.8.5-2.2h3l.5 2.2 2 .8L18 4l3 3-1.5 2 .8 2 2.2.5v2l-2.2.5-.8 2 1.5 2-3 3-2-1.5-2 .8-.5 2.2h-3l-.5-2.2-2-.8L6 21l-3-3 1.5-2-.8-2-2.2-.5v-2l2.2-.5zM15.5 12.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0';
  paths.importPages='M12 15V3M7 8l5-5 5 5M4 14v6h16v-6';
