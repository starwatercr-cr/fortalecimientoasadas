import {PLAN_TYPES,PLAN_EXAMPLES,META,ACTION_COLUMNS,normalizePlan,planReview,planDocument,advance} from './plans-model.js?v=71';
import {buildPlanPDF,buildPlanWord} from './plans-export.js?v=82';
const $=s=>document.getElementById('pl-'+s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}),message=(s,error=false)=>{for(const id of ['status','action-status']){const e=$(id);e.textContent=s;e.hidden=false;e.classList.toggle('pl-error',error);}};
let busy=false,canEdit=false,records=[],meta={},current=null,files=[],step=0,dirty=false,mode='guided',activeAsada='';
const mark=()=>{dirty=true;$('dirty').hidden=false;$('preview-box').hidden=true;};
async function api(route,p){const r=await fetch('/api/'+route,{method:p?'POST':'GET',credentials:'same-origin',headers:p?{'Content-Type':'application/json'}:{},body:p?JSON.stringify(p):undefined});let d;try{d=await r.json();}catch{throw Error('No se pudo consultar el servicio. Revise su conexión.');}if(!r.ok)throw Error(d.error||'No se pudo completar la operación.');return d;}
function lock(v){busy=v;document.querySelectorAll('#pl-root button,#pl-root input,#pl-root textarea,#pl-root select').forEach(e=>e.disabled=v);document.querySelectorAll('[data-pending]').forEach(e=>e.disabled=true);$('save').disabled=v||!canEdit;$('upload').disabled=v||!canEdit||!current?.id;}
async function action(fn){if(busy)return;lock(true);try{await fn();}catch(e){message(e.message,true);$('action-status').scrollIntoView({block:'center'});$('action-status').focus({preventScroll:true});}finally{lock(false);}}
const cell=(col,value='',attrs='')=>col.options?'<select '+attrs+'>'+col.options.map(o=>'<option '+(o===value?'selected':'')+'>'+esc(o)+'</option>').join(''):(col.id==='due'||col.id==='reviewDate'?'<input type="date" '+attrs+' value="'+esc(value)+'">':'<textarea rows="2" maxlength="1500" '+attrs+'>'+esc(value)+'</textarea>');
function table(id,cols,rows=[]){return '<div class="pl-table"><table data-table="'+id+'"><thead><tr>'+cols.map(c=>'<th>'+esc(c.label)+'</th>').join('')+'<th>Opciones</th></tr></thead><tbody>'+rows.map(r=>tableRow(cols,r)).join('')+'</tbody></table></div><button class="button outline" data-add="'+id+'">Agregar fila</button>';}
function tableRow(cols,r={}){return '<tr>'+cols.map(c=>'<td><label><span class="pl-row-label">'+esc(c.label)+'</span>'+cell(c,r[c.id]||'', 'data-col="'+c.id+'"')+'</label></td>').join('')+'<td><button class="button outline" data-remove>Quitar registro</button></td></tr>';}
let draft=null, stepViews=[];
function captureStep(){
 if(!draft)return;
 const host=$('fields');
 for(const e of host.querySelectorAll('[data-meta]'))draft.meta[e.dataset.meta]=e.value;
 for(const e of host.querySelectorAll('[data-answer]'))draft.answers[e.dataset.answer]=e.value;
 for(const t of host.querySelectorAll('[data-table]')){
  const rows=[...t.querySelectorAll('tbody tr')].map(tr=>Object.fromEntries([...tr.querySelectorAll('[data-col]')].map(e=>[e.dataset.col,e.value])));
  if(t.dataset.table==='actions')draft.actions=rows;else draft.tables[t.dataset.table]=rows;
 }
}
function read(){captureStep();return normalizePlan(draft);}
function render(p){
 const def=PLAN_TYPES[p.type],sections=mode==='existing'?[]:def.sections;
 draft={type:p.type,mode,meta:{...p.meta},answers:{...p.answers},tables:{...p.tables},actions:[...p.actions]};
 $('title').textContent=def.title;$('intro').textContent=def.intro;
 stepViews=[
  {title:'Datos generales',body:()=>'<p class="pl-info">'+(mode==='existing'?'Registre los datos de seguimiento del plan existente.':'Escriba o confirme los datos de su ASADA para comenzar el plan.')+'</p><div class="pl-grid">'+META.map(f=>'<label>'+esc(f.label)+cell(f,draft.meta[f.id]||'','data-meta="'+f.id+'"')+'</label>').join('')+'</div>'},
  ...sections.map(s=>({title:s.title,body:()=>{
   const example=PLAN_EXAMPLES[p.type]?.[s.id];
   return (example?'<details class="pl-example"><summary>Ver ejemplo orientativo</summary><p>'+esc(example)+'</p></details>':'')+
    s.fields.map(f=>'<label>'+esc(f.label)+'<textarea rows="4" maxlength="6000" data-answer="'+s.id+'.'+f.id+'" placeholder="'+esc(f.help||'Escriba la información de su ASADA.')+'">'+esc(draft.answers[s.id+'.'+f.id]||'')+'</textarea></label>').join('')+
    (s.table?table(s.id,s.table,draft.tables[s.id]||[]):'');
  }})),
  {title:'Acciones y seguimiento',body:()=>'<p>Indique la actividad, el responsable, la fecha límite y la evidencia esperada.</p>'+table('actions',ACTION_COLUMNS,draft.actions)}
 ];
 $('steps').innerHTML=stepViews.map(({title},i)=>'<button type="button" class="button outline" data-step="'+i+'">'+'<span class="pl-step-num">'+(i+1)+'</span><span>'+esc(title)+'</span></button>').join('');
 $('editor').hidden=false;$('library').hidden=true;syncAttachments();$('attachments').open=mode==='existing';
 go(0,false,false);$('preview-box').hidden=true;$('files').innerHTML='';$('dirty').hidden=!dirty;
}
function syncAttachments(){$('attachments').hidden=mode==='guided'&&!current?.id;}
function go(i,focus=false,preserve=true){
 if(!stepViews.length)return;
 if(preserve)captureStep();
 step=Math.max(0,Math.min(i,stepViews.length-1));
 const view=stepViews[step],host=$('fields');
 host.innerHTML='<h3 id="pl-field-title" tabindex="-1">'+esc(view.title)+'</h3>'+view.body();
 $('steps').querySelectorAll('[data-step]').forEach((b,j)=>{if(j===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
 $('step-progress').textContent='Apartado '+(step+1)+' de '+stepViews.length;$('progress-bar').style.width=((step+1)/stepViews.length*100)+'%';$('prev').hidden=step===0;$('next').hidden=step===stepViews.length-1;
 if(focus){$('field-title').focus({preventScroll:true});host.scrollIntoView({block:'start'});}
}
function report(){const p=read();const r=planDocument(p,files,today());if(p.meta.approval==='Aprobado'&&p.mode==='guided'&&r.review.missing.length)throw Error('Complete la información antes de descargar como aprobado, o seleccione Borrador / En revisión.');if(p.meta.approval==='Aprobado'&&p.mode==='existing'&&!files.some(f=>['Plan existente','Plan firmado'].includes(f.category)&&f.type==='application/pdf'))throw Error('Adjunte el PDF del plan existente antes de registrar aprobación.');$('preview-box').hidden=false;$('report').innerHTML='<p class="pl-info">'+esc(r.status)+' · '+r.review.missing.length+' apartados por completar · '+r.review.late.length+' actividades vencidas.</p>'+r.chapters.map((c,i)=>'<h3>'+(i+1)+'. '+esc(c.title)+'</h3>'+c.paragraphs.map(p=>'<p style="white-space:pre-wrap">'+esc(p)+'</p>').join('')+(c.table?'<div class="pl-table"><table><thead><tr>'+c.table.columns.map(col=>'<th>'+esc(col.label)+'</th>').join('')+'</tr></thead><tbody>'+c.table.rows.map(row=>'<tr>'+c.table.columns.map(col=>'<td>'+esc(row[col.id]||'Por completar')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'')).join('');return r;}
function renderList(){
 const query=$('search').value.trim().toLocaleLowerCase('es');
 const filtered=records.filter(row=>[PLAN_TYPES[row.type]?.title,row.payload.meta.period,row.payload.meta.approval].join(' ').toLocaleLowerCase('es').includes(query));
 $('count').textContent='· '+records.length;
 $('list').innerHTML=filtered.length?filtered.map(row=>{
  const review=planReview(row.payload,today());
  return '<article class="pl-record"><div><span class="pl-badge">'+esc(row.payload.meta.approval)+'</span><span class="pl-kicker">Versión '+esc(row.version)+'</span><h3>'+esc(PLAN_TYPES[row.type].title)+'</h3><p>Período: '+esc(row.payload.meta.period||'Por definir')+' · Próxima revisión: '+esc(row.payload.meta.reviewDate||'Por definir')+(review.reviewLate?' · Vencida':'')+'</p><p>'+review.missing.length+' campos por completar · '+review.late.length+' actividades vencidas · '+(review.progress===null?'Sin actividades registradas':'Avance '+review.progress.toFixed(0)+' %')+'</p></div><button class="button outline" data-open="'+esc(row.id)+'">Abrir plan <span aria-hidden="true">›</span></button></article>';
 }).join(''):'<p class="pl-empty">'+(records.length?'No se encontraron planes con esa búsqueda.':'Todavía no hay planes guardados. Elija una plantilla para comenzar.')+'</p>';
}
async function load(){
 const d=await api('plans-data?asada='+encodeURIComponent($('asada').value));records=d.records;meta=d.meta;canEdit=d.canEdit;activeAsada=d.asada.id;
 const reviews=records.map(row=>planReview(row.payload,today())),late=reviews.reduce((n,x)=>n+x.late.length,0),expired=reviews.filter(x=>x.reviewLate).length;
 $('stats').innerHTML=[['Planes registrados',records.length],['Actividades vencidas',late],['Revisiones vencidas',expired]].map(([s,n])=>'<p>'+s+'<strong>'+n+'</strong></p>').join('');
 renderList();
}
function confirmChange(){return !dirty||window.confirm('Hay cambios sin guardar. ¿Desea descartarlos y abrir otro plan?');}
function fresh(type,newMode){if(!confirmChange())return;current={type};mode=newMode;dirty=false;files=[];render({type,meta:{...meta,approval:'Borrador'},answers:{},tables:{},actions:[]});$('editor').scrollIntoView({block:'start'});message('Complete el plan por pasos. Puede guardar un borrador y continuar después.');lock(false);}
async function open(id){if(!confirmChange())return;const row=records.find(r=>r.id===id);if(!row)throw Error('Plan no disponible.');current=row;mode=row.payload.mode;dirty=false;render(row.payload);await loadFiles();$('editor').scrollIntoView({block:'start'});message('Plan cargado. Los cambios se guardan con control de versión.');}
async function loadFiles(){if(!current?.id){files=[];return;}files=(await api('plans-files?'+new URLSearchParams({asada:$('asada').value,plan:current.id}))).files;$('files').innerHTML=files.length?files.map((f,i)=>'<p>Anexo '+(i+1)+': '+esc(f.name)+' · '+esc(f.category)+' · versión al adjuntar: '+f.plan_version+' · <a href="/api/plans-file?'+new URLSearchParams({asada:$('asada').value,id:f.id})+'">Descargar '+esc(f.filename)+'</a></p>').join(''):'<p>No hay documentos adjuntos a este plan.</p>';}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);}
const labels={residues:'GR',water:'SA',risk:'RG',emergency:'RE'};
$('types').innerHTML=Object.entries(PLAN_TYPES).map(([k,d])=>'<article class="pl-box pl-card"><div class="pl-card-top"><span class="pl-card-mark" aria-hidden="true">'+labels[k]+'</span><span class="pl-kicker">Plantilla guiada</span></div><h2>'+esc(d.title)+'</h2><p>'+esc(d.intro)+'</p><div class="pl-card-actions"><button class="button primary" data-new="'+k+'">Crear plan <span aria-hidden="true">›</span></button><button class="button outline" data-existing="'+k+'">Registrar plan existente</button></div></article>').join('');
$('upcoming').innerHTML=['Plan de Hidrantes','Plan de Salud Ocupacional'].map(title=>'<article><span class="pl-kicker">Próximamente</span><h3>'+esc(title)+'</h3><p>Estructura pendiente de incorporar y revisar.</p><button class="button outline" data-pending disabled>En preparación</button></article>').join('');
$('search').oninput=renderList;
$('back').onclick=()=>{if(!confirmChange())return;current=null;draft=null;dirty=false;files=[];$('editor').hidden=true;$('library').hidden=false;$('dirty').hidden=true;$('library').scrollIntoView({block:'start'});message('Seleccione un plan para continuar.');};
$('types').onclick=e=>{const b=e.target.closest('[data-new],[data-existing]');if(b)fresh(b.dataset.new||b.dataset.existing,b.dataset.existing?'existing':'guided');};$('list').onclick=e=>{const b=e.target.closest('[data-open]');if(b)action(()=>open(b.dataset.open));};$('steps').onclick=e=>{const b=e.target.closest('[data-step]');if(b)go(Number(b.dataset.step),true);};$('prev').onclick=()=>go(step-1,true);$('next').onclick=()=>go(step+1,true);$('fields').oninput=mark;$('fields').onchange=mark;$('fields').onclick=e=>{const remove=e.target.closest('[data-remove]');if(remove){remove.closest('tr').remove();mark();return;}const b=e.target.closest('[data-add]');if(!b)return;const id=b.dataset.add,cols=id==='actions'?ACTION_COLUMNS:PLAN_TYPES[current.type].sections.find(s=>s.id===id).table;const t=$('fields').querySelector('[data-table="'+id+'"]');if(t.querySelectorAll('tbody tr').length>=150){message('Use hasta 150 filas por tabla.',true);return;}t.querySelector('tbody').insertAdjacentHTML('beforeend',tableRow(cols));mark();};
$('save').onclick=()=>action(async()=>{const payload=read();const d=await api('plans-save',{asada:$('asada').value,id:current.id,version:current.version,payload});current=d.record;syncAttachments();dirty=false;$('dirty').hidden=true;await load();message('Plan y seguimiento guardados en el espacio privado de su ASADA.');});$('preview').onclick=()=>action(()=>{report();$('preview-box').scrollIntoView({block:'start'});});$('word').onclick=()=>action(async()=>{const r=report();download(await buildPlanWord(r),r.title.replace(/[^\p{L}\p{N}]+/gu,'_')+'.docx');message('Word editable preparado con la información actual'+(dirty?' (hay cambios sin guardar).':'.'));});$('pdf').onclick=()=>action(async()=>{await window.SWLetterhead.load();const r=report();buildPlanPDF(r).save(r.title.replace(/[^\p{L}\p{N}]+/gu,'_')+'.pdf');message('PDF preparado; revise los apartados pendientes antes de aprobar.');});
$('upload').onclick=()=>action(async()=>{if(!current?.id||dirty)throw Error('Guarde el plan y sus cambios antes de adjuntar documentos.');const file=$('file').files[0],name=$('file-name').value.trim();if(!file||!name)throw Error('Seleccione el archivo y escriba su nombre.');if(file.size>5*1024*1024)throw Error('El archivo debe pesar como máximo 5 MB. Comprímalo o divídalo en partes.');const r=await fetch('/api/plans-upload?'+new URLSearchParams({asada:$('asada').value,plan:current.id,name,category:$('file-category').value}),{method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type},body:file});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo adjuntar.');await loadFiles();$('file').value='';$('file-name').value='';message('Documento privado adjuntado al plan.');});$('reload').onclick=()=>action(load);$('asada').onchange=()=>action(async()=>{if(!confirmChange()){$('asada').value=activeAsada;return;}current=null;files=[];dirty=false;$('editor').hidden=true;$('library').hidden=false;await load();});window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
(async()=>{lock(true);try{const d=await api('plans-asadas');canEdit=d.canEdit;$('asada').innerHTML=d.asadas.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('');await load();message('Elija un plan guiado o registre un plan existente. ');}catch(e){message(e.message,true);}finally{lock(false);}})();
