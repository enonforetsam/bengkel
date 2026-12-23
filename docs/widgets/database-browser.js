// The existing IndexedDB library store holds both the workspace envelope and
// array-keyed table blocks. No schema upgrade, server or cross-origin access.
// A single transaction publishes (or discards) a table alongside its links.
const dbBrowser=(()=>{
  const block=128, prefix='records/1';
  const header=token=>[prefix,token,0];
  const projection=(token,start)=>[prefix,token,1,start];
  const data=(token,start)=>[prefix,token,2,start];
  const summary=(token,start)=>[prefix,token,3,start];
  const span=token=>IDBKeyRange.bound([prefix,token],[prefix,token,4]);
  const id=key=>typeof key==='string'&&/^[0-9a-f]{32}$/.test(key);
  function check(ok,message='Invalid or incomplete database.'){
    if(!ok)throw Error(message);
  }
  function current(ok){if(!ok)throw Error('conflict')}
  function transaction(write,run){
    return new Promise((resolve,reject)=>{
      const tx=lifeDb.transaction('library',write?'readwrite':'readonly');
      const store=tx.objectStore('library');
      let result,problem;
      function guard(fn){
        return e=>{
          try{fn(e?.target.result)}
          catch(error){problem=error;tx.abort()}
        };
      }
      const get=(key,fn)=>{store.get(key).onsuccess=guard(fn)};
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(problem||tx.error||Error('storage'));
      tx.onerror=e=>{problem??=e.target.error};
      guard(()=>run(store,get,value=>{result=value}))();
    });
  }
  function metadata(token,base){
    return transaction(false,(_,get,done)=>{
      if(base!==undefined)get('workshops',old=>current(old?.revision===base));
      get(header(token),h=>{check(h?.token===token,'This table is unavailable. Reload the workspace.');done(h)});
    });
  }

  // Only Wasm and compact binary indexes cross into the worker on a reload.
  // The Rust module needs no network, DOM or storage access.
  function workerMain(){
    const encoder=new TextEncoder(),decoder=new TextDecoder();
    let core;
    function execute(op,bytes,arg){
      const ptr=core.reserve(bytes.length);
      if(!ptr)throw Error('This batch is too large. Try a smaller file.');
      new Uint8Array(core.memory.buffer,ptr,bytes.length).set(bytes);
      const n=core.execute(0,op,arg),out=new Uint8Array(core.memory.buffer,core.output(),Math.abs(n));
      if(n<0)throw Error(decoder.decode(out));
      return out;
    }
    self.onmessage=({data:{binary,op,input,arg}})=>{
      try{
        if(binary)core=new WebAssembly.Instance(new WebAssembly.Module(binary),{env:{
          compare_text(){throw Error('Unexpected inline comparison.')}
        }}).exports;
        const bytes=input instanceof ArrayBuffer?new Uint8Array(input):encoder.encode(JSON.stringify(input));
        const out=execute(op,bytes,arg);
        if(op===21||op===25){
          const index=out.slice(),bits=execute(27,index,arg).slice();
          self.postMessage({result:{index:index.buffer,bits:bits.buffer}},[index.buffer,bits.buffer]);
        }else self.postMessage({result:out.length?JSON.parse(decoder.decode(out)):null});
      }catch(e){self.postMessage({error:e.message})}
    };
  }
  let worker,workerURL,active,activeToken,queue=Promise.resolve(),warm;
  function serial(fn){
    const next=queue.then(fn);
    queue=next.catch(()=>{});
    return next;
  }
  function release(){
    worker?.terminate();worker=null;active=null;activeToken=null;
    if(workerURL){URL.revokeObjectURL(workerURL);workerURL=null}
  }
  function invoke(op,input=null,arg=0){
    return new Promise((resolve,reject)=>{
      let binary;
      if(!worker){
        binary=dbModel.binary();
        // WebKit reads the script asynchronously after the constructor.
        workerURL=URL.createObjectURL(new Blob(['(',workerMain.toString(),')()'],{type:'text/javascript'}));
        worker=new Worker(workerURL,{name:'Bengkel records'});
      }
      worker.onmessage=e=>{
        if(e.data.error)reject(Error(e.data.error));
        else resolve(e.data.result);
      };
      worker.onerror=e=>reject(Error(e.message||'Could not start the database worker.'));
      worker.onmessageerror=()=>reject(Error('Could not read the database index.'));
      worker.postMessage({binary,op,input,arg},binary?[binary.buffer]:input instanceof ArrayBuffer?[input]:[]);
    });
  }
  async function load(h){
    if(active===h.version)return;
    if(active)release();
    await invoke(20,h.db,h.slots);
    // Fetch several contiguous index blocks per read without assembling
    // a million-row JSON object or allocating a second complete index.
    for(let i=0;i<h.chunks.length;i+=8){
      const set=h.chunks.slice(i,i+8);
      const values=await transaction(false,(_,get,done)=>{
        const out=[];
        set.forEach((c,n)=>get(projection(h.token,c.start),value=>{check(value instanceof ArrayBuffer);out[n]=value}));
        done(out);
      });
      for(let n=0;n<set.length;n++)await invoke(22,values[n],set[n].start);
    }
    const state=await invoke(26);
    check(h.slots===state.slots&&h.count===state.count);
    active=h.version;activeToken=h.token;
  }
  function preheat(h){
    if(active===h.version||warm)return;
    if(!active)summaryBlocks(h);
    warm=setTimeout(()=>{
      warm=null;
      serial(async()=>{
        if(active&&active!==h.version)return;
        try{await load(h)}catch{release()}
      });
    },60);
  }
  // Store values in schema order. An omitted cell differs from false or "".
  // Tombstones preserve slot numbers so deleting a row changes one block.
  const pack=(h,r)=>r&&[r.id,...h.db.fields.map(f=>r.values[f.id]??null)];
  function unpack(h,values){
    if(!values)return null;
    const row={id:values[0],values:{}};
    h.db.fields.forEach((f,i)=>{if(values[i+1]!==null)row.values[f.id]=values[i+1]});
    return row;
  }
  function locate(chunks,slot){
    let a=0,b=chunks.length;
    while(a+1<b){
      const mid=(a+b)>>1;
      if(chunks[mid].start<=slot)a=mid;else b=mid;
    }
    const c=chunks[a];
    check(c&&slot>=c.start&&slot<c.start+c.length);
    return c;
  }
  function address(c,slot){return c.start+block*Math.floor((slot-c.start)/block)}
  function plain(h,skip,n,after=0){
    const slots=[];
    for(const c of h.chunks){
      if(c.start+c.length<=after)continue;
      const actual=c.length-c.deleted.length;
      if(skip>=actual){skip-=actual;continue}
      const missing=c.deleted.length?new Set(c.deleted):null;
      for(let j=Math.max(after,c.start);j<c.start+c.length;j++){
        if(missing?.has(j))continue;
        if(skip){skip--;continue}
        slots.push(j);
        if(slots.length===n)return slots;
      }
    }
    return slots;
  }
  async function records(h,slots,bounded=false){
    const groups=new Map(),out=new Map();
    for(const slot of slots){
      const start=address(locate(h.chunks,slot),slot);
      if(!groups.has(start))groups.set(start,[]);
      groups.get(start).push(slot);
    }
    if(!groups.size)return out;
    let bytes=0;
    await transaction(false,(_,get)=>{
      get(header(h.token),saved=>current(h.version===saved?.version));
      for(const [start,indices] of groups)get(data(h.token,start),text=>{
        const rows=JSON.parse(text);
        for(const slot of indices){
          const r=unpack(h,rows[slot-start]);
          if(bounded&&(bytes+=JSON.stringify(r).length)>4*1024*1024)
            throw Object.assign(Error('Reduce the batch size.'),{code:'size'});
          check(r);out.set(slot,r);
        }
      });
    });
    return out;
  }
  function direct(r){
    return !r.search&&!r.view.filters.length&&!r.view.sort.length&&
      (r.op==='export'||r.view.type==='list'||r.view.type==='table');
  }
  // On first open, read a small summary of the searchable values ahead of
  // the full worker index. A summary can only rule blocks out. Rust checks
  // actual stored cells for every possible match, including Unicode folds.
  let recent;
  function summaryBlocks(h){
    if(recent?.version===h.version)return recent.pending;
    const pending=transaction(false,(store,get,done)=>{
      get(header(h.token),saved=>current(h.version===saved?.version));
      const req=store.getAll(IDBKeyRange.bound([prefix,h.token,3],[prefix,h.token,4]));
      req.onsuccess=()=>done(req.result);
    }).catch(()=>null);
    recent={version:h.version,pending};
    return pending;
  }
  async function firstSearch(h,r){
    if(active===h.version)return;
    const summaries=await summaryBlocks(h);
    if(!summaries||active===h.version||summaries.length!==h.chunks.length)return;
    const term=new TextEncoder().encode(r.search);
    let size=term.length+4;
    for(const [i,bytes] of summaries.entries()){
      if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==520*Math.ceil(h.chunks[i].length/block))return;
      size+=bytes.byteLength;
    }
    if(size>12*1024*1024)return;
    const input=new Uint8Array(size);
    new DataView(input.buffer).setUint32(0,term.length,true);
    input.set(term,4);
    let at=term.length+4;
    for(const buf of summaries){input.set(new Uint8Array(buf),at);at+=buf.byteLength}
    const starts=dbModel.candidates(input);
    if(!starts)return;
    const blocks=[],limit=2*1024*1024;
    let bytes=0;
    await transaction(false,(_,get)=>{
      get(header(h.token),saved=>current(h.version===saved?.version));
      starts.forEach((start,i)=>get(data(h.token,start),text=>{
        if((bytes+=text.length)>limit)return;
        blocks[i]=JSON.parse(text).filter(Boolean).map(row=>unpack(h,row));
      }));
    });
    if(bytes>limit)return;
    const matches=dbModel.query({...h.db,rows:blocks.flat()},r.view,r.search);
    const page=Math.min(r.page||0,Math.max(0,Math.ceil(matches.length/40)-1));
    return {count:matches.length,page,rows:matches.slice(page*40,page*40+40),groups:{}};
  }
  async function query(h,r){
    const exporting=r.op==='export';
    let result;
    if(direct(r)){
      const n=exporting?r.limit:40;
      const page=Math.min(r.page||0,Math.max(0,Math.ceil(h.count/n)-1));
      result={count:h.count,rows:plain(h,page*n,n),page,groups:{}};
      if(!exporting)preheat(h);
    }else{
      await load(h);
      result=await invoke(23,r);
    }
    const lists=[result,...Object.values(result.groups||{})];
    const rows=await records(h,lists.flatMap(g=>g.rows),exporting&&r.limit>1);
    for(const list of lists)list.rows=list.rows.map(i=>rows.get(i));
    return result;
  }
  async function scan(h,r){
    const slots=plain(h,0,r.limit,r.after),rows=await records(h,slots,r.limit>1);
    return {count:h.count,rows:slots.map(i=>rows.get(i)),after:slots.length?slots.at(-1)+1:r.after};
  }

  // Appends never update a published table. Imports, restores, and schema
  // changes become visible only when save() links the finished stage below.
  function start(r){
    const h={token:r.token,version:lifeId(),status:'writing',db:r.db,
      slots:0,count:0,chunks:[],touched:Date.now()};
    return transaction(true,(store,get,done)=>{
      // Only unlinked stages have a lease. Clean up after a crashed tab
      // on the next import, without scanning any record pages.
      const cursor=store.openCursor(IDBKeyRange.bound(['stage'],['stage',[]]));
      cursor.onsuccess=()=>{
        const entry=cursor.result;
        if(!entry)return;
        const token=entry.key[1];
        if(id(token)&&entry.value<Date.now()-86400000)get(header(token),old=>{
          if(old&&old.status!=='linked'&&old.touched<Date.now()-86400000){
            store.delete(span(token));store.delete(['stage',token]);
          }
        });
        entry.continue();
      };
      store.add(h,header(r.token));store.add(h.touched,['stage',r.token]);done({count:0});
    });
  }
  function changeStage(h,fn){
    return transaction(true,(store,get,done)=>{
      get(header(h.token),saved=>{
        current(saved?.version===h.version&&saved.status!=='linked');
        if(!fn){
          store.delete(span(h.token));store.delete(['stage',h.token]);
          done({aborted:true});return;
        }
        fn(store);
        h.version=lifeId();h.touched=Date.now();
        store.put(h,header(h.token));store.put(h.touched,['stage',h.token]);done({count:h.count});
      });
    });
  }
  async function append(h,r){
    check(h.status==='writing'&&r.offset===h.slots&&r.rows.length&&r.rows.length<=4096);
    await load(h);
    const {index,bits}=await invoke(21,r.rows,h.slots);
    const result=await changeStage(h,store=>{
      const start=h.slots;
      for(let i=0;i<r.rows.length;i+=block){
        const rows=r.rows.slice(i,i+block).map(row=>pack(h,row));
        store.add(JSON.stringify(rows),data(h.token,start+i));
      }
      store.add(index,projection(h.token,start));
      store.add(bits,summary(h.token,start));
      h.chunks.push({start,length:r.rows.length,deleted:[]});
      h.slots+=r.rows.length;h.count+=r.rows.length;
    });
    active=h.version;
    return result;
  }
  async function request(r){
    check(id(r.token));
    // Plain page reads and backups need no worker. They can proceed while
    // the searchable index is warming or another widget is being sorted.
    if(r.op==='scan'||((r.op==='query'||r.op==='export')&&direct(r))){
      try{
        const h=await metadata(r.token,r.base);
        check(h.status==='linked');
        return await (r.op==='scan'?scan(h,r):query(h,r));
      }catch(error){throw readable(error)}
    }
    if(activeToken!==r.token&&r.op==='query'&&r.search?.length>=4&&r.search.length<=300&&
       !r.view.filters.length&&!r.view.sort.length&&['table','list'].includes(r.view.type)){
      try{
        const h=await metadata(r.token,r.base);
        check(h.status==='linked');
        const result=await firstSearch(h,r);
        if(result)return result;
      }catch(error){throw readable(error)}
    }
    return serial(async()=>{
      try{
        if(r.op==='begin')return await start(r);
        const h=await metadata(r.token,r.base);
        if(r.op==='abort'){
          if(active===h.version)release();
          return await changeStage(h);
        }
        if(r.op==='append')return await append(h,r);
        if(r.op==='finish'){
          check(h.status==='writing'&&r.count===h.count);
          await load(h);
          const state=await invoke(26);
          check(state.count===h.count&&state.slots===h.slots);
          const result=await changeStage(h,()=>{h.status='ready'});
          active=h.version;
          return result;
        }
        check(h.status==='linked');
        check(r.op==='query'||r.op==='export');
        return await query(h,r);
      }catch(error){
        // A failed write could leave an uncommitted index in the worker.
        release();
        throw readable(error);
      }
    });
  }
  function readable(error){
    if(error.name==='QuotaExceededError')return Error('Browser storage is full. Free space and try again. The import was not saved.');
    if(error.message==='conflict')return Error('Another window saved first. Reload to see the latest records.');
    return error;
  }

  async function prepare(record,base){
    const h=await metadata(record.token,base);
    check(h.status==='linked');
    await load(h);
    const {slot}=await invoke(24,record);
    const adding=record.op==='insert',deleting=record.op==='delete';
    if(adding){
      check(slot===h.slots);
      if(!h.chunks.length||h.chunks.at(-1).length>=4096)h.chunks.push({start:slot,length:0,deleted:[]});
      h.chunks.at(-1).length++;
      h.slots++;h.count++;
    }
    const c=locate(h.chunks,slot),start=address(c,slot);
    if(deleting){c.deleted.push(slot);h.count--}
    const {index:projectionBytes,bits}=await invoke(25,{start:c.start,length:c.length},c.start);
    return {h,apply(store,get){
      const index=slot-start;
      get(data(h.token,start),text=>{
        const rows=text?JSON.parse(text):[];
        check(adding?rows.length===index:rows[index]?.[0]===record.id);
        rows[index]=deleting?null:pack(h,record.row);
        store.put(JSON.stringify(rows),data(h.token,start));
      });
      store.put(projectionBytes,projection(h.token,c.start));
      store.put(bits,summary(h.token,c.start));
      h.version=lifeId();store.put(h,header(h.token));
    }};
  }
  function links(library){
    const map=new Map();
    for(const [key,desk] of Object.entries(library?.desks||{})){
      for(const db of desk.config?.databases||[]){
        if(!db.storage)continue;
        const {token}=db.storage;
        check(id(token)&&!map.has(token)&&db.rows.length===0);
        map.set(token,{key,db});
      }
    }
    return map;
  }
  // All asynchronous Rust work precedes the transaction. Never await a
  // worker inside an IndexedDB callback, which would auto-commit the write.
  async function publish(change,edit){
    const {base,revision,payload}=change,next=links(payload);
    if(edit)check(next.has(edit.h.token));
    const removed=[];
    const result=await transaction(true,(store,get,done)=>{
      get('workshops',old=>{
        if(old?.revision===revision){done(old);return}
        current((old?.revision||'')===base);
        const prior=links(old?.payload);
        for(const [token,{key,db}] of next){
          const before=prior.get(token);
          if(before)current(key===before.key&&db.id===before.db.id);
          const modifying=token===edit?.h.token;
          get(header(token),saved=>{
            current(before?saved?.status==='linked'&&saved.desk===key:saved?.status==='ready');
            const h=modifying?edit.h:saved;
            current(h.version===saved.version&&db.storage.count===h.count);
            check(db.id===h.db.id&&JSON.stringify(db.fields)===JSON.stringify(h.db.fields));
            if(modifying)edit.apply(store,get);
            if(!before){
              saved.status='linked';saved.desk=key;
              store.put(saved,header(token));store.delete(['stage',token]);
            }
          });
        }
        for(const [token,{key,db}] of prior){
          if(next.has(token))continue;
          const retained=payload.desks[key]?.config.databases?.find(d=>d.id===db.id);
          current(!retained||!!retained.storage);
          get(header(token),saved=>{
            current(saved?.desk===key);
            removed.push(saved.version);
            store.delete(span(token));
          });
        }
        const envelope={revision,payload};
        store.put(envelope,'workshops');done(envelope);
      });
    });
    if(removed.includes(active))release();
    return result;
  }
  function save(change){
    if(!change.record)return publish(change);
    return serial(async()=>{
      try{
        const edit=await prepare(change.record,change.base);
        const result=await publish(change,edit);
        active=edit.h.version;
        return result;
      }catch(error){
        release();
        if(error.message==='conflict')throw error;
        throw readable(error);
      }
    });
  }
  return {request,save};
})();
