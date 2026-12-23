// Keep the preferred view with the widget and the browsing date on this desk.
// Combine existing work items, follow-ups and time blocks without copying them.
const commonCalendar=(()=>{
  const desks=new WeakMap();
  const modes={week:'Week',month:'Month',year:'Year'};
  const format=options=>new Intl.DateTimeFormat('en-GB',options);
  const monthName=format({month:'long'}),period=format({month:'long',year:'numeric'});
  const weekRange=format({day:'numeric',month:'short',year:'numeric'});
  const shortMonth=format({month:'short'}),weekday=format({weekday:'long'});
  const shortDay=format({weekday:'short',day:'numeric',month:'short'});
  const fullDay=format({weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const local=iso=>new Date(iso+'T12:00:00');
  const today=()=>p.live?lifeDate():'2026-12-16';
  const dueDate=r=>p.live?r.date:'2026-12-'+(14+r.day);
  const pad=n=>String(n).padStart(2,'0');
  const valid=iso=>iso>='1000-01-01'&&iso<='9999-12-31'&&validLifeDate(iso);
  const itemCount=n=>n.toLocaleString()+(n===1?' item':' items');
  const monthLength=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  function shift(day,n){
    const d=local(day);
    d.setDate(d.getDate()+n);
    return lifeDate(d);
  }
  function moveMonth(day,n,preferred){
    const d=local(day);
    d.setMonth(d.getMonth()+n,1);
    d.setDate(Math.min(preferred,monthLength(d)));
    return lifeDate(d);
  }
  function state(key){
    const desk=pageDesk();
    if(!desks.has(desk))desks.set(desk,new Map());
    const views=desks.get(desk);
    if(!views.has(key)){
      const view=currentSettings()[key]?.content?.view;
      views.set(key,{view:Object.hasOwn(modes,view)?view:key==='week'?'week':'month'});
    }
    return views.get(key);
  }
  function step({view,day=today(),preferred=local(day).getDate()},direction){
    return view==='week'?shift(day,direction*7):moveMonth(day,direction*(view==='year'?12:1),preferred);
  }
  // A year around Malaysia. Keep each drawing self-contained: several calendar
  // widgets can coexist, including in an entirely offline workshop.
  const calendarArt=(()=>{
    const ink=name=>'var(--cal-'+name+')';
    const fill=(name,d)=>`<path fill="${ink(name)}" d="${d}"/>`;
    // Match the 8 × 8 Bayer order in docs/template-packs/dither.cjs. Repeat
    // across the scene, increasing coverage gently toward the waterline.
    const dots=(()=>{
      const order=[0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,
        12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,
        3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,
        15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
      let path='';
      for(let y=0;y<64;y++)for(let x=0;x<8;x++){
        if(order[(y%8)*8+x]<4+y/5)path+='M'+x+' '+y+'h1v1h-1Z';
      }
      return path;
    })();
    let nextPattern=0;
    const shade=(name,d)=>fill(name,d)+`<path fill="var(--cal-stipple)" d="${d}"/>`;
    const line=(name,width,d)=>`<path stroke="${ink(name)}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
    const dot=(name,x,y,r)=>`<circle fill="${ink(name)}" cx="${x}" cy="${y}" r="${r}"/>`;
    const at=(x,y,scale,art,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
    const sky=(x,y,size=1)=>
      shade('sky','M19 66Q27 37 53 34T114 22Q176 -8 201 36L216 66Z')+
      at(x,y,size,`<g class="cmn-sun">${dot('sun',0,0,18)}</g>`+
        `<g class="cmn-moon">${fill('sun','M7-17A18 18 0 1 0 17 7A18 18 0 0 1 7-17Z')}</g>`+
        line('cloud',2,'M-37 3h26m-16-5h9M7-7h29m-22-5h12'));
    const birds=(x,y,scale=1)=>at(x,y,scale,line('ink',1.8,'M0 8q5-1 9 4 2-6 8-7M18-3q4 0 7 3 1-4 5-5'));
    const lake=(x=92)=>
      shade('water','M4 68h222l-34 9h-12l-11 5h-28l-17 6H73L34 77z')+
      line('hill',1.6,'M24 74h32m-6 7h21m-4-6h15m-5 6h26m33-7h40m-25 6h39m-72 5h20m-48 5h12')+
      at(x,71,1,line('cloud',2,'M-12 0h24m-21 4h13m-5 4h11m-15 4h10'));
    const palms=fill('frond','M7 54Q10 21-5 5Q4 23 2 54Zm-20-1q0-15-12-26 9 14 8 26Z'+
      'M-5 6q-17-9-28 4l10-3 3-3-1 3q9-3 16-1-19 0-20 19l5-7v-4l2 2q5-8 13-10-11 0-11-13 9 3 11 13-3-16 14-20-2 5-8 9l3-1q-6 5-9 12 18-18 35 3l-10-4-3-4v3q-13-4-22 1 22-1 24 22l-8-11 1-4-3 1q-7-7-14-8 10 7 7 18Z'+
      'M-24 27q-9-10-20-2l8-1 4-1-2 2 10 2q-17-2-18 14l7-8-1-2 3 1 9-5q-5-10-14-15 10-2 14 15 1-15 16-14l-6 4-4 1 2 1-8 8q14-8 19 7l-7-4v-2l-3 1Z');
    const ridge=shade('haze','M10 68l32-17 22 2 35-19 27 13 17-4 29 10 23-8 27 23Z');
    const boat=fill('navy','M0 0q14 4 36-1l-8 7H8Z')+line('hill',1.6,'M9 10h18m-12 4h8');

    function kinabalu(){
      const pine=fill('navy','M0 0l-10 25 6-2-10 15 12-3v6h4v-6l12 3-10-15 6 2Z');
      return sky(66,30)+birds(26,21,.86)+ridge+
        shade('hill','M12 69L48 55 81 34 91 36 105 20 109 25 116 14 124 12 127 21 133 20 141 5 146 17 150 23 157 18 165 36 177 38 191 53 222 70Z')+
        fill('navy','M70 57l35-37-3 18 21-26-1 25 11-17 8-15-1 29 10-11 7-5 8 18 12 2 24 25-53-4-34 8Z')+
        shade('haze','M105 20l-3 18-3-5-15 14Zm18-8-1 25-4-4-9 12Zm18-7-1 29-10 11 6-26Zm16 13 1 16-13 10Z')+
        shade('jade','M3 69l35-12 20 1 22-9 21 7 16-2 43 18-63 10Z')+
        shade('teal','M45 74l36-8 19 2 47-19 16 4 15-3 52 20-78 14Z')+
        fill('cloud','M42 57h60l19 4H70zm53 15h63l-31 6H88z')+
        fill('deep','M6 70q34-12 83 4l48 9 50-14 41 2-76 17-48-1Z')+
        at(35,41,.8,pine)+at(51,50,.55,pine)+at(190,39,1,pine)+at(206,53,.52,pine)+
        line('hill',2,'M51 83h26m13 7h45m9-4h21');
    }

    function georgeTown(){
      const shop=(x,y,wall,roof)=>at(x,y,1,
        fill(wall,'M0 0h39v52H0Z')+fill(roof,'M-2 1v-5h6l6-3 4-6h11l4 6 6 3h6v5Z')+
        fill('cream','M1 3h37v3H1Zm0 22h37v3H1Zm2 25V37a6 6 0 0 1 12 0v13Zm16 0V37a8 8 0 0 1 16 0v13Z')+
        fill('navy','M5 22V12a4 4 0 0 1 8 0v10Zm11 0V12a4 4 0 0 1 8 0v10Zm11 0V12a4 4 0 0 1 8 0v10ZM5 50V38a4 4 0 0 1 8 0v12Zm16 0V38a6 6 0 0 1 12 0v12Z')+
        line(roof,2,'M0 24h39M19-8v3M27 40v9'));
      const lantern=line('navy',1.6,'M0-8v18')+dot('coral',0,0,6)+line('gold',2,'M-4-4h8m-8 8h8');
      return sky(37,24,.86)+birds(179,10,.7)+ridge+
        shade('water','M8 70h213l-64 16H65Z')+
        at(46,17,.99,shop(0,11,'jade','teal')+shop(39,11,'gold','coral')+shop(78,11,'rose','deep')+shop(117,11,'haze','teal'))+
        fill('navy','M7 77h216l-22 4H23Z')+
        line('navy',1.4,'M7 25Q79 47 162 23')+
        at(25,36,1.3,lantern)+at(45,41,1.1,lantern)+at(66,42,.94,lantern)+at(89,42,.77,lantern)+
        line('hill',2,'M48 85h54m21 0h62m-80 5h20')+
        at(150,77,1,line('ink',2.5,'M0-9a9 9 0 1 0 .01 0M34-9a9 9 0 1 0 .01 0')+
          fill('gold','M-4-14h24v17H6Z')+line('ink',2.5,'M0-11v-13h23v27l7-15 4 14M0 0h23')+
          fill('coral','M-8-20q8-15 33-7l5 7Z'));
    }

    function teaHills(){
      const tree=fill('teal','M-2 0v-6q-7 0-3-11 5-21 10 0 4 11-3 11v6Z');
      return sky(157,24,.94)+birds(41,25)+ridge+
        shade('jade','M8 64Q65 24 129 48T224 65l-94 22Z')+
        shade('teal','M65 71q56-36 118-35l46 33-80 13Z')+
        at(145,27,1,fill('cream','M0 14 12 5h19l13 9v13H0Z')+fill('coral','M-5 15 10 2h26l15 13H19l-9-8-9 8Z')+
          fill('navy','M6 26V16h7v10Zm16-3v-5h6v5Zm11 0v-5h6v5Z'))+
        at(141,53,.75,tree)+at(195,56,1.22,tree)+at(205,61,.8,tree)+
        shade('leaf','M4 66Q51 30 119 65q-6 8-19 18Z')+
        line('teal',3,'M13 66q37-28 99 2M24 70q33-21 83 3M39 73q30-13 62 5M59 76q18-4 29 3')+
        shade('teal','M67 82Q164 27 229 67L148 87l-45 2Z')+
        line('leaf',4,'M75 81q89-51 147-15M91 84q66-40 119-13M108 85q52-27 90-11M131 85q37-15 50-8')+
        fill('navy','M7 68q39-14 84 19l-48-8Zm151 16q33-21 70-16l-28 10Z')+
        at(32,66,1,tree)+at(43,69,.74,tree)+line('teal',2,'M77 88h39m6-1h21');
    }

    function melaka(){
      const window=x=>at(x,45,1,fill('cream','M0 16V4a5 5 0 0 1 10 0v12Z')+
        fill('navy','M2 16V5a3 3 0 0 1 6 0v11Z'));
      return sky(171,26)+ridge+lake(167)+birds(198,18,.75)+
        shade('teal','M8 68q-1-17 9-16-1-24 19-15 8-11 19 9l68 6q10-18 22-5 14-2 12 21Z')+
        fill('coral','M29 67V39h7q13-2 13-12h7V15q11-12 22 0v12h7q0 10 13 12h7v28Z')+
        fill('brick','M105 67V39l23 5 10 23Z')+
        line('cream',2,'M29 39h76M29 64h76M67 3v9m-4-6h8M54 26h26')+
        line('ink',1.8,'M67 2v9m-4-6h8')+dot('cream',67,32,4)+
        fill('navy','M62 24v-6a5 5 0 0 1 10 0v6Z')+
        [34,48,62,76,90].map(window).join('')+
        fill('coral','M120 64V30h22v34Z')+fill('brick','M131 30h11v34h-11Z')+
        fill('navy','M116 31l15-15 15 15Z')+
        line('cream',2,'M119 47h24M119 33h24')+dot('cream',131,40,5)+line('navy',1.5,'M131 37v4h3')+
        fill('navy','M5 69h94l-15 5H23Zm81 6q69-46 141-8l-7 6h-21q-34-29-79 1Z')+
        line('coral',3,'M89 68q60-46 135-9M34 78h35m-14 5h30m99-6h18')+
        at(198,26,.78,palms);
    }

    function mulu(){
      // Profile of a rhinoceros hornbill above the rainforest canopy.
      const karst=fill('hill','M0 0l8-38 4 9 8-32 6 26 6-6L44 0Z')+
        fill('haze','M0 0l8-38 2 22 10-45-3 46 15-26-6 41Z');
      return sky(49,23,.86)+at(20,70,.74,karst)+at(49,72,.56,karst)+at(166,69,.95,karst)+
        shade('jade','M3 67q6-12 19-10 9-19 26-3 7-6 17-3 9-12 25-5l63 11q16-22 33-6 14-5 26 9l13 8-83 16Z')+
        shade('teal','M4 69q9-11 25-5 19-16 31 0 14-9 32 2 11-9 26 1l19 14-42 5Z')+
        at(102,21,1,
          fill('navy','M10 23Q9-1 28 1q14 2 19 19l17 35 36 6-2 6-44-3-33-13L9 28Z')+
          fill('cream','M36 48l15-7 13 14 34 6-2 5-42-3Z')+
          fill('navy','M71 56l14 2-4 8-13-1Z')+
          fill('gold','M16 9Q-25 7-39 30q15-8 34-6l19-2Z')+
          line('brick',1.7,'M-33 26q17-10 35-7')+
          fill('coral','M13 10Q-12 17-20-11-4 4 10 0Z')+
          fill('gold','M10 6Q-9 10-15-6q8 9 25 6Z')+
          dot('gold',23,11,3.7)+dot('navy',23,11,1.8)+
          fill('deep','M21 26q14-13 25 4l20 25q-38-4-45-29Z')+
          line('hill',2,'M30 31l18 15m-9-15 13 12'))+
        fill('navy','M85 86q41-23 145-14l-48 5-41 1Z')+
        fill('teal','M197 72q-15-25-8-30 12 7 8 30 1-31 23-35-3 16-23 35 11-20 32-15-13 12-32 15Z')+
        line('hill',2,'M63 85h17m11 5h36');
    }

    function redang(){
      const coral=fill('coral','M0 0l-4-16-7-2-6-10 6 4 4-12 1 14 5 2-2-22 5 17 7-9-4 17 6-2 6-9-2 13-9 4 3 11Z');
      const fish=fill('gold','M0 0q8-8 17 0Q8 8 0 0L-5 5V-5Z');
      return shade('water','M6 67Q26 29 67 21L177 9Q210 31 227 65l-55 18-68 6Z')+
        shade('jade','M17 53Q72 24 107 38T213 41l12 24-80 17-88-4Z')+
        shade('hill','M9 66Q40 47 87 65t85-10q37-10 55 11l-64 17-52 6Z')+
        fill('cloud','M66 21l11-1-40 39Zm24-4 21-2-62 54Zm35-4 8-1-21 16Z')+
        line('teal',2,'M52 19h60m5-4h36m-22-5h36m-4 3h17M38 27h32')+
        at(29,69,.73,coral)+at(47,73,.45,coral)+at(202,68,.93,coral)+at(184,74,.5,coral)+
        at(123,42,1,
          fill('navy','M-32 2q-14-18-27-11l17 15-13 7 24-3Zm33-6q15-25 33-26L17-3Z')+
          fill('teal','M-38 6Q-11-38 25-4l10 6 7-6q10-3 14 8-6 10-25 6l-17 9-37-1Z')+
          fill('cream','M-34 8l55-2 15 2-20 12h-37Z')+
          fill('navy','M-39 7Q-11-37 29 4q-28 16-68 3Z')+
          line('jade',1.7,'M-30 1l12 4 10-8 15 3 8-6M-18 5l1 6m9-14-4-9M7 0l2 10')+
          fill('teal','M9 10Q-6 12-18 40 6 35 24 12Z')+
          line('navy',2,'M15 16-6 32')+dot('navy',47,.5,2),-8)+
        at(38,43,.9,fish)+at(55,53,.65,fish)+at(182,25,.76,fish)+at(192,32,.5,fish)+
        line('cream',1.6,'M161 19a3 3 0 1 1 .01 0m6 7a2 2 0 1 1 .01 0M74 60a3 3 0 1 1 .01 0')+
        fill('navy','M4 68l11-6 9 3 12-2 25 13Zm147 17 37-18 12 1 13-6 15 5Z');
    }

    function kotaBharu(){
      const kite=fill('navy','M0-30Q9-15 29-11L35 9Q13 1 5 5L3 12Q15 19 26 9A27 27 0 0 1-26 9Q-15 19-3 12l-2-7Q-13 1-35 9l6-20Q-9-15 0-30Z')+
        fill('coral','M0-25Q7-13 26-9l5 13Q8-5 0 8-8-5-31 4l5-13Q-7-13 0-25Z')+
        fill('gold','M0-20l7 11-7 14-7-14ZM-21 16Q0 26 21 16 0 40-21 16Z')+
        dot('teal',0,-8,4)+dot('cream',-17,-5,3)+dot('cream',17,-5,3)+
        line('gold',1.8,'M-34 7l-5 10m6-9-1 10M34 7l5 10m-6-9 1 10M0 31v9');
      return sky(61,33,.99)+birds(17,25,.85)+ridge+
        shade('jade','M8 67q19-22 44-13 18-9 44 3l75 7 46-6 9 12-102 14Z')+
        fill('gold','M4 69q56-7 108 2t111-6l-81 23-66-5Z')+
        shade('teal','M9 70Q96 73 146 86l-18 3Zm124 14q21-14 90-18l-37 10Z')+
        at(43,35,.66,palms)+
        fill('navy','M49 63l18-14h22l12 14h-6v6H55v-6Z')+
        fill('cream','M59 62l9-8 9 8v7h-6v-6h-6v6h-6Z')+
        line('teal',1.5,'M84 79Q105 48 155 35')+at(154,34,1.07,kite,18)+
        line('hill',2,'M51 81h17m11 5h26m24 4h24');
    }

    function putrajaya(){
      const arch=fill('navy','M0 0v-5q0-4 4-6 4 2 4 6v5Z');
      const dome=fill('rose','M-26 0Q-28-14-12-22L0-29l12 7Q28-14 26 0Z')+
        fill('berry','M0-29Q24-17 18 0h9Q29-16 0-29Z')+
        line('cream',1.6,'M-19-2q-2-14 19-26M-9-2q-1-14 9-26M6-2Q8-15 0-28')+
        line('berry',1.7,'M0-29v-6');
      return sky(158,30,1.15)+birds(103,15,.7)+ridge+lake(153)+
        shade('teal','M5 68l25-13 21 4 59 1q14-11 22-4l23 12Zm153 0q25-18 46-10l20 10Z')+
        fill('rose','M23 68V55h22V39h50v16h24v13Z')+at(70,41,1,dome)+at(34,56,.39,dome)+at(105,56,.39,dome)+
        fill('berry','M14 68l3-52 4-12 4 12 3 52Z')+
        line('cream',2,'M16 20h10m-11 9h11m-12 10h14m-14 11h14M27 57h90m-73-9h52m-50-6h48')+
        [30,42,54,66,78,90,102].map(x=>at(x,68,.98,arch)).join('')+
        line('berry',2,'M33 73h30m8 0h25m-32 5h16m-3 5h20')+
        line('hill',1.35,'M199 24l-68 40m64-33-51 33m46-24-33 24m28-15-16 15m31-40 14 40')+
        fill('ink','M172 66q16-39 33-49-17 18-24 49ZM107 64q46-7 120-2v5q-63-4-120 1Z');
    }

    function seriMenanti(){
      const roof=width=>at(0,0,width,
        fill('navy','M-46-21Q-31-7 0-10 31-7 46-21L35-4l8 7H-43l8-7Z')+
        line('gold',2,'M-43-18Q-28-6 0-9 28-6 43-18M-40 1h80'));
      const floor=fill('brick','M-31 0h62v18h-62Z')+
        line('gold',2,'M-27 2v16m13-16v16M0 2v16M14 2v16M27 2v16')+
        [-25,-12,3,17].map(x=>at(x,3,.88,fill('navy','M0 0h9v11H0Z'))).join('');
      return sky(54,27)+ridge+birds(177,21,.91)+
        shade('jade','M6 68l49-29 47 18 34-21 29 5 14-7 47 34Z')+
        shade('teal','M5 70q14-29 33-13 19-19 41 1h78q13-27 30-6 16-6 40 17Z')+
        shade('leaf','M9 69l133-4 78 5-68 16-65 1Z')+
        at(111,52,1,at(-37,2,.96,floor)+at(37,2,.96,floor)+roof(1.62))+
        at(111,36,1,floor+roof(1.13))+at(111,19,.76,floor+roof(1))+
        at(111,52,1,floor+roof(.83))+
        fill('navy','M43 69h134v4H43Zm57 1h21l7 11H91Z')+
        line('gold',2,'M99 74h24m-28 4h31')+
        at(196,31,.82,palms)+line('teal',2,'M56 81h26m-9 5h64m10-5h21');
    }

    function selangor(){
      const firefly=(x,y,size=1)=>at(x,y,size,
        '<g opacity=".26">'+dot('gold',0,0,6)+'</g>'+dot('light',0,0,2.1));
      const canopy=fill('navy','M0 0q4-15 14-14-8-17 8-21-4-16 11-14 14-20 23-4 22-4 17 14 10 1 13 14 11 0 15 9L82-3 16 4Z')+
        fill('teal','M7-21q-4-13 13-16-8-14 11-13 11-19 25-7 16-4 18 8-13-8-16 3-16-5-16 6-21-1-14 7Z');
      return fill('navy','M6 66Q42 27 73 24q44-27 82-11t70 52l-66 14-66 10Z')+
        shade('deep','M36 65Q113-6 196 61l-65 14Z')+
        fill('cream','M113 14a16 16 0 1 0 20 20 16 16 0 0 1-20-20Z')+
        shade('teal','M5 68q49-18 112-9l103 6-53 17-63 8Z')+
        at(4,69,1,canopy)+at(227,67,.85,'<g transform="scale(-1 1)">'+canopy+'</g>')+
        line('jade',1.8,'M57 74h27m3-8h10m-24 5h32m26-9h21m-50 21h38m15-10h25m-70 14h11')+
        line('gold',2,'M109 60h17m-14 4h9m-16 5h15')+
        at(120,72,.87,boat+fill('navy','M9 1q0-13 6-13 5 0 6 13Z')+dot('navy',15,-14,3.5)+line('navy',2,'M3-10l19 15'))+
        [[28,34],[47,55],[60,36],[80,43],[154,49],[179,29],[199,51],[70,70],[168,67]].map(([x,y])=>firefly(x,y)).join('')+
        [[39,23],[42,43],[20,53],[57,23],[69,51],[92,30],[81,15],[72,31],[161,25],[192,40],[173,48],[207,59],[146,21],[93,55],[186,61],[139,40],[58,64]].map(([x,y])=>firefly(x,y,.56)).join('');
    }

    function ipoh(){
      const cliff=fill('teal','M0 0l3-19 6-4 4-24 6-14 13-3 7 4 3 20 9 7 5 22L65 0Z')+
        fill('jade','M0 0l4-20 5-4 4-23 6-14 14-3-11 19-5 36-9-1Z')+
        fill('deep','M21-11l10-41-1 40 11-24 5 24 9 9Z');
      const tier=fill('navy','M-31-11Q-18-5 0-20 18-5 31-11L20-1H-20Z')+
        line('gold',2,'M-27-9l8 7h38l8-7')+fill('coral','M-17 0h34v11h-34Z')+
        fill('cream','M-12 1h5v9h-5ZM-3 1h6v9h-6ZM7 1h5v9H7Z');
      return sky(131,30,1.14)+birds(81,15,.87)+ridge+lake(128)+
        at(7,69,.7,cliff)+at(30,69,1.02,cliff)+at(69,69,.62,cliff)+at(176,68,.78,cliff)+
        fill('cloud','M12 48h55l16 4H38zm35 11h62l-23 3H40Z')+
        fill('navy','M3 69l16-14 21 3 10-9 24 13 13 1 20 6Zm106 0 24-12 18 2 12-14 28 9 9-3 29 18Z')+
        at(158,57,.9,tier)+at(158,43,.68,tier)+at(158,32,.45,tier)+line('navy',2,'M158 17v7')+
        line('coral',2,'M142 73h32m-29 5h19m-14 5h10')+
        at(64,74,.94,boat)+fill('rose','M45 79q-1-10 6-4 3-9 6 0 7-6 5 4ZM100 84q-2-8 5-4 3-8 5 0 7-4 6 4Z')+line('teal',2,'M42 80h22m35 5h20');
    }

    function langkawi(){
      const gondola=fill('navy','M-1-9h2v6q10-1 7 11H-8q-3-12 7-11Z')+
        fill('coral','M-8 5H8v4H-8Z')+fill('cream','M-6-1h5v5h-5Zm7 0h5v5H1Z');
      return sky(89,24,.86)+birds(21,16,.71)+ridge+lake(86)+
        shade('jade','M4 68l36-40 16 1 26 28 17-4 25 9 36-16 10 1 36-11 17 32Z')+
        shade('hill','M4 69l27-20 15 1 13-9 29 27Zm97-2 33-12 18 1 46-26 28 39Z')+
        line('hill',1.4,'M35 31 146 8M146 8l-77 47m77-47-45 50m45-50-18 47m18-47 15 38m-15-38 40 27')+
        line('ink',3,'M147 6l-10 36')+
        line('ink',4,'M41 40q46 39 146-5')+
        line('cream',1.5,'M41 37q46 39 146-5')+
        at(65,34,.98,gondola,-2)+at(108,24,.78,gondola)+
        fill('navy','M4 70l28-45 11-1 10 15 18 15 10 1 18 16Zm118-2 33-14 16-3 17-7 11 4 14 7 15 14Z')+
        shade('teal','M3 69l32-39-4 22 19-8 22 25Zm150 1 28-22 15-3-15 17Z')+
        at(201,19,.92,palms)+at(106,72,.8,boat+fill('cream','M4-2h13v-24Z')+fill('gold','M20-20v18h11Z'));
    }
    function skyline(){
      const tower=x=>`<g transform="translate(${x} 0)">
          <path d="M-8 68V37h2V26h2V18h2v-6L0 2l2 10v6h2v8h2v11h2v31Z" fill="var(--cal-ink)"/>
          <path d="M-6 65V39h2V28h2v-8H0v45Z" fill="var(--cal-hill)"/>
          <path d="M-3 22h6m-8 8H5m-10 4H5m-12 6H7m-14 5H7m-14 5H7m-14 5H7m-14 5H7" stroke="var(--cal-jade)"/>
        </g>`;
      return `<g fill="var(--deep)">
          <path d="M44 68V50h8v8h6V42h10v26zm84 0V42h10v12h8V33h9v12h10v23zm56 0V49h11V34h7v19h8v15z"/>
          <path d="M91 68v-9h7V48h9v6h7V39h8v29zm34 0V56h6V45h6v23zm82 0V47h9v21z" fill="var(--cal-ink)"/>
          <path d="M75 68l3-30-5-3v-6h5l2-17 2 17h5v6l-5 3 3 30z" fill="var(--cal-ink)"/>
          <path d="M73 31h14m-11 3h8" stroke="var(--cal-sun)" stroke-width="1.5"/>
          <path d="M164 44h20v3h-20zM165 52l9-7 9 7" fill="none" stroke="var(--cal-ink)" stroke-width="2"/>
          ${tower(159)}${tower(188)}
          <path d="M96 67q5-8 11-5 7-10 13-2 6-2 8 3 14-6 17 4zm50 1q5-10 12-7 5-6 11 0 6-8 11-1 5-5 9 1 6-3 9 1 6-5 11 0 4-3 15 6Z" fill="var(--cal-jade)"/>
          <path d="M185 75l14-6 6 1 10-8 16 13zM17 72l24-9 15 3 13-5 14 5h9l12 6Z" fill="var(--cal-ink)"/>
          <path d="M152 72h16m-9 4h8m-12 4h9m15-8h16m-15 5h10" stroke="var(--primary)" stroke-width="2"/>
        </g>`;
    }

    function kualaLumpur(){
      return sky(104,35)+ridge+
        shade('jade','M65 68l39-15 17 2 34-20 7 1 6-4 35 22 17 14Z')+
        shade('hill','M4 68l22-10 12-1 19-13 7 2 8 7 9-1 32 16zm110 0 36-17 13 1 13-5 44 21Z')+
        lake(104)+skyline()+birds(26,24);
    }

    const scenes=[
      ['Mount Kinabalu','Sabah • Sunrise over the peaks',kinabalu],
      ['George Town','Penang • Shophouses and a trishaw',georgeTown],
      ['Cameron Highlands','Pahang • Tea gardens',teaHills],
      ['Melaka River','Melaka • Red buildings along the river',melaka],
      ['Gunung Mulu','Sarawak • Rhinoceros hornbill in the rainforest',mulu],
      ['Pulau Redang','Terengganu • A sea turtle over the reef',redang],
      ['Kota Bharu','Kelantan • A wau bulan kite',kotaBharu],
      ['Putrajaya','Putra Mosque and the lakeside bridge',putrajaya],
      ['Seri Menanti','Negeri Sembilan • The old royal palace',seriMenanti],
      ['Kuala Selangor','Selangor • Fireflies among the mangroves',selangor],
      ['Ipoh','Perak • Limestone hills and a pagoda',ipoh],
      ['Langkawi','Kedah • Sky Bridge and cable cars',langkawi]
    ];
    const annual=['Kuala Lumpur','The city skyline at the lake',kualaLumpur];
    return (month,view)=>{
      const [name,description,draw]=view==='year'?annual:scenes[month];
      const pattern='cmn-dither-'+(++nextPattern);
      const title=name+' · '+description;
      const svg=`<svg aria-hidden="true" viewBox="0 0 232 96" fill="none" style="--cal-stipple:url(#${pattern})">
          <defs>
            <pattern id="${pattern}" patternUnits="userSpaceOnUse" width="12" height="96">
              <path class="cmn-cal-dots" shape-rendering="crispEdges" transform="scale(1.5)" d="${dots}"/>
            </pattern>
          </defs>
          ${draw()}
        </svg>`;
      // Keep the whole illustrated month a single target, named by its button.
      if(view==='preview')return `<span class="cmn-cal-place" aria-hidden="true" title="${title}">${svg}</span>`;
      return `<span class="cmn-cal-place" role="img" aria-label="${title}" title="${title}">
        ${svg}<span aria-hidden="true">${name}</span>
      </span>`;
    };
  })();

  function toolbar(s,day,{counts}){
    const {view}=s,d=local(day);
    const start=shift(day,-lifeDay(day)),end=shift(day,6-lifeDay(day));
    const first=local(valid(start)?start:'1000-01-01'),last=local(valid(end)?end:'9999-12-31');
    const range=weekRange.formatRange(first,last);
    const total=[...counts.values()].reduce((n,count)=>n+count,0);
    const crossing=view==='week'&&first.getMonth()!==last.getMonth();
    const title=view==='year'?day.slice(0,4):crossing?shortMonth.format(first)+' – '+shortMonth.format(last):monthName.format(d);
    const subtitle=view==='week'?range:[view==='month'?day.slice(0,4):'',total?itemCount(total):''].filter(Boolean).join(' · ');
    const nav=(id,arrow,label,enabled=true)=>'<button type="button" data-cmn-month="'+id+
      '" aria-label="'+label+'" title="'+label+'"'+(enabled?'':' disabled')+'>'+(arrow?icon(arrow):label)+'</button>';
    const picker=Object.entries(modes).map(([id,label])=>button('cmn-view',id,label,'',view===id)).join('');
    return '<div class="cmn-cal-header"><div class="cmn-cal-mast"><div aria-live="polite"><strong>'+title+'</strong>'+
      (subtitle?'<small>'+subtitle+'</small>':'')+'</div>'+calendarArt(d.getMonth(),view)+'</div>'+
      '<div class="cmn-cal-tools"><div class="cmn-cal-views" role="group" aria-label="Calendar view">'+picker+
      '</div><div class="cmn-cal-month">'+nav('prev','left','Previous '+view,valid(step(s,-1)))+
      nav('today','','Today')+nav('next','right','Next '+view,valid(step(s,1)))+'</div></div></div>';
  }

  // Aggregate once per render. Never build a 365 × records scan or render a
  // button per record on busy days.
  function collect(day,view){
    const counts=new Map(),totals=new Map(),previews=new Map(),rows=[],paused=new Set(p.paused);
    const prefix=day.slice(0,view==='year'?4:7);
    const start=shift(day,-lifeDay(day)),end=shift(day,6-lifeDay(day));
    const validStart=valid(start),validEnd=valid(end);
    const visit=(r,due)=>{
      if(view==='week'?(validStart&&due<start)||(validEnd&&due>end):!due.startsWith(prefix))return;
      counts.set(due,(counts.get(due)||0)+1);
      if(view==='year'){
        const month=due.slice(0,7);
        totals.set(month,(totals.get(month)||0)+1);
      }else{
        if(due===day)rows.push(r);
        if(!previews.has(due))previews.set(due,[]);
        const items=previews.get(due);
        if(items.length<3)items.push(r);
      }
    };
    for(const r of p.rows){
      const due=dueDate(r);
      if(due&&!paused.has(p.sources[r.mod]))visit(r,due);
    }
    // Active follow-ups are read from their widgets, never copied into the work items.
    for(const r of widgetTools.get('followups').feed())visit(r,r.date);
    // Saved time blocks are read-only here; they are never copied into work items.
    for(const r of blockFeed())visit(r,r.date);
    return {counts,totals,rows,paused,previews};
  }
  const blockFeed=()=>widgetTools.get('blocks')?.feed?.()||[];
  const weekdays=length=>days.map(name=>'<span aria-hidden="true">'+name.slice(0,length)+'</span>').join('');
  function yearGrid(day,now,{counts,totals}){
    const months=Array.from({length:12},(_,i)=>{
      const month=day.slice(0,5)+pad(i+1),first=month+'-01',d=local(first);
      const name=monthName.format(d),total=totals.get(month)||0;
      const blanks='<span></span>'.repeat(lifeDay(first));
      const dates=Array.from({length:monthLength(d)},(_,index)=>{
        const iso=month+'-'+pad(index+1);
        const cls=[counts.get(iso)>1?'busy multiple':counts.has(iso)?'busy':'',iso===now?'today':'',iso===day?'chosen':''].filter(Boolean).join(' ');
        return '<span'+(cls?' class="'+cls+'"':'')+'>'+(index+1)+'</span>';
      }).join('');
      return '<button type="button" data-cmn-jump="'+month+'" title="'+period.format(d)+' · '+itemCount(total)+'" aria-label="Open '+period.format(d)+
        ', '+itemCount(total)+'"'+(day.startsWith(month)?' aria-current="true"':'')+'>'+
        calendarArt(i,'preview')+'<b>'+name+(total?'<small>'+itemCount(total)+'</small>':'')+'</b>'+
        '<span class="cmn-mini" aria-hidden="true">'+weekdays(1)+blanks+dates+'</span></button>';
    });
    return '<div class="cmn-cal-year" role="group" aria-label="Choose a month">'+months.join('')+'</div>';
  }
  function grid(day,view,now,{counts,previews}){
    const week=view==='week',month=day.slice(0,7);
    const leading=week?0:lifeDay(month+'-01');
    const weekStart=Number(day.slice(-2))-lifeDay(day);
    const dates=Array.from({length:week?7:monthLength(local(day))},(_,i)=>{
      const iso=week?shift(day,i-lifeDay(day)):month+'-'+pad(i+1);
      if(!valid(iso))return '<span></span>';
      const count=counts.get(iso)||0,chosen=day===iso,items=previews.get(iso)||[];
      const label=fullDay.format(local(iso))+(count?', '+itemCount(count):'');
      const tooltip=[label,...items.map(r=>esc(r.title))].join('&#10;');
      const currentWeek=!week&&i+1>=weekStart&&i+1<weekStart+7;
      const marks=items.map(r=>'<i data-stage-index="'+r.stage+'"></i>').join('');
      const preview=week||!count?'':'<span class="cmn-cal-preview" aria-hidden="true" data-stage-index="'+items[0].stage+'">'+
        '<span>'+esc(items[0].title)+'</span>'+(count>1?'<small>+'+(count-1)+'</small>':'')+'</span>';
      return '<button type="button" data-cmn-date="'+iso+'" aria-label="'+label+'" title="'+tooltip+
        '" aria-pressed="'+chosen+'" tabindex="'+(chosen?'0':'-1')+'"'+(iso===now?' aria-current="date"':'')+
        (currentWeek?' class="cmn-same-week"':'')+'><span class="cmn-cal-number">'+
        (week?'<small>'+days[i].slice(0,3)+'</small>':'')+Number(iso.slice(-2))+
        '<i aria-hidden="true">'+marks+'</i></span>'+preview+'</button>';
    });
    const trailing=week?0:(7-(leading+dates.length)%7)%7;
    return '<div class="cmn-cal-days" role="group" aria-label="'+modes[view]+' calendar. Use arrow keys to change dates.">'+
      (week?'':weekdays(3)+'<span></span>'.repeat(leading))+dates.join('')+'<span></span>'.repeat(trailing)+'</div>';
  }
  function rowMarkup(r){
    if(r.fu){
      return widgetTools.get('followups').link(r,'<i class="cmn-stage" data-stage-index="0" aria-hidden="true"></i><span>'+esc(r.what)+
        '<small>Follow-up · '+esc(r.person)+' · '+esc(r.when)+'</small></span>'+icon('right'),'cmn-cal-row');
    }
    if(r.tb){
      return widgetTools.get('blocks').link(r,'<i class="cmn-stage" data-stage-index="'+r.stage+'" aria-hidden="true">'+(r.done?icon('tick'):'')+'</i><span>'+esc(r.name)+
        '<small>Time block · <time>'+r.start+'–'+r.end+'</time>'+(r.done?' · Done':'')+'</small></span>'+icon('right'),'cmn-cal-row');
    }
    const mark='<i class="cmn-stage" data-stage-index="'+r.stage+'" aria-hidden="true">'+(r.stage===2?icon('tick'):'')+'</i>';
    return button('item',r.id,mark+'<span>'+esc(r.title)+'<small>'+esc(p.modules[r.mod][0])+
      ' · '+esc(states[r.stage])+'</small></span>'+icon('right'),'cmn-cal-row');
  }
  function agenda(day,now,view,{rows,counts,paused,previews}){
    const src=[pageKey(),'inbox',...p.sources].find(k=>p.sources.includes(k)&&!paused.has(k));
    const add=!p.live?'':src?button('life-slot',src+':'+day,icon('plus')+'Add item','cmn-cal-add'):
      button('modules','',icon('plus')+'Add module','cmn-cal-add');
    const done=rows.filter(r=>r.stage===2).length;
    const caption=!rows.length?'Nothing scheduled':done?done+' of '+rows.length+' complete':itemCount(rows.length);
    const label=day===now?'Today':weekday.format(local(day));
    const leaf='<time class="cmn-cal-leaf" datetime="'+day+'"><span>'+shortMonth.format(local(day))+'</span>'+Number(day.slice(-2))+'</time>';
    const summary='<div class="cmn-cal-head">'+leaf+'<b aria-live="polite">'+label+
      '<small>'+caption+'</small></b>'+add+'</div>';
    const others=view==='week'?[...previews.keys()].filter(iso=>iso!==day).sort():[];
    const rest=others.length?'<div class="cmn-cal-rest"><b>Also this week</b>'+others.map(iso=>
      button('cmn-open',iso,'<time datetime="'+iso+'">'+shortDay.format(local(iso))+'</time><span>'+
        esc(previews.get(iso)[0].title)+'</span>'+(counts.get(iso)>1?'<small>+'+(counts.get(iso)-1)+'</small>':'')+icon('right'))).join('')+'</div>':'';
    return '<div class="cmn-cal-agenda">'+summary+rows.slice(0,8).map(rowMarkup).join('')+
      (rows.length>8?button('cmn-more',8,'Show more','cmn-cal-more'):'')+'</div>'+rest;
  }
  function content(key){
    const s=state(key),now=today(),day=s.day||now;
    const data=collect(day,s.view);
    return toolbar(s,day,data)+(s.view==='year'?yearGrid(day,now,data):
      '<div class="cmn-cal-detail" data-period="'+s.view+'">'+grid(day,s.view,now,data)+agenda(day,now,s.view,data)+'</div>');
  }
  function body(key){
    return '<div class="cmn-cal" data-cmn-calendar="'+esc(key)+'">'+content(key)+'</div>';
  }
  function choose(el,day,view,selector='',keepDay=false){
    if(!valid(day)||!Object.hasOwn(modes,view))return;
    const key=el.dataset.cmnCalendar,s=state(key);
    // Remember the intended day even when a shorter month clamps it, e.g.
    // 31 January → 28 February → 31 March.
    s.preferred=keepDay?(s.preferred||local(s.day||today()).getDate()):local(day).getDate();
    s.day=day;
    if(s.view!==view){
      s.view=view;
      const settings=currentSettings()[key]??={};
      settings.content={view};
      save();
    }
    el.innerHTML=content(key);
    const target=(selector&&el.querySelector(selector))||el.querySelector('[data-cmn-date][aria-pressed=true],[data-cmn-jump][aria-current]');
    target.focus({preventScroll:true});
    const box=target.getBoundingClientRect();
    if(box.top<0||box.bottom>innerHeight)target.scrollIntoView({block:'nearest'});
  }
  work.addEventListener('click',event=>{
    const el=event.target.closest('[data-cmn-calendar]'),btn=event.target.closest('button');
    if(!el||!btn||draft)return;
    const {cmnDate,cmnMonth,cmnMore,cmnView,cmnJump,cmnOpen}=btn.dataset;
    const s=state(el.dataset.cmnCalendar),day=s.day||today();
    if(cmnDate||cmnOpen)return choose(el,cmnDate||cmnOpen,s.view);
    if(cmnView)return choose(el,day,cmnView,'[data-cmn-view="'+cmnView+'"]',true);
    if(cmnMonth)return choose(el,cmnMonth==='today'?today():step(s,cmnMonth==='next'?1:-1),
      s.view,'[data-cmn-month="'+cmnMonth+'"]:enabled',cmnMonth!=='today'&&s.view!=='week');
    if(cmnJump){
      const offset=Number(cmnJump.slice(-2))-Number(day.slice(5,7));
      choose(el,moveMonth(day,offset,s.preferred||local(day).getDate()),'month');
      if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});
      return;
    }
    if(cmnMore){
      const offset=Number(cmnMore),rows=p.rows.filter(r=>dueDate(r)===day&&!p.paused.includes(p.sources[r.mod]))
        .concat(widgetTools.get('followups').feed().filter(r=>r.date===day),blockFeed().filter(r=>r.date===day));
      const chunk=rows.slice(offset,offset+24);
      btn.insertAdjacentHTML('beforebegin',chunk.map(rowMarkup).join(''));
      el.querySelectorAll('.cmn-cal-row')[offset]?.focus();
      if(rows.length<=offset+chunk.length)btn.remove();
      else btn.dataset.cmnMore=offset+chunk.length;
    }
  });
  work.addEventListener('keydown',event=>{
    if(draft||event.ctrlKey||event.altKey||event.metaKey)return;
    const el=event.target.closest('[data-cmn-calendar]');
    const {cmnDate:day,cmnJump:month}=event.target.dataset;
    if(!el||(!day&&!month))return;
    const s=state(el.dataset.cmnCalendar),key=event.key;
    if(key==='PageUp'||key==='PageDown'){
      event.preventDefault();
      const next=step(s,key==='PageUp'?-1:1);
      return choose(el,next,s.view,month?'[data-cmn-jump="'+next.slice(0,4)+month.slice(4)+'"]':'',s.view!=='week');
    }
    if(month){
      const grid=event.target.parentElement,cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const i=Number(month.slice(-2))-1;
      const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols,Home:-i,End:11-i};
      if(!Object.hasOwn(moves,key))return;
      event.preventDefault();
      grid.children[i+moves[key]]?.focus();
      return;
    }
    const moves={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-lifeDay(day),End:6-lifeDay(day)};
    if(!Object.hasOwn(moves,key))return;
    event.preventDefault();
    choose(el,shift(day,moves[key]),s.view);
  });
  // Refresh just the calendars. Leave other open widgets and keyboard focus alone.
  function refresh(){
    if(draft)return;
    for(const el of work.querySelectorAll('[data-cmn-calendar]'))el.innerHTML=content(el.dataset.cmnCalendar);
  }
  return {body,refresh};
})();
