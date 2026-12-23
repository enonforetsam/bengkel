// Keep the native links, focus and hit areas separate from liquidGL's decorative targets.
(() => {
  'use strict';
  const root=document.documentElement;
  const scriptURL=document.currentScript.dataset.liquidSrc;
  const links=[...document.querySelectorAll('.nav-open,.hero .btn,.closing .btn')];
  const hero=document.getElementById('heroDither');
  const closing=document.getElementById('ctaDither');
  const plain=matchMedia('(forced-colors:active), (prefers-contrast:more), (prefers-contrast:less), (prefers-contrast:custom), (prefers-reduced-transparency:reduce), print');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const pause=document.querySelector('.motion');
  let library,active,frame,dirty=false,waiting=false,lenses=[],renderer,source,context,lastPaint=0;
  const visible=new Set();
  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting)visible.add(entry.target);
      else visible.delete(entry.target);
    }
    schedule();
  },{rootMargin:'100px 0px'});
  for(const el of links)visibility.observe(el);
  const resize=new ResizeObserver(()=>schedule());
  for(const el of [...links,hero,closing])resize.observe(el);
  function load(){
    if(window.liquidGL)return Promise.resolve();
    if(!library)library=new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      el.onload=resolve;el.onerror=reject;el.src=scriptURL;
      document.head.append(el);
    });
    return library;
  }
  // One texture covers the visible landscape, never the long interactive page.
  // Both artwork canvases are opaque. Reproduce the dark theme's screen blend.
  function paint(){
    const image=visible.has(links.at(-1))?closing:hero;
    const box=image.getBoundingClientRect();
    const top=image===hero?0:Math.round(box.top+scrollY);
    const width=Math.round(box.width);
    const height=Math.ceil(image.parentElement.offsetHeight+(box.top+scrollY-top));
    if(!width||!height)return;
    source.style.top=top+'px';
    if(source.width!==width||source.height!==height){
      source.width=width;source.height=height;
      context.imageSmoothingEnabled=false;
    }
    const panel=getComputedStyle(root).getPropertyValue('--panel').trim();
    context.fillStyle=panel;
    context.fillRect(0,0,width,height);
    context.save();
    const y=box.top+scrollY-top;
    if(root.dataset.theme==='dark'){
      context.globalCompositeOperation='screen';
      context.filter='invert(1) hue-rotate(180deg) brightness(.65)';
    }else if(root.hasAttribute('data-glass')){
      context.fillStyle=getComputedStyle(root).getPropertyValue('--bg').trim();
      context.fillRect(0,y,width,height-y);
      context.globalCompositeOperation='multiply';
    }
    context.drawImage(image,box.left,y,box.width,box.height);
    context.restore();
  }
  function dispose(){
    delete root.dataset.glReady;
    for(const lens of lenses)lens.destroy();
    lenses=[];renderer=null;
    for(const link of links)link.querySelector('.liquid-target')?.remove();
    source?.remove();source=context=null;
  }
  function optics(){
    const glass=root.hasAttribute('data-glass');
    const still=reduce.matches||pause.getAttribute('aria-pressed')==='true'||!visible.size||document.hidden;
    // B Clean uses the same settings as the comparison. Glass keeps the
    // library's rounded bevel, refraction and moving specular reflections.
    return glass?{refraction:.01,bevelDepth:.08,bevelWidth:.15,frost:0,magnify:1,specular:!still}
      :{refraction:.024,bevelDepth:0,bevelWidth:.30,frost:1.35,magnify:1.04,specular:false};
  }
  function mount(){
    source=document.createElement('canvas');
    source.id='liquid-source';
    source.setAttribute('aria-hidden','true');
    document.body.prepend(source);
    context=source.getContext('2d');
    if(!context)throw Error('Canvas unavailable');
    paint();
    for(const link of links){
      const target=document.createElement('span');
      target.className='liquid-target';
      target.setAttribute('aria-hidden','true');
      link.prepend(target);
    }
    const ready=new Set();
    function init(lens){
      ready.add(lens);
      if(ready.size===links.length&&lens.renderer?.hasTexture&&active){
        root.dataset.glReady='true';
      }
    }
    lenses=[].concat(window.liquidGL({
      target:'.liquid-target',snapshot:'#liquid-source',engine:'webgl2',zIndex:3,
      resolution:Math.min(2,1280/source.width),content:false,reveal:'none',
      shadow:false,...optics(),on:{init}
    })||[]);
    renderer=lenses[0]?.renderer;
    if(!renderer||lenses.length!==links.length){dispose();return}
    const instance=renderer;
    instance.canvas.classList.add('liquid-output');
    instance.canvas.setAttribute('aria-hidden','true');
    instance.canvas.addEventListener('webglcontextlost',()=>{if(instance===renderer)dispose()});
    instance._backendReady.then(ok=>{if(!ok&&instance===renderer)dispose()});
  }
  function schedule(){
    if(!active||frame)return;
    frame=requestAnimationFrame(async()=>{
      frame=0;
      if(!renderer)return;
      for(const lens of lenses)Object.assign(lens.options,optics());
      if(!visible.size||document.hidden)return;
      if(waiting||renderer._capturing){dirty=true;if(!waiting)schedule();return}
      dirty=false;waiting=true;
      const current=renderer;
      try{
        paint();
        if(await current.captureSnapshot()===false&&current===renderer)dispose();
      }catch{if(current===renderer)dispose()}finally{
        waiting=false;
        if(dirty)schedule();
      }
    });
  }
  async function sync(){
    const enabled=root.matches('[data-style=clean]:not([data-custom-theme]),[data-glass]')&&!plain.matches;
    if(enabled===active){schedule();return}
    active=enabled;
    if(!active){dispose();return}
    try{
      await load();
      if(active&&!renderer)mount();
    }catch{dispose()} // Retain the readable CSS material if the script or GPU is unavailable.
  }
  window.addEventListener('bengkel-themechange',sync);
  plain.addEventListener('change',sync);
  reduce.addEventListener('change',schedule);
  pause.addEventListener('click',schedule);
  document.addEventListener('visibilitychange',schedule);
  document.fonts.ready.then(schedule);
  // Only the Glass preset positions its links over moving mist.
  for(const image of [hero,closing])image.addEventListener('bengkel-landscape',event=>{
    if(!active||!visible.size)return;
    if(event.detail || (root.hasAttribute('data-glass')&&performance.now()-lastPaint>240)){
      lastPaint=performance.now();schedule();
    }
  });
  sync();
})();
