  // Slash commands edit Markdown at the current selection, so the page still has just one
  // Markdown source. Widgets and subpages go through the regular page actions.
  Object.assign(paths,{
    pgCheck:'M4 4h16v16H4z M8 12l3 3 5-6',
    pgBullets:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
    pgNumbers:'M10 6h11M10 12h11M10 18h11M3 5l2-1v5m-2 0h4M3 15a2 2 0 1 1 3 1.6L3 20h4',
    pgQuote:'M4 6h6v6c0 3-2 5-5 6l-1-2c2-1 3-2 3-4H4zM14 6h6v6c0 3-2 5-5 6l-1-2c2-1 3-2 3-4h-3z'
  });
  const pageBlocks=[
    {label:'Heading 1',mark:'H1',alias:'h1 title large',text:'# '},
    {label:'Heading 2',mark:'H2',alias:'h2 subtitle medium',text:'## '},
    {label:'Heading 3',mark:'H3',alias:'h3 small',text:'### '},
    {label:'Checklist',glyph:'pgCheck',alias:'check todo task checkbox to-do list',text:'- [ ] '},
    {label:'Widget library',glyph:'templates',alias:'widgets gallery add tools',action:'library'},
    {label:'Bulleted list',glyph:'pgBullets',alias:'bullet unordered ul',text:'- '},
    {label:'Numbered list',glyph:'pgNumbers',alias:'number ordered ol',text:'1. '},
    {label:'Quote',glyph:'pgQuote',alias:'blockquote',text:'> '},
    {label:'Divider',glyph:'minus',alias:'line horizontal rule hr',text:'---\n'},
    {label:'Code block',glyph:'code',alias:'code snippet fence',text:'~~~\n\n~~~',back:4},
    {label:'Link to page',glyph:'link',alias:'link wiki reference',text:'[[]]',back:2,inline:true},
    {label:'New subpage',glyph:'file',alias:'page child subpage',action:'child'}
  ];

  // Keep literal slashes in code samples. Only inspect the rest of the note
  // when a slash or a list continuation would otherwise do something.
  function inPageCode(text){
    let fence='';
    for(const line of text.split(/\r\n?|\n/)){
      const marker=/^ {0,3}([\x60]{3,}|~{3,})(.*)$/.exec(line);
      if(!marker)continue;
      if(!fence)fence=marker[1];
      else if(marker[1].startsWith(fence)&&!marker[2].trim())fence='';
    }
    if(fence)return true;
    const line=text.slice(text.lastIndexOf('\n')+1);
    let ticks='';
    for(const [run] of line.matchAll(/\x60+/g)){
      if(!ticks)ticks=run;
      else if(ticks===run)ticks='';
    }
    return !!ticks;
  }

  function pageCommands(view,id,current){
    const input=view.contentDOM;
    let menu,list,items,selected,start,end,watch,frame;
    function close(){
      if(!menu)return;
      cancelAnimationFrame(frame);
      watch.abort();
      menu.remove();menu=null;
      input.removeAttribute('aria-controls');
      input.removeAttribute('aria-activedescendant');
    }
    function place(){
      if(!menu)return;
      if(!current())return close();
      menu.style.visibility='visible';
      const caret=view.coordsAtPos(start);
      if(!caret)return close();
      const {left:x,top:y}=caret;
      const vp=window.visualViewport,top=(vp?.offsetTop||0)+8,left=(vp?.offsetLeft||0)+8;
      const bottom=top+(vp?.height||innerHeight)-16,right=left+(vp?.width||innerWidth)-16;
      const above=y-top-6,below=bottom-caret.bottom-6;
      const up=below<Math.min(330,menu.scrollHeight)&&above>below;
      menu.style.maxWidth=right-left+'px';
      menu.style.maxHeight=Math.min(418,Math.max(88,up?above:below))+'px';
      menu.style.left=Math.max(left,Math.min(x-8,right-menu.offsetWidth))+'px';
      menu.style.top=Math.max(top,Math.min(bottom-menu.offsetHeight,up?y-menu.offsetHeight-6:caret.bottom+6))+'px';
    }
    function position(event){
      if(!menu||event.target instanceof Node&&menu.contains(event.target))return;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(place);
    }
    function highlight(index,scroll=true){
      if(!items.length)return;
      list.children[selected]?.setAttribute('aria-selected','false');
      selected=(index+items.length)%items.length;
      const item=list.children[selected];
      item.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',item.id);
      if(scroll){
        const r=item.getBoundingClientRect(),box=list.getBoundingClientRect();
        if(r.top<box.top)list.scrollTop+=r.top-box.top;
        else if(r.bottom>box.bottom)list.scrollTop+=r.bottom-box.bottom;
      }
    }
    function open(){
      menu=document.createElement('div');
      menu.id='pg-slash';
      menu.innerHTML='<div class="pg-slash-head">Insert<span aria-hidden="true">↑ ↓ &nbsp; Enter</span></div>'+
        '<div role="listbox" id="pg-options" aria-label="Page commands"></div>';
      list=menu.lastElementChild;
      menu.style.visibility='hidden';
      root.append(menu);
      input.setAttribute('aria-controls',list.id);
      // Never move focus away from the insertion point, including on touch.
      menu.onmousedown=e=>e.preventDefault();
      menu.onpointermove=e=>{
        const option=e.target.closest('[role=option]');
        if(option&&e.pointerType==='mouse')highlight(+option.dataset.index,false);
      };
      menu.onclick=e=>{
        e.stopPropagation();
        const option=e.target.closest('[role=option]');
        if(option)choose(+option.dataset.index);
      };
      watch=new AbortController();
      const opts={signal:watch.signal};
      document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))close();},{...opts,capture:true});
      document.addEventListener('scroll',position,{...opts,capture:true});
      window.addEventListener('resize',position,opts);
      window.visualViewport?.addEventListener('resize',position,opts);
      window.visualViewport?.addEventListener('scroll',position,opts);
      const observer=new MutationObserver(()=>{if(!current())close();});
      observer.observe(work,{childList:true,subtree:true});
      watch.signal.addEventListener('abort',()=>observer.disconnect());
    }
    function matches(query){
      if(!query)return pageBlocks;
      const search=query.trim().toLowerCase(),terms=search.split(/\s+/);
      const find=text=>terms.every(word=>text.toLowerCase().includes(word));
      const blocks=pageBlocks.filter(b=>find(b.label+' '+b.alias));
      blocks.sort((a,b)=>Number(b.label.toLowerCase().startsWith(search))-Number(a.label.toLowerCase().startsWith(search)));
      // Offer shortcuts for widgets the page can use without adding modules.
      // The gallery remains available for the full catalogue.
      const installed=p.pages[id].panels.flat();
      for(const card of cards.values()){
        if(!card.repeatable&&installed.includes(card.key))continue;
        if(card.sources.some(k=>!p.sources.includes(k)||p.paused.includes(k)))continue;
        if(!find([card.title,card.key,card.aliases,'widget'].join(' ')))continue;
        blocks.push({label:card.title,glyph:card.symbol||'templates',action:'widget',key:card.key});
      }
      return blocks;
    }
    function update(change){
      const cursor=change.state.selection.main;
      if(!change.docChanged){
        if(menu&&(!cursor.empty||cursor.head!==end))close();
        return;
      }
      if(view.composing||!cursor.empty||!change.transactions.some(tr=>
        tr.isUserEvent('input.type')||tr.isUserEvent('delete.backward')))return close();
      const doc=change.state.doc,to=cursor.head;
      const head=doc.sliceString(Math.max(0,to-36),to);
      if(!head.includes('/'))return close();
      const token=/\/([a-z0-9 -]{0,32})$/i.exec(head);
      if(!token||token[1].startsWith(' '))return close();
      const at=to-token[0].length;
      if(at&&!/\s/.test(doc.sliceString(at-1,at)))return close();
      if(!menu||start!==at){
        close();
        if(inPageCode(doc.sliceString(0,at)))return;
      }
      start=at;end=to;
      items=matches(token[1]);
      if(!items.length)return close();
      if(!menu)open();
      list.innerHTML=items.map((item,i)=>{
        const glyph=item.mark||icon(item.glyph);
        const hint=item.key?'Widget':item.action?icon('right'):esc(item.text.trim().split('\n')[0]);
        return '<div role="option" id="pg-cmd-'+i+'" data-index="'+i+'" aria-selected="false">'+
          '<i aria-hidden="true">'+glyph+'</i><span>'+esc(item.label)+'</span><small aria-hidden="true">'+hint+'</small></div>';
      }).join('');
      list.scrollTop=0;
      // CodeMirror measures selection coordinates after its update.
      highlight(0);
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(place);
    }
    function replace(from,to,text,back=0){
      view.dispatch({changes:{from,to,insert:text},selection:{anchor:from+text.length-back},
        scrollIntoView:true,userEvent:'input.complete',annotations:pageCM.isolateHistory.of('full')});
      return view.state.selection.main.head===from+text.length-back;
    }
    function choose(index){
      const item=items[index];
      close();
      const cursor=view.state.selection.main;
      if(!current()||!cursor.empty||cursor.head!==end)return;
      let insert=item.text||'';
      const line=view.state.sliceDoc(view.state.doc.lineAt(start).from,start);
      if(!item.inline&&!item.action&&line.trim())insert='\n'+insert;
      if(!replace(start,end,insert,item.back)||!item.action)return;
      flushPageSave();
      if(item.action==='child')return createPage(id);
      if(pageKey()!==id)openPage(id);
      if(item.action==='library')library();
      else commitGallery({mode:'widgets',selected:new Set([item.key])});
    }
    function enter(){
      if(menu){choose(selected);return true;}
      const {head:at,empty}=view.state.selection.main;
      const {from,to,text}=view.state.doc.lineAt(at);
      if(!empty||at!==to)return false;
      const row=/^([ \t]*)([-+*]|(\d{1,9})[.)])[ \t]+(\[[ xX]\][ \t]+)?(.*)$/.exec(text);
      if(!row||inPageCode(view.state.sliceDoc(0,at)))return false;
      if(!row[5].trim())return replace(from,at,'');
      const next=row[3]?String(Number(row[3])+1)+row[2].slice(-1):row[2];
      return replace(at,at,'\n'+row[1]+next+' '+(row[4]?'[ ] ':''));
    }
    function keydown(event){
      const key=event.key;
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return false;
      if(key==='Enter'){if(!enter())return false;}
      else if(!menu)return false;
      else if(key==='Escape'){close();start=null;}
      else if(key==='ArrowUp'||key==='ArrowDown')highlight(selected+(key==='ArrowUp'?-1:1));
      else return false;
      event.preventDefault();event.stopPropagation();return true;
    }
    function beforeInput(event){
      return !event.isComposing&&event.cancelable&&['insertLineBreak','insertParagraph'].includes(event.inputType)&&enter();
    }
    return {update,keydown,beforeInput,close};
  }
