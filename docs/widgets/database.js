// A workspace owns the records. Each placement selects one database and one
// saved view. Temporary search, pagination and calendar position stay local.
const databaseWidget=(()=>{
  const {limits}=dbModel;
  const pageSize=40,maxDatabases=50;
  const kinds={title:'Name',text:'Text',number:'Number',select:'Select',date:'Date',checkbox:'Checkbox',url:'URL'};
  const types={table:'table',list:'dbList',board:'board',calendar:'week'};
  Object.assign(paths,{
    dbList:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
    dbFilter:'M3 5h18M6 12h12M10 19h4',
    dbSort:'M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4',
    dbFields:'M3 4h18v16H3z M9 4v16M15 4v16',
    dbFind:'M18 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M16 15l5 6'
  });
  function reference(data){
    if(!data)return;
    if(![data.database,data.view].every(v=>typeof v==='string'&&/^[0-9a-f]{32}$/.test(v)))throw Error('Invalid database link.');
    return {database:data.database,view:data.view};
  }
  function validate(cfg){
    const raw=cfg.databases===undefined?[]:cfg.databases;
    if(!Array.isArray(raw)||raw.length>maxDatabases)throw Error('Invalid workspace databases.');
    const databases=raw.map(dbDisk.validate);
    if(new Set(databases.map(d=>d.id)).size!==databases.length)throw Error('Duplicate database.');
    for(const desk of [cfg,...Object.values(cfg.pages||{})]){
      for(const key of desk.panels?.flat()||[]){
        if(cardFor(key)?.key!=='database')continue;
        const ref=reference(desk.settings?.[key]?.content);
        if(ref&&!databases.find(db=>db.id===ref.database)?.views.some(v=>v.id===ref.view))
          throw Error('Missing database or saved view.');
      }
    }
    return databases;
  }
  const ui=new WeakMap();
  function state(key,ref){
    const desk=pageDesk();
    if(!ui.has(desk))ui.set(desk,new Map());
    const local=ui.get(desk);
    if(local.get(key)?.view!==ref.view)local.set(key,{view:ref.view,search:'',page:0,limit:24});
    return local.get(key);
  }
  const find=id=>p.databases.find(db=>db.id===id);
  const active=(db,ref)=>db.views.find(v=>v.id===ref.view)||db.views[0];
  const nameOf=n=>n.normalize().trim().toLowerCase();
  const count=n=>n.toLocaleString()+' record'+(n===1?'':'s');
  const act=(what,label,cls='plain',extra='')=>'<button type="button" data-db-act="'+what+'" class="'+cls+'" '+extra+'>'+label+'</button>';
  const opt=(val,label,selected)=>'<option value="'+esc(val)+'"'+(selected===val?' selected':'')+'>'+esc(label)+'</option>';
  function links(){
    return p.databases.map(d=>act('link',icon('table')+'<span>'+esc(d.name)+'</span><small>'+count(dbDisk.size(d))+'</small>'+icon('right'),
      'plain db-link','data-id="'+d.id+'"')).join('');
  }
  function chooser(key){
    const symbol=currentSettings()[key]?.appearance?.style==='3d'?widgetCharacter.panelArt:widgetCharacter.picture;
    return '<div class="db-start">'+symbol('database')+
      '<div><b>Start a database</b><p>Choose your own fields or start with a project tracker or contact list.</p></div>'+
      act('create',icon('plus')+'New database','cc-primary')+
      (p.live?act('design',icon('table')+'Design with AI','cc-outline'):'')+'</div>'+
      (p.databases.length?'<div class="db-links"><small>Use an existing database</small>'+links()+'</div>':'');
  }
  function results(db,v,s){
    if(!db.storage)return display(db,v,s,dbModel.windowed(db,v,s.search,s.page));
    const id=lifeId();
    // Capture this exact result container. A slower response must never
    // overwrite a newer search, a changed view, or a different workspace.
    queueMicrotask(async()=>{
      const node=work.querySelector('[data-db-request="'+id+'"]');
      if(!node)return;
      try{
        // Avoid queuing full scans of
        // short prefixes while the user is still typing a longer term.
        if(s.search.trim()&&Array.from(s.search.trim()).length<(lifeHost?3:4)){
          await new Promise(done=>setTimeout(done,140));
          if(!node.isConnected)return;
        }
        const result=await dbDisk.read(db,v,s);
        if(!node.isConnected||find(db.id)!==db)return;
        const records=new Map(),groups=new Map(),counts=new Map();
        const rows=result.rows.slice();
        for(const [key,group] of Object.entries(result.groups||{})){
          counts.set(key,group.count);
          groups.set(key,group.rows.map(r=>rows.push(r)-1));
        }
        for(const row of rows)records.set(row.id,row);
        s.records=records;
        const grouped=v.type==='board'||v.type==='calendar';
        node.parentElement.innerHTML=display({...db,rows},v,s,{length:result.count,
          rows:grouped?groups:rows,page:result.page||0,counts});
      }catch(e){
        if(node.isConnected)node.outerHTML='<div class="db-hint" role="alert">'+esc(e.message)+' '+act('retry','Retry','plain')+'</div>';
      }
    });
    return '<div role="status" data-db-request="'+id+'" class="db-pending">Loading records…</div>';
  }
  function display(db,v,s,result){
    const {rows:slice,length}=result,total=dbDisk.size(db);
    const paged=v.type==='table'||v.type==='list';
    s.page=result.page;
    const start=s.page*pageSize;
    const pages=paged&&length>pageSize;
    const jump=db.storage&&pages?'<label class="db-jump"><input aria-label="Page number" type="number" data-db-page min="1" max="'+Math.ceil(length/pageSize)+'" value="'+(s.page+1)+'"> / '+Math.ceil(length/pageSize).toLocaleString()+'</label>':'';
    const nav=pages?'<div class="db-pager">'+act('prev',icon('left'),'plain','aria-label="Previous records" '+(start?'':'disabled'))+
      (jump||'<small>'+(start+1)+'–'+(start+slice.length)+'</small>')+act('next',icon('right'),'plain','aria-label="Next records" '+(start+slice.length<length?'':'disabled'))+'</div>':'';
    const hint=!length&&total?'<p class="db-hint">No matching records. Try another search or change the filters.</p>':
      !total&&paged?'<div class="db-first">'+act('add-row',icon('plus')+'Add your first record')+'</div>':'';
    return dbViews.render(db,v,slice,s,result.counts)+hint+'<div class="db-bottom"><small role="status" data-db-count="'+length+'">'+
      (length===total?'':length.toLocaleString()+' of ')+count(total)+'</small>'+nav+
      act('export','Export CSV','plain',length?'':'disabled')+'</div>';
  }
  function content(key,ref){
    const db=find(ref?.database);
    if(!db)return chooser(key);
    const v=active(db,ref),s=state(key,ref);
    const tool=(action,glyph,label,n)=>act(action,icon(glyph)+label+(n?' · '+n:''),'plain'+(n?' db-on':''));
    return '<div class="db-head">'+act('choose','<span>'+esc(db.name)+'</span>'+icon('down'),'plain db-name','title="Switch or manage databases"')+
      '<div class="db-row-actions">'+(pagedTables?act('import-csv',icon('importPages')+'Import CSV','plain'):'')+act('add-row',icon('plus')+'New record','cc-primary')+'</div></div>'+
      '<div class="db-tabs" role="group" aria-label="Saved views">'+db.views.map(view=>act('view',icon(types[view.type])+'<span>'+esc(view.name)+'</span>',
        'plain','data-id="'+view.id+'" aria-pressed="'+(view.id===v.id)+'"')).join('')+
      act('add-view',icon('plus')+'View','plain','aria-label="Add view"')+'</div>'+
      '<div class="db-tools"><label>'+icon('dbFind')+'<input type="search" aria-label="Search records" data-db-search placeholder="Search records" value="'+esc(s.search)+'"></label>'+
      '<div>'+tool('filters','dbFilter','Filter',v.filters.length)+tool('sort-view','dbSort','Sort',v.sort.length)+tool('fields','dbFields','Fields')+
      act('options',icon('more'),'plain','aria-label="View options" title="View options"')+'</div></div>'+
      '<div class="db-results">'+results(db,v,s)+'</div>';
  }
  function body(key,ref){
    return '<div class="db-tool" data-db-key="'+key+'">'+content(key,ref)+'</div>';
  }
  function context(el){
    const panel=el.closest('[data-db-key]');
    if(!panel||draft||!work.contains(panel))return;
    const key=panel.dataset.dbKey,desk=pageDesk(),ref=desk.settings[key]?.content,db=find(ref?.database);
    return {key,panel,desk,db,v:db&&active(db,ref),s:db&&state(key,ref)};
  }
  // Replace widget interiors only. Never rebuild the board or page editor
  // while changing a view or typing in the search box.
  function refresh(ctx,all=true){
    for(const panel of work.querySelectorAll('[data-db-key]')){
      if(!all&&panel!==ctx.panel)continue;
      const key=panel.dataset.dbKey;
      const tabScroll=panel.querySelector('.db-tabs')?.scrollLeft||0;
      panel.innerHTML=content(key,ctx.desk.settings[key]?.content);
      const tabs=panel.querySelector('.db-tabs');
      if(tabs){
        tabs.scrollLeft=tabScroll;
        const current=tabs.querySelector('[aria-pressed=true]');
        if(current&&panel===ctx.panel){
          const a=current.getBoundingClientRect(),b=tabs.getBoundingClientRect();
          if(a.left<b.left||a.right>b.right)tabs.scrollLeft+=a.left-b.left;
        }
      }
    }
  }
  function persist(ctx,databases,changes=[]){
    if(ctx.desk!==pageDesk()||lifeProblem)throw Error('Reopen this workspace before making changes.');
    const old=p.databases,undo=[];
    p.databases=databases;
    for(const [desk,key,ref] of changes){
      const prev=desk.settings[key];
      undo.push(()=>{if(prev)desk.settings[key]=prev;else delete desk.settings[key]});
      const next={...prev};
      if(ref)next.content=ref;else delete next.content;
      desk.settings[key]=next;
    }
    if(!save()){
      p.databases=old;undo.forEach(fn=>fn());
      throw Error('Could not save this change. Check workspace storage.');
    }
    if(dialog.open)dialog.close();
    refresh(ctx);
  }
  function link(ctx,db,view=db.views[0],databases=p.databases){
    persist(ctx,databases,[[ctx.desk,ctx.key,{database:db.id,view:view.id}]]);
  }
  function related(db,view){
    const refs=[];
    for(const desk of [p,...Object.values(p.pages)]){
      for(const [key,cfg] of Object.entries(desk.settings||{})){
        if(cfg.content?.database===db.id&&(!view||cfg.content.view===view.id))refs.push([desk,key]);
      }
    }
    return refs;
  }
  async function applyTable(ctx,operation){
    const owner=p,initial=dialog.querySelector('form,#dbi-shell'),inside=dialog.open;
    const result=await operation;
    if(owner===p&&pageDesk()===ctx.desk){
      if(inside&&dialog.open&&(!initial||initial.isConnected))dialog.close();
      refresh(ctx);
    }
    return result;
  }
  function importRecords(ctx){
    dbImport.open(ctx.db,async params=>{
      const {storage,...model}=ctx.db;
      if(params.fields)model.fields=params.fields;
      const next=await applyTable(ctx,dbDisk.replace(ctx.db,model,params).then(result=>{
        ctx.s.search='';ctx.s.page=0;
        return result;
      }));
      announce(count(dbDisk.size(next))+' in '+next.name);
    });
  }
  function changeFields(ctx,model,drop){
    const status=dialog.querySelector('form [role=alert]');
    return applyTable(ctx,dbDisk.replace(ctx.db,model,{drop,onProgress:({phase,count})=>{
      if(status)status.textContent=phase==='copy'?'Checking '+count.toLocaleString()+' records…':'Saving fields…';
    }}));
  }
  function edit(ctx,change,options={}){
    if(find(ctx.db.id)!==ctx.db)throw Error('This database changed. Reopen it to edit.');
    const next=structuredClone({...ctx.db,rows:[]});
    change(next);
    if(ctx.db.storage&&JSON.stringify(next.fields)!==JSON.stringify(ctx.db.fields)){
      delete next.storage;
      return changeFields(ctx,dbModel.validate(next));
    }
    const clean=ctx.db.storage?dbDisk.validate(next):dbModel.update(ctx.db,next);
    const refs=options.removed?related(ctx.db,options.removed).map(([desk,key])=>
      [desk,key,{database:clean.id,view:clean.views[0].id}]):[];
    if(options.select)refs.push([ctx.desk,ctx.key,{database:clean.id,view:options.select}]);
    persist(ctx,p.databases.map(d=>d===ctx.db?clean:d),refs);
    return clean;
  }
  function commitRow(ctx,id,row){
    if(find(ctx.db.id)!==ctx.db)throw Error('This database changed. Reopen it to edit.');
    if(ctx.db.storage||(!id&&pagedTables&&ctx.db.rows.length>=limits.rows))
      return applyTable(ctx,dbDisk.change(ctx.db,id,row));
    const next=dbModel.changeRow(ctx.db,id,row);
    persist(ctx,p.databases.map(d=>d===ctx.db?next:d));
    return next;
  }
  function form(title,html,action,submit,extra=''){
    modal(title,'<form class="db-form">'+html+'<p role="alert"></p><div class="actions">'+extra+
      button('close','','Cancel','cc-outline')+'<button type="submit" data-db-save class="cc-primary">'+action+'</button></div></form>');
    const el=dialog.querySelector('.db-form');
    el.onsubmit=async e=>{
      e.preventDefault();
      if(el.inert)return;
      try{
        const action=submit(new FormData(el),el);
        if(action?.then){el.inert=true;await action}
      }catch(error){el.querySelector('[role=alert]').textContent=error.message}
      finally{el.inert=false}
    };
    const first=el.querySelector('input:not([type=checkbox])');
    if(first&&!narrow())first.focus();
    return el;
  }
  function confirm(title,copy,label,done){
    const el=form(title,'<p>'+esc(copy)+'</p>',label,done);
    el.querySelector('[data-close]').focus();
  }
  const nameInput=(label,name='',hint='')=>'<label>'+label+'<input type="text" name="name" required maxlength="'+limits.name+
    '" value="'+esc(name)+'" placeholder="'+esc(hint)+'"></label>';
  function uniqueName(name,skip){
    if(p.databases.some(d=>d.id!==skip&&nameOf(name)===nameOf(d.name)))throw Error('That database name is taken. Try another name.');
    return name.trim();
  }
  function create(ctx){
    const descriptions={
      blank:'Begin with a name column and add your own fields.',
      projects:'Start with Status, Due date and Owner, plus table, board and calendar views.',
      contacts:'Start with Company, Email and Relationship. Add your own fields at any time.'
    };
    const el=form('New database',nameInput('Database name','','e.g. Studio projects')+
      '<label>Start with<select name="preset"><option value="blank">Blank database</option><option value="projects">Project tracker</option>'+
      '<option value="contacts">Contact list</option></select></label><p data-db-hint></p>',
      'Create database',data=>{
        if(p.databases.length>=maxDatabases)throw Error('This workspace already has '+maxDatabases+' databases.');
        const db=dbModel.newDB(uniqueName(data.get('name')),data.get('preset'));
        link(ctx,db,db.views[0],p.databases.concat(db));
      });
    const preset=el.elements.namedItem('preset');
    preset.onchange=()=>el.querySelector('[data-db-hint]').textContent=descriptions[preset.value];
    preset.onchange();
  }
  function menu(ctx,title,html){
    modal(title,'<div class="db-menu">'+html+'<p role="alert"></p></div>');
    const el=dialog.querySelector('.db-menu');
    el.onclick=e=>{
      const b=e.target.closest('[data-db-act]');
      if(b)try{dispatch(ctx,b)}catch(err){el.querySelector('[role=alert]').textContent=err.message}
    };
  }
  const option=(action,glyph,label,attrs='')=>act(action,icon(glyph)+'<span>'+esc(label)+'</span>'+icon('right'),'plain db-link',attrs);
  function choose(ctx){
    menu(ctx,'Workspace databases','<p>Changes appear everywhere a database is linked. Removing a widget keeps its records here.</p>'+
      '<div class="db-links">'+links()+'</div>'+option('create','plus','New database')+
      (p.live?option('design','table','Design a new database with AI'):'')+
      '<h3>'+esc(ctx.db.name)+'</h3>'+option('rename','note','Rename database')+option('unlink','minus','Unlink from this widget')+
      act('delete-db','Delete database','plain db-danger'));
  }
  function fields(ctx){
    const {db}=ctx;
    menu(ctx,'Fields in '+db.name,'<p>Editing a field updates all views. Each record needs a name.</p>'+
      act('add-field',icon('plus')+'Add field','cc-primary')+
      '<div class="db-links">'+db.fields.map(f=>act('edit-field','<span>'+esc(f.name)+'</span><small>'+kinds[f.type]+'</small>'+icon('right'),
        'plain db-link','data-field="'+f.id+'"')).join('')+'</div>'+option('visibility','dbFields','Show or hide fields in this view'));
  }
  function field(ctx,f){
    const {db}=ctx;
    const extra=f&&f.id!=='title'?act('drop','Delete field','plain db-danger'):'';
    const html=nameInput('Field name',f?.name,'e.g. Priority')+(f?'<p>Type · '+kinds[f.type]+'</p>':
      '<label>Field type<select name="type">'+Object.entries(kinds).slice(1).map(([k,label])=>opt(k,label)).join('')+'</select></label>')+
      '<label data-db-options>Options, one per line<textarea rows="5" name="options" placeholder="High&#10;Medium&#10;Low">\n'+
      esc(f?.options.join('\n'))+'</textarea><small>Keep options used by records or filters. Move lines to reorder them.</small></label>';
    const el=form(f?'Edit field':'Add field',html,f?'Save field':'Add field',data=>{
      const type=f?.type||data.get('type');
      const options=type==='select'?data.get('options').split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[];
      const next={id:f?.id||lifeId(),name:data.get('name'),type,options};
      return edit(ctx,d=>{
        if(f){
          d.fields[d.fields.findIndex(x=>x.id===f.id)]=next;
        }else d.fields.push(next);
      });
    },extra);
    const type=el.elements.namedItem('type');
    const change=()=>el.querySelector('[data-db-options]').hidden=(f?.type||type.value)!=='select';
    if(type)type.onchange=change;
    change();
    if(extra)el.querySelector('[data-db-act=drop]').onclick=()=>{
      const used=db.storage?null:dbModel.count(db,f.id);
      confirm('Delete field?',(db.storage?f.name:f.name+' has values in '+count(used))+'. This deletes the column across all linked views and removes its filters, grouping and sort rules.',
        'Delete field',()=>{
          if(find(db.id)!==db)throw Error('This database changed. Reopen it to edit.');
          const next={...db};
          delete next.storage;
          dbModel.dropField(next,f.id);
          if(db.storage)return changeFields(ctx,next,f.id);
          persist(ctx,p.databases.map(d=>d===db?next:d));
        });
    };
  }
  function recordField(f,val){
    const attr=' data-db-field="'+f.id+'" name="'+f.id+'"';
    const label=esc(f.name);
    if(f.type==='checkbox')return '<label class="db-check"><input type="checkbox"'+attr+(val?' checked':'')+'>'+label+'</label>';
    let input;
    if(f.type==='select')input='<select'+attr+'>'+opt('','No selection',val)+f.options.map(x=>opt(x,x,val)).join('')+'</select>';
    else if(f.type==='text')input='<textarea'+attr+' rows="2" maxlength="'+limits.text+'">\n'+esc(val)+'</textarea>';
    else input='<input'+attr+' value="'+esc(val)+'" type="'+(f.type==='title'?'text':f.type)+'" '+
      (f.type==='title'?'required maxlength="'+limits.title+'"':f.type==='number'?'step="any"':
        f.type==='url'?'placeholder="https://" maxlength="'+limits.url+'"':'min="1000-01-01" max="9999-12-31"')+'>';
    return '<label>'+label+input+'</label>';
  }
  function record(ctx,row,defaults={}){
    const {db,v,s}=ctx,initial={...row?.values};
    if(!row){
      if(v.match==='all')for(const rule of v.filters){
        if(rule.op==='eq')initial[rule.field]=rule.value;
        if(rule.op==='checked'||rule.op==='unchecked')initial[rule.field]=rule.op==='checked';
      }
      if(v.type==='board'&&v.group&&defaults.group!==undefined)
        initial[v.group]=db.fields.find(f=>f.id===v.group).type==='checkbox'?defaults.group==='true':defaults.group;
      if(v.type==='calendar'&&v.date)initial[v.date]=defaults.day??s.day??initial[v.date]??lifeDate();
    }
    const html='<p>'+esc(db.name)+'</p>'+db.fields.map(f=>recordField(f,initial[f.id])).join('');
    const el=form(row?'Edit record':'New record',html,row?'Save changes':'Add record',data=>{
      const id=row?.id||lifeId(),values={};
      for(const f of db.fields){
        const val=data.get(f.id);
        if(f.type==='checkbox'){
          if(val||initial[f.id]!==undefined)values[f.id]=!!val;
        }else if(val!=='')values[f.id]=f.type==='title'?val.trim():val;
      }
      const saved=commitRow(ctx,row?.id,{id,values});
      if(saved?.then)return saved.then(next=>{
        if(!row&&v.type==='table'&&!v.filters.length&&!v.sort.length&&!s.search){
          s.page=Math.floor((dbDisk.size(next)-1)/pageSize);
          if(find(db.id)===next)refresh(ctx,false);
        }
        announce('Record saved');
      });
      const index=dbModel.query(saved,v,s.search).findIndex(r=>r.id===id);
      if(index<0)announce('Record saved outside the current filters or search.');
      else if(!row){
        s.page=Math.floor(index/pageSize);
        if(v.type==='calendar'&&v.date){
          s.day=values[v.date]||'';
          if(s.day)s.month=s.day.slice(0,7);
        }
        refresh(ctx,false);
      }
    },row?act('drop','Delete record','plain db-danger'):'');
    if(row)el.querySelector('[data-db-act=drop]').onclick=()=>confirm('Delete record?',
      '“'+row.values.title+'” will be deleted from every view of '+db.name+'.','Delete record',
      ()=>commitRow(ctx,row.id,null));
  }
  function viewEditor(ctx,section='',newView=false){
    const {db,v}=ctx;
    const model=newView?dbModel.newView(db,'table',''):v;
    dbEditor.open(db,model,newView,next=>{
      edit(ctx,d=>{
        if(newView)d.views.push(next);
        else d.views[d.views.findIndex(x=>x.id===v.id)]=next;
      },{select:next.id});
    },section);
  }
  function viewOptions(ctx){
    const {db,v}=ctx;
    menu(ctx,v.name,'<p>Changes to this view apply wherever it is selected.</p>'+
      option('edit-view','layout','Edit view')+option('duplicate','layers','Duplicate view')+
      option('visibility','dbFields','Visible fields')+option('add-view','plus','New view')+
      (db.views.length>1?act('drop-view','Delete view','plain db-danger'):''));
  }
  function csv({db,v,s,panel}){
    if(db.storage){
      const button=panel.querySelector('[data-db-act=export]');
      button.disabled=true;button.textContent='Preparing CSV…';
      dbDisk.csv(db,v,s.search,n=>{button.textContent=n.toLocaleString()+' rows…'})
        .catch(e=>announce(e.message)).finally(()=>{button.disabled=false;button.textContent='Export CSV'});
      return;
    }
    lifeDownload('Bengkel-records.csv',dbModel.csv(db,v,s.search),'text/csv;charset=utf-8');
  }
  function dispatch(ctx,b){
    const {db,v,s,panel}=ctx,{dbAct:a,id,field:k,day,month}=b.dataset;
    switch(a){
      case 'design':return databaseAI.open(ctx.key);
      case 'retry':break;
      case 'import-csv':return importRecords(ctx);
      case 'create':return create(ctx);
      case 'choose':return choose(ctx);
      case 'link':return link(ctx,find(id));
      case 'unlink':return persist(ctx,p.databases,[[ctx.desk,ctx.key]]);
      case 'rename':return form('Rename database',nameInput('Database name',db.name),'Save name',
        data=>edit(ctx,d=>{d.name=uniqueName(data.get('name'),db.id)}));
      case 'delete-db':{
        const refs=related(db);
        return confirm('Delete database?',db.name+' contains '+count(dbDisk.size(db))+' and is linked to '+refs.length+
          ' widget'+(refs.length===1?'':'s')+'. Deleting it permanently removes its records and views from this workspace.',
          'Delete database',()=>persist(ctx,p.databases.filter(d=>d!==db),refs));
      }
      case 'add-field':return field(ctx);
      case 'edit-field':return field(ctx,db.fields.find(f=>f.id===k));
      case 'fields':return fields(ctx);
      case 'visibility':return viewEditor(ctx,'fields');
      case 'row':return record(ctx,db.storage?dbDisk.loaded(s,id):dbModel.row(db,id));
      case 'add-row':return record(ctx,null,b.dataset);
      case 'view':return v.id===id?viewOptions(ctx):link(ctx,db,db.views.find(x=>x.id===id));
      case 'options':return viewOptions(ctx);
      case 'edit-view':return viewEditor(ctx);
      case 'add-view':return viewEditor(ctx,'',true);
      case 'filters':return viewEditor(ctx,'filters');
      case 'sort-view':return viewEditor(ctx,'sort');
      case 'duplicate':{
        const copy=structuredClone(v);
        copy.id=lifeId();
        let n=1;
        do{copy.name=v.name.slice(0,limits.name-10)+' copy'+(n===1?'':' '+n);n++}
        while(db.views.some(x=>nameOf(x.name)===nameOf(copy.name)));
        return edit(ctx,d=>d.views.push(copy),{select:copy.id});
      }
      case 'drop-view':return confirm('Delete view?','Remove “'+v.name+'” everywhere it is used? All records will be kept.',
        'Delete view',()=>edit(ctx,d=>{d.views=d.views.filter(x=>x.id!==v.id)},{removed:v}));
      case 'sort':return edit(ctx,d=>{
        const rules=d.views.find(x=>x.id===v.id).sort;
        const current=rules.find(x=>x.field===k);
        if(current&&current.direction==='asc')current.direction='desc';
        else if(current)rules.splice(rules.indexOf(current),1);
        else rules.unshift({field:k,direction:'asc'});
      });
      case 'export':return csv(ctx);
      case 'month':s.month=month;s.day=day;s.limit=24;break;
      case 'day':s.day=day;s.limit=24;break;
      case 'prev':s.page--;break;
      case 'next':s.page++;break;
      case 'more':s.limit=db.storage?Math.min(4096,s.limit+50):s.limit+50;break;
      default:return;
    }
    panel.querySelector('.db-results').innerHTML=results(db,v,s);
  }
  function refocus(ctx,el){
    if(dialog.open||el.isConnected)return;
    const d=el.dataset;
    const candidates=ctx.panel.querySelectorAll(d.dbCell?'[data-db-cell]':'[data-db-act]');
    const target=[...candidates].find(x=>d.dbAct==='month'?
      x.dataset.dbAct==='month'&&x.getAttribute('aria-label')===el.getAttribute('aria-label'):
      ['dbAct','id','field','dbCell','day'].every(k=>d[k]===x.dataset[k]));
    (target||ctx.panel.querySelector('.db-tabs [aria-pressed=true]'))?.focus({preventScroll:true});
  }
  work.addEventListener('click',e=>{
    const b=e.target.closest('[data-db-act]');
    if(!b)return;
    const ctx=context(b);if(!ctx)return;
    try{dispatch(ctx,b);refocus(ctx,b)}catch(error){announce(error.message)}
  });
  work.addEventListener('input',e=>{
    if(!e.target.matches('[data-db-search]'))return;
    const ctx=context(e.target);if(!ctx)return;
    ctx.s.search=e.target.value;ctx.s.page=0;ctx.s.limit=24;
    ctx.panel.querySelector('.db-results').innerHTML=results(ctx.db,ctx.v,ctx.s);
  });
  work.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.matches('[data-db-page]')){e.preventDefault();e.target.blur()}
  });
  work.addEventListener('change',async e=>{
    const el=e.target;
    if(el.matches('[data-db-page]')){
      const ctx=context(el);if(!ctx)return;
      const page=Number(el.value);
      if(!el.value||!Number.isInteger(page)||!el.validity.valid){el.value=ctx.s.page+1;return}
      ctx.s.page=page-1;
      ctx.panel.querySelector('.db-results').innerHTML=results(ctx.db,ctx.v,ctx.s);
      return;
    }
    if(!el.matches('[data-db-cell]'))return;
    const ctx=context(el);if(!ctx)return;
    const {dbCell:id,field:key}=el.dataset;
    try{
      const values={...(ctx.db.storage?dbDisk.loaded(ctx.s,id):dbModel.row(ctx.db,id)).values},f=ctx.db.fields.find(x=>x.id===key);
      if(f.type==='checkbox')values[key]=el.type==='checkbox'?el.checked:el.value==='true';
      else if(el.value)values[key]=el.value;
      else delete values[key];
      if(ctx.db.storage)el.disabled=true;
      await commitRow(ctx,id,{id,values});
    }catch(error){refresh(ctx,false);announce(error.message)}
    refocus(ctx,el);
  });
  return {body,reference,validate,maxDatabases};
})();
