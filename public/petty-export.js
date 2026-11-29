const encoder=new TextEncoder();
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc=bytes=>{let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return(n^0xffffffff)>>>0;};
function zip(files){files=globalThis.SWLetterhead?.excel(files)||files;let offset=0;const chunks=[],central=[];for(const [name,data] of files){const n=encoder.encode(name),d=typeof data==='string'?encoder.encode(data):data,checksum=crc(d),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,checksum,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,d);const c=new Uint8Array(46+n.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,checksum,true);w.setUint32(20,d.length,true);w.setUint32(24,d.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=h.length+d.length;}const size=central.reduce((n,c)=>n+c.length,0),e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);return new Blob([...chunks,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
const download=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);};

const labels=['Fecha comprobante','Comprobante','Concepto','Responsable','Partida','Monto (CRC)','Estado','Fecha reintegro','Referencia reintegro','Observaciones'];
const monthNames=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const displayDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s.split('-').reverse().join('/'):s||'';
const amount=n=>Number(n||0).toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
export function reportData({name,year,rows,filters}){
 const data=rows.map(({payload:p})=>[p.date||'',p.reference||'',p.concept||'',p.responsible||'',p.part||'',Number(p.amount||0),p.reimbursed?'Reintegrado':'Pendiente',p.reimbursed?p.reimbursementDate||'':'',p.reimbursed?p.reimbursementReference||'':'',p.notes||'']);
 const total=key=>data.reduce((sum,r)=>sum+(key===null||r[6]===key?Math.round(r[5]*100):0),0)/100;
 return {name,year,filters:{...filters},data,totals:{pending:total('Pendiente'),reimbursed:total('Reintegrado'),total:total(null)},criteria:[['Año de registro',String(year)],['Fecha consultada',filters.dateBasis==='reimbursement'?'Fecha efectiva del reintegro':'Fecha del comprobante'],['Desde',displayDate(filters.from)||'Sin límite inferior'],['Hasta',displayDate(filters.to)||'Sin límite superior'],['Mes',monthNames[Number(filters.month)-1]||'Todos'],['Estado',({pending:'Pendiente',reimbursed:'Reintegrado'})[filters.status]||'Todos'],['Búsqueda',filters.query?.trim()||'Sin búsqueda']]};
}
const ns='http://schemas.openxmlformats.org/';
const col=i=>String.fromCharCode(65+i);
const styles='<styleSheet xmlns="'+ns+'spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF123B4B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
export function createPettyWorkbook(d){
 const sheets=[['Comprobantes',[labels,...d.data],[19,20,48,25,24,20,18,19,25,60]],['Resumen',[['Concepto','Información'],['ASADA',d.name],...d.criteria,['Registros',d.data.length],['Pendiente (CRC)',d.totals.pending],['Reintegrado (CRC)',d.totals.reimbursed],['Total (CRC)',d.totals.total]],[32,70]]];
 const files=[
 ['[Content_Types].xml','<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
 ['_rels/.rels','<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml','<workbook xmlns="'+ns+'spreadsheetml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels','<Relationships xmlns="'+ns+'package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+ns+'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId3" Type="'+ns+'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
 ['xl/styles.xml',styles]];
 sheets.forEach(([name,rows,widths],i)=>{const body=rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>{const ref=col(k)+(j+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'" s="'+(name==='Resumen'&&r[0]==='Registros'?0:2)+'"><v>'+v+'</v></c>':'<c r="'+ref+'" s="'+(j===0?1:0)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';}).join('')+'</row>').join('');
 files.push(['xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+ns+'spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData>'+(i===0?'<autoFilter ref="A1:J'+rows.length+'"/>':'')+'</worksheet>']);});
 return zip(files);
}
export function buildPettyPDF(d){
 const doc=new globalThis.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true});
 for(const [style,key] of [['normal','regular'],['bold','bold']]){const file='Petty-'+style+'.ttf';doc.addFileToVFS(file,globalThis.AsadaDiagnosticFonts[key]);doc.addFont(file,'Petty',style);}
 const w=297,m=13,bottom=190,usable=w-2*m,widths=[26,25,62,42,29,27,60],titles=['Fecha','Comprobante','Concepto / observaciones','Responsable / partida','Monto (CRC)','Estado','Reintegro / referencia'];
 const font=(size,bold=false)=>{doc.setFont('Petty',bold?'bold':'normal');doc.setFontSize(size);};
 const headerTable=()=>{doc.setFillColor(18,59,75);doc.rect(m,y,usable,9,'F');font(8,true);doc.setTextColor(255);let x=m;for(let i=0;i<widths.length;i++){doc.text(titles[i],x+2,y+5.5);x+=widths[i];}doc.setTextColor(29,48,59);y+=9;};
 let y=Math.max(16,globalThis.SWLetterhead?.pdf(doc)||0);
 font(19,true);doc.setTextColor(18,59,75);doc.text('Caja chica | Informe de consulta',m,y);y+=7;
 font(10,true);const n=doc.splitTextToSize(d.name,usable);doc.text(n,m,y);y+=n.length*4.3+2;
 font(9);for(const l of doc.splitTextToSize(d.criteria.map(([k,v])=>k+': '+v).join('  |  '),usable)){doc.text(l,m,y);y+=4.2;}y+=4;
 doc.setFillColor(234,245,245);doc.roundedRect(m,y,usable,15,2,2,'F');font(9,true);
 const summary=[['Registros',String(d.data.length)],['Pendiente (CRC)',amount(d.totals.pending)],['Reintegrado (CRC)',amount(d.totals.reimbursed)],['Total (CRC)',amount(d.totals.total)]];
 summary.forEach(([k,v],i)=>{const x=m+5+i*(usable/4);doc.text(k,x,y+5);font(12,true);doc.text(v,x,y+11);font(9,true);});y+=21;
 const newPage=()=>{doc.addPage();y=16;font(11,true);doc.setTextColor(18,59,75);const title=doc.splitTextToSize('Caja chica | '+d.name,usable);doc.text(title,m,y);y+=title.length*4.5+4;headerTable();};
 headerTable();
 d.data.forEach((r,i)=>{
  const values=[displayDate(r[0]),r[1],r[2]+(r[9]?'\nObs.: '+r[9]:''),r[3]+(r[4]?'\n'+r[4]:''),amount(r[5]),r[6],[displayDate(r[7]),r[8]].filter(Boolean).join('\n')];
  font(8.5);let lines=values.map((v,j)=>doc.splitTextToSize(String(v),widths[j]-4));let count=Math.max(...lines.map(l=>l.length),1);
  if(y+count*3.9+5>bottom&&count*3.9+5<bottom-25)newPage();
  while(count>0){if(y+9>bottom)newPage();const take=Math.min(count,Math.max(1,Math.floor((bottom-y-5)/3.9))),height=take*3.9+5;
   if(i%2===0){doc.setFillColor(244,248,249);doc.rect(m,y,usable,height,'F');}
   font(8.5);doc.setTextColor(29,48,59);let x=m;lines.forEach((l,j)=>{if(l.length)doc.text(l.slice(0,take),x+2,y+4.2,{lineHeightFactor:1.3});x+=widths[j];});
   doc.setDrawColor(210,224,230);doc.line(m,y+height,m+usable,y+height);y+=height;lines=lines.map(l=>l.slice(take));count-=take;if(count>0)newPage();
  }
 });
 const pages=doc.getNumberOfPages();for(let p=1;p<=pages;p++){doc.setPage(p);font(8);doc.setTextColor(93,112,121);doc.text('Informe de los comprobantes seleccionados · Montos en colones costarricenses',m,201);doc.text(p+' / '+pages,w-m,201,{align:'right'});}return doc;
}
const scripts=new Map();
function loadScript(url,ready){if(ready())return Promise.resolve();if(!scripts.has(url)){scripts.set(url,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>ready()?resolve():reject(Error('No se pudo inicializar el generador.'));s.onerror=()=>reject(Error('No se pudo cargar el generador PDF.'));document.head.append(s);}).catch(e=>{scripts.delete(url);throw e;}));}return scripts.get(url);}
export async function downloadPetty(format,context){
 const d=reportData(context);
 if(!d.data.length)throw Error('No hay comprobantes en la consulta.');
 if(format==='pdf')await Promise.all([loadScript('/assets/jspdf.umd.min.js',()=>globalThis.jspdf?.jsPDF),loadScript('/assets/diagnostic-fonts.js',()=>globalThis.AsadaDiagnosticFonts)]);
 await globalThis.SWLetterhead.load(context.asada);
 const file='Caja_chica_'+String(d.name).replace(/[^\p{L}\p{N}_-]/gu,'_')+'_'+(d.filters.from||d.year)+'_a_'+(d.filters.to||'sin_limite');
 if(format==='pdf')download(buildPettyPDF(d).output('blob'),file+'.pdf');else download(createPettyWorkbook(d),file+'.xlsx');
}
