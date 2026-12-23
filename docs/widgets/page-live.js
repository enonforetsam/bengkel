  // Markdown stays in the editor document. Decorations change what is drawn,
  // leaving selections, history, paste and the downloaded source in one model.
  const refreshPageLinksEffect=pageCM.StateEffect.define();

  class PageMarker extends pageCM.WidgetType{
    constructor(kind,value){
      super();
      this.kind=kind;
      this.value=value;
    }
    eq(other){return this.kind===other.kind&&this.value===other.value;}
    toDOM(){
      const el=document.createElement('span');
      if(this.kind==='link'){
        // Only noteReference and the Markdown renderer create this markup.
        el.innerHTML=this.value;
      }else{
        el.className='pg-marker';
        el.setAttribute('aria-hidden','true');
        el.textContent=this.value;
      }
      return el;
    }
  }
  class PageTask extends pageCM.WidgetType{
    constructor(task){super();this.task=task;}
    eq(other){
      const a=this.task,b=other.task;
      return a.at===b.at&&a.index===b.index&&a.done===b.done&&a.label===b.label;
    }
    toDOM(view){
      const box=document.createElement('input');
      box.type='checkbox';
      box.onmousedown=event=>event.preventDefault();
      this.updateDOM(box,view);
      return box;
    }
    updateDOM(box,view){
      const {index,done,label,at}=this.task;
      box.checked=done;
      box.dataset.pageTask=index;
      box.setAttribute('aria-label',label.trim()||'Task');
      // Only a real click or key press may offer to finish a linked task.
      let clicked=false;
      box.onclick=event=>{clicked=!!event.isTrusted;};
      box.onchange=()=>{
        if(!box.isConnected)return;
        const user=clicked;clicked=false;
        view.dispatch({changes:{from:at,to:at+1,insert:box.checked?'x':' '},
          userEvent:'input.check',annotations:pageCM.isolateHistory.of('full')});
        if(user&&box.checked)offerTaskDone(view,label);
      };
      return true;
    }
  }

  // After "Turn into task", ticking that line can also complete its single
  // open inbox task. Cancel leaves the task alone; nothing else is touched.
  function offerTaskDone(view,label){
    try{
      if(typeof confirm!=='function'||!p||!p.live||draft||lifeProblem)return;
      if(!p.sources.includes('inbox')||p.paused.includes('inbox'))return;
      let id=null;
      if(screen==='page')id=currentPage;
      else if(screen==='notes')id=work.querySelector('.pg-status')?.dataset.pageStatus||null;
      if(!id||!p.pages||!p.pages[id])return;
      // Same readable title that "Turn into task" suggested for this line.
      const legacy=String(label||'').replace(/\s+/g,' ').trim().slice(0,180);
      const title=turnTaskButton.titleFor(label);
      if(!title&&!legacy)return;
      const link='[[page/'+id+'|Source note]]',inbox=moduleIndex('inbox');
      const hits=p.rows.filter(r=>r.mod===inbox&&r.stage!==2&&(r.title===title||r.title===legacy)&&
        typeof r.note==='string'&&r.note.startsWith(link));
      if(hits.length!==1)return;
      const row=hits[0],owner=p;
      if(!confirm('Also mark the task “'+row.title+'” as done?\n\nCancel keeps the box ticked and leaves the task open.'))return;
      if(p!==owner||row.stage===2||!p.rows.includes(row))return;
      const before=row.stage;
      row.stage=2;
      if(!save()){row.stage=before;return;}
      announce('Task completed');
      // The page editor stays mounted: a full render would reset focus and
      // any text typed since the last save.
      view.focus();
    }catch(e){}
  }

  function liveMarkdown(reference){
    const {Decoration,StateField,EditorView}=pageCM;
    const focus=pageCM.StateEffect.define();
    function decorate(state,focused=false){
      const ranges=[],atomic=[],links=[],prefixes=new Map();
      const hide=(from,to,widget)=>{
        if(from>=to)return;
        const range=Decoration.replace({widget,inclusive:false}).range(from,to);
        ranges.push(range);atomic.push(range);
      };
      const mark=(from,to,tagName)=>{
        if(from<to)ranges.push(Decoration.mark({tagName}).range(from,to));
      };
      const cursor=focused?state.selection.main.head:-1;
      noteMarkdown(state.doc.toString(),reference,false,{
        hide,
        style(tag,from,to,width){
          hide(from,from+width);
          mark(from+width,to-width,tag);
          hide(to-width,to);
        },
        link(from,to,html){
          links.push([from,to]);
          // Keep [[...]] editable while composing a link or its alias.
          if(cursor<=from||cursor>=to)return hide(from,to,new PageMarker('link',html));
          if(html.startsWith('<button')&&state.sliceDoc(from,from+2)==='[['){
            // A resolved title can already be followed while typing inside
            // the brackets. Keep its text editable until the caret leaves.
            const template=document.createElement('template');
            template.innerHTML=html;
            const button=template.content.firstElementChild;
            const attributes=Object.fromEntries([...button.attributes].map(a=>[a.name,a.value]));
            ranges.push(Decoration.mark({tagName:'button',attributes}).range(from+2,to-2));
          }
        },
        block(kind,at,size,value){
          const attrs={class:'pg-'+kind};
          if(kind[0]==='h'){
            attrs.role='heading';
            attrs['aria-level']=kind.slice(1);
          }
          if(size&&['task','list','quote','h1','h2','h3','h4','h5','h6'].includes(kind))prefixes.set(at,at+size);
          if(kind==='task')attrs.class+=' nb-task';
          ranges.push(Decoration.line({attributes:attrs}).range(at));
          if(kind==='code')mark(at,at+size,'code');
          else if(kind==='task')hide(at,at+size,new PageTask(value));
          else if(kind==='list')hide(at,at+size,new PageMarker(kind,value?value+'.':'•'));
          else hide(at,at+size);
        }
      });
      return {visible:Decoration.set(ranges,true),atomic:Decoration.set(atomic,true),links,focused,prefixes};
    }
    return StateField.define({
      create:decorate,
      update(value,tr){
        const focused=tr.effects.find(e=>e.is(focus))?.value??value.focused;
        if(tr.docChanged||tr.effects.some(e=>e.is(refreshPageLinksEffect))||
           focused!==value.focused&&value.links.length)return decorate(tr.state,focused);
        if(focused&&tr.selection&&value.links.length){
          const a=tr.startState.selection.main.head,b=tr.selection.main.head;
          if(value.links.some(([l,r])=>(a>l&&a<r)!==(b>l&&b<r)))return decorate(tr.state,focused);
        }
        return focused===value.focused?value:{...value,focused};
      },
      provide:field=>[
        // Home and pointer clicks can put a caret before the hidden marker.
        // Leave ranges intact so Select All still copies the original Markdown.
        pageCM.EditorState.transactionFilter.of(tr=>{
          if(tr.docChanged||!tr.selection?.main.empty)return tr;
          const at=tr.selection.main.head,line=tr.startState.doc.lineAt(at);
          const start=tr.startState.field(field).prefixes.get(line.from);
          if(!start||at>=start)return tr;
          return [tr,{selection:{anchor:start}}];
        }),
        EditorView.domEventHandlers({
          keydown(event,view){
            if(event.key!=='ArrowLeft'||event.shiftKey||event.ctrlKey||event.altKey||event.metaKey||event.isComposing)return false;
            const {head,empty}=view.state.selection.main;
            const {from}=view.state.doc.lineAt(head);
            if(!empty||!from||view.state.field(field).prefixes.get(from)!==head)return false;
            view.dispatch({selection:{anchor:from-1},scrollIntoView:true,userEvent:'select'});
            return true;
          }
        }),
        EditorView.focusChangeEffect.of((_,active)=>focus.of(active)),
        EditorView.decorations.from(field,v=>v.visible),
        EditorView.atomicRanges.of(view=>view.state.field(field).atomic)
      ]
    });
  }
