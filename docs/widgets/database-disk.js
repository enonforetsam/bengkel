// Paged tables belong to the local library. Only their schema, views and
// stable storage handles travel with workspace settings. Rows never enter a
// design request or a client-side workspace journal.
const dbDisk=(()=>{
  const size=db=>db.storage?.count??db.rows.length;
  const invalid=message=>{throw Error(message)};
  const stale='This workspace changed. Reopen it before trying again.';
  function validate(db){
    if(!Object.hasOwn(db,'storage'))return dbModel.validate(db);
    const {storage,...model}=db;
    if(!pagedTables||!storage||Object.keys(storage).length!==2||
       typeof storage.token!=='string'||!/^[a-f0-9]{32}$/.test(storage.token)||
       !Number.isSafeInteger(storage.count)||storage.count<0||model.rows?.length!==0)
      invalid('Open this database with its original storage and WebAssembly enabled.');
    return {...dbModel.validate(model),storage:{...storage}};
  }
  async function request(large){
    if(!pagedTables)invalid('Large databases need IndexedDB and WebAssembly or the desktop app.');
    if(!lifeHost)return dbBrowser.request(large);
    const reply=await hostRequest('workshop/store',{owner:lifeClient,large});
    if(!reply||reply.error)throw Object.assign(Error(reply?.error==='conflict'?stale:
      reply?.message||'Could not complete this database operation. Check storage and try again.'),{code:reply?.error});
    return reply;
  }
  function loaded(s,id){
    const item=s.records?.get(id);
    if(!item)invalid('This result changed. Refresh the view.');
    return item;
  }
  async function read(db,v,s){
    const now=lifeDate(),month=s.month||now.slice(0,7);
    const day=s.day===''?'':s.day?.startsWith(month+'-')?s.day:now.startsWith(month+'-')?now:month+'-01';
    return request({op:'query',token:db.storage.token,view:v,search:s.search,page:s.page,limit:s.limit,month,day});
  }
  async function* scan(db,base){
    if(!db.storage){
      for(let i=0;i<db.rows.length;i+=4096)yield db.rows.slice(i,i+4096);
      return;
    }
    let after=0,n=0,limit=4096;
    while(n<size(db)){
      let batch;
      try{batch=await request({op:'scan',token:db.storage.token,base,after,limit})}
      catch(e){if(e.code!=='size'||limit===1)throw e;limit=Math.floor(limit/2);continue}
      if(!batch.rows?.length||batch.after<=after||n+batch.rows.length>size(db))invalid('Incomplete database read.');
      n+=batch.rows.length;after=batch.after;
      yield batch.rows;
    }
  }
  async function begin(model){
    const token=lifeId(),db=dbModel.validate({...model,rows:[]});
    await request({op:'begin',token,db});
    let count=0;
    return {
      token,
      async append(rows){
        if(!rows.length)return;
        await request({op:'append',token,offset:count,rows});
        count+=rows.length;
      },
      async finish(){
        const r=await request({op:'finish',token,count});
        if(r.count!==count)invalid('The imported record count changed.');
        return {...db,storage:{token,count}};
      },
      async abort(){await request({op:'abort',token}).catch(()=>{})}
    };
  }

  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function idle(){
    flushPageSave();
    while((lifeWriting||lifeNext)&&!lifeProblem)await wait(15);
    if(lifeProblem||draft||!lifeDurable)invalid(stale);
    return lifeRevision;
  }
  // Copy a new row set into a private staging table. Finish builds indexes.
  // The atomic revision check below is the only point it becomes visible.
  async function stage(db,model,base,{batches=[],signal,onProgress=()=>{},drop}={}){
    const check=()=>{
      if(signal?.aborted)throw new DOMException('Import cancelled','AbortError');
      if(base!==lifeRevision||lifeProblem)invalid(stale);
    };
    check();
    const session=await begin(model);
    try{
      for(const [phase,source] of [['copy',scan(db,base)],['import',batches]]){
        let count=0;
        for await(const rows of source){
          check();
          if(drop)for(const r of rows){const values={...r.values};delete values[drop];r.values=values}
          await session.append(rows);
          onProgress({phase,count:count+=rows.length});
        }
      }
      check();onProgress({phase:'index',count:0});
      const next=await session.finish();
      check();
      return {next,abort:session.abort};
    }catch(e){await session.abort();throw e}
  }
  async function write(base,payload,record){
    if(lifeWriting||lifeNext||base!==lifeRevision||lifeProblem||draft)invalid(stale);
    const revision=lifeId();
    lifeWriting=revision;lifeStatus();
    try{
      const result=await lifeExchange({base,revision,payload,...(record?{record}:{})});
      if(result.revision!==revision)invalid(stale);
      lifeRevision=revision;lifeDurable=payload;
      lifeStore.desks[payload.current]=payload.desks[payload.current];
      lifeStore.current=payload.current;
    }catch(e){
      if(e.message==='conflict')invalid('Another window saved first. Reload to see the latest records.');
      throw e;
    }finally{
      lifeWriting='';lifeStatus();
      if(lifeNext&&!lifeProblem)lifeFlush();
    }
  }
  async function commit(owner,db,next,base,record){
    if(owner!==p||!owner.databases.includes(db))invalid(stale);
    const databases=owner.databases.map(d=>d===db?next:d),key=owner.key;
    const entry={title:owner.title,starter:owner.starter,config:{...lifeConfig(),databases}};
    const payload=structuredClone({...lifeDurable,current:key,desks:{...lifeDurable.desks,[key]:entry}});
    await write(base,payload,record);
    owner.databases=databases;
  }
  async function replace(db,model,params){
    const owner=p,base=await idle();
    if(owner!==p||!p.databases.includes(db))invalid(stale);
    const job=await stage(db,model,base,params);
    try{
      if(params.signal?.aborted)throw new DOMException('Import cancelled','AbortError');
      params.onProgress?.({phase:'save',count:size(job.next)});
      await commit(owner,db,job.next,base);
      return job.next;
    }catch(error){await job.abort();throw error}
  }
  async function change(db,id,row){
    const {storage,...model}=db;
    // Promote the last in-memory page automatically on the next insertion.
    if(!storage)return replace(db,model,{batches:[[row]]});
    const owner=p,base=await idle();
    const op=!row?'delete':id?'update':'insert';
    const next={...db,storage:{...storage,count:size(db)+(op==='delete'?-1:op==='insert'?1:0)}};
    const record={op,id:id||row.id,token:storage.token,...(row?{row}:{})};
    await commit(owner,db,next,base,record);
    return next;
  }
  async function csv(db,view,search,progress){
    const base=await idle(),token=db.storage.token;
    let offset=0,limit=4096,count;
    const file=[],{storage,...schema}=db;
    do{
      let part;
      try{part=await request({op:'export',token,view,search,base,page:offset/limit,limit})}
      catch(e){if(e.code!=='size'||limit===1)throw e;limit/=2;continue}
      if(count!==undefined&&count!==part.count||!part.rows.length&&part.count)invalid(stale);
      count=part.count;
      // Preserve native ordering and use the same Rust CSV escaping as an
      // inline database. Limit the Wasm bridge to a single batch.
      const flat={...view,type:'table',date:'',group:'',filters:[],sort:[]};
      const text=dbModel.csv({...schema,rows:part.rows},flat);
      file.push(new Blob([offset?text.slice(text.indexOf('\r\n')+2):text]));
      offset+=part.rows.length;
      progress(offset,count);
    }while(offset<count);
    lifeDownload('Bengkel-records.csv',new Blob(file,{type:'text/csv;charset=utf-8'}));
  }
  return {size,validate,read,loaded,scan,begin,stage,idle,write,replace,change,csv};
})();
