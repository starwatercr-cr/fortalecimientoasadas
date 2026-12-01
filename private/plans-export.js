const palette={ink:[24,53,68],navy:[16,55,70],teal:[7,112,124],muted:[76,102,113],pale:[239,247,247],rule:[207,224,228],amber:[145,92,34]};
const value=v=>String(v||'Por completar');
const coverFields=r=>[['Estado documental',r.status],['Período de aplicación',r.period],['Elaborado por',r.prepared],['Próxima revisión',r.reviewDate]];
const disclaimer='Documento elaborado con la información registrada por la ASADA. Revise los apartados pendientes antes de aprobarlo.';
export function buildPlanPDF(report){
 const fonts=window.SWDocumentFonts||window.AsadaDiagnosticFonts;
 if(!window.jspdf?.jsPDF||!fonts)throw Error('No se cargó el generador PDF. Actualice la página.');
 const doc=new window.jspdf.jsPDF({unit:'mm',format:'letter',compress:true,putOnlyUsedFonts:true});
 doc.setProperties({title:report.title,author:report.name});
 for(const [style,key] of [['normal','regular'],['bold','bold']]){const f='Plan-'+style+'.ttf';doc.addFileToVFS(f,fonts[key]);doc.addFont(f,'Plan',style);}
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=19,A=W-2*M,B=H-22;
 let y=24;
 const font=(size,bold=false,color=palette.ink)=>{doc.setFont('Plan',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const split=(s,size,bold,width=A)=>{font(size,bold);return doc.splitTextToSize(String(s),width);};
 const rule=(at,x=M,end=W-M,color=palette.rule)=>{doc.setDrawColor(...color);doc.setLineWidth(.3);doc.line(x,at,end,at);};
 const truncated=(s,w)=>{let t=String(s);while(t.length&&doc.getTextWidth(t)>w)t=t.slice(0,-1);return t===String(s)?t:t.slice(0,-1)+'…';};
 function header(){font(8,true,palette.navy);doc.text(truncated(report.name,A*.6),M,13);font(8,false,palette.muted);doc.text('PLANES Y SEGUIMIENTO',W-M,13,{align:'right'});rule(17);y=25;}
 function page(){doc.addPage();header();}
 function ensure(h){if(y+h>B)page();}
 function block(s,{size=10.5,bold=false,color=palette.ink,gap=3,x=M,width=A,leading=size*.3528*1.4}={}){
  const lines=split(s,size,bold,width);
  if(lines.length*leading<=B-26)ensure(lines.length*leading+gap);
  for(const l of lines){ensure(leading);font(size,bold,color);doc.text(l,x,y);y+=leading;}y+=gap;
 }
 function field(text){const [label,...rest]=String(text).split('\n');if(rest.length&&label.endsWith(':')){ensure(18);block(label.slice(0,-1),{size:10,bold:true,color:palette.teal,gap:1});block(rest.join('\n'),{color:rest.join('\n').startsWith('POR COMPLETAR:')?palette.amber:palette.ink,gap:4});}else block(text,{color:String(text).startsWith('POR COMPLETAR:')?palette.amber:palette.ink});}
 function chapter(c,i){ensure(35);if(y>31)y+=4;block(String(i+1).padStart(2,'0')+'  /  '+c.title,{size:16,bold:true,color:palette.navy,gap:2});rule(y);y+=6;}
 function record(c,r,n){ensure(23);doc.setFillColor(...palette.pale);doc.roundedRect(M,y-4,A,9,1.3,1.3,'F');font(10,true,palette.teal);doc.text('REGISTRO '+String(n+1).padStart(2,'0'),M+3,y+1);y+=12;
  for(const col of c.table.columns){
   const label=split(col.label,9,true,A*.32-7),values=split(value(r[col.id]),10.5,false,A*.68-8);
   const lines=Math.max(label.length,values.length),leading=5.2;
   if(lines*leading+6<=B-26)ensure(lines*leading+6);
   let from=0;
   while(from<lines){
    ensure(14);const count=Math.max(1,Math.min(lines-from,Math.floor((B-y-5)/leading))),height=count*leading+5;
    doc.setFillColor(...palette.pale);doc.rect(M,y-4,A*.32,height,'F');
    font(9,true,palette.muted);doc.text(label.slice(from,from+count),M+3,y,{lineHeightFactor:leading/(9*.3528)});
    font(10.5,false);doc.text(values.slice(from,from+count),M+A*.32+3,y,{lineHeightFactor:leading/(10.5*.3528)});
    y+=height;rule(y-4);from+=count;
   }
  }y+=6;
 }
 // Cover: retain the authenticated ASADA's own letterhead (including opt-out).
 y=Math.max(27,window.SWLetterhead?.pdf(doc)||0)+12;
 block('PLANIFICACIÓN INSTITUCIONAL',{size:10,bold:true,color:palette.teal,gap:5});
 block(report.title,{size:30,bold:true,color:palette.navy,leading:12,gap:5});
 block(report.name,{size:16,color:palette.muted,gap:8});
 rule(y,M,M+34,palette.teal);y+=10;
 for(const [label,v] of coverFields(report)){ensure(18);block(label.toUpperCase(),{size:8.5,bold:true,color:palette.teal,gap:0.5});block(value(v),{size:12,bold:true,gap:5});}
 y+=5;block(disclaimer,{size:9.5,color:palette.muted,gap:0});
 // Reserve an index page; chapter pages are computed from the final layout.
 page();const indexPage=doc.getNumberOfPages();page();const index=[];
 for(const [i,c] of report.chapters.entries()){ensure(35);index.push(doc.getNumberOfPages());chapter(c,i);for(const p of c.paragraphs){if(c.title==='Elaboración, revisión y aprobación'&&p.includes('Firma:')){ensure(25);y+=7;}field(p);}if(c.table){if(!c.table.rows.length)block('POR COMPLETAR: no se registraron filas para esta tabla.',{size:10,color:palette.amber});else for(const [n,r]of c.table.rows.entries())record(c,r,n);}}
 doc.setPage(indexPage);y=28;block('Índice de contenidos',{size:24,bold:true,color:palette.navy,gap:7});
 for(const [i,c]of report.chapters.entries()){
  const lines=split(c.title,11,false,A-25);const height=Math.max(10,lines.length*5+5);
  if(i%2===0){doc.setFillColor(...palette.pale);doc.rect(M,y-5,A,height,'F');}
  font(10,true,palette.teal);doc.text(String(i+1).padStart(2,'0'),M+3,y);
  font(11,false);doc.text(lines,M+14,y,{lineHeightFactor:5/(11*.3528)});
  font(10,true,palette.navy);doc.text(String(index[i]),W-M-3,y,{align:'right'});y+=height;
 }
 const total=doc.getNumberOfPages();for(let p=1;p<=total;p++){doc.setPage(p);rule(H-16);font(8,false,palette.muted);doc.text(truncated(report.name,A*.72),M,H-10);font(8,true,palette.teal);doc.text(String(p).padStart(2,'0')+' / '+String(total).padStart(2,'0'),W-M,H-10,{align:'right'});}
 return doc;
}
export async function buildPlanWord(report){
 const D=window.docx;if(!D?.Document||!D.Packer)throw Error('No se cargó el generador Word. Actualice la página.');
 const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,HeadingLevel,WidthType,Footer,PageNumber,AlignmentType,BorderStyle}=D;
 const ink='183544',teal='07707C',navy='103746',muted='4C6671',pale='EFF7F7',line='CFE0E4';
 const run=(s,opt={})=>new TextRun({text:String(s),font:'Open Sans',size:22,color:ink,...opt});
 const p=(s,opt={})=>new Paragraph({children:[run(s,opt.run)],spacing:{after:125,line:305},...opt,run:undefined});
 const h=(s,level=HeadingLevel.HEADING_1)=>new Paragraph({heading:level,children:[run(s,{bold:true,color:navy,size:level===HeadingLevel.HEADING_1?32:24})],keepNext:true,spacing:{before:280,after:150},border:level===HeadingLevel.HEADING_1?{bottom:{color:line,style:BorderStyle.SINGLE,size:6,space:8}}:undefined});
 const small=(s)=>p(s,{run:{size:18,bold:true,color:teal},spacing:{after:65},keepNext:true});
 const body=(s)=>p(s,{run:{color:String(s).startsWith('POR COMPLETAR:')?'915C22':ink}});
 const children=[...(await window.SWLetterhead?.word()||[]),p('PLANIFICACIÓN INSTITUCIONAL',{run:{size:20,bold:true,color:teal},spacing:{before:520,after:180},keepNext:true}),p(report.title,{heading:HeadingLevel.TITLE,run:{size:56,bold:true,color:navy},spacing:{after:220,line:680},keepNext:true}),p(report.name,{run:{size:30,color:muted},spacing:{after:480},keepNext:true})];
 for(const [label,v] of coverFields(report))children.push(small(label.toUpperCase()),p(value(v),{run:{size:25,bold:true},spacing:{after:200}}));
 children.push(p(disclaimer,{run:{size:19,color:muted},spacing:{before:220,after:150}}),
 new Paragraph({pageBreakBefore:true,heading:HeadingLevel.HEADING_1,children:[run('Índice de contenidos',{size:42,bold:true,color:navy})],spacing:{after:280}}),
 ...report.chapters.map((c,i)=>p(String(i+1).padStart(2,'0')+'   '+c.title,{run:{size:23,color:navy},spacing:{after:160}})));
 const cell=(s,head=false,label=false)=>new TableCell({width:{size:label?32:68,type:WidthType.PERCENTAGE},shading:{fill:head?'103746':label?pale:'FFFFFF'},margins:{top:100,bottom:100,left:150,right:150},children:String(s).split('\n').map(text=>p(text,{run:{size:20,bold:head||label,color:head?'FFFFFF':label?teal:ink},spacing:{after:35,line:265}}))});
 const row=(label,v,head=false)=>new TableRow({tableHeader:head,children:[cell(label,head,true),cell(v,head)]});
 for(const [i,c]of report.chapters.entries()){
  const title=String(i+1).padStart(2,'0')+'  /  '+c.title;
  children.push(i===0?new Paragraph({pageBreakBefore:true,heading:HeadingLevel.HEADING_1,children:[run(title,{size:32,bold:true,color:navy})],keepNext:true,spacing:{after:160}}):h(title));
  for(const t of c.paragraphs){const [label,...rest]=String(t).split('\n');if(rest.length&&label.endsWith(':')){children.push(small(label.slice(0,-1)),...rest.map(body));}else children.push(c.title==='Elaboración, revisión y aprobación'&&t.includes('Firma:')?p(t,{spacing:{before:400,after:220,line:305}}):body(t));}
  if(c.table){
   if(!c.table.rows.length)children.push(body('POR COMPLETAR: no se registraron filas para esta tabla.'));
   else for(const [n,r]of c.table.rows.entries()){children.push(h('Registro '+String(n+1).padStart(2,'0'),HeadingLevel.HEADING_2),new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[row('Campo','Información registrada',true),...c.table.columns.map(col=>row(col.label,value(r[col.id])))],borders:Object.fromEntries(['top','bottom','left','right','insideHorizontal','insideVertical'].map(key=>[key,{style:BorderStyle.SINGLE,size:4,color:line}]))}));}
  }
 }
 const footer=new Footer({children:[new Paragraph({border:{top:{style:BorderStyle.SINGLE,size:6,color:line,space:6}},alignment:AlignmentType.RIGHT,children:[run(report.name+'  ·  ',{size:16,color:muted}),new TextRun({children:['Página ',PageNumber.CURRENT,' de ',PageNumber.TOTAL_PAGES],font:'Open Sans',size:16,color:teal})]})]});
 return Packer.toBlob(new Document({creator:report.name,title:report.title,styles:{default:{document:{run:{font:'Open Sans',size:22,color:ink},paragraph:{spacing:{after:125,line:305}}}}},sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:1080,bottom:1080,left:1080,right:1080,footer:540}}},footers:{default:footer},children}]}));
}
