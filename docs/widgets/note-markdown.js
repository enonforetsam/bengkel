  // Use the same tokens for the reader and the graph. Only the reference
  // callback can emit internal links. Never parse generated markup again.
  function noteMarkdown(source,reference,scanOnly=false,live=null){
    if(!source||scanOnly&&!source.includes('['))return '';
    // For the editor, emit ranges in the original Markdown alongside the
    // same token matches used by the static reader and link scanner.
    let lineAt=0,nextLine=0;
    const run=text=>live?'':esc(text);
    function inline(line,from=0){
      if(scanOnly&&!line.includes('['))return '';
      const tokens=/\\([\\`*_~[\]()!#])|`+|!?\[\[([^\[\]]+)\]\]|!?\[([^\[\]]+)\]\(([^()]+)\)|\*\*|__|~~|\*|_/g;
      const parts=[],marks=[];
      let offset=0,match;
      while((match=tokens.exec(line))){
        const [raw,escaped,wiki,label,href]=match;
        const at=lineAt+from+match.index;
        if(!scanOnly)parts.push(run(line.slice(offset,match.index)));
        if(raw[0]==='`'){
          const end=line.indexOf(raw,tokens.lastIndex);
          if(end!==-1){
            live?.style('code',at,lineAt+from+end+raw.length,raw.length);
            if(!scanOnly)parts.push('<code>'+run(line.slice(tokens.lastIndex,end))+'</code>');
            tokens.lastIndex=end+raw.length;
          }else if(!scanOnly)parts.push(raw);
        }else if(escaped){
          live?.hide(at,at+1);
          if(!scanOnly)parts.push(run(escaped));
        }else if(raw[0]==='!'){
          // Keep embeds literal. Viewing a note must never fetch an image.
          if(!scanOnly)parts.push(run(raw));
        }else if(wiki||href){
          let path='',text=label;
          if(wiki){
            const [name,...alias]=wiki.split('|');
            path=name.trim();
            text=alias.join('|').trim()||path;
          }else if(!/^(?:[a-z][a-z\d+.-]*:|[/\\])/i.test(href.trim())&&/\.md(?:#|$)/i.test(href.trim())){
            try{path=decodeURIComponent(href.trim());}catch{} // Malformed path stays literal.
          }
          const target=path.split('#',1)[0].trim().replace(/^\.\//,'').replace(/\.md$/i,'');
          if(target){
            const html=reference(target,text);
            live?.link(at,at+raw.length,html);
            if(!scanOnly)parts.push(html);
          }else if(!scanOnly){
            const url=href&&studioURL(href);
            const html=url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':esc(raw);
            if(url)live?.link(at,at+raw.length,html);
            parts.push(html);
          }
        }else if(!scanOnly){
          // Match pairs within one line. Unpaired punctuation stays literal.
          const before=line[match.index-1],after=line[tokens.lastIndex];
          const open=marks.at(-1);
          const tag=raw==='~~'?'del':raw.length===2?'strong':'em';
          if(raw[0]==='_'&&/\w/.test(before||' ')&&/\w/.test(after||' '))parts.push(raw);
          else if(open?.raw===raw&&before&&!/\s/.test(before)){
            live?.style(tag,open.at,at+raw.length,raw.length);
            parts[marks.pop().index]='<'+tag+'>';
            parts.push('</'+tag+'>');
          }else{
            if(after&&!/\s/.test(after))marks.push({raw,index:parts.length,at});
            parts.push(raw);
          }
        }
        offset=tokens.lastIndex;
      }
      return scanOnly?'':parts.join('')+run(line.slice(offset));
    }

    let out='',block='',fence='';
    function close(){
      if(block)out+='</'+block+'>';
      block='';
    }
    let lineNumber=-1;
    for(const line of source.split(/\r\n?|\n/)){
      lineNumber++;
      lineAt=nextLine;nextLine+=line.length+1;
      const marker=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if(fence){
        if(marker&&marker[1].startsWith(fence)&&!marker[2].trim()){
          live?.block('fence',lineAt,line.length);
          fence='';
          if(!scanOnly)out+='</code></pre>';
        }else if(live)live.block('code',lineAt,line.length);
        else if(!scanOnly)out+=esc(line)+'\n';
        continue;
      }
      if(marker){
        close();
        live?.block('fence',lineAt,line.length);
        fence=marker[1];
        if(!scanOnly)out+='<pre><code>';
        continue;
      }
      if(scanOnly){inline(line);continue;}
      const heading=/^ {0,3}(#{1,6})\s+(.+)$/.exec(line)||(live&&/^ {0,3}(#{1,6})\s+()$/.exec(line));
      const item=/^\s*(?:[-+*]|(\d{1,9})[.)])\s+(.*)$/.exec(line);
      const quote=/^ {0,3}> ?(.*)$/.exec(line);
      if(!line.trim())close();
      else if(heading){
        close();
        const level=heading[1].length;
        live?.block('h'+level,lineAt,line.length-heading[2].length);
        out+='<h'+level+'>'+inline(heading[2],line.length-heading[2].length)+'</h'+level+'>';
      }else if(/^ {0,3}(?:-{3,}|_{3,}|\*{3,})\s*$/.test(line)){
        close();
        live?.block('divider',lineAt,line.length);
        out+='<hr>';
      }else if(item){
        const type=item[1]?'ol':'ul';
        if(block!==type){
          close();
          block=type;
          out+='<'+type+(item[1]&&item[1]!=='1'?' start="'+item[1]+'"':'')+'>';
        }
        const task=/^\[([ xX])\]\s+/.exec(item[2]);
        if(task){
          const done=task[1]!==' ';
          live?.block('task',lineAt,line.length-item[2].length+task[0].length,
            {done,label:item[2].slice(task[0].length),index:lineNumber,at:lineAt+line.length-item[2].length+1});
          const box='<span role="img" aria-label="'+(done?'Complete':'Pending')+'">'+(done?'✓':'')+'</span>';
          out+='<li class="nb-task">'+box+' '+
            inline(item[2].slice(task[0].length),line.length-item[2].length+task[0].length)+'</li>';
        }else{
          live?.block('list',lineAt,line.length-item[2].length,item[1]);
          out+='<li>'+inline(item[2],line.length-item[2].length)+'</li>';
        }
      }else{
        if(quote)live?.block('quote',lineAt,line.length-quote[1].length);
        const type=quote?'blockquote':'p';
        if(block!==type){close();block=type;out+='<'+type+'>';}
        else out+='<br>';
        out+=inline(quote?quote[1]:line,quote?line.length-quote[1].length:0);
      }
    }
    close();
    return out+(fence&&!scanOnly?'</code></pre>':'');
  }

  // Ranges of real [[wiki]] links, found with the reader's own tokenizer so code,
  // fences, escapes and embeds stay text. CRs become same-length characters first
  // so offsets match the original Markdown.
  function wikiLinkRanges(source){
    if(!source||!source.includes('[['))return [];
    const text=source.replace(/\r\n/g,' \n').replace(/\r/g,'\n'),found=[];
    let target='';
    noteMarkdown(text,name=>{target=name;return '';},true,
      {link(at,end){found.push({at,end,target});},style(){},hide(){},block(){}});
    return found.filter(hit=>/^\[\[[^\[\]]+\]\]$/.test(text.slice(hit.at,hit.end)));
  }

  // Readable one-line text for a task title: list, checkbox, heading and quote
  // prefixes go; emphasis, inline code, links and images show their text.
  // Intraword underscores, lone asterisks and plain words stay as written. The
  // note itself is never changed. Wiki links are resolved before this runs.
  function readableTaskText(text){
    const keep=[];
    const hold=v=>''+(keep.push(v)-1)+'';
    const one=line=>{
      let s=String(line||'');
      for(let n=0;n<4;n++){
        const next=s.replace(/^\s*(?:[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+|#{1,6}\s+|>\s+)/,'');
        if(next===s)break;
        s=next;
      }
      s=s.replace(/\\([\\`*_~[\]()!#])/g,(m,c)=>hold(c));
      s=s.replace(/(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g,(m,t,c)=>hold(c.replace(/^ (.*\S.*) $/,'$1')));
      s=s.replace(/!?\[([^\[\]]+)\]\([^()\s]*(?:\([^()]*\)[^()\s]*)*(?:\s+(?:"[^"]*"|'[^']*'))?\)/g,'$1');
      for(let n=0;n<2;n++){
        s=s.replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g,'$1')
          .replace(/(?<!\w)__(?=\S)(.+?)(?<=\S)__(?!\w)/g,'$1')
          .replace(/~~(?=\S)(.+?)(?<=\S)~~/g,'$1')
          .replace(/\*(?=[^\s*])(.+?)(?<=[^\s*])\*/g,'$1')
          .replace(/(?<!\w)_(?=[^\s_])(.+?)(?<=[^\s_])_(?!\w)/g,'$1');
      }
      return s.replace(/(\d+)/g,(m,i)=>keep[+i]);
    };
    return String(text||'').split(/\r\n|\r|\n/).map(one).join(' ').replace(/\s+/g,' ').trim();
  }

  // The visible text of source[from,to): every wiki link that touches the range
  // becomes label(target,alias, path); all other text is kept as written. The
  // source itself is never changed.
  function wikiPlainText(source,label,from=0,to=source.length){
    let out='',at=from;
    for(const hit of wikiLinkRanges(source)){
      if(hit.end<=from||hit.at>=to)continue;
      if(hit.at>at)out+=source.slice(at,hit.at);
      const inner=source.slice(hit.at+2,hit.end-2),bar=inner.indexOf('|');
      const path=(bar<0?inner:inner.slice(0,bar)).trim();
      out+=label(hit.target,bar<0?'':inner.slice(bar+1).trim(),path);
      at=Math.max(at,hit.end);
    }
    return out+(at<to?source.slice(at,to):'');
  }
