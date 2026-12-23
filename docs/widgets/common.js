// These tools live in the page's widget settings. Only the public name and
// kind are available to the existing AI layout and workspace designers.
const commonWidgets=(()=>{
  const definitions=[
    ['notepad','Notepad','note','Write a longer note right on this page.','note pad text notes scratchpad writing memo'],
    ['sticky','Sticky notes','pin','Pin a short reminder and choose a paper colour.','sticky note post it post-it reminder memo'],
    ['checklist','Checklist','tick','Add items and tick them off as you go.','check box checkbox checkboxes check list todo to do to-do tasks'],
    ['htmlbox','HTML box','file','Preview simple HTML without scripts or external content.','html box markup code snippet formatting'],
    ['calendar','Calendar','week','Browse the year, month or week and plan a day.','year month week dates schedule agenda planner'],
    ['database','Database','table','Build a table with custom fields, filters and saved views.','data base database records table list board kanban grid collection spreadsheet'],
    ['insights','Insights','chart','Track a project question, its measures and your next step.','project insights metrics analytics csv snapshot kpi'],
    ['focus','Focus timer','clock','Run a work session for the minutes you choose.','focus timer pomodoro study session work sprint countdown timer stopwatch clock'],
    ['countdown','Countdown','week','Count the calendar days to a date you care about.','countdown days until deadline due date event holiday birthday launch'],
    ['goal','Goal tracker','target','Track progress towards a number you set.','goal tracker target progress habit milestone savings counter tally']
  ];
  for(const [key,tool] of widgetTools){
    definitions.push([key,tool.title,tool.symbol,tool.help,tool.aliases]);
  }
  for(const [key,title,symbol,help,aliases] of definitions){
    cards.set(key,{key,title,symbol,help,aliases,sources:[],role:'common',repeatable:key!=='calendar'&&key!=='insights'});
  }
  function instance(key){
    const base=typeof key==='string'&&/^([a-z]+)-[0-9a-f]{32}$/.exec(key)?.[1];
    const card=base&&cards.get(base);
    return card?.repeatable?card:null;
  }
  const colours={lemon:'Lemon',peach:'Peach',rose:'Rose',lilac:'Lilac',sky:'Sky',mint:'Mint',graphite:'Graphite'};
  const text=(s,limit)=>typeof s==='string'?s.slice(0,limit):'';
  // Focus, Countdown and Goal keep small validated values. Bad or missing
  // numbers fall back so imported content can never break a widget.
  const MINUTE=60000,DAY=86400000;
  const whole=(v,min,max,fallback)=>Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):fallback;
  const amount=(v,min,max,fallback)=>Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v*100)/100)):fallback;
  // Calendar days use local year, month and day numbers (as UTC) so daylight
  // saving changes and time zones never shift the result.
  const dayNumber=(y,m,d)=>Date.UTC(y,m-1,d)/DAY;
  function targetDay(date){
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if(!m)return NaN;
    if(+m[1]<1900||+m[1]>2999)return NaN;
    const n=dayNumber(+m[1],+m[2],+m[3]),back=new Date(n*DAY);
    return back.getUTCFullYear()===+m[1]&&back.getUTCMonth()===+m[2]-1&&back.getUTCDate()===+m[3]?n:NaN;
  }
  const todayKey=()=>{const t=new Date();return t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate()};
  const today=()=>{const t=new Date();return dayNumber(t.getFullYear(),t.getMonth()+1,t.getDate())};
  function clean(kind,data){
    if(widgetTools.has(kind))return widgetTools.get(kind).clean(data);
    if(kind==='focus'){
      const minutes=whole(data?.minutes,1,720,25),full=minutes*MINUTE,now=Date.now();
      let end=Number.isFinite(data?.end)?Math.round(data.end):0,left=whole(data?.left,0,full,full);
      if(end>0){
        end=Math.min(end,now+full);
        if(end<=now)return {minutes,left:0,end:0};
        return {minutes,left:full,end};
      }
      return {minutes,left,end:0};
    }
    if(kind==='countdown'){
      const date=text(data?.date,10);
      return {label:text(data?.label,60),date:Number.isNaN(targetDay(date))?'':date};
    }
    if(kind==='goal'){
      return {name:text(data?.name,60),progress:amount(data?.progress,0,1e9,0),target:amount(data?.target,0.01,1e9,10)};
    }
    if(kind==='database')return databaseWidget.reference(data);
    if(kind==='sticky')return {text:text(data?.text,2400),colour:Object.hasOwn(colours,data?.colour)?data.colour:'lemon'};
    if(kind==='checklist'){
      const items=Array.isArray(data?.items)?data.items.slice(0,200):[];
      return {items:items.map(x=>({label:text(x?.label,300),done:x?.done===true})),entry:text(data?.entry,300)};
    }
    if(kind==='htmlbox')return {text:text(data?.text,20000),preview:data?.preview===true};
    if(kind==='notepad')return {text:text(data?.text,20000)};
  }
  function settings(key,data){
    if(key==='insights'&&data)return {content:insightsWidget.clean(data)};
    if(key==='week'||key==='calendar'){
      return ['week','month','year'].includes(data?.view)?{content:{view:data.view}}:{};
    }
    const kind=cardFor(key)?.key;
    return data&&cards.get(kind)?.repeatable?{content:clean(kind,data)}:{};
  }

  // Parse in inert template contents. Construct a fresh fragment using
  // text nodes and these formatting tags only. Never copy attributes or URLs.
  const safe=new Set('p br strong b i em del s u small mark h1 h2 h3 h4 h5 h6 hr ul ol li blockquote code pre sub sup div span kbd'.split(' '));
  const omit=new Set('script style svg math iframe frame object audio video applet embed template noscript head title textarea'.split(' '));
  function preview(raw){
    const template=document.createElement('template');
    template.innerHTML=raw;
    const root=document.createElement('div');
    let removed=false;
    function copy(parent,node,depth){
      if(node.nodeType===3){parent.append(node.data);return}
      if(node.nodeType!==1)return;
      const tag=node.localName;
      if(depth>50||node.namespaceURI!=='http://www.w3.org/1999/xhtml'||omit.has(tag)){removed=true;return}
      if(!safe.has(tag)||node.attributes.length)removed=true;
      const dest=safe.has(tag)?document.createElement(tag):parent;
      if(dest!==parent)parent.append(dest);
      for(const child of node.childNodes)copy(dest,child,depth+1);
    }
    for(const child of template.content.childNodes)copy(root,child,0);
    return '<div class="common-preview">'+(root.innerHTML||'<p>No formatted text to preview.</p>')+'</div>'+
      (removed?'<small role="status">Unsupported tags and attributes were left out of the preview.</small>':'');
  }
  const control=(attr,label,extra='')=>'<button type="button" class="plain" data-common-'+attr+' '+extra+'>'+label+'</button>';
  const editor=(attr,label,hint,value,limit)=>'<textarea data-common-'+attr+' rows="5" maxlength="'+limit+'" aria-label="'+label+'" placeholder="'+esc(hint)+'">\n'+esc(value)+'</textarea>';
  const meter=items=>items.filter(i=>i.done).length+' of '+items.length+' done';
  function checklist(c){
    const rows=c.items.map(({label,done},i)=>'<div class="common-line" data-common-row="'+i+'">'+
      '<label><input type="checkbox" data-common-check aria-label="Complete item '+(i+1)+'"'+(done?' checked':'')+'></label>'+
      '<div class="common-wrap" data-size="'+esc(label)+'"><textarea data-common-label rows="1" aria-label="Item '+(i+1)+'" maxlength="300">\n'+esc(label)+'</textarea></div>'+
      control('remove',icon('close'),'aria-label="Remove item '+(i+1)+'"')+'</div>').join('');
    return (rows?'<div class="common-meter"><progress aria-label="Items completed" value="'+c.items.filter(x=>x.done).length+'" max="'+c.items.length+'"></progress>'+
      '<small role="status">'+meter(c.items)+'</small></div>'+rows:'')+
      (c.items.length<200?'<div class="common-entry"><input data-common-entry aria-label="New checklist item" maxlength="300" placeholder="Add an item…" value="'+esc(c.entry)+'">'+
        control('add',icon('plus'),'aria-label="Add checklist item"'+(c.entry.trim()?'':' disabled'))+'</div>':'<small>200 items · Start another checklist for more.</small>');
  }
  // Undo for a removed checklist row. Held in memory for this panel only, so a
  // refresh or page change starts clean. Long window for touch users.
  const removals=new WeakMap(),UNDO_MS=15000;
  function clearUndo(panel){
    const entry=removals.get(panel);
    if(!entry)return;
    clearTimeout(entry.timer);
    entry.bar.remove();
    removals.delete(panel);
  }
  function offerUndo(panel,{item,index}){
    clearUndo(panel);
    const bar=document.createElement('div');
    bar.className='common-undo';bar.dataset.commonUndoBar='';bar.setAttribute('role','status');
    bar.innerHTML='<span>Item removed.</span>'+control('undo','Undo','aria-label="Undo removing item"');
    const timer=setTimeout(()=>{
      const had=bar.contains(document.activeElement);
      clearUndo(panel);
      if(had&&panel.isConnected)panel.querySelector('[data-common-entry],[data-common-label]')?.focus({preventScroll:true});
    },UNDO_MS);
    removals.set(panel,{item,index,bar,timer});
  }
  function showUndo(panel,count){
    const pending=removals.get(panel);
    if(!pending)return;
    if(count>=200)return clearUndo(panel);
    const next=panel.querySelector('[data-common-row="'+pending.index+'"]')||panel.querySelector('.common-entry');
    if(next)next.before(pending.bar);
  }
  // Focus timer. Only the deadline (c.end) is stored while running, so the
  // display is always derived from the clock and cannot drift or need writes.
  const two=n=>String(n).padStart(2,'0');
  const clock=ms=>{
    const s=Math.ceil(ms/1000),h=Math.floor(s/3600);
    return (h?h+':'+two(Math.floor(s%3600/60)):Math.floor(s/60))+':'+two(s%60);
  };
  const number=n=>n.toLocaleString(undefined,{maximumFractionDigits:2});
  function focusView(c){
    const full=c.minutes*MINUTE,running=c.end>0,left=running?Math.max(0,c.end-Date.now()):c.left;
    const mode=running?'running':left===0?'done':left===full?'idle':'paused';
    const status={
      idle:'Ready · '+c.minutes+' min',paused:'Paused',done:'Session complete',
      running:'Focusing · ends '+new Date(c.end).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
    }[mode];
    const label={idle:'Start',running:'Pause',paused:'Resume',done:'Start again'}[mode];
    return {full,left,mode,status,label,time:clock(left),elapsed:100*(full-left)/full};
  }
  const sculpted=panel=>panel.closest('[data-widget]')?.dataset.finish==='3d';
  function focusTool(c,solid){
    const v=focusView(c),still=v.mode==='idle'||v.mode==='done';
    if(v.mode==='running')wake();
    // As the hand advances clockwise it leaves a faint track behind it.
    return '<div class="common-stage common-focus" data-mode="'+v.mode+'">'+
      (solid?liveInstruments.render('focus',c,v):'<div class="common-dial">'+
        '<svg viewBox="0 0 140 140" fill="none" aria-hidden="true" focusable="false">'+
          '<circle cx="70" cy="70" r="63" stroke="currentColor" stroke-width="7" opacity=".2"/>'+
          '<circle cx="70" cy="70" r="55" stroke="currentColor" stroke-width="3" pathLength="60" stroke-dasharray=".22 .78" opacity=".42"/>'+
          '<circle cx="70" cy="70" r="54" stroke="currentColor" stroke-width="5" pathLength="12" stroke-dasharray=".07 .93"/>'+
          '<circle class="common-arc" cx="70" cy="70" r="63" transform="rotate(-90 70 70)" stroke="currentColor" stroke-width="7" pathLength="100" stroke-dasharray="100" stroke-dashoffset="'+(-v.elapsed)+'"/>'+
          '<circle class="common-hand" cx="70" cy="7" r="5" fill="currentColor" stroke="var(--paper)" stroke-width="2" transform="rotate('+(v.elapsed*3.6)+' 70 70)"/>'+
        '</svg>'+
        '<strong class="common-big" data-common-time data-digits="'+v.time.length+'">'+v.time+'</strong>'+
      '</div>')+
      '<progress aria-label="Session progress" data-common-bar value="'+(v.full-v.left)+'" max="'+v.full+'"></progress>'+
      '<small role="status" data-common-status>'+v.status+'</small></div>'+
      '<div class="common-actions">'+control('toggle',v.label)+
      control('reset',icon('undo')+'Reset')+'</div>'+
      '<div class="common-actions" role="group" aria-label="Session length">'+[15,25,50].map(m=>
        control('preset="'+m+'"',m+' min','aria-pressed="'+(c.minutes===m)+'"'+(still?'':' disabled'))).join('')+'</div>'+
      '<label class="common-field"><small>Custom minutes (1 to 720)</small><input type="number" data-common-minutes min="1" max="720" step="1" inputmode="numeric" value="'+c.minutes+'"'+(still?'':' disabled')+'></label>';
  }
  function paintFocus(panel,c){
    const v=focusView(c),set=(sel,value)=>{const el=panel.querySelector(sel);if(el&&el.textContent!==value)el.textContent=value};
    set('[data-common-status]',v.status);set('[data-common-toggle]',v.label);
    panel.querySelector('.common-focus').dataset.mode=v.mode;
    if(sculpted(panel))liveInstruments.paint(panel,v);
    else{
      set('[data-common-time]',v.time);
      panel.querySelector('[data-common-time]').dataset.digits=v.time.length;
      panel.querySelector('.common-arc').setAttribute('stroke-dashoffset',-v.elapsed);
      panel.querySelector('.common-hand').setAttribute('transform','rotate('+(v.elapsed*3.6)+' 70 70)');
    }
    const still=v.mode==='idle'||v.mode==='done';
    panel.querySelector('[data-common-bar]').max=v.full;
    panel.querySelector('[data-common-bar]').value=v.full-v.left;
    for(const b of panel.querySelectorAll('[data-common-preset]')){
      b.setAttribute('aria-pressed',String(Number(b.dataset.commonPreset)===c.minutes));b.disabled=!still;
    }
    const minutes=panel.querySelector('[data-common-minutes]');
    minutes.disabled=!still;
    if(document.activeElement!==minutes)minutes.value=c.minutes;
  }

  // Countdown. Whole local calendar days, so midnight and time zones are
  // handled by the device clock rather than by stored hours.
  function countdownResult(c,solid){
    const n=targetDay(c.date)-today(),title=c.label?'<small>'+esc(c.label)+'</small>':'';
    if(Number.isNaN(n)){
      if(solid)return liveInstruments.render('countdown',c,{title:c.label,big:'–',unit:'Choose a date to start counting.',date:''});
      return '<div class="common-leaf common-start">'+widgetCharacter.picture('countdown')+'<p>Choose a date to start counting.</p></div>';
    }
    const [big,unit]=n>0?[number(n),n===1?'day to go':'days to go']:n===0?['Today','is the day']:[number(-n),n===-1?'day ago':'days ago'];
    const [y,m,d]=c.date.split('-').map(Number);
    const date=new Date(y,m-1,d).toLocaleDateString([],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    if(solid)return liveInstruments.render('countdown',c,{title:c.label,big,unit,date});
    return '<div class="common-leaf">'+title+'<strong class="common-big">'+big+'</strong><span>'+unit+'</span>'+
      '<time datetime="'+c.date+'">'+esc(date)+'</time></div>';
  }
  function countdownTool(c,solid){
    if(c.date)wake();
    return '<div class="common-stage common-countdown" data-common-result data-day="'+todayKey()+'" aria-live="polite">'+countdownResult(c,solid)+'</div>'+
      '<label class="common-field"><small>Label</small><input data-common-title maxlength="60" placeholder="e.g. Launch day" value="'+esc(c.label)+'"></label>'+
      '<label class="common-field"><small>Date (your local calendar)</small><input type="date" data-common-date min="1900-01-01" max="2999-12-31" value="'+esc(c.date)+'"></label>';
  }
  function paintCountdown(panel,c){
    const out=panel.querySelector('[data-common-result]');
    out.dataset.day=todayKey();out.innerHTML=countdownResult(c,sculpted(panel));
    if(c.date)wake();
  }

  // The same path drives the hillside, the completed trail and the milestone.
  // pathLength normalises its length for every size and repeat instance.
  function goalTrail(pct){
    const route='M10 63 C52 63 51 39 90 43 S133 58 171 43 S211 22 242 22';
    return '<svg class="common-trail" viewBox="0 0 264 76" aria-hidden="true" focusable="false">'+
      '<circle cx="161" cy="23" r="13" fill="currentColor" opacity=".19"/>'+
      '<path d="M6 62 41 30 56 43 94 13 140 49 180 29 251 62V70H6Z" fill="currentColor" opacity=".1"/>'+
      '<path d="m76 27 18-14 21 16-15-5-6 6-7-7Z" fill="var(--paper)"/>'+
      '<path d="'+route+' Q255 22 260 35V68H10Z" fill="currentColor" opacity=".14"/>'+
      '<path d="M24 57v-8m-4 5 4-6 4 6m89-12v-9m-5 6 5-8 5 8m56-5v-6m-4 4 4-6 4 6M242 22V3" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"/>'+
      '<path d="M242 3h17l-4 5 4 5h-17Z" fill="currentColor"/>'+
      '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3">'+
        '<path d="'+route+'" stroke-dasharray="2 5" opacity=".5"/>'+
        '<path d="'+route+'" pathLength="100" stroke-dasharray="'+pct+' 100"/>'+
        '<path d="'+route+'" pathLength="100" stroke-dasharray=".01 200" stroke-dashoffset="'+(-pct)+'" stroke-width="11"/>'+
        '<path d="'+route+'" pathLength="100" stroke-dasharray=".01 200" stroke-dashoffset="'+(-pct)+'" stroke-width="5" stroke="var(--paper)"/>'+
      '</g></svg>';
  }
  function goalResult(c,solid){
    const pct=Math.min(100,Math.floor(c.progress/c.target*100)),reached=c.progress>=c.target;
    const note=reached?'Goal reached'+(c.progress>c.target?' · '+number(c.progress-c.target)+' over':''):number(c.target-c.progress)+' to go';
    if(solid)return liveInstruments.render('goal',c,{pct,note,progress:number(c.progress),target:number(c.target)});
    return '<small>'+(c.name?esc(c.name):'Name your goal below')+'</small>'+
      '<strong class="common-big">'+number(c.progress)+' <span>of '+number(c.target)+'</span></strong>'+
      goalTrail(pct)+
      '<progress aria-label="Goal progress" value="'+pct+'" max="100"></progress>'+
      '<small>'+(reached?icon('tick'):'')+pct+'% · '+note+'</small>';
  }
  function goalTool(c,solid){
    return '<div class="common-stage common-goal" data-common-result aria-live="polite">'+goalResult(c,solid)+'</div>'+
      '<div class="common-stepper">'+control('step="-1"',icon('minus'),'aria-label="Decrease progress by 1"')+
      '<label class="common-field"><small>Progress</small><input type="number" data-common-progress min="0" step="any" inputmode="decimal" value="'+c.progress+'"></label>'+
      control('step="1"',icon('plus'),'aria-label="Increase progress by 1"')+'</div>'+
      '<label class="common-field"><small>Goal name</small><input data-common-name maxlength="60" placeholder="e.g. Read 12 books" value="'+esc(c.name)+'"></label>'+
      '<label class="common-field"><small>Target</small><input type="number" data-common-target min="0.01" step="any" inputmode="decimal" value="'+c.target+'"></label>';
  }
  function paintGoal(panel,c){
    panel.querySelector('[data-common-result]').innerHTML=goalResult(c,sculpted(panel));
    const field=panel.querySelector('[data-common-progress]');
    if(document.activeElement!==field)field.value=c.progress;
  }
  const painters={focus:paintFocus,countdown:paintCountdown,goal:paintGoal};

  // One shared tick serves every Focus timer and Countdown on the page. It
  // reads the clock and updates text only; it saves once, when a session ends.
  let tick;
  function wake(){if(!tick)tick=setInterval(step,1000)}
  function step(){
    let live=false;
    for(const panel of work.querySelectorAll('.common-tool[data-common-kind=focus],.common-tool[data-common-kind=countdown]')){
      const c=currentSettings()[panel.closest('[data-widget]')?.dataset.widget]?.content;
      if(!c)continue;
      if(panel.dataset.commonKind==='countdown'){
        if(!c.date)continue;
        live=true;
        if(panel.querySelector('[data-common-result]').dataset.day!==todayKey())paintCountdown(panel,c);
      }else if(c.end>0){
        live=true;
        if(c.end<=Date.now()&&!draft){c.end=0;c.left=0;save()}
        paintFocus(panel,c);
      }
    }
    if(!live){clearInterval(tick);tick=0}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&tick)step()});

  // Returns true when the event belonged to one of the three tools above.
  function edit(ctx,el){
    const {panel,kind,content:c}=ctx,d=el.dataset,n=el.valueAsNumber;
    if(kind==='focus'&&'commonMinutes' in d){
      if(!Number.isInteger(n)||n<1||n>720)return;
      c.minutes=n;c.left=n*MINUTE;c.end=0;
    }else if(kind==='countdown'&&'commonTitle' in d)c.label=el.value.slice(0,60);
    else if(kind==='countdown'&&'commonDate' in d)c.date=Number.isNaN(targetDay(el.value))?'':el.value;
    else if(kind==='goal'&&'commonName' in d)c.name=el.value.slice(0,60);
    else if(kind==='goal'&&'commonProgress' in d){if(!(n>=0))return;c.progress=amount(n,0,1e9,c.progress)}
    else if(kind==='goal'&&'commonTarget' in d){if(!(n>=0.01))return;c.target=amount(n,0.01,1e9,c.target)}
    else return;
    painters[kind](panel,c);
    return true;
  }
  function press(ctx,el){
    const {panel,kind,content:c}=ctx,d=el.dataset;
    if(kind==='focus'){
      const v=focusView(c);
      if('commonToggle' in d){
        if(v.mode==='running'){c.left=v.left;c.end=0}
        else{c.left=v.mode==='done'?v.full:c.left;c.end=Date.now()+c.left;wake()}
      }else if('commonReset' in d){c.end=0;c.left=v.full}
      else if(d.commonPreset){c.minutes=Number(d.commonPreset);c.left=c.minutes*MINUTE;c.end=0}
      else return;
    }else if(kind==='goal'&&d.commonStep)c.progress=amount(c.progress+Number(d.commonStep),0,1e9,c.progress);
    else return;
    painters[kind](panel,c);
    return true;
  }
  // Clocks and day-based tools share one minute boundary, even with copies
  // on the same page. Repaint only visible tools and never save on a tick.
  let minute;
  function scheduleMinute(){
    if(!minute&&!document.hidden)minute=setTimeout(refreshTime,60000-Date.now()%60000+50);
  }
  function refreshTime(){
    clearTimeout(minute);minute=0;
    if(document.hidden)return;
    for(const panel of work.querySelectorAll('[data-common-clock]')){
      const tool=widgetTools.get(panel.dataset.commonKind);
      const key=panel.closest('[data-widget]')?.dataset.widget;
      if(!tool?.tick||!key)continue;
      if(!draft)tool.tick(panel,tool.clean(currentSettings()[key]?.content));
      scheduleMinute();
    }
  }
  document.addEventListener('visibilitychange',refreshTime);
  function inner(kind,c,solid,caption){
    if(widgetTools.has(kind))return widgetTools.get(kind).body(c,solid,caption);
    if(kind==='focus')return focusTool(c,solid);
    if(kind==='countdown')return countdownTool(c,solid);
    if(kind==='goal')return goalTool(c,solid);
    if(kind==='checklist')return checklist(c);
    if(kind==='sticky'){
      return '<div class="common-sheet" data-paper="'+c.colour+'">'+
        editor('text','Sticky note','A quick reminder…',c.text,2400)+'</div>'+
        '<div class="common-palette" role="group" aria-label="Paper colour">'+Object.entries(colours).map(([key,name])=>
          control('colour="'+key+'"','<span data-paper="'+key+'"></span>','aria-label="'+name+'" title="'+name+'" aria-pressed="'+(c.colour===key)+'"')).join('')+'</div>';
    }
    if(kind==='notepad'){
      return editor('text','Notepad','Start writing…',c.text,20000)+
        '<div class="common-count"><small>Plain text</small><small data-common-count>'+c.text.length.toLocaleString()+' / 20,000</small></div>';
    }
    const help='<small>Formatting only. Scripts, links and external content are disabled.</small>';
    return (c.preview?preview(c.text):editor('html','HTML source','<h3>Project brief</h3>\n<p>Write your summary here.</p>',c.text,20000))+
      '<div class="common-codebar">'+(c.preview?control('edit',icon('pencil')+'Edit HTML'):help+control('preview',icon('expand')+'Preview'))+'</div>';
  }
  function body(key,kind,cfg){
    if(kind==='insights')return insightsWidget.body(cfg.content);
    if(kind==='database')return databaseWidget.body(key,cfg.content);
    if(kind==='calendar')return commonCalendar.body(key);
    const timed=!!widgetTools.get(kind)?.tick;
    if(timed)scheduleMinute();
    return '<div class="common-tool" data-common-kind="'+kind+'"'+(timed?' data-common-clock':'')+'>'+inner(kind,clean(kind,cfg.content),cfg.appearance?.style==='3d',cfg.title)+'</div>';
  }
  function context(el){
    const panel=el.closest('.common-tool');
    if(!panel||draft||!work.contains(panel))return;
    const key=panel.closest('[data-widget]').dataset.widget,kind=panel.dataset.commonKind;
    const cfg=currentSettings()[key]??={};
    const content=cfg.content??=clean(kind);
    const row=el.closest('[data-common-row]');
    return {panel,kind,content,index:row?Number(row.dataset.commonRow):-1};
  }
  work.addEventListener('input',e=>{
    const el=e.target,ctx=context(el);if(!ctx)return;
    const tool=widgetTools.get(ctx.kind);
    if(tool){if(tool.input?.(ctx,el))queuePageSave();return}
    if(ctx.kind in painters){if(edit(ctx,el))queuePageSave();return}
    const {panel,content:c,index}=ctx,d=el.dataset;
    if('commonText' in d||'commonHtml' in d){
      c.text=el.value;
      const count=panel.querySelector('[data-common-count]');
      if(count)count.textContent=c.text.length.toLocaleString()+' / 20,000';
    }else if('commonEntry' in d){
      c.entry=el.value;panel.querySelector('[data-common-add]').disabled=!c.entry.trim();
    }else if('commonLabel' in d){
      c.items[index].label=el.value;
      el.parentElement.dataset.size=el.value;
    }
    else if('commonCheck' in d){
      c.items[index].done=el.checked;
      panel.querySelector('progress').value=c.items.filter(i=>i.done).length;
      panel.querySelector('.common-meter small').textContent=meter(c.items);
    }else return;
    queuePageSave();
  });
  work.addEventListener('focusout',e=>{if(e.target.closest('.common-tool'))flushPageSave()});
  // Leaving a number field shows the saved value, replacing any rejected draft.
  work.addEventListener('change',e=>{
    const ctx=e.target.matches('input[type=number]')&&context(e.target);
    if(!ctx||!(ctx.kind in painters))return;
    const {content:c}=ctx,d=e.target.dataset;
    e.target.value='commonMinutes' in d?c.minutes:'commonTarget' in d?c.target:c.progress;
  });
  work.addEventListener('keydown',e=>{
    if(e.isComposing||!e.target.closest('.common-tool'))return;
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();flushPageSave();return}
    if(e.key!=='Enter')return;
    const el=e.target;
    // These widgets live inside the dashboard. Enter submits only this copy.
    if(el.matches('input[data-fu-what], input[data-tl-duration], input[data-tl-note]')){
      e.preventDefault();
      el.closest('.common-tool').querySelector(el.hasAttribute('data-fu-what')?'[data-fu-save]':'[data-tl-save]')?.click();
      return;
    }
    if(el.matches('[data-common-entry]')){
      e.preventDefault();el.parentElement.querySelector('[data-common-add]').click();
    }else if(el.matches('[data-common-label]')){
      e.preventDefault();el.closest('.common-line').nextElementSibling?.querySelector('[data-common-label],[data-common-entry]')?.focus();
    }
  });
  work.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(!el)return;
    const ctx=context(el);if(!ctx)return;
    const tool=widgetTools.get(ctx.kind);
    if(tool){if(tool.press?.(ctx,el))save();return}
    if(press(ctx,el)){save();return}
    const {panel,kind,content:c,index}=ctx,d=el.dataset;
    let focus,removedItem;
    if(d.commonColour){
      c.colour=d.commonColour;
      panel.querySelector('.common-sheet').dataset.paper=c.colour;
      for(const b of panel.querySelectorAll('[data-common-colour]'))b.setAttribute('aria-pressed',String(b===el));
    }else if('commonAdd' in d&&c.entry.trim()&&c.items.length<200){
      c.items.push({label:c.entry.trim(),done:false});c.entry='';focus='[data-common-entry]';
    }else if('commonRemove' in d&&index>=0){
      removedItem={item:c.items.splice(index,1)[0],index};focus='[data-common-row="'+index+'"] [data-common-label]';
    }else if('commonUndo' in d){
      // Memory only: never written to the page. Restores once, at the old
      // position (clamped if other rows changed), leaving all other edits.
      const u=removals.get(panel);clearUndo(panel);
      if(!u||kind!=='checklist'||c.items.length>=200)return;
      const at=Math.min(u.index,c.items.length);
      c.items.splice(at,0,u.item);focus='[data-common-row="'+at+'"] [data-common-check]';
    }else if('commonPreview' in d||'commonEdit' in d){
      c.preview='commonPreview' in d;focus=c.preview?'[data-common-edit]':'[data-common-html]';
    }else return;
    if(focus){
      panel.innerHTML=inner(kind,c,sculpted(panel));
      if(removedItem)offerUndo(panel,removedItem);
      if(kind==='checklist')showUndo(panel,c.items.length);
      (panel.querySelector(focus)||panel.querySelector('[data-common-entry]')||panel.querySelector('[data-common-label]'))?.focus({preventScroll:true});
    }
    save();
  });
  // The layout editor has a reversible draft. Warn only at the point
  // where removing a tool (including via Defaults) would discard writing.
  function confirmRemoval(){
    const keep=new Set(draft.flat());
    const removed=Object.entries(pageDesk().settings).filter(([key,{content:c}])=>
      (c&&widgetTools.has(cardFor(key)?.key)||c?.text||c?.items?.length||c?.entry||c?.label||c?.date||c?.name||c?.progress||c?.end||
        c?.target&&c.target!==10||c?.minutes&&(c.minutes!==25||c.left!==25*MINUTE)||
        c?.question||c?.metrics?.length||c?.next||key==='insights'&&c?.source)&&
      (!keep.has(key)||!draftConfig[key]?.content));
    if(!removed.length)return false;
    const names=removed.map(([key,cfg])=>cfg.title||cardFor(key).title);
    modal('Delete saved widget content?',
      '<p>Saving this layout will permanently delete the contents of '+esc(names.join(', '))+'.</p>'+
      '<div class="actions">'+button('close','','Keep editing','cc-outline')+
      button('common-delete','','Delete and save','cc-primary')+'</div>');
    return true;
  }
  // Library appearance to starting paper. Ink/Graphite seeds the neutral graphite paper.
  const seeds={mint:'mint',blue:'sky',signal:'peach',ink:'graphite'};
  // Used only when a library placement is created. Later edits and imports use clean().
  function seed(kind,appearance){
    const colour=seeds[appearance?.tone];
    return kind==='sticky'&&colour?clean('sticky',{colour}):null;
  }
  return {body,settings,instance,confirmRemoval,seed};
})();
