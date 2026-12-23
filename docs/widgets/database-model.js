// Database records belong to a workspace. A saved view holds only field IDs
// and presentation rules. Querying it never changes the record order on disk.
const dbModel=(()=>{
  const limits=Object.freeze({fields:32,rows:50000,views:20,filters:10,sort:5,options:50,
    name:80,title:300,text:10000,url:2048,number:64});
  const kinds=['title','text','number','date','checkbox','select','url'];
  const layouts=['table','list','board','calendar'];
  const compareText=new Intl.Collator('en',{numeric:true,sensitivity:'accent'}).compare;
  const labels={
    eq:'Is',neq:'Is not',contains:'Contains',notContains:'Does not contain',starts:'Starts with',ends:'Ends with',
    lt:'Less than',lte:'At most',gt:'Greater than',gte:'At least',
    checked:'Is checked',unchecked:'Is unchecked',empty:'Is empty',filled:'Is not empty'
  };
  const dates={lt:'Before',lte:'On or before',gt:'After',gte:'On or after'};
  function operators(type){
    const ops=type==='checkbox'?['checked','unchecked']:type==='select'?['eq','neq']:
      type==='number'||type==='date'?['eq','neq','lt','lte','gt','gte']:['contains','notContains','eq','neq','starts','ends'];
    return [...ops,'empty','filled'].map(op=>[op,(type==='date'&&dates[op])||labels[op]]);
  }

  function newView(db,type,name=type[0].toUpperCase()+type.slice(1)){
    const first=(...types)=>db.fields.find(f=>types.includes(f.type))?.id||'';
    return {id:lifeId(),name,type,filters:[],match:'all',sort:[],hidden:[],
      group:type==='board'?first('select')||first('checkbox'):'',
      date:type==='calendar'?first('date'):''};
  }
  function newDB(name,preset='blank'){
    const fields=[{id:'title',name:'Name',type:'title',options:[]}];
    const add=(name,type,options=[])=>fields.push({id:lifeId(),name,type,options});
    if(preset==='projects'){
      add('Status','select',['To do','In progress','Done']);
      add('Due date','date');
      add('Owner','text');
    }else if(preset==='contacts'){
      add('Company','text');
      add('Email','text');
      add('Relationship','select',['Lead','Client','Partner']);
    }
    const db={id:lifeId(),name,fields,rows:[],views:[]};
    db.views.push(newView(db,'table'));
    if(preset==='projects')db.views.push(newView(db,'board'),newView(db,'calendar'));
    return validate(db);
  }
  // Synchronize immutable UI snapshots with four bounded Rust table slots.
  // Each table is uploaded once. Warm reads send only a view and a search.
  const slots=Array(4).fill(null),encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{ignoreBOM:true});
  const stats={loads:0,queries:0,edits:0};
  let wasm,comparing,clock=0;
  const binary=()=>Uint8Array.from(atob('__DATABASE_WASM__'),c=>c.charCodeAt(0));
  function engine(){
    if(wasm)return wasm;
    if(typeof WebAssembly!=='object')throw Error('Enable WebAssembly to open databases.');
    const module=new WebAssembly.Module(binary());
    wasm=new WebAssembly.Instance(module,{env:{
      // Use the platform Unicode collation service for natural text ordering.
      // Rust decides the sort, numeric, date, option, blank and tie semantics.
      compare_text(a,b,f){
        const id=comparing.fields[f].id;
        return compareText(comparing.rows[a].values[id],comparing.rows[b].values[id]);
      }
    }}).exports;
    return wasm;
  }
  function call(slot,op,data,arg=0){
    const core=engine(),input=op===28?data:encoder.encode(JSON.stringify(data));
    const ptr=core.reserve(input.byteLength);
    if(!ptr)throw Error('This database exceeds the library size limit.');
    new Uint8Array(core.memory.buffer,ptr,input.length).set(input);
    comparing=slots[slot]?.db;
    let size;
    try{size=core.execute(slot,op,arg)}
    catch(e){
      // Never reuse an interrupted transaction or a trapped Wasm instance.
      slots.fill(null);wasm=undefined;throw e;
    }finally{comparing=null}
    if(!size)return;
    const value=decoder.decode(new Uint8Array(core.memory.buffer,core.output(),Math.abs(size)));
    if(size<0)throw Error(value);
    return op===3?value:JSON.parse(value);
  }
  function load(db,copy){
    const available=slots.indexOf(null);
    const slot=available<0?slots.reduce((i,x,j)=>x.age<slots[i].age?j:i,0):available;
    slots[slot]=null;
    const normalized=call(slot,0,db);
    if(!Array.isArray(db.rows))throw Error('Invalid records.');
    normalized.rows=copy?structuredClone(db.rows):db.rows;
    const snapshot=copy?normalized:db;
    slots[slot]={db:snapshot,age:++clock,length:db.rows.length};
    stats.loads++;
    return {slot,normalized};
  }
  function table(db){
    const slot=slots.findIndex(x=>x?.db===db&&x.length===db.rows.length);
    if(slot<0)return load(db,false).slot;
    slots[slot].age=++clock;
    return slot;
  }
  function validate(db){
    return load(db,true).normalized;
  }
  function update(db,header){
    const slot=table(db);
    const clean=call(slot,6,header);
    clean.rows=db.rows;
    slots[slot].db=clean;
    return clean;
  }
  function dropField(db,id){
    // Callers can stage several schema changes before a destructive edit.
    const {slot}=load(db,false);
    Object.assign(db,call(slot,7,id));
    return db;
  }
  function changeRow(db,id,row){
    const slot=table(db);
    const i=id?call(slot,9,id):db.rows.length;
    if(i===null)throw Error('This record changed. Reopen it to edit.');
    call(slot,1,row,i);
    // Copy only the reference array. The previous snapshot may still be
    // in-flight to SQLite. No cell or prior row is ever mutated here.
    const rows=db.rows.slice();
    if(row===null)rows.splice(i,1);
    else rows[i]=row;
    const next={...db,rows};
    slots[slot].db=next;slots[slot].length=rows.length;
    stats.edits++;
    return next;
  }
  function query(db,view,search=''){
    stats.queries++;
    return call(table(db),2,{view,search}).map(i=>db.rows[i]);
  }
  function windowed(db,view,search,page){
    stats.queries++;
    const slot=table(db);
    if(view.type==='board'||view.type==='calendar'){
      const [length,buckets]=call(slot,4,{view,search});
      return {length,rows:new Map(Object.entries(buckets)),page:0};
    }
    const [length,actual,indices]=call(slot,5,{view,search},page);
    return {length,rows:indices.map(i=>db.rows[i]),page:actual};
  }
  const csv=(db,view,search='')=>call(table(db),3,{view,search});
  const count=(db,id)=>call(table(db),8,id);
  const row=(db,id)=>db.rows[call(table(db),9,id)];
  return {limits,newDB,newView,dropField,operators,query,validate,update,changeRow,windowed,csv,count,row,binary,
    candidates:bytes=>call(0,28,bytes),
    get stats(){return {...stats,backend:wasm?'rust-wasm':'cold'}}};
})();
