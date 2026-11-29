import {laborParagraphs} from './labor-model.js';

export function buildLaborPDF(input,{draft=false}={}){
 const data=laborParagraphs(input,{draft}),c=data.c,fonts=globalThis.SWMinutesFonts;
 if(!globalThis.jspdf?.jsPDF||!fonts)throw Error('No se cargó el generador PDF. Actualice e inténtelo de nuevo.');
 const doc=new globalThis.jspdf.jsPDF({unit:'mm',format:'letter',compress:true,putOnlyUsedFonts:true});
 for(const [style,key] of [['normal','regular'],['bold','semibold']]){
  const name='Labor-'+key+'.ttf';doc.addFileToVFS(name,fonts[key]);doc.addFont(name,'Labor',style);
 }
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),x=21,edge=W-x,width=edge-x,bottom=H-22;
 const ink=[36,51,65],blue=[23,51,77],teal=[12,96,112],muted=[87,101,113],rule=[200,214,221];
 const style=(size=10.5,bold=false,color=ink)=>{doc.setFont('Labor',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const wrap=(value,w=width,size=10.5,bold=false,color=ink)=>{style(size,bold,color);return doc.splitTextToSize(String(value??'').normalize('NFC'),w);};
 const line=(y,x1=x,x2=edge,color=rule)=>{doc.setDrawColor(...color);doc.setLineWidth(.23);doc.line(x1,y,x2,y);};
 let y=19;
 const header=()=>{const label=draft?'BORRADOR · SIN FIRMA':'EXPEDIENTE LABORAL';const ls=wrap(c.asadaName||'ASADA',width-58,8.4,true,muted);doc.text(ls,x,12);style(8.4,true,teal);doc.text(label,edge,12,{align:'right'});const h=12+Math.max(1,ls.length)*3.8;line(h);return h+8;};
 const page=()=>{doc.addPage();y=header();};
 const ensure=h=>{if(y+h>bottom)page();};
 const write=(value,{w=width,left=x,size=10.5,bold=false,color=ink,leading=4.85,after=2.7}={})=>{
  const ls=wrap(value,w,size,bold,color);for(const l of ls){ensure(leading);style(size,bold,color);doc.text(l,left,y);y+=leading;}y+=after;
 };
 const field=(label,value)=>{
  const col=47,gap=4,vw=width-col-gap,ll=wrap(label,col,10.2,true,blue),vl=wrap(value,vw,10.5);
  const leading=4.85, h=Math.max(ll.length,vl.length)*leading;
  if(h<bottom-35)ensure(h+2);
  for(let i=0;i<Math.max(ll.length,vl.length);i++){ensure(leading);if(ll[i]){style(10.2,true,blue);doc.text(ll[i],x,y);}if(vl[i]){style();doc.text(vl[i],x+col+gap,y);}y+=leading;}y+=2;
 };
 const heading=(text)=>{ensure(23);y+=3;write(text,{size:12.4,bold:true,color:blue,leading:5.8,after:2.9});};
 const section=(text)=>{ensure(48);y+=5;line(y);y+=5;write(text.toUpperCase(),{size:9.2,bold:true,color:teal,leading:4.6,after:1.5});};
 doc.setProperties({title:(draft?'Borrador - ':'')+'Contrato individual de trabajo - '+c.workerName,author:c.asadaName,subject:'Contrato laboral por tiempo indefinido'});
 // El membrete se obtiene de la ASADA activa; nunca se agrega marca del proveedor.
 y=Math.max(26,globalThis.SWLetterhead?.pdf(doc)||0);
 if(!globalThis.SWLetterhead?.get())y=header()+6;
 style(9.3,true,teal);doc.text(draft?'BORRADOR · NO APTO PARA FIRMA':'CONTRATO LABORAL',x,y);y+=9;
 write('Contrato individual de trabajo',{size:23,bold:true,color:blue,leading:9.7,after:0});
 write('por tiempo indefinido',{size:17.5,bold:true,color:blue,leading:8,after:5});
 line(y-2,x,edge,teal);y+=5;
 const signatures=()=>{
  const w=(width-12)/2, names=[c.representative,c.workerName], ids=[c.representativeId,c.workerId];
  const ns=names.map(n=>wrap(n||'PENDIENTE DE COMPLETAR',w,10.5,true)),is=ids.map(n=>wrap('Identificación: '+(n||'PENDIENTE'),w,9.4));
  const height=30+Math.max(...ns.map((n,i)=>n.length*4.8+is[i].length*4.4));
  ensure(height+13);y+=4;const top=y;
  for(let i=0;i<2;i++){
   const left=x+i*(w+12);style(9.2,true,teal);doc.text(i?'PERSONA TRABAJADORA':'POR LA ASADA',left,top);
   line(top+20,left,left+w,muted);
   let yy=top+25;style(9,false,muted);doc.text('Firma',left,yy);yy+=5;
   for(const l of ns[i]){style(10.5,true);doc.text(l,left,yy);yy+=4.8;}
   for(const l of is[i]){style(9.4,false,muted);doc.text(l,left,yy);yy+=4.4;}
   style(9.4,false,muted);doc.text('Fecha: _____________________',left,yy+2);
  }
  y=top+height+9;
 };
 let signed=false;
 for(const row of data.paragraphs){
  if(row.title)continue;
  if(row.signature){if(!signed){signatures();signed=true;}continue;}
  if(row.heading){if(row.text.startsWith('14'))ensure(96);heading(row.text);}
  else if(row.section)section(row.text);
  else if(row.label)field(row.label,row.value);
  else if(row.bullet)write(row.text,{left:x+3,w:width-3,after:1.8});
  else write(row.text);
 }
 const total=doc.getNumberOfPages();
 for(let n=1;n<=total;n++){doc.setPage(n);line(H-17);style(8,false,muted);doc.text(draft?'BORRADOR SIN FIRMA':'CONTRATO INDIVIDUAL DE TRABAJO',x,H-12);doc.text('Página '+n+' de '+total,edge,H-12,{align:'right'});}
 return doc;
}
export async function loadLaborPDF(){
 for(const src of ['assets/jspdf.umd.min.js','assets/minutes-fonts.js']){
  if(src.includes('jspdf')&&globalThis.jspdf||src.includes('fonts')&&globalThis.SWMinutesFonts)continue;
  await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('No se pudo cargar el generador PDF. Revise su conexión.'));};document.head.appendChild(script);});
 }
}
