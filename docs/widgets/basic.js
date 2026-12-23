// Static, self-contained examples. A key chooses a drawing. The gallery can
// open without a workspace, so no live settings, times or records enter here.
const basicWidgets=(()=>{
  const ink='currentColor',accent='var(--wb-accent,var(--object-accent,#f04423))',paper='var(--wb-paper)';
  const strong='var(--wb-strong,var(--object-accent,#f04423))';
  const soft='var(--wb-soft)',rule='var(--wb-rule)',mid='var(--wb-mid)',muted='var(--wb-muted)';
  const tint='var(--wb-tint,var(--object-accent,#f04423))',colour='var(--wb-ink)';
  const each=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const round=n=>Math.round(n*100)/100;
  const box=(x,y,w,h,r=0,fill=soft,edge='none')=>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${edge}" stroke-width=".8"/>`;
  const dot=(x,y,r,fill=accent,edge='none',sw=1)=>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="${sw}"/>`;
  const path=(d,fill=ink)=>`<path d="${d}" fill="${fill}"/>`;
  const line=(d,stroke=ink,width=1.6)=>
    `<path class="wb-tick" d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
  const text=(x,y,s,size=11,fill=ink,face='',anchor='start')=>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" class="wb-${face||'text'}">${String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')}</text>`;
  const center=(x,y,s,size,fill,face)=>text(x,y,s,size,fill,face,'middle');
  const end=(x,y,s,size,fill,face)=>text(x,y,s,size,fill,face,'end');
  const tag=(x,y,s,c=muted)=>text(x,y,s,9,c,'label');
  const title=(x,y,s,size=16)=>text(x,y,s,size,ink,'display');
  const hr=(y,x=33,to=223)=>line(`M${x} ${y}H${to}`,rule,.8);
  const tick=(x,y,c=ink)=>line(`M${x-3.8} ${y}l2.6 2.6 5-5.3`,c,1.65);
  const bar=(x,y,w,p,h=5)=>box(x,y,w,h,h/2,rule)+box(x,y,round(w*p),h,h/2,accent);
  const pill=(x,y,w,s)=>box(x,y,w,18,9,tint)+center(x+w/2,y+12.4,s,9.5,colour,'bold');
  const group=(x,y,html)=>`<g transform="translate(${x} ${y})">${html}</g>`;
  const header=(s,n='')=>title(33,55,s)+end(223,54,n,10,muted,'mono');
  const rotate=(x,y,degrees,art)=>`<g transform="rotate(${degrees} ${x} ${y})">${art}</g>`;
  const point=(x,y,r,a)=>round(x+r*Math.sin(a*Math.PI/180))+' '+round(y-r*Math.cos(a*Math.PI/180));
  const days='MTWTFSS';
  const frame=box(17,26,222,148,9,paper,rule);
  const checks=(items,done=1,offset=76)=>items.map((s,i)=>{
    const y=offset+i*29,ok=i<done;
    return box(34,y-9,13,13,3,ok?tint:'none',ok?colour:mid)+(ok?tick(40.5,y-2.5,colour):'')+
      text(56,y+1,s,11.6,ok?muted:ink,ok?'':'bold')+(i<items.length-1?hr(y+12):'');
  }).join('');

  function focus(){
    const ticks=each(60,i=>rotate(128,100,i*6,line('M128 22v'+(i%5?3.5:7),i%5?mid:ink,i%5 ? .9 : 1.5)));
    return dot(128,100,87,paper,rule,.75)+ticks+dot(128,100,62,'none',rule,4.5)+
      line('M128 38A62 62 0 1 1 74.31 131',accent,4.5)+dot(74.31,131,3.2)+
      center(128,77,'FOCUS',9,muted,'label')+center(128,111,'25:00',35,ink,'display')+
      path('M123 124l11 7-11 7Z',colour);
  }
  function worldclock(){
    const ticks=each(12,i=>rotate(76,101,i*30,line('M76 60v'+(i%3?3:6),i%3?mid:ink,1.6)));
    return dot(76,101,43,soft)+ticks+line('M57 94L76 101 49 117',ink,2.8)+
      line('M72 111 89 68',accent,1.4)+dot(76,101,3.2,accent)+
      tag(130,72,'KUALA LUMPUR')+title(128,110,'21:40',33)+
      text(130,133,'Tue 22 Dec',10,muted)+end(224,133,'+08',10,colour,'mono');
  }
  function palette(){
    const colours=['#243244','#70978d','#f4ce6c',accent,'#a78fbc'];
    return header('Studio hues')+line('M208 48h3l7 7h5m-3-3 3 3-3 3M208 55h3l2-2m3-3 2-2h5m-3-3 3 3-3 3',colour,1.55)+
      colours.map((c,i)=>box(33+i*38.5,70,36,63,4,c)).join('')+
      dot(38,151,4,colours[0])+text(49,154,'#243244',10,ink,'mono')+
      box(209,145,9,10,1,'none',muted)+line('M212 142h9v10',muted,1);
  }
  function habit(){
    const flower=(x,y)=>each(5,i=>rotate(x,y,72*i,dot(x,y-5.4,4.25,accent)))+dot(x,y,3.2,paper);
    return header('Read 20 minutes','5 / 7')+each(7,i=>{
      const x=46+i*27;
      return center(x,87,days[i],10,muted,'mono')+
        (i===2||i===6?dot(x,111,8,soft,rule):flower(x,111));
    })+bar(34,146,188,5/7);
  }
  function wheel(){
    const tones=[strong,'#dbb35e','#80aca2','#6993bc','#9188b7','#d08a8d'];
    return tones.map((c,i)=>{
      const a=i*60;
      return path('M128 102L'+point(128,102,78,a-30)+'A78 78 0 0 1 '+point(128,102,78,a+30)+'Z',c)+
        line('M128 102L'+point(128,102,78,a-30),paper,2);
    }).join('')+each(6,i=>{
      const [x,y]=point(128,102,54,i*60).split(' ').map(Number);
      return center(x,y+4,i+1,14,i===0?'#fff':'#202124','bold');
    })+dot(128,102,27,paper)+center(128,106,'SPIN',11,ink,'label')+path('M119 15H137L128 33Z');
  }
  function month(){
    return title(35,50,'December')+end(222,49,'2026',11,muted,'mono')+
      each(7,i=>center(47+i*27,70,days[i],9,muted,'label'))+hr(76)+
      each(31,i=>{
        const x=47+(i+1)%7*27,y=87+Math.floor((i+1)/7)*17;
        return (i===21?dot(x,y,8.5,strong):'')+center(x,y+3.5,i+1,10.5,i===21?'#fff':ink,'bold');
      });
  }
  function mood(){
    return header('How was today?')+each(5,i=>{
      const x=50+i*39,y=101;
      const eyes=i===4?line('M-9-2q3-6 6 0M3-2q3-6 6 0',ink,1.9):dot(-5,-3,1.6,ink)+dot(5,-3,1.6,ink);
      const mouths=['M-6 8q6-7 12 0','M-5 6q5-3 10 0','M-5 5H5','M-6 3q6 8 12 0','M-7 2q7 13 14 0Z'];
      return group(x,y,dot(0,0,16,i===3?tint:soft,i===3?accent:rule,1.3)+eyes+line(mouths[i],ink,1.8));
    })+center(128,146,'Bright',14,colour,'bold');
  }
  function matrix(){
    return ['Do','Schedule','Delegate','Drop'].map((s,i)=>{
      const x=30+100*(i%2),y=38+64*Math.floor(i/2);
      return box(x,y,96,60,5,i===0?tint:soft)+text(x+10,y+19,s,11,i===0?colour:ink,'bold')+
        text(x+10,y+48,[2,4,1,0][i],23,ink,'display')+
        (i===0?path('M108 65l-10 13h6l-2 10 11-14h-7Z',accent):'');
    }).join('');
  }

  // Compact UI patterns shared by related tools.
  function chart(label,value,values,caption,bars=false){
    const y=n=>round(145-n*55);
    const step=190/(values.length-1);
    const curve='M'+values.map((n,i)=>round(33+i*step)+' '+y(n)).join('L');
    return tag(34,51,label)+title(32,82,value,29)+end(223,78,caption,10,colour,'bold')+
      hr(145)+hr(119)+hr(93)+(bars?
        values.map((n,i)=>box(33+27.6*i,y(n),21,round(145-y(n)),2,i===values.length-1?accent:mid)).join('')+
          each(7,i=>center(43.5+i*27.6,159,days[i],9,muted,'mono')):
        path(curve+'V145H33Z',tint)+line(curve,accent,2.35)+dot(223,y(values.at(-1)),3.5,accent,paper,1.5));
  }
  function ledger(label,rows,footer){
    return header(label)+hr(66)+rows.map(([name,value],i)=>
      text(34,85+i*22,name,11)+end(222,85+i*22,value,11,ink,'mono')).join('')+
      (footer?box(31,134,194,27,4,tint)+text(40,152,footer[0],11,colour,'bold')+
        end(216,152,footer[1],13,colour,'bold'):'');
  }
  function rows(label,items){
    return header(label)+items.map(([left,right],i)=>hr(67+i*32)+
      text(34,87+i*32,left,11.5,ink,'bold')+
      (i===0?pill(165,74,58,right):end(221,87+i*32,right,10,muted))).join('');
  }
  function progress(label,count,target,unit,caption){
    return tag(34,55,label)+title(32,103,count+' / '+target,34)+end(222,102,unit,11,muted)+
      bar(34,119,188,count/target,7)+text(34,150,caption,11.5,ink,'bold');
  }
  function plan(label,topic,time,active=2){
    return header(label)+each(7,i=>{
      const x=47+i*27;
      return center(x,82,days[i],9,muted,'mono')+(i===active?dot(x,100,11,strong):'')+
        center(x,104,i+21,11,i===active?'#fff':ink,'bold');
    })+hr(119)+dot(39,143,3.5)+text(50,147,topic,11.5,ink,'bold')+end(221,147,time,10,muted,'mono');
  }
  function prompt(kind,question,action,position){
    return tag(34,55,kind)+end(223,55,position,10,muted,'mono')+
      center(128,106,question,19,ink,'display')+hr(129)+center(128,152,action,11.5,colour,'bold')+
      line('M200 147h12m-4-4 4 4-4 4',accent,1.5);
  }
  function schedule(label,entries){
    return header(label)+line('M40 80v66',rule,1.3)+entries.map(([time,activity],i)=>{
      const y=82+i*31;
      return dot(40,y,4,i===1?accent:paper,i===1?accent:mid)+text(54,y+4,time,10,muted,'mono')+
        text(105,y+4,activity,11.5,i===1?colour:ink,'bold');
    }).join('');
  }
  function ruled(titleText,subject,line1,line2){
    return tag(34,52,titleText)+title(34,81,subject,19)+hr(91)+
      text(34,111,line1,12)+text(34,132,line2,12)+line('M34 141v13',accent,1.65);
  }
  const samples={
    daily:()=>header('Daily notes','TODAY')+hr(66)+text(34,90,'Wed 23 December',15,ink,'bold')+
      text(34,111,'Review the new print proofs',11,muted)+box(33,129,190,28,6,tint)+
      text(43,147,'Open daily note',11,colour,'bold')+end(210,147,'→',13,colour),
    recent:()=>header('Recent notes')+
      [['Project kickoff','11:20'],['Paper samples','09:40'],['New ideas','Tue']].map(([label,time],i)=>{
        const y=83+i*32;
        return hr(y-17)+group(43,y-1,line('M-6-8h8l4 4v12H-6zM-3 0h6M-3 4h4',i?muted:colour,1.15))+
          text(60,y+3,label,11.5,ink,'bold')+end(222,y+3,time,10,muted,'mono');
      }).join(''),
    capture:()=>header('Quick capture')+hr(65)+text(33,88,'Ask Aina for the new proofs',12,ink,'bold')+
      text(33,106,'Check the cover colour first.',11,muted)+line('M182 95v14',accent,1.6)+
      box(151,132,72,26,6,colour)+text(163,149,'Save note',10,paper,'bold'),
    search:()=>header('Universal search')+box(33,66,189,30,6,soft)+
      group(49,80,line('M4 4 9 9M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0',muted,1.4))+text(68,85,'Packaging',11,ink,'bold')+
      text(34,119,'Packaging review',11,ink,'bold')+end(220,119,'Meeting',10,muted)+hr(130)+
      text(34,148,'Packaging proofs',11,ink,'bold')+end(220,148,'Task',10,muted),
    meetings:()=>header('Project kickoff','22 Dec')+hr(66)+tag(34,83,'DECISION',colour)+
      text(34,99,'Launch the pilot in January.',11.5,ink,'bold')+tag(34,122,'ACTION ITEMS',colour)+
      ['Confirm the scope','Share the timeline'].map((task,i)=>{
        const y=137+i*18;
        return box(34,y-8,11,11,2.5,i?paper:tint,i?mid:colour)+(i?'':tick(39.5,y-2.5,colour))+
          text(52,y+1,task,11,i?ink:muted);
      }).join(''),
    blocks:()=>header('Today','TUE 22')+
      [['09:00','Team check-in','30m'],['09:30','Deep work','90m'],['11:00','Client call','45m']].map(([time,label,duration],i)=>{
        const y=68+i*32,active=i===1;
        return text(33,y+17,time,10,muted,'mono')+box(77,y,146,27,5,active?tint:soft)+
          text(86,y+17,label,11,active?colour:ink,'bold')+end(214,y+17,duration,10,active?colour:muted,'mono');
      }).join(''),
    expenses:()=>header('Expense claims','MYR')+hr(66)+
      [['Travel','48.00'],['Printing','125.00'],['Reimbursed','320.00']].map(([label,value],i)=>{
        const y=84+i*31;
        return dot(38,y-4,3.6,[accent,mid,paper][i],i===2?muted:'none')+
          text(51,y,label,11.5,i===0?colour:ink,'bold')+end(222,y,'RM '+value,11,ink,'mono')+
          bar(34,y+7,188,[48,125,320][i]/493,3);
      }).join(''),
    quote:()=>header('Quote','#012')+hr(65)+
      [['Design','3 × 180','540'],['Print','20 × 8','160']].map(([item,rate,total],i)=>
        text(34,86+i*25,item,11.5,ink,'bold')+end(148,86+i*25,rate,10.5,muted,'mono')+
        end(222,86+i*25,'RM '+total,11,ink,'mono')).join('')+
      box(31,128,194,32,5,tint)+text(40,148,'Total',12,colour,'bold')+end(216,149,'RM 700',16,colour,'bold'),
    links:()=>header('Quick links','03')+
      ['Project brief','Design files','Team board'].map((name,i)=>{
        const y=80+i*33;
        const marks=['M-5-6h7l3 3v9H-5ZM1-6v4h4M-2 1h4m-4 2h3','M-7-4h5l2 2h7v7H-7ZM-7 0H7','M-6-5h12v10H-6ZM-2-5V5M2-5V5'];
        return hr(y-16)+box(33,y-11,22,22,5,i===0?tint:soft)+
          group(44,y,line(marks[i],i===0?colour:muted,1.15))+text(65,y+4,name,12,ink,'bold')+
          group(217,y,line('M-5 5 5-5M-4-5H5v9',colour,1.45));
      }).join(''),
    replies:()=>header('Saved replies')+hr(66)+text(34,86,'Order update',12,ink,'bold')+
      text(34,105,'Your order is ready for pickup.',11,muted)+text(34,120,'We’re open until 6 pm.',11,muted)+
      box(34,134,72,25,5,tint)+box(46,143,8,10,1.5,'none',colour)+line('M49 140h8v10',colour,1.1)+
      text(65,150,'Copy',11,colour,'bold')+end(222,150,'1 / 4',10,muted,'mono'),
    focus,worldclock,palette,habit,wheel,calendar:month,mood,matrix,
    notepad:()=>ruled('22 DECEMBER','Studio notes','Test a warmer palette.','Send the first draft by 3.'),
    sticky:()=>box(17,26,222,148,9,tint)+tag(35,56,'REMINDER',colour)+dot(218,52,4)+
      title(34,100,'Coffee with Mei',21)+title(34,127,'at 3 pm',21),
    countdown:()=>tag(34,53,'LAUNCH DAY')+end(222,53,'03 JAN',10,colour,'mono')+
      title(31,121,'12',66)+title(108,119,'days left',20)+each(24,i=>box(34+7.9*i,140,5.4,12,1,i<12?accent:rule)),
    flashcards:()=>prompt('GEOGRAPHY','Capital of Japan?','Show answer','3 / 12'),
    bookshelf:()=>header('Currently reading')+hr(68)+
      [['Dune',.73],['Little Women',.46],['The Odyssey',.18]].map(([name,p],i)=>
        text(34,90+i*29,name,11.5,ink,'bold')+bar(132,84+i*29,57,p)+end(222,90+i*29,Math.round(p*100)+'%',10,muted,'mono')).join(''),
    goal:()=>progress('READING GOAL',7,10,'books','3 books to go'),
    water:()=>chart('WATER TODAY','6 / 8',[.88,.75,.5,.75,1,.5,.75],'glasses',true),
    typeproof:()=>tag(34,53,'SPACE GROTESK')+end(222,53,'64 PX',10,muted,'mono')+
      hr(72)+hr(126)+title(30,126,'Aa',72)+text(151,123,'Semibold',13)+
      bar(34,149,186,.63,3)+dot(151,150,5),
    split:()=>ledger('Split the bill',[['Total','RM 84.00'],['People','4']],['Each pays','RM 21.00']),
    converter:()=>header('Length')+hr(67)+title(33,104,'1',28)+end(222,103,'Inches',12,muted)+
      line('M117 107v20l-5-5M127 126v-20l5 5',accent,1.8)+
      title(33,149,'2.54',28)+end(222,147,'Centimetres',12,muted),
    checklist:()=>header('Before launch','2 / 3')+bar(34,66,188,2/3,3)+checks(['Review copy','Test links','Publish site'],2,91),
    htmlbox:()=>tag(34,52,'HTML')+box(33,64,190,34,4,soft)+text(43,85,'<h1>Hello!</h1>',12,colour,'mono')+
      title(34,145,'Hello!',30)+line('M205 130h14v14m0-14-15 15',accent,1.6),
    database:()=>header('Inventory')+box(31,66,194,20,2,tint)+tag(38,80,'ITEM',colour)+
      tag(137,80,'QTY',colour)+tag(185,80,'PRICE',colour)+
      [['Beans','8','RM 24'],['Milk','12','RM 8'],['Cups','48','RM 2']].map(([a,b,c],i)=>
        text(38,104+i*24,a)+end(155,104+i*24,b,11,ink,'mono')+end(215,104+i*24,c,11,ink,'mono')+(i<2?hr(112+i*24):'')).join('')+
      line('M76 74l3 3 3-3',colour,1.4),
    insights:()=>chart('WEEKLY ORDERS','128',[.32,.64,.5,.77,.45,.68,1],'+ 24%',true),
    pos:()=>ledger('Basket',[['2 × Kopi','RM 12.00'],['1 × Kaya toast','RM 5.00']],['Total','RM 17.00']),
    sales:()=>chart('SALES TODAY','RM 840',[.08,.2,.2,.31,.6,.64,.77,.79,.96],'42 receipts'),
    stock:()=>rows('Low stock',[['Oat milk','2 left'],['Kopi beans','3 left'],['Paper cups','8 left']]),
    receipts:()=>rows('Recent receipts',[['#1042 · 14:10','RM 17'],['#1041 · 13:54','RM 12'],['#1040 · 13:30','RM 28']]),
    social:()=>plan('December','Post launch reel','14:00',4),
    campaign:()=>progress('WINTER CAMPAIGN',8,12,'posts','Next up · Publish teaser'),
    leads:()=>rows('Sales pipeline',[['Studio Luna','New'],['Kopi Club','Proposal'],['Taman Press','Follow up']]),
    brand:()=>header('Studio identity')+title(32,115,'Aa',52)+
      [ink,mid,accent].map((c,i)=>dot(123+i*41,98,17,c)).join('')+hr(132)+tag(34,152,'PRIMARY TYPE + COLOUR'),
    funnel:()=>header('Campaign reach')+[['Views','1,240',1],['Clicks','460',.65],['Orders','98',.33]].map(([n,v,p],i)=>
      text(34,86+i*31,n,11,ink,'bold')+box(87,77+i*31,p*83,10,2,i===2?accent:mid)+end(223,86+i*31,v,11,ink,'mono')).join(''),
    research:()=>ruled('INTERVIEW 04','Return visits','Why do people come back?','Ask about weekend hours.'),
    orders:()=>schedule('Dispatch today',[['09:00','Café orders'],['12:30','Bakery pickup'],['16:00','City courier']]),
    batches:()=>progress('MORNING BATCH',40,60,'boxes','20 left to pack'),
    supplies:()=>rows('Reorder list',[['Cartons','20 short'],['Labels','14 short'],['Ribbon','2 rolls']]),
    dues:()=>ledger('Balances due',[['Taman Press','RM 400'],['Kopi Club','RM 120']],['Outstanding','RM 520']),
    proofs:()=>rows('Client proofs',[['Poster v3','Review'],['Lookbook v2','Sent'],['Menu v4','Approved']]),
    scope:()=>ruled('CHANGE REQUEST','New landing page','Include a sign-up form.','Estimate · 4 extra hours'),
    balance:()=>ledger('Invoice 0042',[['Project fee','RM 600'],['Deposit','− RM 200']],['Still due','RM 400']),
    hours:()=>progress('RETAINER',12,20,'hours used','8 hours remaining'),
    study:()=>plan('Study week','Review statistics','10:30'),
    reading:()=>rows('Course reading',[['01  City design','Page 12'],['02  Urban form','Reading'],['03  The commons','Unread']]),
    due:()=>progress('URBAN STUDIES',4,5,'sources','Add one more reference'),
    revision:()=>prompt('RATIOS','3 : 5  =  9 : ?','Check answer','2 / 8'),
    classroom:()=>schedule('Lesson timeline',[['09:00','Introduce ratios'],['09:10','Guided practice'],['09:25','Class review']]),
    handouts:()=>tag(34,52,'WORKSHEET 02')+title(34,80,'Equivalent ratios',18)+
      text(34,106,'Complete the pattern.',11.5)+text(34,139,'2, 4, 8,',16,ink,'bold')+line('M96 141h35M147 141h35',accent),
    assessment:()=>progress('MARKING',18,24,'learners','6 assessments to review'),
    catchup:()=>rows('Catch-up packs',[['Unit 1 · Fractions','Ready'],['Unit 2 · Ratios','Draft'],['Unit 3 · Scale','Draft']]),
    timetable:()=>plan('Tutoring week','Maths lesson','16:00',1),
    lesson:()=>schedule('Next lesson',[['01','Warm-up quiz'],['02','Scale a recipe'],['03','Check answers']]),
    availability:()=>rows('Open slots',[['Tuesday','15:00'],['Thursday','16:30'],['Saturday','10:00']]),
    fees:()=>ledger('Session fees',[['2 × Maths','RM 160'],['1 × Physics','RM 90']],['This week','RM 250']),
    review:()=>header('recipe.js','2 lines')+hr(67)+text(34,91,'function scale(n) {',11.5,ink,'mono')+
      text(34,109,'−  return n / 6',11.5,muted,'mono')+box(31,114,194,19,2,tint)+
      text(34,128,'+  return 90 * n / 6',11.5,colour,'mono')+text(34,147,'}',11.5,ink,'mono')+dot(217,123,3),
    tests:()=>header('Release checks','2 / 3')+bar(34,66,188,2/3,3)+checks(['Valid quantity','Save recipe','Handle zero cups'],2,91),
    requests:()=>rows('Feature queue',[['Export as PDF','Feature'],['Wrong total','Bug'],['Save a preset','Feature']]),
    usage:()=>chart('MODEL SPEND','RM 16',[.1,.35,.4,.55,.55,.65,.76,.9],'RM 4 left'),
    next:()=>rows('Up next',[['Approve invoice','Today'],['Review brief','Today'],['Book studio','Tomorrow']]),
    followups:()=>header('Follow-ups','3 open')+[['Aina','Revised quote','Today'],['Jun','Proof approval','Thu'],['Studio Loka','Contract','Fri']].map(([who,what,when],i)=>{
      const y=82+31*i;
      return hr(y-16)+dot(43,y,10,i===0?tint:soft)+center(43,y+3,who[0],10,colour,'bold')+
        text(60,y-1,who,11,ink,'bold')+text(60,y+10,what,9.5,muted)+(i===0?pill(176,y-9,47,when):end(222,y+3,when,10,muted));
    }).join(''),
    timelog:()=>tag(33,48,'THIS WEEK')+title(32,76,'18h 30m',25)+pill(168,52,55,'+ Log')+
      each(7,i=>box(33+i*28,116-[19,30,23,32,6,0,0][i],20,[19,30,23,32,6,1,1][i],2,i===4?accent:mid)+
        center(43+i*28,127,days[i],9,i===4?colour:muted,'mono'))+
      hr(137)+text(34,156,'Studio Loka',11,ink,'bold')+end(222,156,'6h 15m',11,colour,'mono'),
    week:()=>plan('December','Studio review','14:00',3)
  };

  // Give each list a short, representative workday. Do not read module rows.
  const lists={
    tasks:['My tasks','Sketch ideas','Review the draft','Share with team'],
    inbox:['Inbox','Reply to Mei','Plan tomorrow','Pick up supplies'],
    checkout:['Open the till','Check prices','Load receipt paper','Test card reader'],
    inventory:['Restock','Count coffee beans','Order oat milk','Update shelf tags'],
    reconciliation:['Close the till','Count cash','Check card totals','Save daily report'],
    returns:['Handle returns','Check receipt','Inspect item','Issue refund'],
    expiry:['Use-by dates','Check fridge','Move older stock','Log waste'],
    loyalty:['Rewards','Count stamps','Choose a reward','Print new cards'],
    campaigns:['Campaign plan','Set launch date','Write the brief','Book ad space'],
    'social-posts':['Social posts','Choose photos','Write captions','Schedule reel'],
    pipeline:['Follow up','Call new lead','Send proposal','Book demo'],
    research:['Interviews','Draft questions','Invite participants','Summarise notes'],
    'brand-assets':['Brand assets','Export logo','Choose typefaces','Share guidelines'],
    spend:['Campaign budget','Set spending cap','Check ad costs','Review results'],
    dispatch:['Deliveries','Confirm address','Print labels','Book courier'],
    production:['Production','Check recipe','Prepare batch','Seal boxes'],
    balances:['Collect payment','Check invoices','Send reminder','Update balance'],
    purchasing:['Purchasing','Compare quotes','Confirm quantity','Place order'],
    rota:['Next shift','Check availability','Assign shifts','Share rota'],
    quality:['Quality checks','Inspect samples','Check packaging','Log results'],
    quotes:['New quote','Read brief','Estimate hours','Send quote'],
    approvals:['Client approval','Export proofs','Collect feedback','Get sign-off'],
    invoices:['Billing','Check hours','Draft invoice','Confirm due date'],
    scope:['Project scope','List deliverables','Review changes','Update timeline'],
    retainers:['Monthly retainer','Log billable time','Plan next month','Send summary'],
    portfolio:['Portfolio','Select project','Write case study','Upload images'],
    assignments:['Assignment','Read prompt','Draft outline','Check citations'],
    sources:['References','Find journal','Mark key pages','Add citation'],
    revision:['Revision','Review ratios','Try past paper','Check solutions'],
    lectures:['Lecture notes','Read slides','Highlight definitions','Write summary'],
    teams:['Group work','Assign roles','Merge slides','Rehearse talk'],
    exams:['Exam prep','Check timetable','Review topics','Pack calculator'],
    lessons:['Class prep','Set objectives','Prepare examples','Plan activity'],
    resources:['Class materials','Find worksheet','Save reading link','Print copies'],
    assessment:['Marking','Check rubric','Grade responses','Return feedback'],
    attendance:['Attendance','Open register','Mark absences','Send catch-up pack'],
    families:['Family updates','Draft message','Check recipients','Share dates'],
    objectives:['Learning goals','Choose skill','Plan evidence','Review progress'],
    availability:['Open hours','Check diary','Choose time slots','Share availability'],
    sessions:['Session prep','Read last notes','Pick examples','Prepare quiz'],
    progress:['Learner review','Check attempts','Note strengths','Set next goal'],
    'self-study':['Study block','Select topic','Read chapter','Test recall'],
    worksheets:['Worksheet kit','Choose exercises','Check solutions','Share handout'],
    fees:['Session fees','Log lesson','Confirm amount','Send receipt'],
    features:['Feature brief','Define problem','Sketch flow','Add test cases'],
    runs:['Agent runs','Prepare inputs','Run experiment','Compare results'],
    releases:['Release plan','Review changes','Run checks','Tag version'],
    feedback:['Bug report','Record steps','Confirm issue','Verify fix'],
    usage:['Model budget','Set limit','Check run costs','Review spend'],
    decisions:['Decision log','List options','Agree approach','Record rationale']
  };
  function taskList([label,...items]){
    const done=1+items[0].length%2;
    return header(label,done+' / '+items.length)+bar(34,66,188,done/items.length,3)+checks(items,done,91);
  }
  function preview(w){
    const key=w.key;
    const render=Object.hasOwn(samples,key)&&samples[key];
    const list=lists[key.startsWith('tasks-')?key.slice(6):key];
    const drawing=render?render():taskList(Array.isArray(list)?list:lists.tasks);
    const bg=key==='focus'||key==='wheel'?'':frame;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 200" class="edition-art basic-art" aria-hidden="true" focusable="false">'+bg+drawing+'</svg>';
  }
  return {preview};
})();
