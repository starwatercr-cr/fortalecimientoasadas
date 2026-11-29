(()=>{
'use strict';
window.buildDiagnosticPDF=function({meta,result:r,notes={},signature=null,signatures={},useLetterhead=true}){
 if(!window.jspdf?.jsPDF)throw Error('No se pudo cargar el generador PDF. Actualice la página e intente nuevamente.');
 const drawn={...signatures,...(signature&&!signatures.interviewee?{interviewee:signature}:{})};
 const fonts=window.SWMinutesFonts,alternate=window.AsadaDiagnosticFonts;
 if(!fonts&&!alternate)throw Error('No se cargó la tipografía del informe. Actualice e intente nuevamente.');
 const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
 const add=(family,weight,key,data)=>{const file=family+'-'+key+'.ttf';doc.addFileToVFS(file,data[key]);doc.addFont(file,family,weight);};
 if(fonts){add('ReportSans','normal','regular',fonts);add('ReportSans','bold','semibold',fonts);add('ReportSerif','normal','title',fonts);}
 if(alternate){add('ReportFallback','normal','regular',alternate);add('ReportFallback','bold','bold',alternate);}
 const sans=fonts?'ReportSans':'ReportFallback',serif=fonts?'ReportSerif':sans;
 const C={ink:[27,45,56],navy:[19,49,65],muted:[78,102,114],teal:[10,99,111],pale:[234,245,245],line:[205,220,225],paper:[247,250,251],priority:[158,65,47],developing:[143,101,32],strong:[14,112,102],white:[255,255,255]};
 const W=210,H=297,x=19,w=W-2*x,right=W-x,bottom=274,clean=v=>String(v??'').normalize('NFC').replace(/\r/g,'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
 const dateLabel=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.split('-').reverse().join('/'):v||'Sin indicar';
 const score=s=>s===null?'Sin valoración':s+' / 100';
 const tone=s=>s===null?C.muted:s<50?C.priority:s<80?C.developing:C.strong;
 const pad=n=>String(n).padStart(2,'0');
 const safeName=clean(meta.asada||'ASADA');
 const role=clean(meta.role||r.role||'Evaluación de gestión');
 doc.setProperties({title:'Diagnóstico inicial - '+role+' - '+safeName,author:safeName,subject:'Informe de línea base y prioridades de mejora'});
 let y=16,chapter='RESUMEN EJECUTIVO';
 function fontFor(text,family,bold){
  const weight=bold?'bold':'normal';
  // Use the full fallback font when a note contains characters outside the institutional font subset.
  const map=doc.getFont(family,weight)?.metadata?.cmap?.unicode?.codeMap;
  if(alternate&&family!=='ReportFallback'&&map&&Array.from(clean(text)).some(c=>c!=='\n'&&map[c.codePointAt(0)]===undefined))return 'ReportFallback';
  return family;
 }
 function style(size=10.2,bold=false,color=C.ink,family=sans){doc.setFont(family,bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);}
 function layout(value,width=w,{size=10.2,bold=false,color=C.ink,family=sans,leading=size*.465}={}){
  const text=clean(value),chosen=fontFor(text,family,bold);style(size,bold,color,chosen);
  const lines=doc.splitTextToSize(text||' ',width);
  return {lines,size,bold,color,family:chosen,leading,height:lines.length*leading};
 }
 function draw(l,left,top,{align='left'}={}){
  style(l.size,l.bold,l.color,l.family);
  l.lines.forEach((line,i)=>doc.text(line,left,top+l.size*.353+i*l.leading,{align}));
 }
 function rule(yy,left=x,edge=right,color=C.line){doc.setDrawColor(...color);doc.setLineWidth(.2);doc.line(left,yy,edge,yy);}
 function solid(left,top,width,height,color,rounded=0){doc.setFillColor(...color);if(rounded)doc.roundedRect(left,top,width,height,rounded,rounded,'F');else doc.rect(left,top,width,height,'F');}
 function runningHeader(){
  const name=layout(safeName,w-57,{size:8.2,bold:true,color:C.muted,leading:3.8});
  // Keep running headers to one or two lines; the complete name appears in the report identification.
  if(name.lines.length>2)name.lines=[...name.lines.slice(0,1),name.lines[1].slice(0,-1)+'…'];
  draw(name,x,8);
  draw(layout(chapter,55,{size:8.2,bold:true,color:C.teal}),right,8,{align:'right'});
  const h=8+Math.max(8,name.lines.length*3.8);rule(h);y=h+7;
 }
 function page(){doc.addPage();runningHeader();}
 function ensure(h){if(y+h>bottom)page();}
 function text(value,{left=x,width=w,size=10.2,bold=false,color=C.ink,family=sans,leading=size*.465,after=2.4}={}){
  const l=layout(value,width,{size,bold,color,family,leading});
  for(const line of l.lines){ensure(l.leading);draw({...l,lines:[line]},left,y);y+=l.leading;}y+=after;
 }
 function section(num,title,subtitle='',newPage=true){
  chapter=title.toUpperCase();if(newPage)page();
  const head=layout(title,w,{family:serif,size:22,color:C.navy,leading:9.7});
  ensure(9+head.height+14);
  text(num+'  /  '+chapter,{size:8.5,bold:true,color:C.teal,leading:4,after:1.6});
  draw(head,x,y);y+=head.height+1.8;
  if(subtitle)text(subtitle,{size:9.7,color:C.muted,leading:4.6,after:3});
  rule(y);y+=6;
 }
 function subhead(title,{size=12,after=2.4}={}){const l=layout(title,w,{size,bold:true,color:C.navy,leading:size*.48});ensure(l.height+10);draw(l,x,y);y+=l.height+after;}
 function fieldRow(pairs){
  const gap=10,col=(w-gap)/2,fields=pairs.map(([label,value])=>({label:layout(label.toUpperCase(),col,{size:7.9,bold:true,color:C.muted,leading:3.7}),value:layout(value||'Sin indicar',col,{size:10.2,color:C.ink,leading:4.7})}));
  const h=Math.max(...fields.map(f=>f.label.height+1+f.value.height));
  ensure(h+4);fields.forEach((f,i)=>{const left=x+i*(col+gap);draw(f.label,left,y);draw(f.value,left,y+f.label.height+1);});y+=h+4;
 }
 // Membrete institucional. Never add the provider's logo or advertising.
 const lh=useLetterhead?window.SWLetterhead?.get?.():null;
 let left=x,available=w,logoBottom=y;
 if(lh?.logo){try{const im=doc.getImageProperties(lh.logo),scale=Math.min(24/im.width,19/im.height);doc.addImage(lh.logo,'PNG',x,y,im.width*scale,im.height*scale);left+=31;available-=31;logoBottom=y+im.height*scale;}catch{/* The ASADA name remains printed if its logo cannot be rendered. */}}
 const institution=layout(lh?.name||safeName,available,{size:12.3,bold:true,color:C.navy,leading:5.6});draw(institution,left,y);let iy=y+institution.height+1;
 if(lh)for(const v of [lh.tax?'Cédula jurídica: '+lh.tax:'',[lh.phone?'Tel.: '+lh.phone:'',lh.email||''].filter(Boolean).join(' · '),lh.address||''].filter(Boolean)){const l=layout(v,available,{size:8.1,color:C.muted,leading:3.9});draw(l,left,iy);iy+=l.height;}
 y=Math.max(iy,logoBottom)+4;rule(y,x,right,C.teal);y+=8;
 text('01  /  LÍNEA BASE  ·  '+clean(role).toUpperCase(),{size:8.6,bold:true,color:C.teal,leading:4,after:1.5});
 text('Diagnóstico inicial',{family:serif,size:27,color:C.navy,leading:11.8,after:.8});
 text('Estado de gestión y prioridades de mejora',{size:12.3,color:C.muted,leading:5.5,after:7});
 fieldRow([['ASADA evaluada',safeName],['Fecha de evaluación',dateLabel(meta.date)]]);
 fieldRow([['Persona evaluadora',meta.evaluator],['Función',meta.evaluatorRole]]);
 fieldRow([['Persona entrevistada',meta.interviewee],['Función',meta.intervieweeRole]]);
 // A calm, readable executive panel: score, coverage, status and counts.
 ensure(49);const panelTop=y,h=44,split=x+80;
 solid(x,y,w,h,C.paper,3);solid(x,y,1.6,h,tone(r.score));
 doc.setDrawColor(...C.line);doc.setLineWidth(.24);doc.line(split,y+6,split,y+h-6);
 draw(layout('ÍNDICE DE GESTIÓN',70,{size:8.5,bold:true,color:C.muted}),x+6,y+4);
 draw(layout(r.score===null?'Sin valoración':String(r.score),68,{size:r.score===null?19:36,bold:true,color:tone(r.score),leading:14}),x+6,y+9);
 if(r.score!==null){style(36,true,tone(r.score));const end=x+6+doc.getTextWidth(String(r.score))+3;draw(layout('/ 100',22,{size:12,bold:true,color:C.muted}),end,y+17.5);}
 draw(layout(r.status,70,{size:10.2,bold:true,color:tone(r.score),leading:4.8}),x+6,y+28);
 draw(layout(r.provisional?'Resultado provisional':'Respuestas aplicables valoradas',70,{size:8.1,color:C.muted,leading:3.8}),x+6,y+35);
 const rx=split+6,rw=right-rx-5;
 draw(layout('COBERTURA DE LA EVALUACIÓN',rw,{size:8.3,bold:true,color:C.muted}),rx,y+4);
 draw(layout(r.coverage+' %',rw,{size:21,bold:true,color:C.navy,leading:9}),rx,y+9);
 solid(rx,y+21,rw,2.8,C.line,1);
 if(r.coverage>0)solid(rx,y+21,rw*Math.min(100,r.coverage)/100,2.8,C.teal,1);
 draw(layout(r.known+' valoradas  ·  '+r.unknown+' por verificar',rw,{size:8.9,color:C.ink,leading:4.2}),rx,y+26);
 draw(layout(r.na+' no aplicables con explicación',rw,{size:8.7,color:C.muted,leading:4}),rx,y+33);
 y=panelTop+h+8;
 subhead('Lectura ejecutiva');
 text(r.narrative,{size:10.1,leading:4.8,after:4});
 text('Alcance: evaluación orientativa de prácticas reportadas. No es una auditoría, no certifica cumplimiento ni sustituye la revisión de respaldos.',{size:8.7,color:C.muted,leading:4.1,after:4});
 const immediate=r.priorities.slice(0,3).map(q=>({area:r.areas[q.areaIndex].short,action:q.action}));
 const immediateLayouts=immediate.map(q=>layout(q.area+' · '+q.action,w-9,{size:9.2,leading:4.3}));
 if(immediate.length&&y+12+immediateLayouts.reduce((n,l)=>n+l.height+2,0)<=bottom){
  subhead('Prioridades iniciales',{size:11.5});
  immediateLayouts.forEach((l,i)=>{draw(layout(pad(i+1),8,{size:8.8,bold:true,color:C.teal}),x,y);draw(l,x+9,y);y+=l.height+2;});
 }
 // 02. Comparative dashboard, with full-area labels, exact scores and evidence coverage.
 section('02','Panorama por área','Compare las diez áreas de gestión. Una puntuación alta con menor cobertura requiere verificación.');
 const counts=[['Atención prioritaria',r.areas.filter(a=>a.score!==null&&a.score<50).length,C.priority],['En desarrollo',r.areas.filter(a=>a.score!==null&&a.score>=50&&a.score<80).length,C.developing],['Buena base',r.areas.filter(a=>a.score!==null&&a.score>=80).length,C.strong],['Sin valoración',r.areas.filter(a=>a.score===null).length,C.muted]];
 const cw=w/4;
 counts.forEach(([label,n,color],i)=>{const l=x+i*cw;solid(l,y,cw-2,16,C.paper,1.6);draw(layout(String(n),cw-8,{size:15,bold:true,color}),l+3,y+1);draw(layout(label,cw-7,{size:7.8,color:C.muted,leading:3.6}),l+3,y+10);});y+=22;
 const barX=x+78,barW=49,scoreX=x+149,coverageX=right;
 text('RESULTADOS REPORTADOS', {size:8.2,bold:true,color:C.teal,after:1});
 draw(layout('Área de gestión',75,{size:8.2,bold:true,color:C.muted}),x,y);
 draw(layout('Índice / 100',barW,{size:8.2,bold:true,color:C.muted}),barX,y);
 draw(layout('Puntos',19,{size:8.2,bold:true,color:C.muted}),scoreX,y,{align:'right'});
 draw(layout('Cobertura',22,{size:8.2,bold:true,color:C.muted}),coverageX,y,{align:'right'});y+=6;rule(y);y+=2;
 for(const a of r.areas){
  const title=layout(pad(a.index+1)+'  '+a.short,75,{size:9.25,bold:true,color:C.ink,leading:4.3});
  const detail=layout(a.known+' valoradas · '+a.unknown+' por verificar · '+a.na+' N/A',75,{size:7.5,color:C.muted,leading:3.6});
  const rowH=Math.max(12.5,title.height+detail.height+3.2);ensure(rowH);
  if(a.index%2===0)solid(x,y,w,rowH,C.paper);
  draw(title,x+1,y+1);draw(detail,x+1,y+title.height+1.1);
  solid(barX,y+3.1,barW,3.2,C.line,1);
  if(a.score!==null&&a.score>0)solid(barX,y+3.1,barW*Math.min(100,a.score)/100,3.2,tone(a.score),1);
  draw(layout(a.score===null?'S/V':String(a.score),19,{size:10.2,bold:true,color:tone(a.score)}),scoreX,y+1.1,{align:'right'});
  draw(layout(a.coverage+' %',22,{size:9.2,color:C.muted}),coverageX,y+1.8,{align:'right'});
  y+=rowH;
 }
 y+=4;
 text('Escala orientativa: 0–49 atención prioritaria; 50–79 en desarrollo; 80–100 buena base reportada. S/V = sin valoración; N/A = no aplica con explicación.',{size:8.4,color:C.muted,leading:4,after:4});
 subhead('Cómo se obtuvo la calificación',{size:11});
 text('Cada respuesta valorada recibe de 0 a 3 puntos; las preguntas tienen el mismo peso. El índice representa los puntos obtenidos divididos por el máximo de las preguntas valoradas, multiplicado por 100. “No tengo información” y “No aplica” se excluyen del puntaje; esta última requiere explicación.',{size:8.65,color:C.muted,leading:4.15,after:2});
 text('La cobertura indica la proporción de preguntas aplicables que pudo valorarse. Una respuesta cero describe una práctica reportada; no castiga la falta de información. Si hay información pendiente, el resultado es provisional.',{size:8.65,color:C.muted,leading:4.15,after:0});
 // 03. Individual findings. Keep headings with at least the first observation; long notes can flow onto later pages.
 section('03','Hallazgos por área','Lectura cualitativa de las respuestas y acciones recomendadas, con sus observaciones de entrevista.');
 for(const a of r.areas){
  const header=layout(pad(a.index+1)+'  '+a.name,w,{size:12,bold:true,color:C.navy,leading:5.7});
  ensure(header.height+22);rule(y);y+=3;draw(header,x,y);y+=header.height+1.2;
  text(score(a.score)+'  ·  '+a.status+'  ·  Cobertura '+a.coverage+' %',{size:9.1,bold:true,color:tone(a.score),leading:4.4,after:2.2});
  const low=r.rows.filter(q=>q.areaIndex===a.index&&q.known&&q.score<3).sort((a,b)=>a.score-b.score).slice(0,2);
  if(a.score===null)text('Reunir información con las personas responsables antes de valorar esta área.',{size:9.7,leading:4.6});
  else if(!low.length)text('Mantener las prácticas reportadas y comprobar sus respaldos y continuidad.',{size:9.7,leading:4.6});
  else for(const q of low){
   const pairHeight=layout('Situación reportada · '+q.answer,w,{size:9.4,leading:4.35}).height+layout('Acción recomendada · '+q.action,w,{size:10,bold:true,leading:4.7}).height+4;ensure(pairHeight);text('Situación reportada · '+q.answer,{size:9.4,color:C.muted,leading:4.35,after:1.2});
   text('Acción recomendada · '+q.action,{size:10,bold:true,leading:4.7,after:2.6});
  }
  if(a.unknown)text('Información por verificar: '+a.unknown+(a.unknown===1?' pregunta.':' preguntas.')+' Esto no demuestra que la práctica no se realice.',{size:8.65,color:C.muted,leading:4.1,after:1.6});
  if(a.na)text(a.na+(a.na===1?' pregunta no aplicable; ':' preguntas no aplicables; ')+'la justificación se conserva en el anexo.',{size:8.65,color:C.muted,leading:4.1,after:1.6});
  if(String(notes[a.index]||'').trim()){text('OBSERVACIONES DE LA ENTREVISTA',{size:8.1,bold:true,color:C.teal,after:.6});text(notes[a.index],{size:9.5,leading:4.5,after:2});}
  y+=4;
 }
 // 04. Structured action plan with real writing space for ownership, due date and evidence.
 section('04','Plan inicial de mejora','Acciones sugeridas a partir de las respuestas de menor puntuación, procurando cubrir las áreas con brechas valoradas. La Junta y la administración deben acordar prioridad, recursos y responsables.');
 if(!r.priorities.length)text('Mantener las prácticas reportadas y revisar sus evidencias. Si hay información pendiente, organizar primero su verificación.');
 for(const [i,q] of r.priorities.entries()){
  const left=x+9,inner=w-9,area=layout(r.areas[q.areaIndex].short.toUpperCase(),inner,{size:8.1,bold:true,color:C.teal,leading:3.8}),action=layout(q.action,inner,{size:10.5,bold:true,color:C.navy,leading:4.9}),baseline=layout('Punto de partida: '+q.answer,inner,{size:9,color:C.muted,leading:4.2});
  const height=area.height+action.height+baseline.height+23;
  ensure(height);rule(y);y+=2;
  draw(layout(pad(i+1),8,{size:10,bold:true,color:C.teal}),x,y);
  draw(area,left,y);y+=area.height+1;draw(action,left,y);y+=action.height+1;draw(baseline,left,y);y+=baseline.height+2;
  const labelSize={size:8.1,color:C.muted};
  draw(layout('Responsable',75,labelSize),left,y);draw(layout('Plazo',70,labelSize),left+86,y);
  rule(y+6.7,left,left+78);rule(y+6.7,left+86,right);y+=8;
  draw(layout('Seguimiento / respaldo acordado',inner,labelSize),left,y);rule(y+6.7,left,right);y+=9;
 }
 y+=3;subhead('Información pendiente de verificar');
 if(!r.verify.length)text('Todas las preguntas aplicables tienen una respuesta valorada. Esto no reemplaza la revisión de sus respaldos.',{size:9.7});
 else for(const q of r.verify)text(q.id.toUpperCase()+' · '+q.text,{size:9.2,leading:4.3,after:1.9});
 // 05. Complete record of answers, independent of the interpretive synthesis.
 section('05','Anexo de respuestas','Registro íntegro de las respuestas seleccionadas; incluye los motivos de no aplicación y las respuestas por verificar.');
 const questionLayout=q=>{
  const inner=w-13,question=layout(q.text,inner,{size:9.35,bold:true,color:C.ink,leading:4.4}),answer=layout('Respuesta: '+q.answer,inner,{size:9.15,color:C.ink,leading:4.3}),status=layout(q.known?'Puntuación: '+q.score+' de 3':q.na?'No aplicable · excluida del puntaje':'Pendiente de información · excluida del puntaje',inner,{size:8.05,bold:true,color:q.known?tone(q.score*100/3):C.muted,leading:3.8});
  return {question,answer,status,height:question.height+answer.height+status.height+5};
 };
 for(const a of r.areas){
  const head=layout(pad(a.index+1)+'  '+a.name,w-6,{size:11.6,bold:true,color:C.navy,leading:5.3}),questions=r.rows.filter(q=>q.areaIndex===a.index);
  ensure(head.height+8+(questions.length?Math.min(190,questionLayout(questions[0]).height):0));solid(x,y,w,head.height+5,C.pale,1);draw(head,x+3,y+2);y+=head.height+8;
  for(const q of questions){
   const left=x+13,inner=w-13,{status,height}=questionLayout(q);
   ensure(Math.min(245,height));
   draw(layout(q.id.toUpperCase(),12,{size:8,bold:true,color:C.teal}),x,y);
   text(q.text,{left,width:inner,size:9.35,bold:true,leading:4.4,after:.8});
   text('Respuesta: '+q.answer,{left,width:inner,size:9.15,leading:4.3,after:.6});
   text(status.lines.join('\n'),{left,width:inner,size:8.05,bold:true,color:status.color,leading:3.8,after:1.7});rule(y);y+=1.7;
  }
 }
 // 06. Professional signature page. Drawn signatures are not presented as certified signatures.
 section('06','Participantes y firmas','La firma deja constancia de la participación en la entrevista y la información reportada. No certifica el cumplimiento de la ASADA.');
 fieldRow([['ASADA evaluada',safeName],['Fecha',dateLabel(meta.date)]]);
 const gap=12,col=(w-gap)/2;
 const participants=[['PERSONA EVALUADORA',meta.evaluator,meta.evaluatorRole],['PERSONA ENTREVISTADA',meta.interviewee,meta.intervieweeRole]].map(([label,name,job])=>({label,name:layout(name||'Sin indicar',col,{size:10.6,bold:true,color:C.navy,leading:4.9}),job:layout(job||'Sin indicar',col,{size:9,color:C.muted,leading:4.2})}));
 const signatureHeight=47+Math.max(...participants.map(p=>p.name.height+1.2+p.job.height))+8;
 ensure(signatureHeight+24);y+=8;const top=y;
 for(const [i,p] of participants.entries()){
  const left=x+i*(col+gap);draw(layout(p.label,col,{size:9,bold:true,color:C.teal}),left,top);
  const image=drawn[i===0?'evaluator':'interviewee'];if(image){try{const im=doc.getImageProperties(image),scale=Math.min((col-4)/im.width,28/im.height);doc.addImage(image,'PNG',left+2,top+8,im.width*scale,im.height*scale);}catch{throw Error('No se pudo incorporar la firma. Intente dibujarla nuevamente.');}}
  rule(top+39,left,left+col,C.muted);
  draw(layout('Firma',col,{size:8,color:C.muted}),left,top+40);
  draw(p.name,left,top+47);draw(p.job,left,top+47+p.name.height+1.2);
 }
 y=top+signatureHeight;const countDrawn=Number(Boolean(drawn.evaluator))+Number(Boolean(drawn.interviewee));text(countDrawn===2?'Se incorporaron las dos firmas dibujadas en pantalla. No son firmas digitales certificadas.':countDrawn===1?'Se incorporó una firma dibujada en pantalla; no es una firma digital certificada. La otra firma puede completarse en el documento impreso.':'No se incorporó una firma en pantalla; quedan los espacios para completar en el documento impreso.',{size:8.8,color:C.muted,leading:4.2});
 y+=12;rule(y);y+=5;text('Confidencialidad y uso institucional',{size:10.5,bold:true,color:C.navy,after:2});
 text('Conserve este informe como línea base y contraste las respuestas con los respaldos correspondientes. Comparta el documento únicamente con las personas autorizadas.',{size:9.4,color:C.muted,leading:4.5});
 const count=doc.getNumberOfPages();
 for(let n=1;n<=count;n++){doc.setPage(n);rule(280);draw(layout('DIAGNÓSTICO DE GESTIÓN  ·  LÍNEA BASE',120,{size:7.8,color:C.muted}),x,283);draw(layout('Página '+n+' de '+count,45,{size:8,color:C.muted}),right,283,{align:'right'});}
 return doc;
};
})();
