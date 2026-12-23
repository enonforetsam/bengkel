/* Bengkel timelog: a manual weekly timesheet. State is a bounded entry list
   (local YYYY-MM-DD date, project, minutes, note), the selected week as an offset
   from this week, and the entry form draft. Nothing time-based is saved on a tick. */
widgetTools.set('timelog',(()=>{
  const MAX=500,PROJECT=40,NOTE=80,DAY=864e5;
  const LIM={project:PROJECT,duration:8,date:10,note:NOTE},FIELDS=Object.keys(LIM);
  const DAYS='Mon Tue Wed Thu Fri Sat Sun'.split(' '),MONTHS='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const p2=n=>String(n).padStart(2,'0'),weeks=n=>Math.min(lastWeek(),Math.max(firstWeek(),Math.round(n)));
  const text=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
  const raw=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const blank=()=>({open:false,edit:0,project:'',duration:'',date:'',note:''});
  const asking=new WeakMap();
  let uid=0;

  // Calendar days as whole numbers (local y/m/d read as UTC), so DST never shifts a date.
  function dayNo(s){
    if(typeof s!=='string')return NaN;
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if(!m||+m[1]<1900||+m[1]>2999)return NaN;
    const n=Date.UTC(+m[1],m[2]-1,+m[3])/DAY,b=new Date(n*DAY);
    return b.getUTCMonth()===m[2]-1&&b.getUTCDate()===+m[3]?n:NaN;
  }
  const keyOf=n=>{const d=new Date(n*DAY);return d.getUTCFullYear()+'-'+p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate())};
  const todayNo=()=>{const t=new Date();return Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())/DAY};
  const monday=n=>n-(new Date(n*DAY).getUTCDay()+6)%7;
  const weekOf=n=>(monday(n)-monday(todayNo()))/7;
  const firstWeek=()=>weekOf(dayNo('1900-01-01')),lastWeek=()=>weekOf(dayNo('2999-12-31'));
  const dm=n=>{const d=new Date(n*DAY);return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]};
  const dayName=n=>DAYS[(new Date(n*DAY).getUTCDay()+6)%7];

  // "90" minutes or "1:30" hours:minutes, 1 to 1440. Returns 0 when invalid.
  function minutesOf(v){
    const s=String(v).trim(),hm=/^(\d{1,2}):([0-5]?\d)$/.exec(s);
    const n=hm?+hm[1]*60+ +hm[2]:/^\d{1,4}$/.test(s)?+s:0;
    return n>=1&&n<=1440?n:0;
  }
  const fmt=m=>m<60?m+'m':Math.floor(m/60)+'h '+p2(m%60)+'m';
  const field=m=>m<60?String(m):Math.floor(m/60)+':'+p2(m%60);
  const nextId=used=>{let n=1;while(used.has(n))n++;return n};

  function clean(data){
    const list=Array.isArray(data?.entries)?data.entries.slice(0,MAX*2):[],ids=new Set(),entries=[];
    for(const e of list){
      const project=text(e?.project,PROJECT),minutes=Number.isFinite(e?.minutes)?Math.round(e.minutes):0;
      if(!project||minutes<1||minutes>1440||Number.isNaN(dayNo(e?.date))||entries.length>=MAX)continue;
      const id=Number.isSafeInteger(e.id)&&e.id>0&&!ids.has(e.id)?e.id:nextId(ids);
      ids.add(id);
      entries.push({id,date:e.date,project,minutes,note:text(e.note,NOTE)});
    }
    const d=data?.draft,open=d?.open===true;
    return {
      entries,week:Number.isFinite(data?.week)?weeks(data.week):0,
      draft:{open,edit:open&&entries.some(e=>e.id===d.edit)?d.edit:0,project:raw(d?.project,PROJECT),duration:raw(d?.duration,8),
        date:Number.isNaN(dayNo(d?.date))?'':d.date,note:raw(d?.note,NOTE)}
    };
  }

  function view(c){
    const start=monday(todayNo())+7*c.week,days=Array(7).fill(0),per=new Map;
    const list=c.entries.filter(e=>{const i=dayNo(e.date)-start;return i>=0&&i<7})
      .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id-b.id);
    let total=0;
    for(const e of list){
      days[dayNo(e.date)-start]+=e.minutes;total+=e.minutes;
      const k=e.project.toLowerCase(),p=per.get(k)||{name:e.project,minutes:0};
      p.minutes+=e.minutes;per.set(k,p);
    }
    return {start,days,list,total,projects:[...per.values()].sort((a,b)=>b.minutes-a.minutes)};
  }

  const btn=(attr,label,cls='',extra='')=>'<button type="button" class="plain timelog-btn'+(cls?' '+cls:'')+'" data-tl-'+attr+extra+'>'+label+'</button>';
  const sr=s=>'<span class="timelog-sr">'+s+'</span>';

  function bars(v,today){
    const top=Math.max(120,...v.days);
    return '<svg class="timelog-bars" viewBox="0 0 70 36" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
      v.days.map((m,i)=>{
        const h=m?Math.max(2,Math.round(m/top*34)):1;
        return '<rect class="timelog-bar'+(v.start+i===today?' is-today':'')+(m?'':' is-zero')+'" x="'+(i*10+1.5)+'" y="'+(36-h)+'" width="7" height="'+h+'"/>';
      }).join('')+'</svg>'+
      '<ol class="timelog-days">'+v.days.map((m,i)=>'<li'+(v.start+i===today?' class="is-today" aria-current="date"':'')+'>'+
        sr(DAYS[i]+', '+fmt(m))+'<span aria-hidden="true"><b class="timelog-d3">'+DAYS[i]+'</b><b class="timelog-d1">'+DAYS[i][0]+'</b></span></li>').join('')+'</ol>';
  }

  function projects(v){
    if(!v.projects.length)return '';
    const rows=v.projects.slice(0,5).map(p=>'<li><span class="timelog-name">'+esc(p.name)+'</span>'+
      '<span class="timelog-share">'+Math.round(p.minutes/v.total*100)+'%</span><b class="timelog-time">'+fmt(p.minutes)+'</b></li>').join('');
    const more=v.projects.length-5;
    return '<ul class="timelog-projects" aria-label="Projects this week">'+rows+(more>0?'<li class="timelog-more">+'+more+' more</li>':'')+'</ul>';
  }

  function form(c){
    const f=c.draft,id='tlp'+(++uid),seen=new Set(),names=[];
    for(const e of c.entries.slice().reverse()){
      const k=e.project.toLowerCase();
      if(!seen.has(k)&&names.length<20){seen.add(k);names.push(e.project)}
    }
    return '<div class="timelog-form" role="group" aria-label="'+(f.edit?'Edit entry':'Log time')+'">'+
      '<label class="timelog-field timelog-wide"><small>Project or client</small><input data-tl-project maxlength="'+PROJECT+'" list="'+id+'" autocomplete="off" placeholder="e.g. Acme website" value="'+esc(f.project)+'"></label>'+
      '<datalist id="'+id+'">'+names.map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist>'+
      '<label class="timelog-field"><small>Duration</small><input data-tl-duration maxlength="8" inputmode="text" autocomplete="off" placeholder="90 or 1:30" aria-describedby="'+id+'h" value="'+esc(f.duration)+'"></label>'+
      '<label class="timelog-field"><small>Date</small><input type="date" data-tl-date min="1900-01-01" max="2999-12-31" value="'+esc(f.date)+'"></label>'+
      '<label class="timelog-field timelog-wide"><small>Task note (optional)</small><input data-tl-note maxlength="'+NOTE+'" autocomplete="off" placeholder="What did you do?" value="'+esc(f.note)+'"></label>'+
      '<small class="timelog-hint timelog-wide" id="'+id+'h">Enter 90 or 1:30 for an hour and a half.</small>'+
      '<p class="timelog-error timelog-wide" data-tl-error role="alert"></p>'+
      '<div class="timelog-row timelog-wide">'+btn('save',f.edit?'Save changes':'Log time','timelog-primary')+btn('cancel','Cancel')+'</div></div>';
  }

  function entries(v,ask,editing){
    let last='';
    return '<ul class="timelog-list" tabindex="0" aria-label="Entries this week">'+v.list.map(e=>{
      let head='';
      if(e.date!==last){
        last=e.date;
        const n=dayNo(e.date);
        head='<li class="timelog-dayhead"><span>'+dayName(n)+' '+dm(n)+'</span><b class="timelog-time">'+fmt(v.days[n-v.start])+'</b></li>';
      }
      const acts=editing?'':ask===e.id
        ?'<span class="timelog-ask">Remove this entry?</span>'+btn('confirm','Remove','timelog-danger',' data-tl-id="'+e.id+'" aria-label="'+esc('Confirm removal of '+e.project)+'"')+btn('keep','Keep','',' data-tl-id="'+e.id+'"')
        :btn('edit="'+e.id+'"','Edit','',' aria-label="'+esc('Edit '+e.project)+'"')+btn('del="'+e.id+'"','Remove','',' aria-label="'+esc('Remove '+e.project)+'"');
      return head+'<li class="timelog-entry"><div class="timelog-main"><strong>'+esc(e.project)+'</strong>'+(e.note?'<span>'+esc(e.note)+'</span>':'')+'</div>'+
        '<b class="timelog-time">'+fmt(e.minutes)+'</b><div class="timelog-acts">'+acts+'</div></li>';
    }).join('')+'</ul>';
  }

  function inner(c,ask){
    const v=view(c),today=todayNo(),f=c.draft,full=c.entries.length>=MAX,w=c.week;
    const y=new Date(v.start*DAY).getUTCFullYear(),end=new Date((v.start+6)*DAY).getUTCFullYear();
    const range=dm(v.start)+(y===end?'':' '+y)+' – '+dm(v.start+6)+' '+end;
    const sub=w===0?'This week':w===-1?'Last week':w===1?'Next week':Math.abs(w)+' weeks '+(w<0?'ago':'ahead');
    const n=v.list.length;
    return '<div class="timelog-week">'+btn('prev','‹','timelog-icon',' aria-label="Previous week"'+(w<=firstWeek()?' disabled':''))+
        '<div class="timelog-range" aria-live="polite"><strong>'+range+'</strong><small>'+sub+'</small></div>'+
        (w?btn('today','This week','timelog-quiet'):'')+
        btn('next','›','timelog-icon',' aria-label="Next week"'+(w>=lastWeek()?' disabled':''))+'</div>'+
      '<p class="timelog-sum"><strong class="timelog-total" data-tl-total>'+fmt(v.total)+'</strong><span>'+n+(n===1?' entry':' entries')+' · Mon–Sun</span></p>'+
      (c.entries.length?bars(v,today)+projects(v):'')+
      '<div class="timelog-row">'+(f.open||!c.entries.length?'':btn('new','Log time','timelog-primary',full?' disabled':''))+
        (n?btn('export','Export CSV'):'')+'</div>'+
      (full?'<p class="timelog-note" role="status">'+MAX+' entries reached. Remove an entry to log more.</p>':'')+
      (f.open?form(c):'')+
      (!c.entries.length&&!f.open?'<div class="timelog-empty"><strong>No time logged yet</strong><span>Log project hours to see your daily and weekly totals.</span>'+btn('new','Log your first entry','timelog-primary')+'</div>':
        n?entries(v,ask,f.open):c.entries.length?'<p class="timelog-note">Nothing logged this week.</p>':'');
  }

  const body=(c,solid,caption)=>'<b class="timelog-caption">'+esc(caption||'Time log')+'</b><div class="timelog-root" data-timelog-root data-today="'+todayNo()+'">'+inner(c,0)+'</div>';

  function paint(panel,c,focus){
    const root=panel.querySelector('[data-timelog-root]');
    if(!root)return;
    const top=root.querySelector('.timelog-list')?.scrollTop||0;
    root.dataset.today=todayNo();
    root.innerHTML=inner(c,asking.get(c)||0);
    const list=root.querySelector('.timelog-list');
    if(list)list.scrollTop=top;
    if(focus)(root.querySelector(focus)||root.querySelector('[data-tl-new]'))?.focus({preventScroll:true});
  }

  function input({panel,content:c},el){
    const k=FIELDS.find(x=>el.matches('[data-tl-'+x+']'));
    if(!k)return false;
    if(!c.draft||typeof c.draft!=='object')Object.assign(c,clean(c));
    c.draft[k]=el.value.slice(0,LIM[k]);
    const err=panel.querySelector('[data-tl-error]');
    if(err)err.textContent='';
    return true;
  }

  function press({panel,content:c},el){
    const d=el.dataset,root=panel.querySelector('[data-timelog-root]');
    if(!root)return false;
    Object.assign(c,clean(c));
    const id=Number(d.tlEdit||d.tlDel||d.tlId)||0,entry=c.entries.find(e=>e.id===id);
    let focus='[data-tl-new]';
    if('tlExport' in d){
      const rows=weekEntries(c);
      if(rows.length){
        // Quote CSV delimiters and keep formula-like names and notes plain text.
        const cell=v=>{
          const s=String(v),literal=/^[\s\u0000-\u001f]*[=+@-]/.test(s)?"'"+s:s;
          return '"'+literal.replaceAll('"','""')+'"';
        };
        const records=rows.map(e=>[e.date,e.project,e.minutes,e.note].map(cell).join(','));
        lifeDownload('Bengkel-time-'+keyOf(view(c).start)+'.csv',
          '\ufeffDate,Project,Minutes,Note\r\n'+records.join('\r\n')+'\r\n','text/csv;charset=utf-8');
      }
      return false;
    }
    if('tlNew' in d){
      if(c.entries.length>=MAX)return false;
      c.draft.open=true;c.draft.edit=0;c.draft.date=c.draft.date||keyOf(c.week?view(c).start:todayNo());focus='[data-tl-project]';
    }else if('tlCancel' in d)c.draft=blank();
    else if('tlEdit' in d){
      if(!entry)return false;
      c.draft={open:true,edit:id,project:entry.project,duration:field(entry.minutes),date:entry.date,note:entry.note};
      asking.delete(c);focus='[data-tl-project]';
    }else if('tlDel' in d){
      if(!entry)return false;
      asking.set(c,id);focus='[data-tl-keep]';
    }else if('tlKeep' in d){asking.delete(c);focus=entry?'[data-tl-del="'+id+'"]':'[data-tl-new]'}
    else if('tlConfirm' in d){
      if(!entry)return false;
      c.entries=c.entries.filter(e=>e!==entry);asking.delete(c);
      if(c.draft.edit===id)c.draft=blank();
    }else if('tlPrev' in d){c.week=weeks(c.week-1);focus='[data-tl-prev]'}
    else if('tlNext' in d){c.week=weeks(c.week+1);focus='[data-tl-next]'}
    else if('tlToday' in d)c.week=0;
    else if('tlSave' in d){
      const q=k=>panel.querySelector('[data-tl-'+k+']');
      if(!q('project'))return false;
      const project=text(q('project').value,PROJECT),minutes=minutesOf(q('duration').value),date=q('date').value;
      const editing=c.entries.find(e=>e.id===c.draft.edit);
      const bad=!project?['project','Enter a project or client.']
        :!minutes?['duration','Use minutes or h:mm, from 1 minute to 24 hours.']
        :Number.isNaN(dayNo(date))?['date','Choose a valid date.']
        :!editing&&c.entries.length>=MAX?['project','Entry limit reached. Remove an entry first.']:null;
      if(bad){
        panel.querySelector('[data-tl-error]').textContent=bad[1];
        q(bad[0]).focus();
        return false;
      }
      const note=text(q('note').value,NOTE);
      if(editing)Object.assign(editing,{project,minutes,date,note});
      else c.entries.push({id:nextId(new Set(c.entries.map(e=>e.id))),date,project,minutes,note});
      c.week=weekOf(dayNo(date));
      c.draft=blank();
    }else return false;
    if(!('tlDel' in d))asking.delete(c);
    paint(panel,c,focus);
    return true;
  }

  // Called each minute; only repaints when the date has rolled over and nothing is being edited.
  function tick(panel,data){
    const root=panel.querySelector('[data-timelog-root]');
    if(!root||root.dataset.today===String(todayNo())||panel.contains(document.activeElement))return;
    paint(panel,clean(data));
  }
  const weekEntries=data=>view(clean(data)).list.map(e=>({date:e.date,project:e.project,minutes:e.minutes,note:e.note}));

  const sample='<svg class="timelog-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<rect x="14" y="12" width="52" height="9" rx="3" fill="currentColor" opacity=".8"/>'+
    '<rect x="14" y="26" width="30" height="5" rx="2.5" fill="currentColor" opacity=".35"/>'+
    [14,26,18,34,22,8,4].map((h,i)=>'<rect class="'+(i===3?'timelog-sample-hot':'')+'" x="'+(88+i*10)+'" y="'+(34-h)+'" width="7" height="'+h+'" fill="currentColor" opacity="'+(i===3?'1':'.28')+'"/>').join('')+
    '<path d="M14 42h132" stroke="currentColor" stroke-opacity=".25"/>'+
    [52,66,80].map((y,i)=>'<rect x="14" y="'+(y-5)+'" width="'+[56,44,36][i]+'" height="5" rx="2.5" fill="currentColor" opacity=".55"/><rect x="118" y="'+(y-5)+'" width="28" height="5" rx="2.5" fill="currentColor" opacity=".35"/>'+
      (i<2?'<path d="M14 '+(y+5)+'h132" stroke="currentColor" stroke-opacity=".15"/>':'')).join('')+'</svg>';

  return {
    title:'Time log',symbol:'clock',help:'Log hours by project and see your week at a glance.',
    aliases:'time log timesheet hours project client billable week minutes track tracking manual entry',
    drawing:['M12 10h56v36H12zM12 18h56','M22 40V30M32 40V22M42 40V27M52 40V16M62 40V32','M20 14h12'],
    sample,clean,body,input,press,tick,weekEntries
  };
})());
