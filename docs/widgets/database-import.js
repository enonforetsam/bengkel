// Incremental UTF-8 CSV input. Only one slice, a small preview and the current
// upload batch are resident. The caller publishes the staged rows atomically.
const dbImport=(()=>{
  const {limits}=dbModel;
  const types={title:'Name',text:'Text',number:'Number',date:'Date',checkbox:'Checkbox',select:'Select',url:'URL'};
  const delimiters={comma:',',tab:'\t',semicolon:';'};
  const fold=s=>s.trim().normalize().toLowerCase();
  const compact=s=>s.length>72?s.slice(0,71)+'…':s;
  const display=n=>n.toLocaleString();
  function fail(message){throw Error(message)}
  function check(signal){if(signal.aborted)throw new DOMException('Cancelled','AbortError')}
  async function* chunks(file,signal){
    const decoder=new TextDecoder('utf-8',{fatal:true}),size=256*1024;
    for(let offset=0;offset<file.size;offset+=size){
      check(signal);
      const end=Math.min(offset+size,file.size),bytes=await file.slice(offset,end).arrayBuffer();
      check(signal);
      let text;
      try{text=decoder.decode(bytes,{stream:end<file.size})}
      catch{fail('Save the file as UTF-8 CSV and try again.')}
      if(text.includes('\0'))fail('This file contains binary data. Choose a UTF-8 CSV file.');
      yield {text,end};
    }
  }
  // Find the most frequent unquoted separator on the first non-empty line.
  async function detect(file,signal){
    const counts={',':0,'\t':0,';':0};
    let quoted=false,seen=false;
    outer:for await(const {text} of chunks(file,signal)){
      for(const c of text){
        if(c==='"')quoted=!quoted;
        if(!quoted){
          if(c==='\n'||c==='\r'){
            if(seen)break outer;
            continue;
          }
          if(Object.hasOwn(counts,c))counts[c]++;
        }
        seen=true;
      }
    }
    return Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
  }

  // Preserve quoted CRLF, escaped quotes and multibyte text across chunks.
  // A closing quote is provisional until we see the following character.
  function reader(delimiter){
    let row=[],cell='',quoted=false,closed=false,skipLF=false,n=1;
    const error=message=>fail('CSV row '+display(n)+'. '+message);
    function append(value){
      if(cell.length+value.length>limits.text)error('A value exceeds '+display(limits.text)+' characters.');
      cell+=value;
    }
    function field(){
      row.push(cell);cell='';closed=false;
    }
    function record(){
      field();n++;
      const done=row;
      row=[];
      return done;
    }
    return function* read(text,eof){
      let start=0;
      for(let i=0;i<text.length;i++){
        const c=text[i];
        if(skipLF){
          skipLF=false;
          if(c==='\n'){start=i+1;continue}
        }
        if(quoted){
          if(c==='"'){
            append(text.slice(start,i));start=i+1;
            quoted=false;closed=true;
          }
          continue;
        }
        if(c==='"'){
          if(closed)append('"');
          else if(i!==start||cell)error('Put double quotes around the entire value.');
          quoted=true;closed=false;start=i+1;
        }else if(c===delimiter||c==='\n'||c==='\r'){
          if(i>start)append(text.slice(start,i));
          start=i+1;
          if(c===delimiter)field();
          else{
            skipLF=c==='\r';
            if(row.length||cell||closed)yield record();
          }
        }else if(closed)error('Expected a separator or line break after a closing quote.');
      }
      if(start<text.length)append(text.slice(start));
      if(eof){
        if(quoted)error('Missing closing quote.');
        if(row.length||cell||closed)yield record();
      }
    };
  }
  function width(row,columns,n){
    if(row.length!==columns)fail('CSV row '+display(n)+' has '+row.length+' columns. Expected '+columns+'. Check the separator and quotes.');
  }
  async function sample(file,delimiter,header,signal){
    const read=reader(delimiter),rows=[];
    let names;
    preview:for await(const {text,end} of chunks(file,signal)){
      for(const row of read(text,end===file.size)){
        if(!names){
          names=row.map((name,i)=>header&&name.trim()?name.trim():'Column '+(i+1));
          if(header)continue;
        }
        width(row,names.length,rows.length+(header?2:1));
        rows.push(row);
        if(rows.length===24)break preview;
      }
    }
    if(!rows.length)fail('No records found. Add data rows or turn off “First row has column names”.');
    return {names,rows};
  }
  const numeric=s=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)&&Number.isFinite(Number(s));
  const iso=s=>/^[1-9]\d{3}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
  const yes=/^(?:true|yes|1|checked)$/i,no=/^(?:false|no|0|unchecked)$/i;
  function infer(values){
    const filled=values.map(x=>x.trim()).filter(Boolean);
    if(!filled.length)return 'text';
    if(filled.every(iso))return 'date';
    if(filled.every(v=>/^(true|false|yes|no)$/i.test(v)))return 'checkbox';
    if(filled.every(v=>numeric(v)&&!/^0\d/.test(v)))return 'number';
    if(filled.every(v=>/^https?:\/\/\S+$/i.test(v)))return 'url';
    return 'text';
  }
  function convert(f,raw,n){
    const v=f.type==='text'?raw:raw.trim();
    const error=msg=>fail('CSV row '+display(n)+' · '+f.name+'. '+msg);
    if(!v){
      if(f.type==='title')error('Each record needs a name.');
      return;
    }
    const max=limits[f.type]||limits.name;
    if(v.length>max)error('Use at most '+display(max)+' characters.');
    if(f.type==='checkbox'){
      if(yes.test(v))return true;
      if(no.test(v))return false;
      error('Use true or false, yes or no, or 1 or 0.');
    }
    if(f.type==='number'&&!numeric(v))error('Use a number without thousands separators.');
    if(f.type==='date'&&!iso(v))error('Use a valid date in YYYY-MM-DD format.');
    if(f.type==='select'&&!f.options.includes(v))error('Choose one of this field’s options.');
    if(f.type==='url'){
      let url;
      try{url=new URL(v)}catch{}
      if(!url?.hostname||!/^https?:\/\/\S+$/i.test(v))error('Use a web address starting with https:// or http://.');
    }
    return v;
  }
  async function* batches({file,header,delimiter,names},mapping,signal,progress){
    const read=reader(delimiter);
    let batch=[],size=0,n=0;
    for await(const {text,end} of chunks(file,signal)){
      for(const row of read(text,end===file.size)){
        n++;
        if(header&&n===1)continue;
        width(row,names.length,n);
        const values={};
        let bytes=68;
        for(const {f,i} of mapping){
          const val=convert(f,row[i],n);
          if(val===undefined)continue;
          values[f.id]=val;
          bytes+=f.id.length+8+(typeof val==='string'?val.length*6:5);
        }
        if(batch.length&&(size+bytes>4*1024*1024||batch.length===4096)){
          yield batch;
          check(signal);batch=[];size=0;
        }
        size+=bytes;
        batch.push({id:lifeId(),values});
      }
      progress(end);
    }
    if(batch.length)yield batch;
    check(signal);
  }
  const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(label)+'</option>';
  function preview(db,plan,fresh){
    const {names,rows}=plan;
    const example=i=>rows.find(r=>r[i].trim())?.[i]||'';
    const columns=current=>names.map((s,i)=>option(i,(i+1)+' · '+compact(s),current)).join('');
    const title=names.findIndex(s=>[fold(db.fields[0].name),'name','title'].includes(fold(s)));
    const primary=Math.max(0,title);
    if(fresh){
      const fields=names.map((s,i)=>{
        const values=rows.map(r=>r[i]);
        const type=(i===primary||i<limits.fields-Number(primary>=limits.fields))?infer(values):'skip';
        const options=[...new Set(values.map(x=>x.trim()).filter(Boolean))];
        return '<div class="dbi-line" data-dbi-line="'+i+'">'+
          '<div class="dbi-source"><b>'+esc(compact(s))+'</b><small>'+esc(compact(example(i)))+'</small></div>'+
          '<input data-dbi-name="'+i+'" aria-label="Field name for column '+(i+1)+'" maxlength="'+limits.name+'" value="'+
          esc(s.slice(0,limits.name).replace(/[\uD800-\uDBFF]$/,''))+'">'+
          '<div><select data-dbi-type="'+i+'" aria-label="Field type for column '+(i+1)+'">'+
          Object.entries({...types,skip:'Skip'}).slice(1).map(([k,label])=>option(k,label,type)).join('')+
          '</select><span class="dbi-primary" hidden>Name</span></div>'+
          '<label class="dbi-options" hidden>Options, one per line<textarea data-dbi-options="'+i+'" rows="3">'+
          esc(options.join('\n'))+'</textarea></label></div>';
      }).join('');
      return '<label>Use as the record name<select id="dbi-title">'+columns(primary)+'</select></label>'+
        '<p>Check the field names and types suggested from the first '+rows.length+' data '+(rows.length===1?'row':'rows')+
        '. Choose Skip to leave a column out.</p><div class="dbi-head" aria-hidden="true"><span>CSV column and sample</span><span>Field name</span><span>Type</span></div>'+fields;
    }
    const used=new Set();
    const match=db.fields.map(f=>{
      const i=names.findIndex((s,k)=>!used.has(k)&&fold(s)===fold(f.name));
      if(i>=0)used.add(i);
      return i;
    });
    if(match[0]<0){
      if(title!==-1&&!used.has(title))match[0]=title;
      else match[0]=names.findIndex((_,k)=>!used.has(k));
    }
    return '<p>Match columns to the current fields. Each row adds a new record. Existing records stay in place.</p>'+
      '<div class="dbi-head" aria-hidden="true"><span>Database field</span><span>CSV column</span><span>Sample value</span></div>'+
      db.fields.map((f,i)=>'<div class="dbi-line"><div class="dbi-source"><b>'+esc(f.name)+'</b><small>'+types[f.type]+'</small></div>'+
        '<select data-dbi-map="'+f.id+'" aria-label="CSV column for '+esc(f.name)+'">'+
        option(-1,i===0?'Choose a column':'Skip',match[i])+columns(match[i])+'</select>'+
        '<small data-dbi-example></small></div>').join('');
  }
  function open(db,run){
    const existing=db.storage?.count??db.rows.length;
    const fresh=existing===0&&db.fields.length===1;
    modal('Import CSV',
      '<form id="dbi-form" novalidate><div id="dbi-setup">'+
      '<p>Append records to <b>'+esc(db.name)+'</b> from a UTF-8 file. Changes appear in every linked view.</p>'+
      '<label>CSV file<input type="file" id="dbi-file" accept=".csv,.tsv,text/csv,text/tab-separated-values"></label>'+
      '<div class="dbi-config"><label class="dbi-check"><input type="checkbox" checked id="dbi-header">First row has column names</label>'+
      '<label>Separator<select id="dbi-delimiter">'+option('auto','Detect automatically','auto')+
      option('comma','Comma')+option('semicolon','Semicolon')+option('tab','Tab')+'</select></label></div>'+
      '<div id="dbi-preview"></div></div>'+
      '<div id="dbi-progress" hidden><b role="status"></b><progress aria-label="Import progress"></progress>'+
      '<p>Keep this window open until the import finishes.</p></div>'+
      '<div class="dbi-footer"><p id="dbi-error" role="alert"></p><div class="actions">'+
      '<small id="dbi-summary"></small><button type="button" class="cc-outline" id="dbi-cancel">Cancel</button>'+
      '<button type="submit" class="cc-primary" id="dbi-submit" disabled>Import records</button>'+
      '</div></div></form>');
    const form=dialog.querySelector('#dbi-form'),q=s=>form.querySelector(s);
    const previewBox=q('#dbi-preview'),error=q('#dbi-error'),summary=q('#dbi-summary'),submit=q('#dbi-submit');
    const progress=q('#dbi-progress'),meter=q('progress'),cancel=q('#dbi-cancel'),close=dialog.querySelector('[data-close]');
    let plan,reading,running,saving=false,copied=0,imported=0;
    const alive=()=>form.isConnected&&dialog.open;
    function update(){
      if(!plan)return;
      error.textContent='';
      const used=new Set();
      if(fresh){
        const title=+q('#dbi-title').value;
        for(const line of form.querySelectorAll('[data-dbi-line]')){
          const i=+line.dataset.dbiLine,primary=i===title;
          const type=line.querySelector('select');
          type.hidden=primary;
          line.querySelector('.dbi-primary').hidden=!primary;
          line.querySelector('.dbi-options').hidden=primary||type.value!=='select';
          const skip=!primary&&type.value==='skip';
          line.querySelector('input').disabled=skip;
          if(!skip)used.add(i);
        }
      }else{
        for(const select of form.querySelectorAll('[data-dbi-map]')){
          const i=+select.value;
          select.nextElementSibling.textContent=i===-1?'—':compact(plan.rows.find(row=>row[i].trim())?.[i]||'');
          if(i===-1){
            if(select.dataset.dbiMap==='title')error.textContent='Select the column with record names.';
          }else{
            if(used.has(i))error.textContent='Use each CSV column once.';
            used.add(i);
          }
        }
      }
      if(used.size>limits.fields)error.textContent='Choose up to '+limits.fields+' fields.';
      summary.textContent=used.size+' of '+plan.names.length+' columns selected';
      submit.disabled=!!error.textContent;
    }
    async function inspect(){
      reading?.abort();
      reading=new AbortController();
      const {signal}=reading,file=q('#dbi-file').files[0],header=q('#dbi-header').checked;
      plan=null;submit.disabled=true;previewBox.replaceChildren();error.textContent='';summary.textContent='';
      if(!file)return;
      summary.textContent='Reading preview…';
      try{
        const delimiter=delimiters[q('#dbi-delimiter').value]||await detect(file,signal);
        const data=await sample(file,delimiter,header,signal);
        if(!alive()||signal.aborted)return;
        plan={file,delimiter,header,...data};
        previewBox.innerHTML=preview(db,plan,fresh);
        update();
      }catch(e){
        if(!alive()||signal.aborted)return;
        error.textContent=e.message;summary.textContent='';
      }
    }
    function mapping(){
      if(!fresh)return db.fields.map(f=>({f,i:+q('[data-dbi-map="'+f.id+'"]').value})).filter(x=>x.i>=0);
      const title=+q('#dbi-title').value,mapped=[],names=new Set();
      for(const line of form.querySelectorAll('[data-dbi-line]')){
        const i=+line.dataset.dbiLine;
        const type=i===title?'title':line.querySelector('select').value;
        if(type==='skip')continue;
        const name=line.querySelector('input').value.trim(),id=type==='title'?'title':lifeId();
        if(!name||names.has(fold(name)))fail('Give each field a different, nonempty name.');
        names.add(fold(name));
        const options=type==='select'?line.querySelector('textarea').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[];
        if(type==='select'&&(!options.length||options.length>limits.options||new Set(options.map(fold)).size!==options.length))
          fail('Use 1 to '+limits.options+' distinct options for '+name+'.');
        const entry={f:{id,name,type,options},i};
        if(type==='title')mapped.unshift(entry);else mapped.push(entry);
      }
      return mapped;
    }
    function status({phase,count=0}){
      if(!alive()||running?.signal.aborted)return;
      if(phase==='copy')copied=count;
      if(phase==='import')imported=count;
      const n=display(phase==='index'?copied+imported:count);
      const label={copy:'Copying existing records · '+n,import:'Importing records · '+n,index:'Indexing records · '+n,save:'Saving records…'};
      saving=phase==='save';
      progress.querySelector('b').textContent=label[phase];
      cancel.disabled=close.disabled=saving;
      if(phase!=='import')meter.removeAttribute('value');
    }
    function stop(){
      if(saving)return;
      if(!running){dialog.close();return}
      running.abort();cancel.disabled=close.disabled=true;
      progress.querySelector('b').textContent='Cancelling import…';
    }
    form.onchange=e=>{
      if(running)return;
      if(previewBox.contains(e.target))update();
      else inspect();
    };
    cancel.onclick=stop;
    close.onclick=e=>{
      if(!running)return;
      e.stopPropagation();stop();
    };
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!plan||running)return;
      update();if(submit.disabled)return;
      try{
        const mapped=mapping();
        running=new AbortController();
        copied=imported=0;
        const {signal}=running;
        progress.hidden=false;q('#dbi-setup').hidden=submit.hidden=true;
        meter.max=plan.file.size;meter.value=0;
        summary.textContent='';
        status({phase:existing?'copy':'import'});
        dialog.scrollTop=0;
        await run({
          batches:batches(plan,mapped,signal,end=>{meter.value=end}),
          ...(fresh?{fields:mapped.map(x=>x.f)}:{}),signal,onProgress:status
        });
      }catch(e){
        if(!alive())return;
        if(running?.signal.aborted){dialog.close();return}
        saving=false;running=null;
        progress.hidden=true;q('#dbi-setup').hidden=submit.hidden=cancel.disabled=close.disabled=false;
        update();
        error.textContent=e.message||'Could not import these records.';
      }
    };
    const onCancel=e=>{if(running&&alive()){e.preventDefault();stop()}};
    dialog.addEventListener('cancel',onCancel);
    dialog.addEventListener('close',()=>{
      dialog.removeEventListener('cancel',onCancel);
      reading?.abort();
      if(!saving)running?.abort();
    },{once:true});
  }
  return {open};
})();
