  // Canvas keeps the whole filtered library visible, independent of the list
  // pager. Layout is cached. Only camera changes, resizes and selection repaint.
  let closeNoteGraph;
  function noteNetwork(notes){
    const ids=new Map(notes.map((n,i)=>[n,i])),edges=[],degree=new Uint32Array(notes.length);
    for(const [n,i] of ids)for(const other of n.outgoing?.keys()||[]){
      const j=ids.get(other);
      if(j===undefined||j<i&&other.outgoing?.has(n))continue;
      edges.push([i,j]);degree[i]++;degree[j]++;
    }
    return {notes,ids,edges,degree,views:[]};
  }

  function mountNoteGraph(body,network,current,state,open,nearbyOnly){
    const {notes,ids,edges,degree,views}=network;
    const selected=ids.get(current),count=notes.length;
    const stats=noteCount(count,'note')+' · '+noteCount(edges.length,'connection');
    body.innerHTML='<div class="nb-map"><div class="nb-mapbar">'+
      '<div class="nb-dim" role="group" aria-label="Graph dimensions">'+
      button('nb-dim','2','2D','',!state.three)+button('nb-dim','3','3D','',!!state.three)+'</div>'+
      '<button type="button" data-nb-near title="Show only this note and its direct connections" aria-pressed="'+nearbyOnly+'">Nearby</button>'+
      '<small>'+stats+'</small><div>'+tool('nb-zoom','out','minus','Zoom out')+
      button('nb-zoom','fit','Fit')+tool('nb-zoom','in','plus','Zoom in')+'</div></div>'+
      '<canvas class="nb-port" tabindex="0" role="img" aria-label="'+stats+'"></canvas>'+
      '<div class="nb-focus"><div><b>'+esc(current.title)+'</b><small></small></div>'+
      button('nb-read',current.key,icon('book')+'Read note','cc-outline')+'</div></div>';
    const canvas=body.querySelector('canvas'),ctx=canvas.getContext('2d');
    const hint=body.querySelector('.nb-focus small'),caption=body.querySelector('.nb-focus b');
    const minus=body.querySelector('[data-nb-zoom="out"]'),plus=body.querySelector('[data-nb-zoom="in"]');
    let w,h,scale,points,camera,palette,frame=0,hover=-1;
    const x=new Float32Array(count),y=new Float32Array(count),depth=new Float32Array(count);
    const labels=[],pointers=new Map();
    let settle;
    let moving=false,down=null;
    function colors(){
      const probe=document.createElement('i');
      body.append(probe);
      palette={};
      for(const name of ['ink','sub','paper','primary','deep','green','sienna']){
        probe.style.color='var(--'+name+')';
        palette[name]=getComputedStyle(probe).color;
      }
      probe.remove();
      request();
    }
    function updateSize(){
      if(w===canvas.clientWidth&&h===canvas.clientHeight)return;
      w=canvas.clientWidth;h=canvas.clientHeight;
      if(!w||!h)return;
      const dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      selectDimension();
    }
    function selectDimension(){
      const mode=state.three?3:2;
      if(!views[mode]){
        const vertices=noteLayout(count,edges,Math.max(.6,Math.min(2,w/h)),state.three);
        let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,near=Infinity,far=-Infinity;
        for(const v of vertices){
          left=Math.min(left,v.x);right=Math.max(right,v.x);
          top=Math.min(top,v.y);bottom=Math.max(bottom,v.y);
          near=Math.min(near,v.z);far=Math.max(far,v.z);
        }
        let radius=1;
        for(const v of vertices){
          v.x-=(right+left)/2;v.y-=(top+bottom)/2;v.z-=(near+far)/2;
          radius=Math.max(radius,Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z));
        }
        views[mode]={vertices,width:right-left,height:bottom-top,radius,
          camera:{yaw:0,pitch:0,zoom:1,dx:0,dy:0}};
      }
      const scene=views[mode];
      points=scene.vertices;camera=scene.camera;
      scale=state.three ? .43*Math.min(w,h)/scene.radius:
        Math.min((w-Math.min(160,w*.28))/(scene.width||1),(h-96)/(scene.height||1));
      hint.textContent=count===1?'Use [[Note title]] to connect notes.':(state.three?'Drag to rotate':'Drag to pan')+' · Select a node to read';
      canvas.setAttribute('aria-label',mode+'D graph. '+stats+'. '+hint.textContent+
        '. Arrow keys move, plus and minus zoom, Enter reads the selected note.');
      for(const b of body.querySelectorAll('[data-nb-dim]'))b.setAttribute('aria-pressed',+b.dataset.nbDim===mode);
      highlight(-1);
      request();
    }

    // Rotate about the centre of the cloud, then apply a perspective camera.
    // Depth affects both the apparent radius and the opacity of each point.
    function project(){
      const {yaw,pitch,zoom,dx,dy}=camera;
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
      const factor=scale*zoom,ox=w/2+dx,oy=h/2+dy-8;
      const radius=views[3]?.radius||1;
      for(let i=0;i<count;i++){
        const p=points[i];
        if(state.three){
          const z=p.z*cy-p.x*sy;
          const d=(p.y*sx+z*cx)/radius;
          const k=factor/(1-.42*d);
          x[i]=ox+(p.x*cy+p.z*sy)*k;y[i]=oy+(p.y*cx-z*sx)*k;depth[i]=d;
        }else{x[i]=ox+p.x*factor;y[i]=oy+p.y*factor;depth[i]=0;}
      }
    }

    function request(){
      if(!frame)frame=requestAnimationFrame(draw);
    }
    function draw(){
      frame=0;
      if(!canvas.isConnected||!camera)return;
      project();
      const focus=hover<0?selected:hover,n=notes[focus];
      const neighbors=new Set();
      for(const map of [n.outgoing,n.incoming])if(map)for(const other of map.keys()){
        const i=ids.get(other);
        if(i!==undefined)neighbors.add(i);
      }
      const dense=count>800,detail=camera.zoom*Math.sqrt(w*h/count);
      const size=Math.max(1,Math.min(7,detail/22));
      const visible=i=>x[i]>=-12&&x[i]<=w+12&&y[i]>=-12&&y[i]<=h+12;
      ctx.clearRect(0,0,w,h);
      // Keep the foreground exact. Thin background lines when they would
      // saturate the screen, then restore detail as the camera comes to rest.
      const stride=Math.max(1,Math.ceil(edges.length/((moving?900:4200)*Math.max(1,camera.zoom))));
      ctx.lineWidth=1.2;ctx.strokeStyle=palette.sub;ctx.beginPath();
      ctx.globalAlpha=dense ? .12 : hover>=0 ? .19 : .39;
      for(let k=0;k<edges.length;k+=stride){
        const [a,b]=edges[k];
        if(a===focus||b===focus||!visible(a)&&!visible(b))continue;
        ctx.moveTo(x[a],y[a]);ctx.lineTo(x[b],y[b]);
      }
      ctx.stroke();
      ctx.beginPath();ctx.strokeStyle=palette.primary;ctx.globalAlpha=.88;
      for(const j of neighbors){
        ctx.moveTo(x[focus],y[focus]);ctx.lineTo(x[j],y[j]);
      }
      ctx.stroke();
      const colors={work:palette.sub,page:palette.primary,lead:palette.sienna,memory:palette.green};
      function dot(i,hot){
        const r=Math.max(hot?5:1,(size+Math.min(5,Math.sqrt(degree[i]))*size/5)*(1+depth[i]*.42));
        const u=x[i],v=y[i];
        ctx.fillStyle=hot?palette.primary:colors[notes[i].type];
        ctx.globalAlpha=hot?1:state.three ? .72+depth[i]*.28 : .92;
        if(r<2.1&&!hot){ctx.fillRect(u-r,v-r,2*r,2*r);return;}
        ctx.beginPath();ctx.arc(u,v,r,0,Math.PI*2);ctx.fill();
        if(r>4){
          ctx.strokeStyle=palette.paper;ctx.lineWidth=2;ctx.stroke();
          if(state.three){
            ctx.fillStyle='rgba(255,255,255,.48)';
            ctx.beginPath();ctx.arc(u-r*.3,v-r*.35,r*.26,0,Math.PI*2);ctx.fill();
          }
        }
        if(i===focus){
          ctx.beginPath();ctx.arc(u,v,r+4,0,2*Math.PI);
          ctx.strokeStyle=palette.primary;ctx.lineWidth=1.6;ctx.stroke();
        }
      }
      // Choose the front point per occupied cell at high density. Projection
      // and hit testing still cover all notes, independent of drawing cost.
      const cell=moving?7:4;
      if(dense&&detail<28){
        const cols=Math.ceil(w/cell),cells=new Uint32Array(cols*Math.ceil(h/cell));
        for(let i=0;i<count;i++){
          if(x[i]<0||x[i]>=w||y[i]<0||y[i]>=h)continue;
          const bin=Math.floor(y[i]/cell)*cols+Math.floor(x[i]/cell);
          if(!cells[bin]||depth[i]>depth[cells[bin]-1])cells[bin]=i+1;
        }
        for(let i=0;i<cells.length;i++)if(cells[i])dot(cells[i]-1,false);
      }else if(state.three&&!dense){
        // Paint distant notes before closer ones in overlapping clusters.
        const sorted=notes.map((_,i)=>i).sort((a,b)=>depth[a]-depth[b]);
        for(const i of sorted)if(i!==focus&&visible(i)&&!neighbors.has(i))dot(i,false);
      }else for(let i=0;i<count;i++)if(i!==focus&&visible(i)&&!neighbors.has(i))dot(i,false);
      const nearby=[];
      for(const i of neighbors)if(visible(i)){nearby.push(i);dot(i,true);}
      if(visible(focus))dot(focus,true);

      ctx.globalAlpha=1;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 13px '+getComputedStyle(canvas).fontFamily;
      labels.length=0;
      function label(i){
        if(!visible(i))return;
        const max=Math.min(184,w-34),title=notes[i].title;
        let text=title;
        if(ctx.measureText(text).width>max){
          let low=0,high=text.length;
          while(low+1<high){
            const mid=(low+high)>>1;
            if(ctx.measureText(title.slice(0,mid)+'…').width>max)high=mid;
            else low=mid;
          }
          text=title.slice(0,low)+'…';
        }
        const width=ctx.measureText(text).width+10;
        const u=Math.min(w-width/2-8,Math.max(width/2+8,x[i]));
        // Try either side before hiding a label. Leave nearby nodes tappable.
        for(const v of [y[i]+28,y[i]-28]){
          if(v<12||v>h-12)continue;
          const left=u-width/2,right=u+width/2,top=v-11,bottom=v+11;
          if(labels.some(a=>a.left<right&&a.right>left&&a.top<bottom&&a.bottom>top))continue;
          if(count<300&&notes.some((_,j)=>j!==i&&x[j]>left-10&&x[j]<right+10&&Math.abs(y[j]-v)<21))continue;
          labels.push({i,left,right,top,bottom});
          ctx.fillStyle=palette.paper;ctx.fillRect(left,top,width,22);
          ctx.fillStyle=i===focus?palette.deep:palette.ink;ctx.fillText(text,u,v);
          break;
        }
      }
      label(focus);
      if(!moving||!dense){
        for(let j=0;j<Math.min(24,nearby.length);j++)label(nearby[j]);
        if(detail>42){
          let budget=100;
          for(let i=0;i<count&&budget;i++)if(i!==focus&&visible(i)&&!neighbors.has(i)){label(i);budget--;}
        }
      }
      minus.disabled=camera.zoom<=.25;plus.disabled=camera.zoom>=128;
    }
    function highlight(i){
      if(i===hover)return;
      hover=i;
      const n=notes[i<0?selected:i];
      caption.textContent=n.title;
      canvas.style.cursor=i<0?'grab':'pointer';
      request();
    }
    function pick(u,v){
      let best=-1,distance=20*20;
      for(let i=0;i<count;i++){
        const d=(x[i]-u)**2+(y[i]-v)**2;
        if(d<distance){best=i;distance=d;}
      }
      if(best>=0)return best;
      return labels.find(a=>u>=a.left&&u<=a.right&&v>=a.top&&v<=a.bottom)?.i??-1;
    }
    function inMotion(){
      moving=true;
      clearTimeout(settle);
      settle=setTimeout(()=>{moving=false;request();},130);
      request();
    }
    function zoom(amount,u=w/2,v=h/2-8){
      const k=Math.max(.25,Math.min(128,camera.zoom*amount))/camera.zoom;
      camera.zoom*=k;
      camera.dx+=(u-w/2-camera.dx)*(1-k);
      camera.dy+=(v-h/2+8-camera.dy)*(1-k);
      inMotion();
    }
    function move(dx,dy,pan){
      if(!state.three||pan){camera.dx+=dx;camera.dy+=dy;}
      else{camera.yaw+=dx*.009;camera.pitch-=dy*.009;}
      inMotion();
    }
    function fit(){
      Object.assign(camera,{dx:0,dy:0,yaw:0,pitch:0,zoom:1});
      request();
    }
    body.querySelector('.nb-mapbar').onclick=e=>{
      const d=e.target.closest('button')?.dataset;
      if(d?.nbDim){state.three=d.nbDim==='3';selectDimension();}
      if(d?.nbZoom)d.nbZoom==='fit'?fit():zoom(d.nbZoom==='in'?1.4:1/1.4);
    };
    canvas.onkeydown=e=>{
      const arrows={ArrowUp:[0,-32],ArrowDown:[0,32],ArrowLeft:[-32,0],ArrowRight:[32,0]};
      if(Object.hasOwn(arrows,e.key))move(...arrows[e.key],e.shiftKey);
      else if(['=','+','-'].includes(e.key))zoom(e.key==='-'?1/1.4:1.4);
      else if(e.key==='0'||e.key==='Home')fit();
      else if(e.key==='Enter')open(current.key,true);
      else return;
      e.preventDefault();
    };
    canvas.onwheel=e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();highlight(-1);
      zoom(Math.exp(-Math.sign(e.deltaY)*.14),e.offsetX,e.offsetY);
    };
    canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
      down=pointers.size===1?[e.offsetX,e.offsetY]:null;
      moving=pointers.size>1;
    };
    canvas.onpointermove=e=>{
      const prev=pointers.get(e.pointerId),u=e.offsetX,v=e.offsetY;
      if(!prev){
        if(e.pointerType==='mouse')highlight(pick(u,v));
        return;
      }
      if(down&&Math.hypot(u-down[0],v-down[1])<5)return;
      down=null;moving=true;highlight(-1);
      if(pointers.size===2){
        const [a,b]=[...pointers.values()].find(pos=>pos!==prev);
        zoom(Math.hypot(u-a,v-b)/Math.max(1,Math.hypot(prev[0]-a,prev[1]-b)),a,b);
      }else move(u-prev[0],v-prev[1],e.shiftKey);
      pointers.set(e.pointerId,[u,v]);
    };
    canvas.onpointerleave=()=>highlight(-1);
    canvas.onpointerup=canvas.onpointercancel=e=>{
      const click=down&&e.type==='pointerup'&&pointers.has(e.pointerId);
      pointers.delete(e.pointerId);
      down=null;moving=pointers.size>0;
      clearTimeout(settle);
      request();
      if(click){
        const i=pick(e.offsetX,e.offsetY);
        if(i>=0)open(notes[i].key,true);
      }
    };
    const observer=new ResizeObserver(updateSize);
    observer.observe(canvas);
    window.addEventListener('bengkel-themechange',colors);
    colors();updateSize();
    closeNoteGraph=()=>{
      observer.disconnect();clearTimeout(settle);cancelAnimationFrame(frame);
      window.removeEventListener('bengkel-themechange',colors);
      closeNoteGraph=null;
    };
  }
