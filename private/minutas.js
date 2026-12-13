(()=>{
'use strict';
const $=id=>document.getElementById(id),root=$('minutes-workspace'),status=s=>{$('minute-status').textContent=s;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica'}).format(new Date());
const dateLabel=s=>s?new Date(s+'T12:00:00Z').toLocaleDateString('es-CR',{timeZone:'UTC'}):'—';
let asada='',asadaName='',canEdit=false,rows=[],next=null,current=null,editing=null,busy=false,dirty=false;
let pdfToolsPromise;
function pdfTools(){
 if(!pdfToolsPromise)pdfToolsPromise=Promise.all(['/assets/jspdf.umd.min.js','/assets/minutes-fonts.js','/document-fonts.js?v=1','/letterhead.js?v=41'].map(src=>new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(Error('No se pudo cargar el formato PDF. Intente de nuevo.'));document.head.append(script);
 }))).catch(error=>{pdfToolsPromise=null;throw error;});
 return pdfToolsPromise;
}
async function api(name,body){const r=await fetch('/api/'+name,{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'No fue posible completar la operación.');return d;}
const ep=(name,extra={})=>name+'?'+new URLSearchParams({asada,...extra});
async function action(fn){if(busy)return;busy=true;const controls=[...root.querySelectorAll('button:not(#portal-logout):not(.sw-workspace-logout),select,input,textarea')].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);try{await fn();}catch(e){status(e.message);}finally{busy=false;controls.forEach(x=>x.disabled=false);}}
const discard=()=>!dirty||confirm('Hay cambios sin guardar. ¿Desea descartarlos?');
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
function hideEditor(){dirty=false;editing=null;$('minute-editor').hidden=true;}
function hideDetail(){current=null;$('minute-detail').hidden=true;}
function rowPerson(p={}){const el=document.createElement('div');el.className='minutes-repeat';el.innerHTML='<label>Nombre<input data-person="name" maxlength="160" value="'+esc(p.name||'')+'"></label><label>Institución / cargo (opcional)<input data-person="role" maxlength="160" value="'+esc(p.role||'')+'"></label><button type="button" data-remove>Quitar</button>';$('people').append(el);}
function rowAgreement(a={}){const el=document.createElement('div');el.className='minutes-repeat minutes-agreement-row';el.innerHTML='<label>Acuerdo / acción<input data-agreement="action" maxlength="1000" value="'+esc(a.action||'')+'"></label><label>Responsable<input data-agreement="responsible" maxlength="160" value="'+esc(a.responsible||'')+'"></label><label>Fecha límite<input data-agreement="due" type="date" value="'+esc(a.due||'')+'"></label><label>Estado<select data-agreement="status">'+['Pendiente','En proceso','Cumplido'].map(v=>'<option'+(a.status===v?' selected':'')+'>'+v+'</option>').join('')+'</select></label><button type="button" data-remove>Quitar</button>';$('agreements').append(el);}
function showEditor(r=null){if(!canEdit||!asada||!discard())return;hideDetail();editing=r;dirty=false;$('editor-title').textContent=r?'Editar minuta':'Nueva minuta';const f=$('minute-form');f.reset();$('people').replaceChildren();$('agreements').replaceChildren();const p=r?.payload||{date:today()};for(const key of ['type','visitor','date','time','subject','place','notes'])f.elements[key].value=p[key]||'';for(const a of p.participants||[])rowPerson(a);for(const a of p.agreements||[])rowAgreement(a);$('minute-editor').hidden=false;$('minute-editor').scrollIntoView({behavior:'smooth',block:'start'});f.elements.type.focus({preventScroll:true});}
function readRows(container,attr){return Array.from($(container).children).map(row=>Object.fromEntries([...row.querySelectorAll('[data-'+attr+']')].map(el=>[el.dataset[attr],el.value.trim()])));}
function drawList(){const q=$('search').value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),type=$('filter-type').value;const visible=rows.filter(r=>{const p=r.payload;const hay=[p.subject,p.visitor,p.type,p.notes,...p.participants.map(x=>x.name),...p.agreements.map(x=>x.action)].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return (!type||p.type===type)&&(!q||hay.includes(q));});
 $('rows').innerHTML=visible.length?visible.map(r=>{const p=r.payload;return '<article class="minutes-list-row"><div><span class="minutes-tag">'+esc(p.type)+'</span><h3>'+esc(p.subject)+'</h3><small>'+esc(dateLabel(p.date))+' · '+esc(p.visitor)+' · '+p.agreements.length+' acuerdo(s)'+(r.attachments.length?' · Con documento adjunto':'')+'</small></div><button type="button" data-open="'+esc(r.id)+'">Abrir minuta →</button></article>';}).join(''):'<p>No hay minutas que coincidan con esta búsqueda.</p>';
 $('more').hidden=next===null;
}
async function load(append=false){if(!asada){$('minute-list').hidden=true;$('new-minute').hidden=true;return;}const d=await api(ep('minutes-list',{year:$('filter-year').value,offset:append?next||0:0}));asadaName=d.asada.name;rows=append?[...rows,...d.rows]:d.rows;next=d.next;canEdit=d.canEdit;$('new-minute').hidden=!canEdit;$('minute-list').hidden=false;drawList();}
const info=(label,value)=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value||'—')+'</dd></div>';
function detail(r){hideEditor();current=r;const p=r.payload;const att=r.attachments||[];const table=(head,body)=>'<div class="minutes-table"><table><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x||'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 $('minute-detail').innerHTML='<div class="minutes-section-head"><div><span class="minutes-tag">'+esc(p.type)+'</span><h2>'+esc(p.subject)+'</h2><p class="minutes-help">Minuta guardada · Versión '+r.revision+'</p></div><div class="minutes-actions"><button type="button" data-pdf class="primary">Descargar PDF para firma</button>'+(canEdit?'<button type="button" data-edit>Editar</button>':'')+'<button type="button" data-close>Volver al registro</button></div></div><dl class="minutes-info">'+info('Visitante',p.visitor)+info('Fecha',dateLabel(p.date))+info('Hora',p.time)+info('Lugar',p.place)+'</dl><h3>Participantes</h3>'+(p.participants.length?table(['Nombre','Cargo o institución'],p.participants.map(x=>[x.name,x.role])):'<p>Sin participantes registrados.</p>')+'<h3>Anotaciones</h3><div class="minutes-notes">'+esc(p.notes||'Sin anotaciones.')+'</div><h3>Acuerdos y seguimiento</h3>'+(p.agreements.length?table(['Acuerdo / acción','Responsable','Fecha límite','Estado'],p.agreements.map(x=>[x.action,x.responsible,x.due?dateLabel(x.due):'',x.status])):'<p>Sin acuerdos registrados.</p>')+'<div class="minutes-attachments"><h3>Documentos firmados (opcional)</h3><p class="minutes-help">Puede conservar esta minuta como una nota digital. Si la imprimió y firmó, adjunte una copia que corresponda a la versión actual.</p>'+att.map(a=>'<div class="minutes-attachment-row"><div><strong>'+esc(a.name)+'</strong><br><small>Versión '+a.revision+(a.revision!==r.revision?' · El texto actual es una versión posterior':'')+'</small></div><a class="minutes-button" href="/api/'+ep('minutes-file',{id:r.id,file:a.id})+'">Descargar ↓</a></div>').join('')+(canEdit&&att.length<5?'<form id="signed-form" class="minutes-upload"><label>Adjuntar copia firmada de la versión '+r.revision+' (PDF, JPG o PNG · hasta 4 MB)<input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required></label><button type="submit" class="primary">Adjuntar</button></form>':'')+'</div>';
 $('minute-detail').hidden=false;$('minute-detail').scrollIntoView({behavior:'smooth',block:'start'});
}
async function pdf(r){
 await pdfTools();
 const C=window.jspdf?.jsPDF,fonts=window.SWMinutesFonts;
 if(!C||!fonts)throw Error('No se cargó el formato de la minuta. Intente de nuevo.');
 const doc=new C({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true}),p=r.payload,W=210,margin=19,edge=W-margin,width=W-margin*2,maxY=271;
 for(const [family,style,key] of [['MinutesSans','normal','regular'],['MinutesSans','bold','semibold'],['MinutesSerif','normal','title']]){
  const name='Minutes-'+key+'.ttf';doc.addFileToVFS(name,fonts[key]);doc.addFont(name,family,style);
 }
 const ink=[30,46,57],muted=[79,98,110],teal=[14,90,100],rule=[204,218,221],reference=r.id.slice(0,8).toUpperCase();
 let y=18,letterhead=null;
 try{letterhead=await window.SWLetterhead.load(asada);}catch{/* The ASADA name remains visible if a letterhead cannot load. */}
 const lh=letterhead?.enabled!==false?letterhead:null;
 const clean=v=>String(v??'').replace(/\r/g,'').normalize('NFC');
 const style=(size=10.5,bold=false,color=ink,family='MinutesSans')=>{doc.setFont(family,bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const wrap=(value,w=width,size=10.5,bold=false,color=ink,family='MinutesSans')=>{style(size,bold,color,family);return doc.splitTextToSize(clean(value)||'—',w);};
 const line=(x1,yy,x2=edge,color=rule)=>{doc.setDrawColor(...color);doc.setLineWidth(.22);doc.line(x1,yy,x2,yy);};
 const page=()=>{doc.addPage();style(8.2,true,muted);doc.text('MINUTA DE VISITA / REUNIÓN',margin,13);style(8,false,muted);doc.text(reference+' · Versión '+r.revision,edge,13,{align:'right'});line(margin,17);y=24;};
 const ensure=h=>{if(y+h>maxY)page();};
 const text=(value,{size=10.5,bold=false,color=ink,x=margin,w=width,lh:leading=5.1,family='MinutesSans'}={})=>{
  const ls=wrap(value,w,size,bold,color,family);for(const l of ls){ensure(leading);style(size,bold,color,family);doc.text(l,x,y);y+=leading;}
 };
 const section=(v)=>{ensure(17);y+=3;style(9,true,teal);doc.text(v,margin,y);line(margin,y+2.3);y+=9;};
 const field=(label,value,x,w,top)=>{
  style(8,true,muted);doc.text(label,x,top);
  const ls=wrap(value,w,10.3);for(let i=0;i<ls.length;i++)doc.text(ls[i],x,top+5+i*4.8);
  return 5+ls.length*4.8;
 };
 // Institutional letterhead, using the same ASADA profile but the new embedded typography.
 let headerX=margin,headerY=18,headerW=width,logoBottom=18;
 if(lh?.logo){try{const im=doc.getImageProperties(lh.logo),scale=Math.min(25/im.width,20/im.height);doc.addImage(lh.logo,'PNG',margin,13,im.width*scale,im.height*scale);headerX+=32;headerW-=32;logoBottom=13+im.height*scale;}catch{/* A damaged logo does not suppress the ASADA identification. */}}
 const name=lh?.name||asadaName||'ASADA';
 for(const l of wrap(name,headerW,12.2,true)){doc.text(l,headerX,headerY);headerY+=5.3;}
 if(lh){for(const value of [lh.tax?'Cédula jurídica: '+lh.tax:'',[lh.phone?'Teléfono: '+lh.phone:'',lh.email||''].filter(Boolean).join(' · '),lh.address||''].filter(Boolean)){for(const l of wrap(value,headerW,8.4,false,muted)){doc.text(l,headerX,headerY);headerY+=4;}}}
 y=Math.max(headerY,logoBottom)+4;line(margin,y,edge,teal);y+=13;
 doc.setProperties({title:'Minuta de visita · '+p.subject,author:name});
 text('Minuta de visita y reunión',{size:23,family:'MinutesSerif',lh:9.5});y+=1;
 style(8.6,false,muted);doc.text('Referencia: '+reference+'   |   Versión '+r.revision,margin,y);y+=8;
 section('01  ·  INFORMACIÓN GENERAL');
 text(p.subject,{size:12,bold:true,lh:5.8});y+=3;
 const gap=9,col=(width-gap)/2;
 // Compact two-column metadata; long values wrap independently.
 for(const pairs of [[['Tipo de visita',p.type],['Visitante / institución',p.visitor]],[['Fecha y hora',dateLabel(p.date)+(p.time?' · '+p.time:'')],['Lugar',p.place||'No indicado']]]){
  const heights=pairs.map((pair,i)=>5+wrap(pair[1],col,10.3).length*4.8);ensure(Math.max(...heights)+4);
  const top=y;for(let i=0;i<pairs.length;i++)field(...pairs[i],margin+i*(col+gap),col,top);y+=Math.max(...heights)+3;
 }
 section('02  ·  PARTICIPANTES');
 if(p.participants.length)for(const [i,x] of p.participants.entries()){
  const desc=x.name+(x.role?' · '+x.role:'');ensure(6);style(8.8,true,teal);doc.text(String(i+1).padStart(2,'0'),margin,y);text(desc,{x:margin+9,w:width-9,lh:5.1});
 }else text('Sin participantes registrados.',{color:muted});
 section('03  ·  ANOTACIONES');
 text(p.notes||'Sin anotaciones.',{lh:5.4});
 section('04  ·  ACUERDOS Y COMPROMISOS');
 if(p.agreements.length)for(const [i,x] of p.agreements.entries()){
  ensure(15);style(9,true,teal);doc.text(String(i+1).padStart(2,'0'),margin,y);
  text(x.action,{x:margin+9,w:width-9,lh:5.2});
  text('Responsable: '+(x.responsible||'Por definir')+'   |   Fecha límite: '+(x.due?dateLabel(x.due):'Por definir')+'   |   Estado: '+x.status,{x:margin+9,w:width-9,size:8.6,color:muted,lh:4.4});
  y+=4;
 }else text('Sin acuerdos registrados.',{color:muted});
 const signatures=p.participants.length?p.participants:[{name:'Nombre y firma',role:''},{name:'Nombre y firma',role:''}];
 // Keep the section title with the first signature row and provide enough actual writing space.
 const sigCols=signatures.length===3||signatures.length>=5?3:2,sigGap=sigCols===3?8:14,sigW=(width-sigGap*(sigCols-1))/sigCols;
 const signatureRow=start=>signatures.slice(start,start+sigCols).map(x=>({names:wrap(x.name,sigW,9.5,true),roles:x.role?wrap(x.role,sigW,8.3,false,muted):[]}));
 const signatureHeight=group=>30+Math.max(...group.map(g=>g.names.length*4.4+g.roles.length*4));
 ensure(12+signatureHeight(signatureRow(0)));section('05  ·  FIRMAS DE LAS PERSONAS PARTICIPANTES');
 for(let i=0;i<signatures.length;i+=sigCols){
  const group=signatureRow(i),rowH=signatureHeight(group);ensure(rowH);
  for(const [j,g] of group.entries()){
   const x=margin+j*(sigW+sigGap);let sy=y+20;line(x,sy,x+sigW,[127,146,153]);sy+=5;
   style(9.5,true);for(const nameLine of g.names){doc.text(nameLine,x,sy);sy+=4.4;}
   style(8.3,false,muted);for(const roleLine of g.roles){doc.text(roleLine,x,sy);sy+=4;}
  }y+=rowH;
 }
 const count=doc.internal.getNumberOfPages();for(let i=1;i<=count;i++){
  doc.setPage(i);line(margin,282);style(8,false,muted);doc.text('Página '+i+' de '+count,edge,287,{align:'right'});
 }
 doc.save('Minuta_'+p.date+'_'+r.id.slice(0,8)+'_v'+r.revision+'.pdf');
}
$('new-minute').addEventListener('click',()=>showEditor());$('cancel-editor').addEventListener('click',()=>{if(discard())hideEditor();});
$('add-person').addEventListener('click',()=>{if($('people').children.length<30){rowPerson();dirty=true;}});
$('add-agreement').addEventListener('click',()=>{if($('agreements').children.length<30){rowAgreement();dirty=true;}});
$('minute-form').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(b){b.closest('.minutes-repeat').remove();dirty=true;}});
$('minute-form').addEventListener('input',()=>{dirty=true;});
$('minute-form').addEventListener('submit',e=>{e.preventDefault();if(busy)return;const f=e.currentTarget,p=Object.fromEntries(new FormData(f));p.participants=readRows('people','person').filter(x=>x.name||x.role);p.agreements=readRows('agreements','agreement').filter(x=>x.action||x.responsible||x.due||x.status!=='Pendiente');action(async()=>{const d=await api('minutes-save',{asada,payload:p,...(editing?{id:editing.id,version:editing.version}:{})});hideEditor();detail(d.record);try{await load();status('Minuta guardada correctamente.');}catch{status('Minuta guardada. Pulse Actualizar para refrescar el registro.');}});});
$('rows').addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b){const r=rows.find(x=>x.id===b.dataset.open);if(r&&discard())detail(r);}});
$('minute-detail').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!current)return;if(b.hasAttribute('data-close'))hideDetail();else if(b.hasAttribute('data-edit'))showEditor(current);else if(b.hasAttribute('data-pdf'))action(async()=>{await pdf(current);status('PDF descargado.');});});
$('minute-detail').addEventListener('submit',e=>{if(e.target.id!=='signed-form'||!current)return;e.preventDefault();const file=e.target.elements.file.files[0],r=current;action(async()=>{if(!file?.size||file.size>4*1048576||!['application/pdf','image/jpeg','image/png'].includes(file.type))throw Error('Adjunte un PDF, JPG o PNG de hasta 4 MB.');const response=await fetch('/api/'+ep('minutes-upload',{id:r.id,version:r.version}),{method:'POST',headers:{'Content-Type':file.type},body:file,credentials:'same-origin'});const d=await response.json();if(!response.ok)throw Error(d.error||'No se pudo adjuntar.');detail(d.record);try{await load();status('Documento firmado guardado.');}catch{status('Documento firmado guardado. Pulse Actualizar para refrescar el registro.');}});});
$('search').addEventListener('input',drawList);$('filter-type').addEventListener('change',drawList);$('filter-year').addEventListener('change',()=>action(async()=>{hideDetail();await load();}));
$('more').addEventListener('click',()=>action(()=>load(true)));$('reload').addEventListener('click',()=>{if(discard())action(async()=>{hideDetail();hideEditor();await load();status('Información actualizada.');});});
$('sw-asada').addEventListener('change',()=>{if(!discard()){$('sw-asada').value=asada;return;}action(async()=>{asada=$('sw-asada').value;hideDetail();hideEditor();rows=[];next=null;$('minute-list').hidden=true;$('new-minute').hidden=true;await load();status('Información cargada.');});});
(async()=>{try{const d=await api('minutes-asadas');canEdit=d.canEdit;$('sw-asada').innerHTML='<option value="">Seleccione una ASADA</option>'+d.asadas.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');asada=d.asadas.length===1?d.asadas[0].id:'';$('sw-asada').value=asada;$('controls').hidden=false;for(const option of $('minute-form').elements.type.options){if(option.value)$('filter-type').add(new Option(option.text,option.value));}const y=Number(today().slice(0,4));for(let n=y+1;n>=y-12;n--)$('filter-year').add(new Option(n,n));await load();status(asada?'Información cargada.':'Seleccione una ASADA para comenzar.');}catch(e){status(e.message);}})();
})();
