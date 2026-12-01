(()=>{'use strict';
const fmt=s=>s?s.split('-').reverse().join('/'):'—',safe=s=>String(s||'').trim(),role=p=>p.role==='Otro cargo'?p.customRole:p.role;
const filename=r=>r.office_number.replace(/[^A-Z0-9-]+/gi,'_')+'_'+safe(r.payload.subject).replace(/[^\p{L}\p{N}]+/gu,'_').slice(0,65);
const body=p=>[p.salutation,p.context,p.body,p.closing].map(safe).filter(Boolean);
async function picture(blob){const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('No se pudo leer el anexo.'));r.readAsDataURL(blob);});const im=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=()=>reject(Error('No se pudo leer una imagen.'));x.src=data;});return {data,width:im.naturalWidth,height:im.naturalHeight,type:blob.type==='image/png'?'png':'jpg',bytes:new Uint8Array(await blob.arrayBuffer())};}
async function imagesFor(images){const out=new Map();for(const a of images)out.set(a.id,await picture(a.blob));return out;}
async function pdf(r,name,images){
 const p=r.payload,fonts=window.SWDocumentFonts||window.AsadaDiagnosticFonts;if(!window.jspdf?.jsPDF||!fonts)throw Error('No se cargó el generador PDF. Actualice la página.');
 const pics=await imagesFor(images),doc=new window.jspdf.jsPDF({unit:'mm',format:'letter',compress:true,putOnlyUsedFonts:true});doc.setProperties({title:r.office_number+' · '+p.subject,author:name});
 for(const [style,key]of [['normal','regular'],['bold','bold']]){const file='Office-'+style+'.ttf';doc.addFileToVFS(file,fonts[key]);doc.addFont(file,'Office',style);}
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=19,A=W-2*M,B=H-22,ink=[24,53,68],navy=[16,55,70],teal=[8,112,124],muted=[76,102,113],rule=[209,224,227];let y=25;
 const font=(size,bold=false,color=ink)=>{doc.setFont('Office',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 function line(at){doc.setDrawColor(...rule);doc.setLineWidth(.3);doc.line(M,at,W-M,at);}
 function page(){doc.addPage();font(9,true,teal);doc.text(r.office_number,M,13);font(8,false,muted);doc.text('CORRESPONDENCIA INSTITUCIONAL',W-M,13,{align:'right'});line(17);y=25;}
 function ensure(h){if(y+h>B)page();}
 function para(s,{size=11,bold=false,color=ink,gap=4,width=A}={}){font(size,bold,color);const lines=doc.splitTextToSize(String(s),width),leading=size*.3528*1.43;if(lines.length*leading+gap<B-26)ensure(lines.length*leading+gap);for(const l of lines){ensure(leading);font(size,bold,color);doc.text(l,M,y);y+=leading;}y+=gap;}
 y=Math.max(22,window.SWLetterhead?.pdf(doc)||0)+5;
 para('CORRESPONDENCIA INSTITUCIONAL',{size:9,bold:true,color:teal,gap:6});para('OFICIO '+r.office_number,{size:22,bold:true,color:navy,gap:3});para(fmt(r.letter_date),{size:10,color:muted,gap:5});if(p.state==='Anulado')para('OFICIO ANULADO · No vigente',{size:10,bold:true,color:[150,65,65],gap:3});line(y);y+=8;
 para(p.recipient,{size:12,bold:true,color:navy,gap:1});for(const s of [p.recipientRole,p.institution].filter(Boolean))para(s,{size:10.5,gap:1});y+=4;para('Asunto: '+p.subject,{size:12,bold:true,color:navy,gap:6});
 for(const text of body(p))para(text);
 ensure(43);y+=4;para('Atentamente,',{size:11,gap:3});y+=17;doc.setDrawColor(...muted);doc.line(M,y,M+75,y);y+=6;para(p.signer,{size:11,bold:true,gap:1});para(role(p),{size:10.5,color:muted,gap:3});para(name,{size:10,color:muted,gap:4});if(p.copy)para('Cc: '+p.copy,{size:9,color:muted});
 if(r.attachments.length){ensure(20);y+=4;para('Anexos',{size:12,bold:true,color:teal,gap:2});for(const [i,a]of r.attachments.entries())para((i+1)+'. '+a.name+(a.type==='application/pdf'?' · PDF original adjunto por separado':' · Imagen incluida'),{size:9.5,gap:2});
  for(const [i,a]of r.attachments.entries()){const im=pics.get(a.id);if(!im)continue;page();para('Anexo '+(i+1)+' · '+a.name,{size:15,bold:true,color:navy,gap:6});const scale=Math.min(A/im.width,(B-y-3)/im.height);doc.addImage(im.data,im.type.toUpperCase()==='JPG'?'JPEG':'PNG',M,y,im.width*scale,im.height*scale);}
 }
 const total=doc.getNumberOfPages();for(let i=1;i<=total;i++){doc.setPage(i);line(H-16);font(8,false,muted);doc.text(r.office_number,M,H-10);font(8,true,teal);doc.text(i+' / '+total,W-M,H-10,{align:'right'});}
 doc.save(filename(r)+'.pdf');
}
async function word(r,name,images){
 const D=window.docx;if(!D?.Document)throw Error('No se cargó el generador Word. Actualice la página.');
 const {Document,Packer,Paragraph,TextRun,ImageRun,Footer,PageNumber,AlignmentType,BorderStyle}=D,p=r.payload,pics=await imagesFor(images),navy='103746',teal='08707C',muted='4C6671',ink='183544',rule='D0E1E5';
 const text=(s,o={})=>new TextRun({text:String(s),font:'Open Sans',size:22,color:ink,...o});
 const par=(s,o={})=>new Paragraph({children:[text(s,o.run)],spacing:{after:175,line:312},...o,run:undefined});
 const children=[...(await window.SWLetterhead?.word()||[]),par('CORRESPONDENCIA INSTITUCIONAL',{run:{size:18,bold:true,color:teal},spacing:{before:120,after:70},keepNext:true}),par('OFICIO '+r.office_number,{run:{size:42,bold:true,color:navy},spacing:{after:110},keepNext:true}),par(fmt(r.letter_date),{run:{size:20,color:muted},border:{bottom:{style:BorderStyle.SINGLE,size:6,color:rule,space:10}},spacing:{after:300},keepNext:true}),par(p.recipient,{run:{size:24,bold:true,color:navy},spacing:{after:75},keepNext:true})];
 if(p.state==='Anulado')children.push(par('OFICIO ANULADO · No vigente',{run:{bold:true,color:'964141',size:20}}));
 for(const s of [p.recipientRole,p.institution].filter(Boolean))children.push(par(s,{spacing:{after:65},keepNext:true}));children.push(par('Asunto: '+p.subject,{run:{size:24,bold:true,color:navy},spacing:{before:160,after:220},keepNext:true}));
 for(const s of body(p))for(const l of s.split('\n'))children.push(par(l));
 children.push(par('Atentamente,',{spacing:{before:130,after:150},keepNext:true}),par('________________________________',{spacing:{before:550,after:100},keepNext:true}),par(p.signer,{run:{bold:true,size:23},spacing:{after:75},keepNext:true}),par(role(p),{run:{color:muted,size:20},spacing:{after:65},keepNext:true}),par(name,{run:{color:muted,size:20},spacing:{after:180}}));if(p.copy)children.push(par('Cc: '+p.copy,{run:{size:18,color:muted}}));
 if(r.attachments.length){children.push(par('Anexos',{run:{size:24,bold:true,color:teal},keepNext:true}));for(const [i,a]of r.attachments.entries())children.push(par((i+1)+'. '+a.name+(a.type==='application/pdf'?' · PDF original adjunto por separado':' · Imagen incluida'),{run:{size:19,color:muted},spacing:{after:95}}));for(const [i,a]of r.attachments.entries()){const im=pics.get(a.id);if(!im)continue;const scale=Math.min(640/im.width,690/im.height);children.push(par('Anexo '+(i+1)+' · '+a.name,{pageBreakBefore:true,run:{size:28,bold:true,color:navy},keepNext:true}),new Paragraph({children:[new ImageRun({type:im.type,data:im.bytes,transformation:{width:Math.max(1,Math.round(im.width*scale)),height:Math.max(1,Math.round(im.height*scale))}})]}));}}
 const footer=new Footer({children:[new Paragraph({alignment:AlignmentType.RIGHT,border:{top:{style:BorderStyle.SINGLE,size:5,color:rule,space:6}},children:[text(r.office_number+' · ',{size:16,color:muted}),new TextRun({children:['Página ',PageNumber.CURRENT,' de ',PageNumber.TOTAL_PAGES],font:'Open Sans',size:16,color:teal})]})]});
 const doc=new Document({creator:name,title:r.office_number+' · '+p.subject,styles:{default:{document:{run:{font:'Open Sans',size:22,color:ink},paragraph:{spacing:{after:175,line:312}}}}},sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:1080,bottom:1080,left:1080,right:1080,footer:540}}},footers:{default:footer},children}]});
 const blob=await Packer.toBlob(doc),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename(r)+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
}
window.SWOfficesExport={pdf,word};
})();
