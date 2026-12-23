/* Bengkel flashcards: a small deck of question and answer index cards. State is
   the bounded card list, the current position, which side shows, and the
   unsent draft of the next card so half-written cards survive a reload. */
widgetTools.set('flashcards',(()=>{
  const MAX=40,QLEN=200,ALEN=400,tones=['p','s','g','d'];
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  function clean(data){
    const raw=Array.isArray(data?.cards)?data.cards:[];
    const cards=raw.slice(0,MAX).map(x=>({q:str(x?.q,QLEN),a:str(x?.a,ALEN)})).filter(x=>x.q.trim()&&x.a.trim());
    const n=Number.isFinite(data?.index)?Math.round(data.index):0;
    return {cards,index:Math.min(Math.max(n,0),Math.max(cards.length-1,0)),
      flip:data?.flip===true&&cards.length>0,dq:str(data?.dq,QLEN),da:str(data?.da,ALEN)};
  }
  const tone=i=>tones[i%tones.length];
  function stage(c){
    const n=c.cards.length;
    if(!n){
      return '<div class="flashcards-stage" data-flashcards-stage><div class="flashcards-card flashcards-empty" data-tone="p">'+
        '<span class="flashcards-fold" aria-hidden="true"></span><p class="flashcards-text">No cards yet. Write a question and its answer below.</p></div></div>';
    }
    const card=c.cards[c.index],back=c.flip,behind=Math.min(3,n-1-c.index),pos=(c.index+1)+' of '+n;
    const edges=Array.from({length:behind},(_,k)=>'<span class="flashcards-edge" data-depth="'+(k+1)+'" data-tone="'+tone(c.index+k+1)+'" aria-hidden="true"></span>').join('');
    return '<div class="flashcards-stage" data-flashcards-stage data-behind="'+behind+'">'+edges+
      '<button type="button" class="plain flashcards-card" data-flashcards-flip data-tone="'+tone(c.index)+'" data-side="'+(back?'a':'q')+'" aria-pressed="'+back+'" '+
      'aria-label="Card '+pos+', showing the '+(back?'answer':'question')+'. '+esc(back?card.a:card.q)+'. Press to flip.">'+
      '<span class="flashcards-fold" aria-hidden="true"></span>'+
      '<small class="flashcards-tag">'+(back?'Answer':'Question')+' · '+pos+' · Flip'+'</small>'+
      '<span class="flashcards-text">'+esc(back?card.a:card.q)+'</span></button></div>';
  }
  function bar(c){
    const n=c.cards.length;
    return '<div class="common-actions flashcards-bar">'+
      '<button type="button" class="plain" data-flashcards-prev aria-label="Previous card"'+(c.index>0?'':' disabled')+'><span aria-hidden="true">←</span></button>'+
      '<button type="button" class="plain" data-flashcards-remove aria-label="Remove this card"'+(n?'':' disabled')+'>'+icon('close')+'<span>Remove</span></button>'+
      '<button type="button" class="plain" data-flashcards-next aria-label="Next card"'+(c.index<n-1?'':' disabled')+'><span aria-hidden="true">→</span></button></div>';
  }
  function form(c){
    const full=c.cards.length>=MAX;
    if(full)return '<small data-flashcards-full>'+MAX+' cards · Remove one to add another.</small>';
    return '<label class="common-field"><small>Question</small><textarea data-flashcards-q rows="2" maxlength="'+QLEN+'" placeholder="What do you want to recall?">\n'+esc(c.dq)+'</textarea></label>'+
      '<label class="common-field"><small>Answer</small><textarea data-flashcards-a rows="2" maxlength="'+ALEN+'" placeholder="The answer…">\n'+esc(c.da)+'</textarea></label>'+
      '<div class="common-actions"><button type="button" class="plain" data-flashcards-add'+(c.dq.trim()&&c.da.trim()?'':' disabled')+'>'+icon('plus')+'<span>Add card</span></button></div>';
  }
  function body(c){
    return '<div class="flashcards-root" data-flashcards-root>'+stage(c)+bar(c)+'<div class="flashcards-form" data-flashcards-form>'+form(c)+'</div></div>';
  }
  function paint(panel,c,focus){
    const tool=panel.closest('.common-tool')||panel;
    tool.innerHTML=body(c);
    const el=focus&&tool.querySelector(focus);
    (el&&!el.disabled?el:tool.querySelector('[data-flashcards-flip]')||tool.querySelector('[data-flashcards-q]'))?.focus({preventScroll:true});
  }
  function input({panel,content:c},el){
    if(el.matches('[data-flashcards-q]'))c.dq=el.value.slice(0,QLEN);
    else if(el.matches('[data-flashcards-a]'))c.da=el.value.slice(0,ALEN);
    else return false;
    const add=panel.querySelector('[data-flashcards-add]');
    if(add)add.disabled=!(c.dq.trim()&&c.da.trim());
    return true;
  }
  function press({panel,content:c},el){
    const n=c.cards.length;
    let focus;
    if(el.matches('[data-flashcards-flip]')&&n){c.flip=!c.flip;focus='[data-flashcards-flip]'}
    else if(el.matches('[data-flashcards-prev]')&&c.index>0){c.index--;c.flip=false;focus='[data-flashcards-prev]'}
    else if(el.matches('[data-flashcards-next]')&&c.index<n-1){c.index++;c.flip=false;focus='[data-flashcards-next]'}
    else if(el.matches('[data-flashcards-remove]')&&n){
      c.cards.splice(c.index,1);c.index=Math.min(c.index,Math.max(c.cards.length-1,0));c.flip=false;focus='[data-flashcards-flip]';
    }else if(el.matches('[data-flashcards-add]')){
      const q=c.dq.trim(),a=c.da.trim();
      if(!q||!a||n>=MAX)return false;
      c.cards.push({q:q.slice(0,QLEN),a:a.slice(0,ALEN)});
      c.index=c.cards.length-1;c.flip=false;c.dq='';c.da='';focus='[data-flashcards-q]';
    }else return false;
    paint(panel,c,focus);
    return true;
  }
  const sample='<svg class="flashcards-sample" viewBox="0 0 160 100" width="160" height="100" aria-hidden="true" focusable="false">'+
    '<rect class="fs-g" x="26" y="20" width="108" height="66" rx="6" transform="rotate(5 80 53)"/>'+
    '<rect class="fs-d" x="22" y="16" width="108" height="66" rx="6" transform="rotate(-2 76 49)"/>'+
    '<rect class="fs-s" x="20" y="12" width="108" height="66" rx="6"/>'+
    '<path class="fs-paper" d="M26 12h96a6 6 0 0 1 6 6v36l-24 24H26a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z"/>'+
    '<path class="fs-red" d="M30 30h92"/><path class="fs-rule" d="M30 42h98M30 52h98M30 62h74"/>'+
    '<rect class="fs-ink" x="32" y="19" width="48" height="5" rx="2.5"/>'+
    '<rect class="fs-p" x="32" y="35" width="62" height="3.4" rx="1.7"/>'+
    '<path class="fs-fold" d="M128 54l-24 24V60a6 6 0 0 1 6-6z"/></svg>';
  return {
    title:'Flashcards',symbol:'note',help:'Write a question, then flip the card to check your answer.',
    aliases:'flashcards flash cards cards deck study quiz revise revision memorise learn index cards question answer',
    drawing:['M10 12h52l8 8v30H10z','M70 20v12H58V12zM14 6h54v4H14z','M18 26h44M18 34h44M18 42h28'],
    sample,clean,body,input,press
  };
})());
