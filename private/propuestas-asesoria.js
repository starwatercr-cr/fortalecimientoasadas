import {makeAdvisoryPDF,normalizeAdvisory,formatFee} from './advisory-proposal-pdf.js?v=3';
const $=id=>document.getElementById(id),form=$('advisory-form'),status=$('advisory-status'),download=$('advisory-download'),save=$('advisory-save'),list=$('advisory-list'),listStatus=$('advisory-list-status');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
const asDate=s=>s.split('-').reverse().join('/');
const dateTime=s=>new Date(s).toLocaleString('es-CR',{timeZone:'America/Costa_Rica',dateStyle:'short',timeStyle:'short'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const platform=new URLSearchParams(location.search).get('tipo')==='plataforma';
const typedUrl=path=>path+(platform?(path.includes('?')?'&':'?')+'kind=platform':'');
const fileLink=id=>'/api/'+typedUrl('advisory-proposal-file?id='+encodeURIComponent(id));
if(platform){
 document.title='Propuestas de alquiler de plataforma | Star Water';
 const labels={'proposal-title':'Propuestas de alquiler de la plataforma','proposal-subtitle':'Prepare una propuesta comercial para que la ASADA gestione sus operaciones con orden, información y continuidad.','proposal-mode':'Acceso a la plataforma Star Water','proposal-mode-detail':'Herramientas digitales de gestión integral para ASADAS.','proposal-duration-label':'Plazo propuesto','proposal-fee-summary':'Inversión mensual','proposal-fee-label':'Alquiler mensual (₡)','proposal-fee-preview-label':'Alquiler mensual propuesto','proposal-responsible-label':'Representante de Star Water','proposal-responsible-detail':'Responsable de presentar la propuesta comercial.','advisory-history-title':'Propuestas de alquiler guardadas'};
 for(const [id,label] of Object.entries(labels))$(id).textContent=label;
 form.elements.fee.defaultValue='';form.elements.fee.value='';form.elements.fee.placeholder='Ingrese el monto mensual';
 form.querySelector('details').open=true;form.elements.duration.insertAdjacentHTML('afterbegin','<option value="1">1 mes</option>');
 const list=$('proposal-benefits');list.replaceChildren(...['Gestión financiera, presupuesto y caja chica.','Operación, calidad del agua, bodega y activos.','Abonados, morosidad, acuerdos y proyectos.','Roles de acceso, expedientes e informes.','Planificación y seguimiento de prioridades.'].map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
}
const b64=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob);});
let editing=null,requestId=null,rows=[],offset=0,busy=false,loading=null;
async function api(name,data){
 const r=await fetch('/api/'+typedUrl(name),{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
 const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo completar la operación.');return d;
}
function update(){
 const name=form.elements.asadaName.value.trim(),amount=Number(form.elements.fee.value);
 $('advisory-recipient').textContent=name||'Nombre de la ASADA';
 $('advisory-fee').textContent=Number.isFinite(amount)&&amount>0?formatFee(amount):'—';
}
function state(row){editing=row;requestId=row?.id||crypto.randomUUID();save.textContent=row?'Guardar cambios':'Guardar propuesta';$('advisory-form-heading').textContent=row?'Editar propuesta':'Preparar propuesta';$('advisory-reset').textContent=row?'Nueva propuesta':'Limpiar';$('advisory-edit-note').hidden=!row;$('advisory-edit-note').textContent=row?'Estás editando una propuesta guardada. Guardar cambios reemplazará sus datos y PDF sin crear otra copia.':'';}
function notice(text,error=false){status.setAttribute('role',error?'alert':'status');status.textContent=text;}
function reset(){if(busy)return;form.reset();if(platform)form.querySelector('details').open=true;form.elements.date.value=today();state(null);notice('');update();form.elements.asadaName.focus();}
function read(){return normalizeAdvisory({asadaName:form.elements.asadaName.value,date:form.elements.date.value,duration:Number(form.elements.duration.value),fee:Number(form.elements.fee.value),...(platform?{kind:'platform'}:{})});}
function setBusy(value){busy=value;[download,save,$('advisory-reset')].forEach(b=>b.disabled=value);form.querySelectorAll('input,select').forEach(el=>el.disabled=value);list.querySelectorAll('button').forEach(b=>b.disabled=value);}
function drawRows(){
 list.innerHTML=rows.length?rows.map(r=>'<article class="advisory-record"><div class="advisory-record-meta"><h3>'+esc(r.payload.asadaName)+'</h3><p>Emitida '+esc(asDate(r.payload.date))+' · '+esc(r.payload.duration)+(r.payload.duration===1?' mes':' meses')+' · Guardada '+esc(dateTime(r.updated_at))+'</p><strong>'+esc(formatFee(r.payload.fee))+'</strong><p>'+(platform?'Alquiler mensual':'Honorario mensual')+' · Exoneración condicional</p></div><div class="advisory-record-actions"><a class="study-button secondary" href="'+fileLink(r.id)+'">Descargar PDF ↓</a><button type="button" class="secondary" data-advisory-edit="'+esc(r.id)+'">Editar</button><button type="button" class="secondary advisory-delete" data-advisory-delete="'+esc(r.id)+'">Eliminar</button></div></article>').join(''):'<p class="advisory-help">Todavía no hay propuestas guardadas.</p>';
 list.querySelectorAll('button').forEach(b=>b.disabled=busy);
}
async function refresh(resetList=true){
 if(loading){await loading;if(!resetList)return;return refresh(true);}
 loading=(async()=>{$('advisory-refresh').disabled=true;$('advisory-more').disabled=true;listStatus.classList.remove('advisory-list-error');listStatus.textContent='Cargando propuestas…';
 try{const d=await api('advisory-proposal-list?offset='+(resetList?0:offset));rows=resetList?d.rows:[...rows,...d.rows];offset=rows.length;$('advisory-more').hidden=!d.hasMore;drawRows();listStatus.textContent=rows.length?rows.length+' propuesta(s) mostrada(s)':'';}
 catch(e){listStatus.classList.add('advisory-list-error');listStatus.textContent=e.message||'No se pudieron cargar las propuestas.';}
 finally{$('advisory-refresh').disabled=false;$('advisory-more').disabled=false;}})();try{await loading;}finally{loading=null;}
}
function edit(r){state(r);for(const k of ['asadaName','date','duration','fee'])form.elements[k].value=r.payload[k];form.querySelector('details').open=true;notice('');update();$('advisory-form-heading').scrollIntoView({block:'start',behavior:'smooth'});form.elements.asadaName.focus({preventScroll:true});}
form.addEventListener('input',update);$('advisory-reset').addEventListener('click',reset);$('advisory-refresh').addEventListener('click',()=>refresh());$('advisory-more').addEventListener('click',()=>refresh(false));
list.addEventListener('click',async event=>{
 const b=event.target.closest('[data-advisory-edit],[data-advisory-delete]');if(!b||busy)return;const r=rows.find(x=>x.id===(b.dataset.advisoryEdit||b.dataset.advisoryDelete));if(!r)return;
 if(b.dataset.advisoryEdit){edit(r);return;}
 if(!confirm('¿Eliminar definitivamente la propuesta de '+r.payload.asadaName+' emitida el '+asDate(r.payload.date)+'? Se eliminarán los datos y el PDF guardado. Esta acción no se puede deshacer.'))return;
 setBusy(true);try{await api('advisory-proposal-delete',{id:r.id,revision:r.revision,confirm:true});if(editing?.id===r.id){setBusy(false);reset();setBusy(true);}await refresh();listStatus.textContent='Propuesta eliminada definitivamente.';}catch(e){listStatus.classList.add('advisory-list-error');listStatus.textContent=e.message;}finally{setBusy(false);}
});
form.addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;
 const shouldSave=event.submitter?.id==='advisory-save';
 setBusy(true);notice(shouldSave?'Guardando datos y documento en la nube…':'Preparando el documento…');
 try{
  const p=read(),pdf=await makeAdvisoryPDF(p);
  if(shouldSave){
   const result=await api('advisory-proposal-save',{id:requestId,revision:editing?.revision??null,proposal:p,pdf:await b64(pdf)});state(result.row);notice('Propuesta guardada. Podés descargar el PDF desde el listado o editarla sin duplicarla.');await refresh();
  }else{
   const url=URL.createObjectURL(pdf),a=document.createElement('a');
   a.href=url;a.download=(platform?'Propuesta_alquiler_plataforma_':'Propuesta_asesoria_mensual_')+p.asadaName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,110)+'_'+p.date+'.pdf';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   notice('Propuesta descargada. No se guardaron los cambios en la nube.');
  }
 }catch(e){notice(e.message||'No se pudo completar la operación. Intente nuevamente.',true);}
 finally{setBusy(false);}
});
(async()=>{try{const who=await api('me');if(who.admin!==true||who.external)throw Error('Esta herramienta es exclusiva de la administración de Star Water.');form.elements.date.value=today();state(null);$('advisory-workspace').hidden=false;$('advisory-history').hidden=false;$('advisory-access').hidden=true;update();refresh();}catch(e){$('advisory-access').textContent=e.message;}})();
