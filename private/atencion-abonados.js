(()=>{'use strict';
const $=id=>document.getElementById(id),root=$('cases-workspace'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),status=s=>{$('case-status').textContent=s;};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica'}).format(new Date()),dateLabel=s=>s?String(s).slice(0,10).split('-').reverse().join('/'):'—',reference=r=>'AT-'+r.case_year+'-'+String(r.case_no).padStart(4,'0');
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),closed=p=>['Resuelto','Cerrado'].includes(p.state);
let asada='',name='',canEdit=false,rows=[],next=null,editing=null,current=null,busy=false,dirty=false,mode='new';
let caseOrders=[];
let recentItems=[],recentNext=null,activityView='recent',activityMonth=today().slice(0,7),calendarItems=[],selectedDay=today(),calendarLoaded='';
let pdfToolsPromise;
function pdfTools(){
 if(!pdfToolsPromise)pdfToolsPromise=Promise.all(['/assets/jspdf.umd.min.js','/assets/minutes-fonts.js','/document-fonts.js?v=1','/letterhead.js?v=41'].map(src=>new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(Error('No se pudo cargar el generador PDF. Intente de nuevo.'));document.head.append(script);
 }))).catch(error=>{pdfToolsPromise=null;throw error;});
 return pdfToolsPromise;
}
async function api(route,input){const r=await fetch('/api/'+route,{method:input===undefined?'GET':'POST',headers:input===undefined?{}:{'Content-Type':'application/json'},body:input===undefined?undefined:JSON.stringify(input),credentials:'same-origin'});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo completar la operación.');return d;}
const ep=(route,q={})=>route+'?'+new URLSearchParams({asada,...q});
async function action(fn){if(busy)return;busy=true;const controls=[...root.querySelectorAll('button:not(#portal-logout):not(.sw-workspace-logout),input,select,textarea')].filter(x=>!x.disabled);controls.forEach(x=>x.disabled=true);try{await fn();}catch(e){status(e.message);}finally{busy=false;controls.forEach(x=>x.disabled=false);}}
const discard=()=>!dirty||confirm('Hay cambios sin guardar. ¿Desea descartarlos?');
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
function hideEditor(){editing=null;dirty=false;$('case-editor').hidden=true;}
function hideDetail(){current=null;$('case-detail').hidden=true;}
const availabilityKeys=['identity','capacity','email','entity','property','plan','landNote','location','map','purpose','services','detail'];
function toggleAvailability(){const f=$('case-form'),box=$('case-availability'),show=f.elements.type.value==='Disponibilidad de agua'&&!$('case-data').disabled;box.hidden=!show;box.disabled=!show;}
function edit(r=null,view='new'){
 if(!canEdit||!asada||!discard())return;
 hideDetail();editing=r;mode=view;dirty=false;
 const f=$('case-form'),isClosed=r&&closed(r.payload),isNew=view==='new',isFollowup=view==='followup';
 const p=r?.payload||{date:today(),state:'Recibido',channel:'Presencial'};
 f.reset();
 for(const k of ['date','type','name','subscriber','contact','channel','subject','description','state','responsible','due','response','responseDate','signer','signerRole','sentDate'])f.elements[k].value=p[k]||'';
 for(const k of availabilityKeys)f.elements[k].value=p.availability?.[k]??(k==='services'?'1':'');
 if(view==='letter'&&!p.responseDate)f.elements.responseDate.value=today();
 f.elements.responseDate.min=p.date;
 f.elements.sentDate.min=p.responseDate||p.date;
 f.elements.due.min=p.date;
 f.elements.date.min=r?r.case_year+'-01-01':'';
 f.elements.date.max=r?r.case_year+'-12-31':'';
 const show=(id,visible)=>{const group=$(id);group.hidden=!visible;group.disabled=!visible;};
 const showField=(id,key,visible)=>{$(id).hidden=!visible;f.elements[key].disabled=!visible;};
 const showData=isNew||(isFollowup&&!isClosed);
 $('case-info').hidden=!showData;
 $('case-info').open=isNew;
 $('case-info-summary').hidden=isNew;
 show('case-data',showData);
 toggleAvailability();
 show('case-followup',isFollowup);
 show('case-letter',view==='letter');
 showField('case-state','state',isFollowup&&!isClosed);
 showField('case-responsible','responsible',isFollowup&&!isClosed);
 showField('case-sent-date','sentDate',isFollowup&&isClosed);
 $('editor-title').textContent=isNew?'Nuevo expediente':(isFollowup?'Dar seguimiento · ':'Preparar oficio de respuesta · ')+reference(r);
 $('case-submit').textContent=isNew?'Guardar expediente':isFollowup?'Guardar seguimiento':'Guardar oficio y cerrar expediente';
 $('case-technical-context').hidden=view!=='letter';
 if(view==='letter')showTechnicalContext(r.id);
 $('case-editor').hidden=false;
 $('case-editor').scrollIntoView({behavior:'smooth',block:'start'});
}
const info=(label,v)=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(v||'—')+'</dd></div>';
function availabilityDetails(p){const a=p.availability;if(!a)return '';return '<h3>Datos de disponibilidad de agua</h3><dl class="minutes-info">'+info('Identificación',a.identity)+info('Solicita como',a.capacity)+info('Correo',a.email)+info('Entidad',a.entity)+info('Finca',a.property)+info('Plano',a.plan)+info('Sin finca o plano',a.landNote)+info('Ubicación',a.location)+info('Uso previsto',a.purpose)+info('Servicios solicitados',a.services)+info('Detalle',a.detail)+'</dl>'+(a.map?'<a class="minutes-button" href="'+esc(a.map)+'" target="_blank" rel="noopener noreferrer">Ver ubicación en mapa ↗</a>':'');}
function detail(r){hideEditor();current=r;const p=r.payload,a=r.attachments||[],log=p.log||[];const overdue=p.due&&p.due<today();
 $('case-detail').innerHTML='<div class="minutes-section-head"><div><span class="minutes-tag">'+esc(reference(r))+' · '+esc(p.state)+'</span><h2>'+esc(p.subject)+'</h2><p class="minutes-help">'+esc(p.type)+'</p></div><div class="minutes-actions">'+(p.response&&p.responseDate?'<button type="button" class="primary" data-pdf>Descargar respuesta en PDF</button>'+(canEdit&&!a.some(x=>x.name==='Respuesta_'+reference(r)+'.pdf')?'<button type="button" data-store-pdf>Guardar PDF en la nube</button>':''):'')+(canEdit?'<button type="button" data-followup>Dar seguimiento</button>':'')+(canEdit&&!closed(p)?'<button type="button" class="primary" data-letter>Preparar oficio de respuesta</button>':'')+'<button type="button" data-close>Volver al registro</button></div></div><dl class="minutes-info">'+info('Solicitante',p.name)+info('Abonado / paja',p.subscriber)+info('Contacto',p.contact)+info('Fecha de recepción',dateLabel(p.date))+info('Canal',p.channel)+info('Responsable',p.responsible)+info('Próximo seguimiento',p.due?dateLabel(p.due)+(overdue?' · Vencido':''):'')+info('Fecha del oficio',p.responseDate?dateLabel(p.responseDate):'')+info('Enviada por correo',p.sentDate?dateLabel(p.sentDate):'')+'</dl>'+availabilityDetails(p)+'<h3>Descripción de la solicitud</h3><div class="minutes-notes">'+esc(p.description)+'</div><h3>Historial de seguimientos</h3><div class="case-log">'+(log.length?log.map(l=>'<article><small>'+esc(new Date(l.date).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'}))+' · '+esc(l.by)+'</small><p>'+esc(l.note)+'</p></article>').join(''):'<p>Sin notas de seguimiento.</p>')+'</div><h3>Respuesta oficial</h3><div class="case-response">'+esc(p.response||'Pendiente de respuesta.')+'</div><div id="case-orders" class="case-orders"><h3>Órdenes de trabajo vinculadas</h3><p>Consultando órdenes…</p></div><div class="minutes-attachments"><h3>Documentos de respaldo</h3>'+a.map(x=>'<div class="minutes-attachment-row"><strong>'+esc(x.name)+'</strong><a class="minutes-button" href="/api/'+esc(ep('cases-file',{id:r.id,file:x.id}))+'">Descargar ↓</a></div>').join('')+(a.length?'':'<p>Sin archivos adjuntos.</p>')+(canEdit&&a.length<8?'<form id="case-upload" class="minutes-upload"><label>Nombre del respaldo<input name="label" maxlength="120" required placeholder="Ej. Respuesta firmada"></label><label>PDF, JPG o PNG (hasta 4 MB)<input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required></label><button class="primary" type="submit">Adjuntar</button></form>':'')+'</div>';
 $('case-detail').hidden=false;$('case-detail').scrollIntoView({behavior:'smooth',block:'start'});loadOrders(r.id);
}
function showOrderLink(url){$('case-order-link').innerHTML='<p>Enlace privado válido por siete días. Compartir solo con el fontanero asignado:</p><input readonly aria-label="Enlace para el fontanero" value="'+esc(url)+'"><button type="button" data-order-copy>Copiar enlace</button>'; }
const stamp=s=>s?new Date(s).toLocaleString('es-CR',{timeZone:'America/Costa_Rica',dateStyle:'short',timeStyle:'short'}):'';
function orderSummary(o,actions=true){
 const p=o.payload,materials=Array.isArray(p.fieldMaterials)?p.fieldMaterials:[];
 const report=p.fieldCompletedAt?'<div class="case-field-report"><strong>Informe del fontanero</strong><p><b>Trabajo realizado:</b> '+esc(p.resolution||'Sin descripción.')+'</p>'+(p.fieldReportedBy?'<p>Reportado por: '+esc(p.fieldReportedBy)+'</p>':'')+(p.fieldReceivedAt?'<p>Recibida: '+esc(stamp(p.fieldReceivedAt))+'</p>':'')+(p.fieldStartedAt?'<p>Inicio: '+esc(stamp(p.fieldStartedAt))+'</p>':'')+'<p>Informe enviado: '+esc(stamp(p.fieldCompletedAt))+'</p>'+(materials.length?'<p><b>Materiales utilizados</b></p><ul>'+materials.map(m=>'<li>'+esc(m.name)+' · '+esc(m.quantity)+' '+esc(m.unit)+'</li>').join('')+'</ul>':'<p>No se registraron materiales.</p>')+(p.fieldPhoto?'<a class="minutes-button" href="/api/'+esc(ep('field-order-photo',{id:o.id}))+'">Descargar fotografía del trabajo ↓</a>':'')+'<p>'+((p.fieldReviewedAt?'Revisado por la administración: '+esc(stamp(p.fieldReviewedAt)):'Pendiente de revisión administrativa.'))+'</p></div>':'';
 const pending=p.needsScheduling===true;
 const assign=actions&&canEdit&&pending?'<form class="case-order-form" data-assign="'+esc(o.id)+'"><p>La visita técnica quedó creada. Asigne al fontanero y programe la fecha antes de enviarle el enlace.</p><label>Fontanero responsable<input name="responsible" maxlength="160" required></label><label>Sector<input name="sector" maxlength="160" value="'+esc(p.sector)+'" required></label><label>Fecha prevista<input name="due" type="date" min="'+today()+'" required></label><label>Prioridad<select name="priority"><option>Normal</option><option>Prioritaria</option><option>Urgente</option></select></label><button type="submit" class="primary">Asignar y generar enlace</button></form>':'';
 return '<article class="case-order-row"><div><strong>'+esc(p.title)+'</strong><small>'+esc(p.state)+' · '+esc(p.responsible)+' · '+(pending?'Por programar':'Prevista: '+dateLabel(p.due))+'</small>'+report+'</div>'+(actions&&canEdit&&!pending&&p.state!=='Terminada'?'<button type="button" data-order-share="'+esc(o.id)+'">Generar enlace para el fontanero</button>':'')+assign+'</article>';
}
async function showTechnicalContext(id){
 const box=$('case-technical-context');box.innerHTML='<h3>Informe técnico para preparar la respuesta</h3><p>Consultando la orden de trabajo…</p>';
 try{const d=await api(ep('cases-orders',{id}));if(editing?.id!==id||mode!=='letter')return;
  box.innerHTML='<h3>Informe técnico para preparar la respuesta</h3><p>Use los hechos verificados para redactar el oficio. El informe interno no se copia automáticamente.</p>'+(d.orders.length?d.orders.map(o=>orderSummary(o,false)).join(''):'<p>No hay órdenes de trabajo vinculadas a este expediente.</p>');
 }catch(e){if(editing?.id===id&&mode==='letter')box.innerHTML='<h3>Informe técnico</h3><p>'+esc(e.message)+' Actualice el expediente antes de responder.</p>';}
}
async function loadOrders(id){
 const box=$('case-orders');if(!box)return;
 try{const d=await api(ep('cases-orders',{id}));if(current?.id!==id)return;caseOrders=d.orders;
  box.innerHTML='<div class="case-order-head"><h3>Órdenes de trabajo vinculadas</h3><button type="button" data-order-refresh>Actualizar órdenes</button></div>'+(d.orders.length?d.orders.map(orderSummary).join(''):'<p>No hay órdenes vinculadas a este expediente.</p>')+(canEdit&&!closed(current.payload)&&!d.orders.some(o=>o.payload.state!=='Terminada')?'<details><summary>+ Generar orden de trabajo</summary><form id="case-order-form" class="case-order-form"><label>Fontanero responsable<input name="responsible" maxlength="160" required></label><label>Sector o comunidad<input name="sector" maxlength="160" required></label><label>Fecha prevista<input name="due" type="date" required min="'+today()+'"></label><label>Prioridad<select name="priority"><option>Normal</option><option>Prioritaria</option><option>Urgente</option></select></label><button type="submit" class="primary">Crear orden vinculada</button></form></details>':'')+'<div id="case-order-link"></div>';
 }catch(e){if(current?.id===id)box.innerHTML='<h3>Órdenes de trabajo vinculadas</h3><p>'+esc(e.message)+'</p>';}
}
function activityLink(item){
 if(item.kind==='case'||item.caseId)return '<button type="button" data-activity-case="'+esc(item.kind==='case'?item.id:item.caseId)+'">Abrir expediente →</button>';
 return '<a class="minutes-button" href="/panel-gestion.html?module=orders&asada='+encodeURIComponent(asada)+'&year='+encodeURIComponent(item.year||activityMonth.slice(0,4))+'">Ver órdenes →</a>';
}
function activityRow(item){
 const kind=item.kind==='order'?'Orden de trabajo':'Solicitud o reclamo';
 return '<article class="case-activity-row"><div><span class="minutes-tag">'+kind+' · '+esc(item.state)+'</span><h3>'+esc(item.title)+'</h3><small>'+esc(item.reference||item.person||'')+' · Actualizada '+esc(stamp(item.updatedAt))+(item.date?' · Fecha: '+dateLabel(item.date):'')+'</small></div>'+activityLink(item)+'</article>';
}
async function loadRecent(append=false){
 if(!asada)return;const selected=asada,cursor=append?recentNext:{caseOffset:0,orderOffset:0};if(append&&!cursor)return;
 const box=$('activity-items');if(!append)box.innerHTML='<p>Consultando actividad…</p>';
 try{const d=await api(ep('cases-activity',{caseOffset:cursor.caseOffset,orderOffset:cursor.orderOffset}));if(asada!==selected)return;
  recentItems=append?[...recentItems,...d.items]:d.items;recentNext=d.next;
  box.innerHTML=recentItems.length?recentItems.map(activityRow).join(''):'<p>Todavía no hay gestiones registradas.</p>';$('activity-more').hidden=!recentNext;
 }catch(e){if(asada===selected)box.innerHTML='<p>'+esc(e.message)+' Pulse Actualizar para intentarlo de nuevo.</p>';}
}
function renderCalendar(){
 const [y,m]=activityMonth.split('-').map(Number),first=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7,count=new Date(Date.UTC(y,m,0)).getUTCDate();
 $('activity-month-title').textContent=new Intl.DateTimeFormat('es-CR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,1)));
 const byDay=new Map();for(const e of calendarItems){const day=Number(e.date.slice(8,10));byDay.set(day,[...(byDay.get(day)||[]),e]);}
 $('activity-grid').innerHTML=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(d=>'<strong class="case-weekday">'+d+'</strong>').join('')+Array.from({length:first},()=>'<span class="case-calendar-empty"></span>').join('')+Array.from({length:count},(_,i)=>{const n=i+1,date=activityMonth+'-'+String(n).padStart(2,'0'),events=byDay.get(n)||[];return '<div class="case-calendar-day'+(date===selectedDay?' selected':'')+(date===today()?' today':'')+'"><button type="button" data-activity-day="'+date+'" aria-label="'+n+' de '+$('activity-month-title').textContent+'; '+events.length+' gestiones">'+n+'</button>'+events.slice(0,2).map(e=>'<small>'+esc(e.type)+' · '+esc(e.label)+'</small>').join('')+(events.length>2?'<small>+'+(events.length-2)+' más</small>':'')+'</div>';}).join('');
 const dayEvents=calendarItems.filter(e=>e.date===selectedDay);$('activity-day-list').innerHTML='<h3>'+dateLabel(selectedDay)+' · '+dayEvents.length+' gestiones</h3>'+(dayEvents.length?dayEvents.map(e=>'<article class="case-activity-row"><div><span class="minutes-tag">'+esc(e.type)+' · '+esc(e.state)+'</span><h4>'+esc(e.title)+'</h4><small>'+esc(e.label)+'</small></div>'+activityLink(e)+'</article>').join(''):'<p>No hay gestiones en esta fecha.</p>');
}
async function loadCalendar(){if(!asada)return;const selected=asada,month=activityMonth;calendarLoaded='';$('activity-grid').innerHTML='<p>Consultando calendario…</p>';
 try{const d=await api(ep('cases-calendar',{month}));if(asada!==selected||activityMonth!==month)return;calendarItems=d.items;calendarLoaded=month;if(!selectedDay.startsWith(month))selectedDay=month+'-01';renderCalendar();if(d.limited)status('Este mes tiene más de 500 gestiones de un tipo; refine el seguimiento desde los registros.');}
 catch(e){if(asada===selected&&activityMonth===month)$('activity-grid').innerHTML='<p>'+esc(e.message)+'</p>';}
}
function setActivityView(view){activityView=view;$('activity-recent').hidden=view!=='recent';$('activity-calendar').hidden=view!=='calendar';$('activity-recent-tab').setAttribute('aria-pressed',String(view==='recent'));$('activity-calendar-tab').setAttribute('aria-pressed',String(view==='calendar'));if(view==='calendar'&&calendarLoaded!==activityMonth)loadCalendar();}
function draw(){const q=norm($('search').value),state=$('filter-state').value,visible=rows.filter(r=>(!state||r.payload.state===state)&&norm([reference(r),r.payload.name,r.payload.subscriber,r.payload.subject,r.payload.type].join(' ')).includes(q));
 $('case-summary').innerHTML='<span>'+rows.length+' expedientes cargados</span><span>'+rows.filter(r=>!closed(r.payload)).length+' abiertos</span><span>'+rows.filter(r=>r.payload.due&&r.payload.due<today()).length+' con seguimiento vencido</span>';
 $('rows').innerHTML=visible.length?visible.map(r=>{const p=r.payload,late=p.due&&p.due<today();return '<article class="minutes-list-row"><div><span class="minutes-tag '+(late?'case-tag-late':'')+'">'+esc(reference(r))+' · '+esc(p.state)+(late?' · Vencido':'')+'</span><h3>'+esc(p.subject)+'</h3><small>'+esc(p.name)+' · '+esc(p.type)+' · '+dateLabel(p.date)+(p.subscriber?' · Paja '+esc(p.subscriber):'')+'</small></div><button type="button" data-open="'+esc(r.id)+'">Abrir expediente →</button></article>';}).join(''):'<p>No hay expedientes que coincidan.</p>';$('more').hidden=next===null;
}
async function invitations(){if(!canEdit)return;const d=await api(ep('cases-invites'));$('invite-list').innerHTML=d.rows.length?d.rows.map(r=>'<div class="minutes-attachment-row"><span>Generado '+dateLabel(r.created_at)+' · Vence '+dateLabel(r.expires_at)+'</span><button type="button" data-revoke="'+esc(r.id)+'">Revocar</button></div>').join(''):'<p>No hay enlaces pendientes.</p>';}
async function load(append=false){if(!asada){$('case-list').hidden=true;$('case-activity').hidden=true;$('new-case').hidden=true;$('case-invite').hidden=true;return;}const d=await api(ep('cases-list',{year:$('filter-year').value,offset:append?next||0:0}));name=d.asada.name;canEdit=d.canEdit;rows=append?[...rows,...d.rows]:d.rows;next=d.next;$('new-case').hidden=!canEdit;$('case-invite').hidden=!canEdit;$('case-list').hidden=false;$('case-activity').hidden=false;draw();if(!append){loadRecent();if(activityView==='calendar')loadCalendar();}if(!append&&canEdit)invitations().catch(()=>{$('invite-list').textContent='No se pudieron consultar los enlaces pendientes.';});}
async function pdf(r,download=true){
 const p=r.payload;if(!p.response||!p.responseDate)throw Error('Registre la respuesta y su fecha.');
 await pdfTools();
 const C=window.jspdf?.jsPDF,fonts=window.SWMinutesFonts;if(!C||!fonts)throw Error('No se cargó el generador PDF. Intente de nuevo.');
 const doc=new C({unit:'mm',format:'a4',putOnlyUsedFonts:true,compress:true});for(const [style,key] of [['normal','regular'],['bold','semibold']]){const f='Atencion-'+key+'.ttf';doc.addFileToVFS(f,fonts[key]);doc.addFont(f,'Atencion',style);}
 const ink=[30,46,57],teal=[14,90,100],muted=[79,98,110],x=19,right=191,w=172;let y=20,head=null;
 try{head=await window.SWLetterhead.load(asada);}catch{}
 const style=(size=10.5,bold=false,color=ink)=>{doc.setFont('Atencion',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const line=(at)=>{doc.setDrawColor(204,218,221);doc.line(x,at,right,at);};
 const ensure=h=>{if(y+h>272){doc.addPage();style(8.5,true,muted);doc.text('Respuesta · '+reference(r),x,15);line(18);y=26;}};
 const text=(value,size=10.5,bold=false,color=ink)=>{style(size,bold,color);const lines=doc.splitTextToSize(String(value??'').normalize('NFC'),w);for(const l of lines){ensure(5.2);style(size,bold,color);doc.text(l,x,y);y+=5.2;}};
 const nm=head?.enabled!==false&&head?.name?head.name:name;
 if(head?.enabled!==false&&head){try{y=window.SWLetterhead.pdf(doc)||20;}catch{y=20;}}
 if(y===20){text(nm,13,true);line(y+3);y+=12;}
 doc.setProperties({title:'Respuesta a solicitud '+reference(r),author:nm});
 style(19,true);doc.text('Respuesta a solicitud de atención',x,y);y+=11;style(9.5,false,muted);doc.text(reference(r)+'  |  Fecha: '+dateLabel(p.responseDate),x,y);y+=9;
 text('Destinatario: '+p.name,11,true);if(p.subscriber)text('Número de abonado / paja: '+p.subscriber);text('Asunto: '+p.subject,11,true);text('Fecha de recepción: '+dateLabel(p.date),9.5,false,muted);y+=6;line(y-3);
 text(p.response,10.7,false);y+=9;ensure(45);style(10.5);doc.text('Atentamente,',x,y);y+=20;doc.setDrawColor(140,158,165);doc.line(x,y,x+90,y);y+=5;text(p.signer||p.responsible||'Representante autorizado de la ASADA',10,true);if(p.signerRole)text(p.signerRole,9.5,false,muted);text(nm,9.5,false,muted);
 const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);line(282);style(8,false,muted);doc.text('Página '+i+' de '+pages,right,287,{align:'right'});}
 if(download)doc.save('Respuesta_'+reference(r)+'.pdf');else return doc.output('blob');
}
async function storeResponse(r){
 if((r.attachments||[]).length>=8)throw Error('El oficio se guardó, pero el expediente ya tiene ocho adjuntos. Libere espacio antes de guardar el PDF.');
 const file=await pdf(r,false),response=await fetch('/api/'+ep('cases-upload',{id:r.id,version:r.version,name:'Respuesta_'+reference(r)}),{method:'POST',headers:{'Content-Type':'application/pdf'},body:file,credentials:'same-origin'}),d=await response.json();
 if(!response.ok)throw Error('El oficio se guardó, pero el PDF no quedó adjunto: '+(d.error||'Intente de nuevo.'));
 return d.record;
}
$('new-case').onclick=()=>edit();$('cancel-editor').onclick=()=>{if(!discard())return;if(editing)detail(editing);else hideEditor();};
$('case-form').addEventListener('input',()=>{dirty=true;});
$('case-form').elements.type.addEventListener('change',toggleAvailability);
$('case-form').onsubmit=e=>{
 e.preventDefault();if(busy)return;
 const {followup,...payload}=Object.fromEntries(new FormData(e.currentTarget));
 if(payload.type==='Disponibilidad de agua'){
  payload.availability=Object.fromEntries(availabilityKeys.map(k=>[k,payload[k]]));
  for(const k of availabilityKeys)delete payload[k];
 }
 const r=editing,operation=mode;
 action(async()=>{
  const d=await api('cases-save',{asada,payload,followup,operation,...(r?{id:r.id,version:r.version}:{})});
  let saved=d.record;detail(saved);
  if(operation==='letter')try{saved=await storeResponse(saved);detail(saved);}catch(error){status(error.message);return;}
  const message=operation==='letter'?'Oficio guardado. El expediente se cerró y el PDF está listo para descargar.':operation==='followup'?'Seguimiento guardado.':'Expediente guardado: '+reference(d.record);
  try{await load();status(message);}catch{status(message+' Pulse Actualizar para refrescar el registro.');}
 });
};
$('rows').onclick=e=>{const b=e.target.closest('[data-open]');if(b&&discard()){const r=rows.find(x=>x.id===b.dataset.open);if(r)detail(r);}};
async function openActivityCase(id){if(!discard())return;await action(async()=>{const d=await api(ep('cases-get',{id}));detail(d.record);status('Expediente '+reference(d.record)+' abierto.');});}
const activityClick=e=>{const b=e.target.closest('[data-activity-case]');if(b)openActivityCase(b.dataset.activityCase);};
$('activity-recent').onclick=activityClick;$('activity-day-list').onclick=activityClick;
$('activity-recent-tab').onclick=()=>setActivityView('recent');$('activity-calendar-tab').onclick=()=>setActivityView('calendar');
$('activity-more').onclick=()=>action(()=>loadRecent(true));
function moveActivityMonth(step){const [y,m]=activityMonth.split('-').map(Number),d=new Date(Date.UTC(y,m-1+step,1));activityMonth=d.toISOString().slice(0,7);selectedDay=activityMonth+'-01';loadCalendar();}
$('activity-prev').onclick=()=>moveActivityMonth(-1);$('activity-next').onclick=()=>moveActivityMonth(1);
$('activity-grid').onclick=e=>{const b=e.target.closest('[data-activity-day]');if(b){selectedDay=b.dataset.activityDay;renderCalendar();}};
$('case-detail').onclick=e=>{const b=e.target.closest('button');if(!b||!current)return;if(b.hasAttribute('data-close'))hideDetail();else if(b.hasAttribute('data-followup'))edit(current,'followup');else if(b.hasAttribute('data-letter')&&!closed(current.payload))edit(current,'letter');else if(b.hasAttribute('data-pdf'))action(async()=>{await pdf(current);status('Respuesta descargada.');});else if(b.hasAttribute('data-store-pdf'))action(async()=>{const saved=await storeResponse(current);detail(saved);await load();status('PDF guardado en la nube.');});else if(b.hasAttribute('data-order-refresh'))action(async()=>{await loadOrders(current.id);status('Órdenes actualizadas.');});else if(b.hasAttribute('data-order-share'))action(async()=>{const o=caseOrders.find(x=>x.id===b.dataset.orderShare);if(!o)throw Error('Actualice las órdenes.');const d=await api('field-order-share',{asada,id:o.id,version:o.version});await loadOrders(current.id);showOrderLink(d.url);status('Enlace generado para la orden '+esc(o.payload.title)+'.');});else if(b.hasAttribute('data-order-copy'))action(async()=>{await navigator.clipboard.writeText($('case-order-link').querySelector('input').value);status('Enlace copiado.');});};
$('case-detail').onsubmit=e=>{if(!current)return;e.preventDefault();if(e.target.matches('[data-assign]')){const o=caseOrders.find(x=>x.id===e.target.dataset.assign),values=Object.fromEntries(new FormData(e.target)),id=current.id;if(!o)return;action(async()=>{const d=await api('cases-order-assign',{asada,id,order:o.id,version:o.version,...values});await loadOrders(id);try{const shared=await api('field-order-share',{asada,id:o.id,version:d.order.version});await loadOrders(id);showOrderLink(shared.url);status('Visita programada. Copie el enlace para el fontanero.');}catch(error){status('Visita programada. No se pudo generar el enlace: '+error.message);}});return;}if(e.target.id==='case-order-form'){const values=Object.fromEntries(new FormData(e.target)),r=current;action(async()=>{const d=await api('cases-order-create',{asada,id:r.id,version:r.version,...values});await loadOrders(r.id);try{const shared=await api('field-order-share',{asada,id:d.order.id,version:d.order.version});await loadOrders(r.id);showOrderLink(shared.url);status('Orden vinculada a '+reference(r)+'. Copie el enlace para el fontanero.');}catch(error){status('Orden creada. No se pudo generar el enlace: '+error.message+' Use el botón de la orden para intentarlo.');}});return;}if(e.target.id!=='case-upload')return;const file=e.target.elements.file.files[0],label=e.target.elements.label.value,r=current;action(async()=>{if(!file?.size||file.size>4*1048576||!['application/pdf','image/jpeg','image/png'].includes(file.type))throw Error('Seleccione PDF, JPG o PNG de hasta 4 MB.');const response=await fetch('/api/'+ep('cases-upload',{id:r.id,version:r.version,name:label}),{method:'POST',headers:{'Content-Type':file.type},body:file,credentials:'same-origin'}),d=await response.json();if(!response.ok)throw Error(d.error||'No se pudo adjuntar.');detail(d.record);try{await load();status('Respaldo guardado.');}catch{status('Respaldo guardado. Pulse Actualizar.');}});};
$('new-invite').onclick=()=>action(async()=>{const d=await api('cases-invite',{asada});$('invite-url').value=d.url;$('invite-result').hidden=false;await invitations();status('Enlace privado válido por siete días y un solo envío.');});
$('copy-invite').onclick=()=>action(async()=>{await navigator.clipboard.writeText($('invite-url').value);status('Enlace copiado.');});
$('invite-list').onclick=e=>{const b=e.target.closest('[data-revoke]');if(b&&confirm('¿Revocar este enlace? Dejará de aceptar solicitudes.'))action(async()=>{await api('cases-invite-revoke',{asada,id:b.dataset.revoke});$('invite-result').hidden=true;$('invite-url').value='';await invitations();status('Enlace revocado.');});};
$('search').oninput=draw;$('filter-state').onchange=draw;$('filter-year').onchange=()=>action(()=>load());$('more').onclick=()=>action(()=>load(true));
$('reload').onclick=()=>{if(discard())action(async()=>{hideEditor();hideDetail();await load();status('Información actualizada.');});};
$('sw-asada').onchange=()=>{if(!discard()){$('sw-asada').value=asada;return;}action(async()=>{asada=$('sw-asada').value;hideEditor();hideDetail();rows=[];next=null;$('case-list').hidden=true;$('case-invite').hidden=true;$('new-case').hidden=true;$('invite-result').hidden=true;$('invite-url').value='';await load();status(asada?'Información cargada.':'Seleccione una ASADA.');});};
(async()=>{try{const d=await api('cases-asadas');canEdit=d.canEdit;$('sw-asada').innerHTML='<option value="">Seleccione una ASADA</option>'+d.asadas.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');const params=new URLSearchParams(location.search),linkedAsada=params.get('asada');asada=d.asadas.some(a=>a.id===linkedAsada)?linkedAsada:d.asadas.length===1?d.asadas[0].id:'';$('sw-asada').value=asada;$('controls').hidden=false;const y=Number(today().slice(0,4));for(let n=y+1;n>=y-12;n--)$('filter-year').add(new Option(n,n));await load();if(asada&&/^[0-9a-f-]{36}$/i.test(params.get('caso')||'')){const linked=await api(ep('cases-get',{id:params.get('caso')}));detail(linked.record);}status(asada?'Información cargada.':'Seleccione una ASADA para comenzar.');}catch(e){status(e.message);}})();
})();
