(()=>{'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ids=['av-asada','profile-asada','pl-asada','anc-asada','flow-asada','ab-asada','team-asada','ops-asada','nf-asada','sw-asada','ar-asada','assembly-asada','wh-asada','water-cloud-asada','quality-asada','lh-asada'];
let current=null,scope=null,bootPromise=Promise.resolve();
const active=()=>ids.map(id=>document.getElementById(id)).find(e=>e)?.value||'';
async function load(asada){
 await bootPromise;asada=asada??active();
 current=null;scope=null;
 const r=await fetch('/api/letterhead-data'+(asada?'?asada='+encodeURIComponent(asada):''),{credentials:'same-origin',cache:'no-store'});const d=await r.json();
 if(!r.ok)throw Error(d.error||'No se pudo consultar el membrete de la ASADA.');
 if(asada&&d.asada?.id!==asada)throw Error('El membrete no corresponde a la ASADA seleccionada.');
 if(active()&&active()!==asada)throw Error('La ASADA cambió durante la descarga. Intente de nuevo.');
 current=d.letterhead;scope=d.asada?.id;return current;
}
const lines=p=>[p.tax?'Cédula jurídica: '+p.tax:'',[p.phone?'Teléfono: '+p.phone:'',p.email||''].filter(Boolean).join(' · '),p.address||''].filter(Boolean);
function htmlFor(p){if(p.enabled===false)return '';return '<div class="asada-letterhead" style="display:flex;align-items:center;gap:18px;break-inside:avoid;border-bottom:2px solid #147780;padding-bottom:13px;margin-bottom:20px;color:#173747;font:10pt SWDocumentSans,DM Sans,Arial,sans-serif">'+(p.logo?'<img src="'+esc(p.logo)+'" alt="Logo de la ASADA" style="display:block;max-width:110px;max-height:72px;object-fit:contain">':'')+'<div><strong style="display:block;font-size:14pt;font-weight:700;line-height:1.25;margin-bottom:5px;overflow-wrap:anywhere">'+esc(p.name||'Nombre de la ASADA')+'</strong>'+lines(p).map(s=>'<div style="line-height:1.5;overflow-wrap:anywhere">'+esc(s)+'</div>').join('')+'</div></div>';}
function printTypography(){
 const f=window.SWDocumentFonts,fonts=f?'@font-face{font-family:SWDocumentSans;src:url(data:font/ttf;base64,'+f.regular+') format("truetype");font-weight:400;font-display:swap}@font-face{font-family:SWDocumentSans;src:url(data:font/ttf;base64,'+f.bold+') format("truetype");font-weight:600 900;font-display:swap}':'';
 return '<style>'+fonts+`@media print{
 body,body table,body .asada-letterhead{font-family:SWDocumentSans,Arial,sans-serif!important}
 body{background:white!important;color:#173747}
 body h1,body h2,body h3{color:#173747;break-after:avoid-page;page-break-after:avoid;line-height:1.24}
 body h1{font-weight:700;letter-spacing:-.018em}
 body h2,body h3{font-weight:700}
 body>header:has(>h1){border-bottom:1px solid #cbdfe3!important;border-left:3px solid #147780;padding:8px 0 12px 12px;margin:0 0 16px;break-inside:avoid}
 body>header:has(>h1)>h1{margin-top:0}
 body .asada-letterhead{border-bottom-color:#147780!important;break-inside:avoid;page-break-inside:avoid}
 body .asada-letterhead img{display:block!important;object-fit:contain}
 body :is(.asada-letterhead,thead,th){print-color-adjust:exact;-webkit-print-color-adjust:exact}
 body thead{display:table-header-group}
 body tfoot{display:table-footer-group}
 body tr{break-inside:avoid;page-break-inside:avoid}
 body th{background:#eaf3f4!important;color:#173747!important;border-bottom-color:#bbd3d9!important}
 body :is(td,th){overflow-wrap:anywhere}
 body p,body li{orphans:3;widows:3}
 body :is(.site-header,.sw-workspace-navigation,.portal-session,.whatsapp-float,.sw-support-float,.sw-workspace-nav-status,.sw-action-icon){display:none!important}
 }</style>`;
}
async function readyToPrint(d){
 if(!d)return;
 const jobs=[...d.images].map(im=>typeof im.decode==='function'?im.decode():Promise.resolve());
 if(d.fonts){jobs.push(d.fonts.load('400 10pt SWDocumentSans'),d.fonts.load('700 10pt SWDocumentSans'),d.fonts.ready);}
 let timer;try{await Promise.race([Promise.allSettled(jobs),new Promise(resolve=>{timer=setTimeout(resolve,2500);})]);}finally{clearTimeout(timer);}
}
async function printFrame(frame){
 if(!frame?.contentDocument||!frame.contentWindow)throw Error('No se pudo preparar el documento para imprimir.');
 await readyToPrint(frame.contentDocument);
 if(!frame.isConnected)throw Error('La vista de impresión ya no está disponible.');
 frame.contentWindow.focus();frame.contentWindow.print();
}
async function html(){return printTypography()+htmlFor(await load());}
function get(){if(!current)return null;if(active()&&scope!==active())throw Error('Actualice el membrete antes de descargar.');return current.enabled===false?null:current;}
function pdf(doc){const p=get();if(!p)return 0;const font=doc.getFont(),size=doc.getFontSize(),color=doc.getTextColor(),drawColor=doc.getDrawColor?.(),lineWidth=doc.getLineWidth?.();const x=19,width=doc.internal.pageSize.getWidth()-38;let tx=x,y=20,w=width;let family='helvetica';if(window.SWDocumentFonts){family='SWDocumentLetterhead';for(const [style,key]of [['normal','regular'],['bold','bold']]){const file=family+'-'+style+'.ttf';doc.addFileToVFS(file,window.SWDocumentFonts[key]);doc.addFont(file,family,style);}}
 if(p.logo){const props=doc.getImageProperties(p.logo),scale=Math.min(28/props.width,22/props.height);doc.addImage(p.logo,'PNG',x,14,props.width*scale,props.height*scale);tx+=34;w-=34;}
 doc.setFont(family,'bold');doc.setTextColor(16,55,70);doc.setFontSize(11);for(const l of doc.splitTextToSize(p.name||'ASADA',w)){doc.text(l,tx,y);y+=4.5;}
 doc.setFont(family,'normal');doc.setFontSize(8);for(const text of lines(p)){for(const l of doc.splitTextToSize(text,w)){doc.text(l,tx,y);y+=3.7;}}
 y=Math.max(y,38);doc.setDrawColor(205,224,226);doc.setLineWidth(.22);doc.line(x,y,width+x,y);doc.setDrawColor(20,119,128);doc.setLineWidth(.7);doc.line(x,y,x+Math.min(30,width),y);if(drawColor!==undefined)doc.setDrawColor(drawColor);if(lineWidth!==undefined)doc.setLineWidth(lineWidth);doc.setFont(font.fontName,font.fontStyle);doc.setFontSize(size);doc.setTextColor(color);return y+9;
}
async function word(asada){const p=await load(asada);if(p.enabled===false)return [];const {Paragraph,TextRun,ImageRun,TabStopType}=window.docx;const out=[];
 if(p.logo){const im=await new Promise((resolve,reject)=>{const x=new Image();x.onload=()=>resolve(x);x.onerror=()=>reject(Error('No se pudo leer el logo.'));x.src=p.logo;});const scale=Math.min(120/im.width,65/im.height);out.push(new Paragraph({keepNext:true,spacing:{after:120},children:[new ImageRun({type:'png',data:Uint8Array.from(atob(p.logo.split(',')[1]),c=>c.charCodeAt(0)),transformation:{width:Math.round(im.width*scale),height:Math.round(im.height*scale)}})]}));}
 out.push(new Paragraph({keepNext:true,spacing:{after:80},children:[new TextRun({text:p.name||'ASADA',bold:true,font:'Open Sans',size:26,color:'103746'})]}));
 lines(p).forEach((s,i,a)=>out.push(new Paragraph({keepNext:true,spacing:{after:i===a.length-1?260:60},children:[new TextRun({text:s,font:'Open Sans',size:18,color:'46636E'})]})));return out;
}
function excel(files){const p=get();if(!p)return files;const E=new TextEncoder(),D=new TextDecoder(),xml=s=>esc(s).replace(/&#39;/g,'&apos;'),ns='http://schemas.openxmlformats.org/';
 const read=n=>{const f=files.find(x=>x[0]===n);return f?typeof f[1]==='string'?f[1]:D.decode(f[1]):'';},write=(n,t)=>{const f=files.find(x=>x[0]===n);if(f)f[1]=t;else files.push([n,t]);};
 const wb=read('xl/workbook.xml'),prefix=wb.match(/<((?:\w+:)?)sheets\b/)?.[1]||'';let idx=1;while(files.some(x=>x[0]==='xl/worksheets/sheet'+idx+'.xml'))idx++;const rels=read('xl/_rels/workbook.xml.rels');let rid=1;while(new RegExp('Id="rId'+rid+'"').test(rels))rid++;
 write('xl/workbook.xml',wb.replace(/activeTab="\d+"/g,'activeTab="0"').replace(new RegExp('<'+prefix+'sheets>'),'<'+prefix+'sheets><'+prefix+'sheet xmlns:r="'+ns+'officeDocument/2006/relationships" name="Membrete ASADA" sheetId="'+idx+'" r:id="rId'+rid+'"/>'));
 write('xl/_rels/workbook.xml.rels',rels.replace('</Relationships>','<Relationship Id="rId'+rid+'" Type="'+ns+'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+idx+'.xml"/></Relationships>'));
 const contentName='[Content_Types].xml';let content=read(contentName).replace('</Types>','<Override PartName="/xl/worksheets/sheet'+idx+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
 const header=[p.name,...lines(p)].join('\n').slice(0,240).replace(/&/g,'&&');
 for(const f of files.filter(f=>/^xl\/worksheets\/sheet\d+\.xml$/.test(f[0]))){let t=typeof f[1]==='string'?f[1]:D.decode(f[1]);const pre=t.match(/<((?:\w+:)?)worksheet\b/)?.[1]||'';const h='<'+pre+'headerFooter><'+pre+'oddHeader>'+xml('&C&"Arial,Regular"&9'+header)+'</'+pre+'oddHeader></'+pre+'headerFooter>';t=t.replace(new RegExp('<'+pre+'headerFooter[\\s\\S]*?</'+pre+'headerFooter>'),'');if(new RegExp('<'+pre+'pageMargins\\b').test(t)){t=t.replace(new RegExp('<'+pre+'pageMargins[^>]*>'),m=>m.replace(/top="[^"]*"/,'top="1.2"').replace(/header="[^"]*"/,'header="0.3"'));}else{const margins='<'+pre+'pageMargins left="0.7" right="0.7" top="1.2" bottom="0.7" header="0.3" footer="0.3"/>';const setup=new RegExp('<'+pre+'pageSetup\\b');if(setup.test(t))t=t.replace(setup,m=>margins+m);else t=t.replace('</'+pre+'worksheet>',margins+'</'+pre+'worksheet>');}const before=new RegExp('<'+pre+'(?:drawing|legacyDrawing|legacyDrawingHF|extLst)\\b');if(before.test(t))t=t.replace(before,m=>h+m);else t=t.replace('</'+pre+'worksheet>',h+'</'+pre+'worksheet>');f[1]=t;}
 let styleIndex=0;let styles=read('xl/styles.xml');if(styles){const match=styles.match(/<((?:\w+:)?)cellXfs\b[^>]*count="(\d+)"/);if(match){styleIndex=Number(match[2]);const pre=match[1];styles=styles.replace(match[0],match[0].replace('count="'+styleIndex+'"','count="'+(styleIndex+1)+'"')).replace('</'+pre+'cellXfs>','<'+pre+'xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><'+pre+'alignment wrapText="1" vertical="center"/></'+pre+'xf></'+pre+'cellXfs>');write('xl/styles.xml',styles);}}
 if(!styles){styleIndex=1;write('xl/styles.xml','<styleSheet xmlns="'+ns+'spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');content=content.replace('</Types>','<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');}
 const rows=[p.name,...lines(p),'Documento generado a partir de la información registrada por la ASADA.'];
 let sheet='<worksheet xmlns="'+ns+'spreadsheetml/2006/main" xmlns:r="'+ns+'officeDocument/2006/relationships"><cols><col min="1" max="1" width="95" customWidth="1"/></cols><sheetData>'+rows.map((v,i)=>'<row r="'+(i+5)+'" ht="'+(Math.ceil(String(v).length/85)*18+10)+'" customHeight="1"><c r="A'+(i+5)+'" s="'+styleIndex+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c></row>').join('')+'</sheetData><pageMargins left="0.7" right="0.7" top="0.9" bottom="0.7" header="0.3" footer="0.3"/>';
 if(p.logo){const media='asada-letterhead.png',draw='asada-letterhead.xml';files.push(['xl/media/'+media,Uint8Array.from(atob(p.logo.split(',')[1]),c=>c.charCodeAt(0))]);const bytes=files.at(-1)[1],v=new DataView(bytes.buffer),w=v.getUint32(16),h=v.getUint32(20),scale=Math.min(180/w,60/h);const drawing='<xdr:wsDr xmlns:xdr="'+ns+'drawingml/2006/spreadsheetDrawing" xmlns:a="'+ns+'drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="'+Math.round(w*scale*9525)+'" cy="'+Math.round(h*scale*9525)+'"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="Logo ASADA"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="'+ns+'officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
 files.push(['xl/drawings/'+draw,drawing],['xl/drawings/_rels/'+draw+'.rels','<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/image" Target="../media/'+media+'"/></Relationships>'],['xl/worksheets/_rels/sheet'+idx+'.xml.rels','<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/drawing" Target="../drawings/'+draw+'"/></Relationships>']);
 sheet+='<drawing r:id="rId1"/>';if(!/Extension="png"/.test(content))content=content.replace('</Types>','<Default Extension="png" ContentType="image/png"/></Types>');content=content.replace('</Types>','<Override PartName="/xl/drawings/'+draw+'" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');}
 write(contentName,content);files.push(['xl/worksheets/sheet'+idx+'.xml',sheet+'</worksheet>']);return files;
}
async function print(){const h=await html();document.getElementById('asada-print-letterhead')?.remove();const node=document.createElement('div');node.id='asada-print-letterhead';node.innerHTML=h;node.style.display='none';const style=document.createElement('style');style.textContent='@media print{#asada-print-letterhead{display:block!important;break-inside:avoid}.asada-letterhead img{display:block!important}}';node.append(style);const target=document.querySelector('#nf-report:not([hidden]),#water-result,main')||document.body;target.prepend(node);await readyToPrint(document);window.print();}
window.SWLetterhead={load,get,pdf,word,html,htmlFor,excel,print,printFrame};
if(document.querySelector&&!ids.some(id=>document.getElementById(id))){bootPromise=(async()=>{try{const me=await fetch('/api/me',{credentials:'same-origin'});if(!me.ok)return;const user=await me.json();if(!user.admin)return;const r=await fetch('/api/panel-asadas',{credentials:'same-origin'});if(!r.ok)return;const d=await r.json();const box=document.createElement('section');box.className='water-panel';box.innerHTML='<label>ASADA para el membrete del documento<select id="lh-asada"><option value="">Seleccione la ASADA</option>'+d.asadas.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')+'</select></label><p>El documento utilizará el logo y los datos oficiales de la ASADA seleccionada.</p>';(document.querySelector('main .wrap,main')||document.body).prepend(box);}catch{}})();}

})();
