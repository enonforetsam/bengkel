// A v4 backup is JSON with one complete value per line. Only the first value
// contains workspace settings. SQLite handles never leave the local library.
// Opening a file is read-only. Only an approved restore creates staging tables.
const dbArchive=(()=>{
  const prefix='{"format":"bengkel.workspace/4","batches":[\n';
  const sliceSize=1024*1024,batchSize=16*sliceSize;
  const reviewed=new WeakMap();
  const has=data=>reviewed.has(data);
  const count=data=>reviewed.get(data)?.total??0;
  const json=parts=>new Blob(parts,{type:'application/json'});
  function check(ok){
    if(!ok)throw Error('Invalid or incomplete workspace backup.');
  }

  async function file(source,base){
    const tables=[],original=source.config.databases||[];
    const databases=original.map((db,index)=>{
      if(!db.storage)return db;
      const {storage,...model}=db;
      check(!db.rows.length);
      tables.push({index,count:storage.count});
      return model;
    });
    if(!tables.length)return json([JSON.stringify(source)]);
    const data={...source,config:{...source.config,databases}};
    const parts=[json([prefix,JSON.stringify({data,tables}),'\n'])];
    for(const {index,count} of tables){
      let offset=0;
      for await(const rows of dbDisk.scan(original[index],base)){
        const part=json([',',JSON.stringify({index,offset,rows}),'\n']);
        check(part.size<=batchSize);
        parts.push(part);
        offset+=rows.length;
      }
      check(offset===count);
    }
    parts.push(']}\n');
    return json(parts);
  }
  async function download(){
    if(lifeBackupBlocked())throw Error('Your workspace did not load completely, so a backup would be empty or partial. Reload to try again.');
    const name='Bengkel-'+lifeDate()+'.json',owner=p;
    if(!owner.databases.some(db=>db.storage))return {name,file:lifeDownload(name,lifeCopy())};
    const base=await dbDisk.idle();
    check(owner===p);
    const content=await file(lifeCopy(),base);
    return {name,file:lifeDownload(name,content)};
  }

  // Bound each read independently of total archive size. Byte offsets allow
  // restore to resume after the reviewed manifest without copying it again.
  async function* lines(input,start,progress){
    const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
    let pieces=[],begin=start,limit=start===prefix.length?lifeLimit+sliceSize:batchSize;
    for(let pos=start;pos<input.size;pos+=sliceSize){
      const chunk=new Uint8Array(await input.slice(pos,pos+sliceSize).arrayBuffer());
      progress?.(pos+chunk.length,input.size);
      for(let i=0;i<chunk.length;){
        const lf=chunk.indexOf(10,i),last=lf===-1?chunk.length:lf;
        check(pos+last-begin<=limit);
        pieces.push(decoder.decode(chunk.subarray(i,last),{stream:lf===-1}));
        if(lf===-1)break;
        i=lf+1;begin=pos+i;limit=batchSize;
        const line=pieces.join('');
        pieces=[];
        yield {line,end:begin};
      }
    }
    check(begin===input.size);
  }
  // Table order, exact offsets and final counts detect truncated, duplicated
  // and reordered batches. A table can be empty, including the last table.
  async function read(stream,tables,consume){
    let t=0,n=0,closed=false;
    for await(const {line} of stream){
      check(!closed);
      while(t<tables.length&&tables[t].count===n){t++;n=0}
      if(line===']}'){
        check(t===tables.length);
        closed=true;
        continue;
      }
      check(line[0]===','&&t<tables.length);
      const batch=JSON.parse(line.slice(1)),{index,offset,rows}=batch;
      check(Object.keys(batch).length===3&&index===tables[t].index&&offset===n&&
        Array.isArray(rows)&&rows.length>0&&rows.length<=4096&&n+rows.length<=tables[t].count);
      await consume(index,rows);
      n+=rows.length;
    }
    check(closed);
  }
  async function open(input,progress){
    if(await input.slice(0,prefix.length).text()!==prefix){
      check(input.size<=lifeLimit);
      const data=JSON.parse(await input.text());
      return data?.format==='bengkel.kit/1'?data:validateBackup(data);
    }
    const stream=lines(input,prefix.length,progress);
    const {line,end}=(await stream.next()).value;
    const header=JSON.parse(line),{data,tables}=header;
    check(Object.keys(header).length===2&&Array.isArray(tables)&&tables.length>0);
    const validated=validateBackup(data),dbs=validated.config.databases;
    let last=-1,total=0;
    for(const table of tables){
      const {index,count}=table;
      check(Object.keys(table).length===2&&Number.isSafeInteger(index)&&index>last&&
        dbs[index]?.rows.length===0&&Number.isSafeInteger(count)&&count>=0);
      last=index;total+=count;
    }
    check(Number.isSafeInteger(total));
    await read(stream,tables,(index,rows)=>{
      // The same Rust cell rules as an inline backup, one batch at a time.
      dbModel.validate({...dbs[index],rows});
    });
    reviewed.set(validated,{input,start:end,tables,total});
    return validated;
  }

  async function restore(data){
    const info=reviewed.get(data);
    if(!info||info.busy)return;
    info.busy=true;
    const {input,start,tables,total}=info,owner=p,jobs=new Map();
    modal('Restoring a copy','<p id="dba-status" role="status">Preparing databases…</p>'+
      '<progress id="dba-progress" aria-label="Records restored"></progress>'+
      '<div class="actions"><button type="button" id="dba-stop" class="cc-outline">Cancel</button></div>');
    const status=dialog.querySelector('#dba-status'),meter=dialog.querySelector('#dba-progress');
    const stop=dialog.querySelector('#dba-stop'),close=dialog.querySelector('[data-close]');
    const active=()=>dialog.open&&status.isConnected;
    let cancelled=false,saving=false,done=0,key,name=data.title;
    function cancel(event){
      if(!active())return;
      event.preventDefault();event.stopPropagation();
      if(saving)return;
      cancelled=stop.disabled=close.disabled=true;
      status.textContent='Cancelling restore…';
    }
    function ready(){
      if(cancelled||!active()||owner!==p)throw new DOMException('Cancelled','AbortError');
    }
    stop.onclick=close.onclick=cancel;
    dialog.addEventListener('cancel',cancel);
    try{
      if(!pagedTables)throw Error('Enable IndexedDB and WebAssembly or open this backup in the desktop app.');
      const base=await dbDisk.idle();
      const databases=data.config.databases.slice();
      for(const {index} of tables){
        ready();
        jobs.set(index,await dbDisk.begin(databases[index]));
      }
      meter.max=Math.max(1,total);meter.value=0;
      const label=total.toLocaleString();
      await read(lines(input,start,ready),tables,async(index,rows)=>{
        ready();
        // The native unique index also rejects duplicate IDs across batches.
        await jobs.get(index).append(rows);
        ready();
        done+=rows.length;meter.value=done;
        status.textContent='Restoring '+done.toLocaleString()+' of '+label+' records';
      });
      meter.removeAttribute('value');
      for(const [index,job] of jobs){
        ready();
        status.textContent='Indexing '+databases[index].name+'…';
        databases[index]=await job.finish();
      }
      ready();
      let i=2,stamp=Date.now();
      while(taken(name))name=data.title.slice(0,40)+' ('+(i++)+')';
      while(plans['desk-'+stamp]||lifeStore.desks['desk-'+stamp])stamp++;
      key='desk-'+stamp;
      const desk={title:name,starter:data.starter,config:{...data.config,databases}};
      const payload={...lifeDurable,current:key,desks:{...lifeDurable.desks,[key]:desk}};
      saving=stop.disabled=close.disabled=true;
      status.textContent='Saving workspace…';
      await dbDisk.write(base,payload);
    }catch(error){
      for(const job of jobs.values())await job.abort();
      if(!active())return;
      if(cancelled)return dialog.close();
      modal('Unable to restore','<p role="alert">'+esc(!pagedTables?error.message:
        'Check the backup file, available space and any changes in other windows, then try again.')+
        '</p>'+button('life-data','','Back','cc-outline'));
      return;
    }finally{
      dialog.removeEventListener('cancel',cancel);
      info.busy=false;
    }
    reviewed.delete(data);
    register(key,data.starter,name);
    if(!active())return;
    lifeImport=null;dialog.close();
    screen='dashboard';choose(key);
    announce('Restored a separate workspace');
  }
  return {file,download,open,has,count,restore};
})();
