import {followupView,caseStates} from './morosidad-model.js';
import {createArrearsWorkbook} from './morosidad-excel.js';
const root=document.getElementById('arrears'),$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>exploring?'2026-09-30':new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}),money=n=>n===null||n===undefined?'Sin monto registrado':'₡'+Number(n).toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
const exploring=Boolean(document.getElementById('example-return'));
if(exploring){
 document.getElementById('ar-asada').closest('label').hidden=true;
 for(const id of ['ar-export', 'ar-pdf', 'ar-history'])document.getElementById(id).hidden=true;
}

let asada='',name='',records=[],canEdit=false,busy=false,tab='cases',editing=null,parent='';const status=s=>$('ar-status').textContent=s;
async function api(route,input){if(exploring){if(input)throw Error('El ejemplo es de consulta.');return (await import('./asada-ejemplo.js?v=2')).exampleData(route);}const r=await fetch('/api/'+route,{method:input?'POST':'GET',credentials:'same-origin',headers:input?{'Content-Type':'application/json'}:{},body:input?JSON.stringify(input):undefined});let d;try{d=await r.json();}catch{throw Error('No se pudo leer la respuesta de la plataforma.');}if(!r.ok)throw Error(d.error||'No se pudo completar la operación.');return d;}
function lock(on){busy=on;root.querySelectorAll('button:not(#portal-logout):not(.sw-workspace-logout),input,select,textarea').forEach(el=>el.disabled=on);}
const button=(label,action,id)=>'<button class="button outline" type="button" data-action="'+action+'" data-id="'+id+'">'+label+'</button>';
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+heads.length+'">No hay registros con estos filtros.</td></tr>')+'</tbody></table>';
const view=()=>followupView(records,today(),{search:$('ar-search').value,state:$('ar-state').value});
const person=r=>{const p=records.find(x=>x.id===r.parent_id)?.payload;return p?esc(p.code+' · '+p.name):'Abonado';};
const sentFor=ids=>records.filter(r=>r.kind==='notice_sent'&&ids.has(r.parent_id)).sort((a,b)=>b.payload.date.localeCompare(a.payload.date));
const pdfLink=r=>'<a class="button outline" href="/api/arrears-notice-file?'+esc(new URLSearchParams({asada,id:r.id}).toString())+'">Descargar PDF</a>';
const sentTable=rows=>table(['Abonado','Oficio o referencia','Fecha de envío','Respaldo'],rows.map(r=>[person(r),esc(r.payload.office),esc(r.payload.date),pdfLink(r)+' '+button('Ver expediente','detail',r.parent_id)]));
function content(v){
 if(tab==='sent')return sentTable(sentFor(new Set(v.cases.map(r=>r.id))));
 const latest=new Map();for(const n of sentFor(new Set(v.cases.map(r=>r.id))))if(!latest.has(n.parent_id))latest.set(n.parent_id,n);
 return table(['Abonado','Estado','Próximo seguimiento','Última notificación','Acciones'],v.cases.map(r=>{
  const p=r.payload,last=latest.get(r.id);
  return [esc(p.code)+' · '+esc(p.name)+(p.sector?'<small>'+esc(p.sector)+'</small>':''),esc(p.state)+(p.responsible?'<small>'+esc(p.responsible)+'</small>':''),esc(p.state==='Resuelto'?'—':r.nextDate||'Por definir')+(r.overdue?'<small class="overdue">Vencido</small>':''),last?esc(last.payload.date)+'<small>'+esc(last.payload.office)+'</small>':'Sin respaldo registrado',button('Ver expediente','detail',r.id)];
 }));
}
function draw(){
 $('ar-return').href=exploring?'panel-gestion.html':'panel-gestion.html?asada='+encodeURIComponent(asada);
 root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
 $('ar-new').hidden=!canEdit||!asada||tab==='sent';$('ar-content').innerHTML=content(view());
}
function close(){editing=null;parent='';$('ar-editor').hidden=true;$('ar-editor').innerHTML='';}
async function load(){lock(true);try{close();records=[];canEdit=false;if(!asada){draw();status('Seleccione una ASADA.');return;}const d=await api('arrears-data?asada='+encodeURIComponent(asada));records=d.records;name=d.asada.name;canEdit=d.canEdit;$('ar-role').textContent=canEdit?'Administración: completa los expedientes y registra el seguimiento.':'Junta Directiva: consulta, seguimiento y descargas.';draw();status(exploring?'Expedientes ficticios al 30 de setiembre de 2026.':'Información cargada desde la nube.');}catch(e){records=[];canEdit=false;draw();status(e.message);}finally{lock(false);}}
const field=(k,label,value='',type='text',required=false,readonly=false)=>'<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+' '+(readonly?'readonly':'')+' '+(type==='number'?'min="0.01" max="1000000000000" step="0.01"':'maxlength="'+({code:80,name:160,phone:50,email:254,sector:160,responsible:160,reference:160}[k]||254)+'"')+'></label>';
const text=(k,label,value='')=>'<label>'+label+'<textarea name="'+k+'" maxlength="'+(k==='next'?1000:1500)+'" rows="3">'+esc(value)+'</textarea></label>';
const select=(k,label,choices,val)=>'<label>'+label+'<select name="'+k+'">'+choices.map(c=>'<option value="'+esc(c)+'" '+(c===val?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>';
function open(kind,r=null,parentId=''){
 if(!canEdit||!asada)return;editing=r;parent=r?.parent_id||parentId;const p=r?.payload||{};let html='';
 if(kind==='subscriber'){
  html=field('code','Número de abonado',p.code||'','text',true,!!r)+field('name','Nombre del abonado',p.name||'','text',true)+field('date','Fecha de apertura del seguimiento',p.date||today(),'date',true);
  for(const [k,l]of [['phone','Teléfono'],['email','Correo'],['sector','Comunidad o sector'],['responsible','Persona responsable del seguimiento']])html+=field(k,l,p[k]||'',k==='email'?'email':'text');
  html+=select('state','Estado del expediente',caseStates,p.state||'Pendiente')+field('nextDate','Próxima fecha de seguimiento',p.nextDate||'','date')+text('reason','¿Qué explicó el abonado sobre su situación?',p.reason||'')+text('note','Antecedentes y observaciones',p.note||'');
 }else{
  const cases=records.filter(x=>x.kind==='subscriber');if(!cases.length){status('Agregue primero el nombre y número de abonado.');return;}
  html='<label>Abonado<select name="parent" '+(r||parent?'disabled':'')+' required><option value="">Seleccione un abonado</option>'+cases.map(d=>'<option value="'+d.id+'" '+(d.id===parent?'selected':'')+'>'+esc(d.payload.code+' · '+d.payload.name)+'</option>').join('')+'</select></label>';
  html+=field('date','Fecha del contacto o acuerdo',p.date||today(),'date',true)+field('responsible','Persona que realizó la gestión',p.responsible||'','text',true);
  if(kind==='collection')html+=select('channel','Medio de contacto',['Llamada','Correo','Visita','WhatsApp','Otro'],p.channel||'Llamada')+text('result','¿Qué se conversó y cuál fue el resultado?',p.result||'')+text('next','¿Qué se hará después?',p.next||'')+field('nextDate','Próxima fecha de seguimiento',p.nextDate||'','date');
  else html+=field('due','Fecha comprometida',p.due||'','date',true)+text('note','¿A qué se comprometió el abonado?',p.note||'')+field('amount','Monto acordado en colones (opcional)',p.amount??'','number')+select('state','Estado del compromiso',['Pendiente','Cumplido','Incumplido','Cancelado'],p.state||'Pendiente')+field('reference','Referencia o respaldo (opcional)',p.reference||'');
 }
 $('ar-editor').hidden=false;$('ar-editor').innerHTML='<form id="ar-form" data-kind="'+kind+'"><fieldset><legend>'+esc({subscriber:'Ficha del abonado',collection:'Registrar gestión de cobro',promise:'Compromiso y seguimiento'}[kind])+'</legend><div class="fields">'+html+'</div><div class="actions"><button type="submit" class="button primary">Guardar en la nube</button><button type="button" id="ar-cancel" class="button outline">Cancelar</button></div><p id="ar-form-error" role="alert"></p></fieldset></form>';if(kind==='collection')$('ar-form').elements.result.required=true;if(kind==='promise')$('ar-form').elements.note.required=true;$('ar-editor').scrollIntoView({behavior:'smooth',block:'start'});
}
function savedNotices(r){
 const saved=records.filter(x=>x.parent_id===r.id&&x.kind==='notice').sort((a,b)=>b.payload.date.localeCompare(a.payload.date));
 return '<h3>Oficios de cobro guardados</h3>'+table(['Oficio','Tipo','Fecha','Acciones'],saved.map(n=>[esc(n.payload.office),esc(n.payload.level),esc(n.payload.date),(canEdit?button('Abrir oficio','notice-edit',n.id):'')+button('Imprimir o guardar PDF','notice-print',n.id)]));
}
function detail(r,confirmation=''){
 const p=r.payload,editor=$('ar-editor');
 close();editor.hidden=false;
 const history=records.filter(x=>x.parent_id===r.id&&['collection','promise','notice_sent'].includes(x.kind)).sort((a,b)=>b.payload.date.localeCompare(a.payload.date));
 const timeline=table(['Fecha','Tipo','Detalle','Acciones'],history.map(x=>{
  const q=x.payload;
  if(x.kind==='notice_sent')return [esc(q.date),'Notificación enviada',esc(q.office),pdfLink(x)];
  if(x.kind==='collection')return [esc(q.date),'Gestión · '+esc(q.channel),esc(q.result)+(q.next?'<small>Próximo paso: '+esc(q.next)+(q.nextDate?' · '+esc(q.nextDate):'')+'</small>':''),canEdit?button('Editar','edit',x.id):''];
  return [esc(q.date),'Compromiso',esc(q.note)+'<small>'+esc(q.state)+' · Plazo: '+esc(q.due)+' · '+esc(money(q.amount))+'</small>',canEdit?button('Editar','edit',x.id):''];
 }));
 editor.innerHTML='<h2>'+esc(p.name)+' · Abonado '+esc(p.code)+'</h2>'+
 (confirmation?'<p role="status" tabindex="-1" id="ar-notice-confirmation"><strong>'+esc(confirmation)+'</strong></p>':'')+
 '<p>'+esc(p.state)+' · Responsable: '+esc(p.responsible||'Por asignar')+'</p>'+
 (p.phone||p.email?'<p>'+esc([p.phone,p.email].filter(Boolean).join(' · '))+'</p>':'')+
 (p.reason||p.note?'<p>'+esc([p.reason,p.note].filter(Boolean).join(' · '))+'</p>':'')+
 '<div class="actions">'+(canEdit?button('Registrar seguimiento','contact',r.id)+button('Adjuntar notificación enviada','notice-upload',r.id)+button('Editar ficha','edit',r.id):'')+'<button id="ar-cancel" class="button outline">Cerrar expediente</button></div>'+
 (document.getElementById('billing-access')?'<p><a class="button outline" href="/facturacion.html?'+esc(new URLSearchParams({asada,subscriber:p.code}).toString())+'">Consultar saldo de facturación</a></p>':'')+
 '<div id="ar-sent-inline"></div><h3>Historial del expediente</h3><div class="scroll">'+timeline+'</div>'+
 '<details><summary>Oficios guardados y compromisos</summary><div class="actions">'+(canEdit?button('Preparar oficio','notice',r.id)+button('Agregar compromiso','promise',r.id):'')+'</div><div class="scroll">'+savedNotices(r)+'</div></details>';
 editor.scrollIntoView({behavior:'smooth',block:'start'});
}
const notices=[
 ['I Notificación de cobro','Por medio del presente oficio, la Administración de esta ASADA le comunica que, según el registro de facturación, el servicio de agua identificado en este documento presenta un saldo pendiente.\n\nLe solicitamos revisar el detalle y comunicarse con la Administración para coordinar el pago. Si ya lo efectuó o identifica alguna diferencia, puede presentar el comprobante o solicitar la revisión de su cuenta.'],
 ['II Notificación de cobro','En seguimiento a la primera notificación de cobro, le informamos que, a la fecha de emisión de este oficio, nuestros registros muestran un saldo pendiente para el servicio de agua indicado.\n\nLe solicitamos comunicarse con la Administración para confirmar el estado de su cuenta y coordinar la regularización del saldo. Si ya realizó el pago, puede presentar el comprobante para su verificación.'],
 ['III Notificación de cobro','En seguimiento a las notificaciones de cobro anteriores, la Administración de esta ASADA le comunica que el saldo detallado en este oficio continúa pendiente según el registro de facturación.\n\nLe solicitamos atender esta comunicación y contactar a la Administración a la mayor brevedad para revisar el estado de la cuenta y coordinar su regularización. Si ya realizó el pago o tiene alguna observación sobre el saldo, puede aportar la documentación correspondiente para su revisión.']
];
function openNotice(r,saved=null){
 if(!canEdit||r.kind!=='subscriber')return;
 close();const p=r.payload,editor=$('ar-editor');editor.hidden=false;
 editor.innerHTML='<h2>Preparar notificación de cobro</h2><p>Revise el saldo con el registro de facturación antes de imprimir. Seleccione II o III solo si ya realizó las gestiones anteriores.</p><form id="ar-notice-form"><div class="fields">'+
 select('level','Tipo de notificación',notices.map(([title])=>title),notices[0][0])+field('office','Número de oficio (ej.: ASADA-ADM-001-2026)','','text',true)+field('place','Lugar de emisión','','text',true)+field('date','Fecha de emisión',today(),'date',true)+field('code','Número de abonado o paja',p.code,'text',true)+field('name','Nombre del propietario',p.name,'text',true)+field('ownerId','Cédula del propietario','','text',true)+field('amount','Saldo verificado (₡)','','number')+field('period','Períodos pendientes')+field('contact','Contacto de la ASADA para consultas')+field('signer','Nombre de quien firma','','text',true)+select('role','Cargo',['Administración','Representante legal','Otro cargo autorizado'],'Administración')+text('body','Texto de la notificación',notices[0][1])+
 '</div><div class="actions"><button class="button primary" type="submit" value="save">Guardar en la nube</button><button class="button outline" type="submit" value="print">Imprimir o guardar PDF</button>'+button('Volver al expediente','detail',r.id)+'</div><p id="ar-notice-feedback" role="alert"></p></form>';
 const f=$('ar-notice-form');f.dataset.parent=r.id;
 if(saved){f.dataset.id=saved.id;f.dataset.version=saved.version;for(const [k,v] of Object.entries(saved.payload))if(f.elements[k])f.elements[k].value=v??'';}
 f.elements.level.addEventListener('change',()=>{f.elements.body.value=notices.find(([title])=>title===f.elements.level.value)[1];});editor.scrollIntoView({behavior:'smooth',block:'start'});
}
async function printNotice(p){
 let heading='';try{heading=await window.SWLetterhead.html();}catch{/* Print with the ASADA name when the letterhead is unavailable. */}
 const date=new Intl.DateTimeFormat('es-CR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(p.date+'T00:00:00Z'));
 const fields=[['Servicio N.º',p.code],['Saldo pendiente',p.amount!=null&&p.amount!==''?money(p.amount):''],['Períodos pendientes',p.period]];
 const frame=document.createElement('iframe');$('ar-notice-print')?.remove();frame.id='ar-notice-print';frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0';frame.title=p.level;
 frame.onload=async()=>{await window.SWLetterhead.printFrame(frame);};
 frame.srcdoc='<!doctype html><html lang="es"><meta charset="utf-8"><title>'+esc('Oficio '+p.office+' · '+p.level)+'</title><style>@page{size:A4;margin:20mm 23mm}body{font:11pt/1.45 Arial,sans-serif;color:#182833}header{text-align:right;margin:0 0 22pt}h1{font-size:12pt;margin:16pt 0}address{font-style:normal}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 10pt}dl{background:#f5f7f8;padding:9pt 12pt;margin:0 0 14pt}dl div{display:grid;grid-template-columns:10em 1fr;gap:8pt}dt{font-weight:bold}dd{margin:0;overflow-wrap:anywhere}.signature{margin-top:12pt;break-inside:avoid}.line{border-top:1px solid;width:70mm;margin-top:29pt;padding-top:5pt}</style><body>'+
 (heading||'<p><strong>'+esc(name)+'</strong></p>')+
 '<header>'+esc(p.place)+', '+esc(date)+'<br><strong>Oficio N.º '+esc(p.office)+'</strong></header>'+
 '<address><strong>'+esc(p.name)+'</strong><br>Cédula: '+esc(p.ownerId)+'</address>'+
 '<h1>Asunto: '+esc(p.level)+'</h1><p>Reciba un cordial saludo.</p>'+
 '<dl>'+fields.filter(([,v])=>v).map(([l,v])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+
 '<p>'+esc(p.body)+'</p>'+(p.contact?'<p><strong>Contacto de la Administración:</strong> '+esc(p.contact)+'</p>':'')+
 '<div class="signature">Atentamente,<div class="line"><strong>'+esc(p.signer)+'</strong><br>'+esc(p.role)+'<br>'+esc(name)+'</div></div></body></html>';
 document.body.appendChild(frame);
}
function openSent(r){
 if(!canEdit||r.kind!=='subscriber')return;
 const editor=$('ar-sent-inline');
 editor.innerHTML='<h3>Adjuntar notificación enviada</h3><p>Subí el PDF que entregaste al abonado.</p><form id="ar-sent-form"><div class="fields">'+field('office','Número de oficio o referencia','','text',true)+field('date','Fecha de envío',today(),'date',true)+'<label>PDF de respaldo (hasta 3 MB)<input name="pdf" type="file" accept="application/pdf,.pdf" required></label></div><div class="actions"><button type="submit" class="button primary">Guardar envío y PDF</button>'+button('Cancelar','detail',r.id)+'</div><p id="ar-sent-feedback" role="alert"></p></form>';
 $('ar-sent-form').dataset.parent=r.id;editor.scrollIntoView({behavior:'smooth',block:'start'});
}
async function saveSent(f){
 const owner=records.find(r=>r.id===f.dataset.parent&&r.kind==='subscriber');if(!owner||!canEdit)return;
 const feedback=$('ar-sent-feedback'),file=f.elements.pdf.files[0];
 if(!file||file.size>3*1024*1024){feedback.textContent='Adjunte un PDF de hasta 3 MB.';return;}
 const office=f.elements.office.value.trim();if(!office){feedback.textContent='Indique el número de oficio o referencia.';return;}
 const query=new URLSearchParams({asada,parent:owner.id,office,date:f.elements.date.value});
 lock(true);feedback.textContent='Guardando respaldo…';
 try{
  const response=await fetch('/api/arrears-notice-upload?'+query,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/pdf'},body:file});
  const data=await response.json().catch(()=>null);if(!response.ok||!data?.record)throw Error(data?.error||'No se pudo guardar el PDF de respaldo.');
  records.push(data.record);draw();detail(owner,'Notificación enviada y respaldo guardados.');$('ar-notice-confirmation')?.focus({preventScroll:true});
 }catch(e){feedback.textContent=e.message;}finally{lock(false);}
}
root.addEventListener('submit',async e=>{if(e.target.id==='ar-sent-form'){e.preventDefault();if(!busy)await saveSent(e.target);return;}if(e.target.id==='ar-notice-form'){e.preventDefault();if(busy)return;const feedback=$('ar-notice-feedback');feedback.textContent='';const p=Object.fromEntries(new FormData(e.target));if(![p.office,p.place,p.code,p.name,p.ownerId,p.signer,p.body].every(v=>v?.trim())){feedback.textContent='Complete el número de oficio, lugar de emisión, datos del propietario, texto y firma.';return;}lock(true);try{
 if(e.submitter?.value==='print'){await printNotice(p);status('Notificación preparada. No se envió ni se registró como entregada.');}
 else{const f=e.target,{parent,id,version}=f.dataset;const owner=records.find(x=>x.id===parent&&x.kind==='subscriber');if(!owner)throw Error('No se encontró el expediente del abonado.');
 feedback.textContent='Guardando oficio…';
 p.amount=p.amount===''?null:Number(p.amount);
 const {record}=await api('arrears-save',{asada,kind:'notice',parent,payload:p,...(id?{id,version:Number(version)}:{})});
 const index=records.findIndex(x=>x.id===record.id);
 if(index<0)records.push(record);else records[index]=record;
 const confirmation='Oficio '+record.payload.office+' guardado en la nube.';
 detail(owner,confirmation);$('ar-notice-confirmation')?.focus({preventScroll:true});status(confirmation);}
 }catch(error){feedback.textContent=error.message;status(error.message);}finally{lock(false);}return;}if(e.target.id!=='ar-form')return;e.preventDefault();if(busy)return;const f=e.target,kind=f.dataset.kind,p=Object.fromEntries(new FormData(f)),r=editing,par=parent||p.parent;delete p.parent;if(kind==='promise')p.amount=p.amount===''?null:Number(p.amount);lock(true);try{await api('arrears-save',{asada,kind,parent:par,id:r?.id,version:r?.version,payload:p});await load();const owner=records.find(x=>x.kind==='subscriber'&&x.id===(kind==='subscriber'?r?.id:par));if(owner)detail(owner,'Seguimiento guardado en la nube.');status('Seguimiento guardado en la nube.');}catch(error){status(error.message);if($('ar-form-error'))$('ar-form-error').textContent=error.message;}finally{lock(false);}});
function exportRows(){const v=view(),date=s=>s?new Date(s+'T00:00:00Z'):'';if(tab==='sent')return [['Abonado','Nombre','Oficio o referencia','Fecha de envío'],...sentFor(new Set(v.cases.map(r=>r.id))).map(r=>{const p=records.find(x=>x.id===r.parent_id).payload;return [p.code,p.name,r.payload.office,date(r.payload.date)];})];if(tab==='cases')return [['Número de abonado','Nombre','Teléfono','Correo','Comunidad','Fecha de apertura','Situación explicada','Estado','Responsable','Próximo seguimiento','Último contacto','Resultado del último contacto','Observaciones'],...v.cases.map(r=>{const p=r.payload;return [p.code,p.name,p.phone,p.email,p.sector,date(p.date),p.reason,p.state,p.responsible,date(r.nextDate),date(r.lastContact?.payload.date),r.lastContact?.payload.result||'',p.note];})];const ids=new Set(v.cases.map(r=>r.id)),kind=tab==='contacts'?'collection':'promise',list=records.filter(r=>r.kind===kind&&ids.has(r.parent_id));return [tab==='contacts'?['Número de abonado','Nombre','Fecha','Medio','Responsable','Resultado','Próximo paso','Fecha de seguimiento']:['Número de abonado','Nombre','Fecha del acuerdo','Plazo','Compromiso','Monto opcional en colones','Estado','Responsable','Referencia'],...list.map(r=>{const d=records.find(d=>d.id===r.parent_id).payload,p=r.payload;return [d.code,d.name,...(kind==='collection'?[date(p.date),p.channel,p.responsible,p.result,p.next,date(p.nextDate)]:[date(p.date),date(p.due),p.note,p.amount,p.state,p.responsible,p.reference])];})];}
async function downloadExcel(){await window.SWLetterhead.load();const blob=createArrearsWorkbook(exportRows(),'Seguimiento de morosidad'),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Seguimiento_morosidad_'+tab+'_'+today()+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);status('Excel descargado con los filtros seleccionados.');}
async function print(){const membrete=await window.SWLetterhead.html();const v=view(),frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0';frame.title='Informe de seguimiento de morosidad';frame.onload=async()=>{await window.SWLetterhead.printFrame(frame);status('Seleccione Guardar como PDF en la ventana de impresión.');};frame.srcdoc='<!doctype html><html lang="es"><meta charset="utf-8"><title>Seguimiento de morosidad</title><style>@page{size:A4 landscape;margin:12mm}body{font:11px Arial;color:#193b4b}table{width:100%;border-collapse:collapse}th,td{padding:7px;border-bottom:1px solid #ddd;text-align:left;overflow-wrap:anywhere}button{display:none}small{display:block}thead{display:table-header-group}tr{break-inside:avoid}</style>'+membrete+'<h1>'+esc(name)+' · Seguimiento de morosidad</h1><p>Consulta: '+esc(today())+' · Búsqueda: '+esc($('ar-search').value||'Todos')+' · Estado: '+esc($('ar-state').value||'Todos')+'</p><p>Expedientes: '+v.cases.length+' · Abiertos: '+v.pending+' · Seguimientos con fecha vencida: '+v.overdue+' · Compromisos pendientes: '+v.commitments+'</p>'+content(v)+'<p>Registro manual de contactos y acuerdos. La facturación y los pagos se mantienen en el sistema de la ASADA.</p></html>';document.body.appendChild(frame);frame.contentWindow?.addEventListener('afterprint',()=>frame.remove());}
root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||busy)return;try{
 if(b.dataset.tab){if($('ar-editor').querySelector('form')&&!confirm('Se cerrará el formulario sin guardar. ¿Continuar?'))return;close();tab=b.dataset.tab;draw();return;}
 if(b.dataset.action){const r=records.find(r=>r.id===b.dataset.id);if(!r)return;if(b.dataset.action==='edit')open(r.kind,r);if(b.dataset.action==='detail')detail(r);if(b.dataset.action==='notice')openNotice(r);if(b.dataset.action==='notice-upload')openSent(r);if(r.kind==='notice'&&b.dataset.action==='notice-edit'){const owner=records.find(x=>x.id===r.parent_id);if(owner)openNotice(owner,r);}if(r.kind==='notice'&&b.dataset.action==='notice-print')await printNotice(r.payload);if(b.dataset.action==='contact')open('collection',null,r.id);if(b.dataset.action==='promise')open('promise',null,r.id);return;}
 if(b.id==='ar-cancel'){close();return;}if(b.id==='ar-new'){open('subscriber');return;}
 if(b.id==='ar-reload'){if(!$('ar-editor').hidden&&!confirm('Actualizar cerrará el formulario. ¿Continuar?'))return;await load();}
 if(b.id==='ar-export'){if(!asada)throw Error('Seleccione una ASADA.');await downloadExcel();}if(b.id==='ar-pdf'){if(!asada)throw Error('Seleccione una ASADA.');await print();}
 if(b.id==='ar-history'){if(!asada)return;lock(true);try{const d=await api('arrears-history?asada='+asada);$('ar-content').innerHTML=table(['Fecha','Registro','Cambio'],d.changes.map(c=>{const cur=c.current_data,p=cur.payload,owner=records.find(r=>r.id===cur.parent_id)?.payload;return [esc(new Date(c.changed_at).toLocaleString('es-CR')),esc(p.name||owner?.name||'Registro')+'<small>'+esc({subscriber:'Ficha de abonado',collection:'Gestión',promise:'Compromiso',notice:'Oficio de cobro',notice_sent:'Notificación enviada',debt:'Registro previo por factura'}[cur.kind])+'</small>',esc((c.previous?'Actualización':'Creación')+' · '+(p.state||p.result||p.office||p.note||''))];}));status('Últimos 200 cambios. Las descargas corresponden a la pestaña y filtros seleccionados.');}finally{lock(false);}}
 }catch(error){status(error.message);}});
for(const id of ['ar-search','ar-state'])$(id).addEventListener(id==='ar-search'?'input':'change',draw);
$('ar-asada').addEventListener('change',async e=>{if(!$('ar-editor').hidden&&!confirm('Cambiar la ASADA cerrará el formulario. ¿Continuar?')){e.target.value=asada;return;}asada=e.target.value;name='';$('ar-search').value='';$('ar-state').value='';await load();});
$('ar-state').innerHTML+=caseStates.map(label=>'<option value="'+esc(label)+'">'+esc(label)+'</option>').join('');
(async()=>{lock(true);try{const d=await api('panel-asadas'),requested=new URLSearchParams(location.search).get('asada');$('ar-asada').innerHTML='<option value="">Seleccione una ASADA</option>'+d.asadas.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('');asada=d.asadas.some(a=>a.id===requested)?requested:d.asadas.length===1?d.asadas[0].id:'';$('ar-asada').value=asada;await load();}catch(e){status(e.message);}finally{lock(false);}})();
