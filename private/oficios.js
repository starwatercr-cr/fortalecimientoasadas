(()=>{'use strict';
const root=document.getElementById('oficios'),$=id=>document.getElementById(id),f=$('of-form'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}),fmtDate=s=>s?s.split('-').reverse().join('/'):'—',normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),pad=n=>String(n).padStart(2,'0');
const steps=['Identificación y destinatario','Redacción de la nota','Firma y representación','Seguimiento','Anexos y revisión final'];
let asada='',asadas=[],records=[],series=[],current=null,requestId='',queue=[],step=0,dirty=false,busy=false,loaded=false,priorDisabled=new Map(),listLimit=12,lastSeriesKey='';
const status=(s,error=false)=>{$('of-status').textContent=s;$('of-status').style.color=error?'#914744':'';};
const url=(name,extra={})=>'offices-'+name+'?'+new URLSearchParams({asada,...extra});
async function api(name,data){const r=await fetch('/api/'+name,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json().catch(()=>null);if(!r.ok)throw Error(d?.error||'No se pudo completar la operación.');return d;}
function lock(on){busy=on;root.setAttribute('aria-busy',String(on));if(on){priorDisabled=new Map([...root.querySelectorAll('button:not(#portal-logout):not(.sw-workspace-logout),input,select,textarea')].map(e=>[e,e.disabled]));for(const e of priorDisabled.keys())e.disabled=true;}else{for(const [e,d]of priorDisabled)if(e.isConnected)e.disabled=d;priorDisabled.clear();$('of-new').disabled=!loaded;if(!$('of-editor').hidden)sync();}}
async function action(fn){if(busy)return;lock(true);try{await fn();}catch(e){status(e.message||'No se pudo completar la operación.',true);$('of-status').scrollIntoView({block:'center'});}finally{lock(false);}}
const asadaName=()=>asadas.find(a=>a.id===asada)?.name||'ASADA';
const pending=r=>r.payload.followDate&&!['Atendido','Cerrado','Anulado'].includes(r.payload.state),late=r=>pending(r)&&r.payload.followDate<today();
function renderList(){
 const query=normalize($('of-search').value),year=$('of-year').value,filter=$('of-filter').value;
 const found=records.filter(r=>(!year||String(r.year)===year)&&(!filter||(filter==='late'?late(r):r.payload.state===filter))&&normalize([r.office_number,r.payload.subject,r.payload.recipient,r.payload.institution].join(' ')).includes(query));
 $('of-stats').innerHTML=[['Oficios registrados',records.length],['Pendientes de seguimiento',records.filter(pending).length],['Seguimientos vencidos',records.filter(late).length]].map(([l,n])=>'<article><span>'+esc(l)+'</span><strong>'+n+'</strong></article>').join('');
 $('of-list').innerHTML=found.length?found.slice(0,listLimit).map(r=>'<article class="of-row"><div><span class="of-tag">'+esc(r.office_number)+'</span><span class="of-tag '+(late(r)?'late':'')+'">'+esc(late(r)?'Seguimiento vencido':r.payload.state)+'</span><h3>'+esc(r.payload.subject)+'</h3><p>'+esc(r.payload.recipient)+' · '+fmtDate(r.letter_date)+(r.payload.followDate?' · Seguimiento: '+fmtDate(r.payload.followDate):'')+'</p><p>'+esc(r.payload.signer)+' · '+esc(r.payload.role)+' · '+r.attachments.length+' anexo(s)</p></div><button type="button" class="button outline" data-open="'+esc(r.id)+'">Abrir oficio ›</button></article>').join('')+(found.length>listLimit?'<div class="of-file"><span>Mostrando '+listLimit+' de '+found.length+'</span><button type="button" class="button outline" data-more>Ver más oficios</button></div>':''):'<p class="of-empty">'+(records.length?'No hay oficios con estos filtros.':'Aún no hay oficios registrados para esta ASADA. Puede comenzar con su primera nota.')+'</p>';
}
async function load(){
 if(!asada){records=[];series=[];loaded=false;renderList();$('of-new').disabled=true;return;}
 const d=await api(url('list'));if(d.asada.id!==asada)throw Error('La ASADA cambió. Recargue el módulo.');
 records=d.records;series=d.series;loaded=true;const old=$('of-year').value;$('of-year').innerHTML='<option value="">Todos</option>'+[...new Set(records.map(r=>r.year))].sort((a,b)=>b-a).map(y=>'<option>'+y+'</option>').join('');if([...$('of-year').options].some(o=>o.value===old))$('of-year').value=old;
 renderList();$('of-new').disabled=false;status('Información cargada de '+asadaName()+'.');
}
function prefixDefault(){const words=normalize(asadaName()).match(/[a-z0-9]+/g)||[];return words.map(w=>w[0]).join('').toUpperCase().slice(0,24)||'OF';}
function confirmChange(){return !dirty&&!queue.length||confirm('Hay cambios o anexos sin guardar. ¿Desea cerrar el borrador?');}
function selectStep(i,scroll=true){step=Math.min(steps.length-1,Math.max(0,i));root.querySelectorAll('[data-step]').forEach(e=>e.hidden=Number(e.dataset.step)!==step);root.querySelectorAll('[data-of-step]').forEach(e=>Number(e.dataset.ofStep)===step?e.setAttribute('aria-current','step'):e.removeAttribute('aria-current'));$('of-mobile').value=String(step);$('of-progress-label').textContent='Sección '+(step+1)+' de '+steps.length;$('of-step-count').textContent=(step+1)+' / '+steps.length;root.querySelector('.of-progress span').style.width=(step+1)/steps.length*100+'%';$('of-prev').disabled=step===0;$('of-next').hidden=step===steps.length-1;if(step===4)renderPreview();if(scroll){const pane=root.querySelector('[data-step="'+step+'"]');pane.querySelector('h3').focus({preventScroll:true});pane.scrollIntoView({block:'start',behavior:'smooth'});}}
const fields=()=>{const out={};for(const e of f.querySelectorAll('[name]'))out[e.name]=e.value.trim();out.prefix=out.prefix.toUpperCase();out.start=Number(out.start||1);return out;};
const numberFor=()=>{if(current)return current.office_number;const d=fields(),year=d.date.slice(0,4);if(!/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(d.prefix)||!/^\d{4}$/.test(year))return '—';const row=series.find(r=>r.prefix===d.prefix&&String(r.year)===year),next=row?row.last_number+1:d.start;return d.prefix+'-'+pad(next)+'-'+year;};
function sync(){
 const d=fields(),year=d.date.slice(0,4),seriesKey=d.prefix+':'+year;if(!current&&lastSeriesKey&&lastSeriesKey!==seriesKey)f.elements.start.value=1;lastSeriesKey=seriesKey;const same=series.find(r=>r.prefix===d.prefix&&String(r.year)===year);f.elements.prefix.readOnly=!!current;f.elements.start.disabled=busy||!!current||!!same;if(current)f.elements.start.value=current.sequence;else if(same)f.elements.start.value=same.last_number+1;
 $('of-preview-number').textContent=numberFor();$('of-series-note').textContent=current?'Número reservado; el prefijo y año no se pueden modificar.':same?'Serie existente: se utilizará el siguiente número al guardar.':'Serie nueva: puede definir un inicio; se confirma al guardar.';
 $('of-number').textContent=current?current.office_number:'Consecutivo por asignar';
 $('of-custom-role').hidden=d.role!=='Otro cargo';f.elements.customRole.required=d.role==='Otro cargo';
 $('of-sign-name').textContent=d.signer||'Nombre de quien firma';$('of-sign-role').textContent=d.role==='Otro cargo'?d.customRole||'Cargo':d.role;
 $('of-save').textContent=current?'Guardar cambios y anexos':'Guardar en la nube y asignar consecutivo';
 $('of-pdf').disabled=busy||!current||dirty||queue.length>0;$('of-word').disabled=busy||!current||dirty||queue.length>0;
 $('of-prev').disabled=busy||step===0;renderAttachments();if(step===4)renderPreview();
}
function renderAttachments(){
 $('of-queued').innerHTML=queue.map((file,i)=>'<div class="of-file"><span>'+esc(file.name)+' · pendiente de guardar</span><button type="button" class="button outline" data-queue-remove="'+i+'">Quitar</button></div>').join('');
 $('of-attachments').innerHTML=(current?.attachments||[]).map((a,i)=>'<div class="of-file"><span>Anexo '+(i+1)+' · '+esc(a.name)+' · '+esc(a.type==='application/pdf'?'PDF':'Imagen')+'</span><a href="/api/'+url('file',{office:current.id,id:a.id})+'" download>Descargar original ↓</a></div>').join('');
}
function renderPreview(){const d=fields(),pars=[d.salutation,d.context,d.body,d.closing].filter(Boolean);$('of-document-preview').innerHTML='<span class="of-kicker">Vista previa · '+esc(asadaName())+'</span><h3>OFICIO '+esc(numberFor())+'</h3><p>'+esc(fmtDate(d.date))+'</p><strong>'+esc(d.recipient||'Destinatario por completar')+'</strong>'+[d.recipientRole,d.institution].filter(Boolean).map(v=>'<div>'+esc(v)+'</div>').join('')+'<p><strong>Asunto: '+esc(d.subject||'Por completar')+'</strong></p>'+pars.map(v=>'<p>'+esc(v)+'</p>').join('')+'<p>Atentamente,</p><div class="of-sign-preview"><span></span><strong>'+esc(d.signer||'Nombre por completar')+'</strong><small>'+esc(d.role==='Otro cargo'?d.customRole:d.role)+'</small></div>'+(d.copy?'<p>Cc: '+esc(d.copy)+'</p>':'')+((current?.attachments.length||queue.length)?'<p><strong>Anexos:</strong> '+esc([...(current?.attachments||[]).map(a=>a.name),...queue.map(a=>a.name)].join(' · '))+'</p>':'');}
function open(r=null){
 if(!loaded||busy||!confirmChange())return;current=r;requestId=r?.id||crypto.randomUUID();queue=[];dirty=false;lastSeriesKey='';f.reset();const data=r?{...r.payload,prefix:r.prefix,start:r.sequence,date:r.letter_date}:{prefix:series.find(s=>s.year===Number(today().slice(0,4)))?.prefix||prefixDefault(),start:1,date:today(),role:'Administrador(a)',state:'Borrador'};
 for(const [key,v]of Object.entries(data))if(f.elements[key])f.elements[key].value=String(v??'');
 $('of-editor-title').textContent=r?'Editar oficio':'Redactar un oficio';$('of-editor-description').textContent=r?'Oficio guardado en la nube. Mantenga actualizado el seguimiento y los anexos.':'Complete los apartados. El número definitivo se asigna al guardar en la nube.';
 $('of-library').hidden=true;$('of-editor').hidden=false;selectStep(0,false);sync();$('of-editor').scrollIntoView({block:'start',behavior:'smooth'});
}
function close(){if(!confirmChange())return;current=null;requestId='';queue=[];dirty=false;$('of-editor').hidden=true;$('of-library').hidden=false;$('of-library').scrollIntoView({block:'start'});}
function validate(){
 sync();const d=fields();if(current&&Number(d.date.slice(0,4))!==current.year){selectStep(0);status('El año del consecutivo ya asignado no se puede cambiar.',true);return false;}
 f.elements.prefix.setCustomValidity(/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(d.prefix)?'':'Use letras, números y guiones sin espacios.');
 f.elements.followDate.setCustomValidity(d.followDate&&d.followDate<d.date?'La fecha de seguimiento no puede ser anterior al oficio.':'');
 const invalid=[...f.querySelectorAll('[name]')].find(e=>!e.disabled&&(!e.validity.valid||e.required&&!e.value.trim()));
 if(invalid){selectStep(Number(invalid.closest('[data-step]').dataset.step));invalid.focus();invalid.reportValidity();status('Complete los campos requeridos antes de guardar.',true);return false;}return true;
}
async function persist(){
 if(!validate())return;
 const d=fields(),body={asada,id:requestId,payload:d,...(current?{version:current.version}:{})};
 const result=await api('offices-save',body);current=result.record;dirty=false;status('Oficio '+current.office_number+' guardado. Preparando anexos…');
 while(queue.length){const file=queue[0],q=url('upload',{office:current.id,version:current.version,name:file.name.replace(/\.[^.]+$/,'').slice(0,150)||'Anexo'});const res=await fetch('/api/'+q,{method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type},body:file});const a=await res.json().catch(()=>null);if(!res.ok)throw Error('El oficio quedó guardado, pero un anexo no se pudo guardar: '+(a?.error||file.name)+'. Intente guardar los anexos nuevamente.');current=a.record;queue.shift();renderAttachments();}
 await load();status('Oficio '+current.office_number+' guardado en la nube. Puede descargar PDF o Word.');sync();
}
$('of-nav').innerHTML=steps.map((s,i)=>'<button type="button" data-of-step="'+i+'"><span>'+pad(i+1)+'</span>'+esc(s)+'</button>').join('');$('of-mobile').innerHTML=steps.map((s,i)=>'<option value="'+i+'">'+pad(i+1)+' · '+esc(s)+'</option>').join('');
$('of-nav').onclick=e=>{const b=e.target.closest('[data-of-step]');if(b&&!busy)selectStep(Number(b.dataset.ofStep));};$('of-mobile').onchange=e=>selectStep(Number(e.target.value));$('of-prev').onclick=()=>selectStep(step-1);$('of-next').onclick=()=>selectStep(step+1);
f.addEventListener('input',e=>{if(!e.target.name||busy)return;dirty=true;sync();});
f.addEventListener('change',e=>{if(e.target.name==='prefix'){e.target.value=e.target.value.toUpperCase().trim();if(!current)f.elements.start.value=1;sync();}});
$('of-files').onchange=e=>{if(busy)return;const files=[...e.target.files];if(files.some(file=>!['image/jpeg','image/png','application/pdf'].includes(file.type)||file.size>4*1024*1024||!file.size)){status('Adjunte PDF, JPG o PNG de hasta 4 MB.',true);e.target.value='';return;}if((current?.attachments.length||0)+queue.length+files.length>8){status('Puede adjuntar hasta ocho anexos.',true);e.target.value='';return;}queue.push(...files);e.target.value='';sync();};
$('of-queued').onclick=e=>{const b=e.target.closest('[data-queue-remove]');if(!b||busy)return;queue.splice(Number(b.dataset.queueRemove),1);sync();};
f.onsubmit=e=>{e.preventDefault();if(busy||!validate())return;action(persist);};
$('of-list').onclick=e=>{const b=e.target.closest('[data-open]');if(b)open(records.find(r=>r.id===b.dataset.open));else if(e.target.closest('[data-more]')){listLimit+=12;renderList();}};$('of-new').onclick=()=>open();$('of-back').onclick=()=>{if(!busy)close();};$('of-refresh').onclick=()=>{if(busy||!confirmChange())return;if(!$('of-editor').hidden){dirty=false;queue=[];close();}action(load);};
$('sw-asada').onchange=e=>{if(busy)return;if(!confirmChange()){e.target.value=asada;return;}dirty=false;queue=[];if(!$('of-editor').hidden)close();asada=e.target.value;records=[];series=[];loaded=false;listLimit=12;renderList();action(load);};
for(const id of ['of-search','of-year','of-filter'])$(id).addEventListener(id==='of-search'?'input':'change',()=>{listLimit=12;renderList();});
async function exportOffice(type){if(!current||dirty||queue.length)throw Error('Guarde los cambios y anexos antes de descargar.');const record=current,scope=asada,images=[];await window.SWLetterhead.load(scope);for(const a of record.attachments.filter(a=>a.type!=='application/pdf')){const res=await fetch('/api/'+url('file',{office:record.id,id:a.id}),{credentials:'same-origin'});if(!res.ok)throw Error('No se pudo cargar una imagen. Intente de nuevo antes de descargar.');images.push({id:a.id,blob:await res.blob()});}if(scope!==asada)throw Error('La ASADA cambió. Intente de nuevo.');await window.SWOfficesExport[type](record,asadaName(),images);status('Documento preparado correctamente.');}
$('of-pdf').onclick=()=>action(()=>exportOffice('pdf'));$('of-word').onclick=()=>action(()=>exportOffice('word'));
window.addEventListener('beforeunload',e=>{if(dirty||queue.length){e.preventDefault();e.returnValue='';}});
(async()=>{try{const d=await api('offices-asadas');asadas=d.asadas;$('sw-asada').innerHTML='<option value="">Seleccione una ASADA</option>'+asadas.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');if(asadas.length===1){asada=asadas[0].id;$('sw-asada').value=asada;}await action(load);}catch(e){status(e.message,true);$('of-new').disabled=true;}})();
})();
