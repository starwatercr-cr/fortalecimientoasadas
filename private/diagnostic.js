(()=>{
'use strict';
const catalog=window.AsadaDiagnostic,$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let pdfAssetsPromise;
function loadPdfAssets(){
 if(!pdfAssetsPromise)pdfAssetsPromise=Promise.all([
  ['assets/jspdf.umd.min.js',()=>window.jspdf?.jsPDF],
  ['assets/diagnostic-fonts.js',()=>window.AsadaDiagnosticFonts],
  ['assets/minutes-fonts.js',()=>window.SWMinutesFonts]
 ].map(([src,ready])=>ready()?Promise.resolve():new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=src;
  script.onload=()=>ready()?resolve():reject(Error('No se pudo cargar el generador PDF.'));
  script.onerror=()=>reject(Error('No se pudo cargar el generador PDF.'));
  document.head.append(script);
 }))).catch(error=>{pdfAssetsPromise=undefined;throw error;});
 return pdfAssetsPromise;
}
const newId=()=>crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),(v,i)=>(i===6?(v&15)|64:i===8?(v&63)|128:v).toString(16).padStart(2,'0')).join('').replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');
const state={step:0,answers:{},meta:{},notes:{},signatures:{},saved:null,id:'',newProspect:false};
let model=null,manage=false,admin=false,busy=false,subject={asadaId:'',prospectId:'',name:''},selection='',mode='new';
let historyRows=[],historyNext=null,historyFilter='all',compareGroup='',compareBase='',compareFollow='',historyToken=0;
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
$('evaluation-date').value=today();
const score=n=>n===null?'Sin valoración':n+' / 100',css=n=>n===null?'unknown':n<50?'priority':n<80?'developing':'strong',dateLabel=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.split('-').reverse().join('/'):String(v||'');
const signaturesCount=s=>Number(Boolean(s?.evaluator))+Number(Boolean(s?.interviewee));
const hasPendingSignatures=()=>Object.keys(state.signatures).some(k=>state.signatures[k]!==state.saved?.signatures?.[k]);
const unsaved=()=>state.saved?hasPendingSignatures():Object.keys(state.answers).length>0;
const canLeave=()=>!unsaved()||confirm('¿Salir de esta evaluación? Los datos o firmas que aún no ha guardado se perderán.');
const scopeData=(s=subject)=>({asada:s.asadaId||'',prospect:s.prospectId||''});
const scopeQS=(s=subject,extra={})=>new URLSearchParams({...scopeData(s),...extra});
async function api(route,payload){const options={credentials:'same-origin',cache:'no-store'};if(payload!==undefined)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const response=await fetch('/api/'+route,options),data=await response.json();if(!response.ok)throw Error(data.error||'No se pudo acceder al expediente.');return data;}
function resetAssessment(){Object.assign(state,{step:0,answers:{},meta:{},notes:{},signatures:{},saved:null,id:'',newProspect:false});model=null;}
function setMode(value){mode=value;for(const [id,show] of [['diag-mode-new',value==='new'],['diag-mode-history',value==='history']])$(id)?.setAttribute('aria-pressed',String(show));}
function progress(){const n=model.questions.filter(q=>state.answers[q.id]?.value!==undefined).length;$('diagnostic-progress').max=model.questions.length;$('diagnostic-progress').value=n;$('answered-count').textContent=n+' de '+model.questions.length+' respondidas';}
let scrollFrame=0;
function revealBlock(block,heading=block){
 heading.focus({preventScroll:true});cancelAnimationFrame(scrollFrame);scrollFrame=requestAnimationFrame(()=>{
  if(!block.isConnected||block.hidden)return;
  const header=document.querySelector('.site-header'),offset=header?Math.max(0,header.getBoundingClientRect().bottom):0;
  window.scrollTo({top:Math.max(0,window.scrollY+block.getBoundingClientRect().top-offset-18),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 });
}
function showStart(scroll=true){
 setMode('new');$('diagnostic-history').hidden=true;$('diagnostic-questions').hidden=true;$('diagnostic-result').hidden=true;$('diagnostic-start').hidden=false;
 if(scroll)revealBlock($('diagnostic-start'),$('diag-start-title'));
}
function newEvaluation(){if(busy||!canLeave())return;resetAssessment();$('evaluation-date').value=today();applySubjectFields();showStart();}
function render(){
 setMode('new');$('diagnostic-history').hidden=true;$('diagnostic-start').hidden=true;$('diagnostic-result').hidden=true;$('diagnostic-questions').hidden=false;
 const a=model.areas[state.step];$('step-label').textContent='Área '+(state.step+1)+' de '+model.areas.length;$('group-title').textContent=a.name;$('active-diagnostic').textContent=model.title;progress();$('question-error').hidden=true;
 $('question-list').innerHTML=a.questions.map(q=>{const answer=state.answers[q.id]||{},options=[...q.options.map((label,i)=>[String(i),label]),['unknown','No tengo información para responder'],...(q.allowNA?[['na','No aplica en esta ASADA (explique el motivo)']]:[])];return '<fieldset class="question"><legend>'+esc(q.text)+'</legend><div class="question-options">'+options.map(([value,label])=>'<label><input type="radio" name="'+q.id+'" value="'+value+'" '+(answer.value===value?'checked':'')+'>'+esc(label)+'</label>').join('')+'</div>'+(q.allowNA?'<label id="reason-label-'+q.id+'" '+(answer.value==='na'?'':'hidden')+'>¿Por qué no aplica?<textarea class="diag-answer-reason" name="reason-'+q.id+'" maxlength="500">'+esc(answer.reason||'')+'</textarea></label>':'')+'</fieldset>';}).join('')+'<label>Observaciones de esta área (opcional)<textarea class="diag-answer-reason" id="diag-area-note" maxlength="1000" placeholder="Puede anotar respaldos revisados, ejemplos o aclaraciones.">'+esc(state.notes[state.step]||'')+'</textarea></label>';
 $('previous').textContent=state.step===0?'Volver a los datos generales':'Anterior';$('next').textContent=state.step===model.areas.length-1?'Ver resultado e informe':'Continuar';revealBlock($('diagnostic-questions'),$('group-title'));
}
const currentResult=()=>state.saved?.payload?.result||model.result(state.answers);
const signatureBox=(key,title,name,role)=>{
 const locked=Boolean(state.saved?.signatures?.[key]),signed=Boolean(state.signatures[key]);
 return '<div class="diag-sign-side"><span class="diag-sign-kicker">'+esc(title)+'</span><strong>'+esc(name)+'</strong><small>'+esc(role)+'</small><canvas id="diag-sign-'+key+'" class="diag-signature" width="680" height="180" aria-label="Firma de '+esc(name)+'" '+(locked?'data-locked="true"':'')+'></canvas><div class="diag-sign-controls">'+(!locked?'<button class="button outline" type="button" id="diag-clear-'+key+'">Borrar firma</button>':'<span class="diag-sign-badge">Firma guardada</span>')+'<span id="diag-status-'+key+'" role="status">'+(locked?'Conservada en el expediente.':signed?'Firma dibujada; pendiente de guardar.':'Pendiente de firma')+'</span></div></div>';
};
function attachmentsView(){
 if(!state.saved)return manage?'<section class="diag-archive-box"><h3>Expediente y documento firmado</h3><p>Guarde la evaluación para crear su expediente. Después podrá adjuntar el PDF impreso y firmado, o una imagen del documento firmado.</p></section>':'';
 const row=state.saved,files=row.attachments||[];
 const list=files.length?'<ul class="diag-file-list">'+files.map(f=>'<li><div><strong>'+esc(f.name)+'</strong><small>'+esc(dateLabel(String(f.uploaded_at||'').slice(0,10)))+' · '+Math.max(1,Math.round(f.size/1024))+' KB</small></div><a class="button outline" href="/api/diagnostic-file?'+esc(scopeQS(state.meta,{id:row.id,file:f.id}).toString())+'">Descargar respaldo ↓</a></li>').join('')+'</ul>':'<p class="small">Aún no hay documentos firmados adjuntos.</p>';
 return '<section class="diag-archive-box" id="diag-archive-section"><div class="diag-history-heading"><div><span class="diag-sign-kicker">EXPEDIENTE GUARDADO</span><h3 id="diag-archive-title" tabindex="-1">Documento firmado y respaldos</h3><p>Conserve aquí el informe que firmaron ambas personas. El archivo adjunto es un respaldo; el sistema no certifica su firma.</p></div><span class="diag-sign-badge">'+files.length+' de 5 respaldos</span></div>'+list+(files.length<5?'<div class="diag-upload-row"><label>Adjuntar PDF firmado, JPG o PNG (hasta 4 MB)<input id="diag-signed-file" type="file" accept="application/pdf,image/jpeg,image/png"></label><button class="button primary" id="diag-upload" type="button">Adjuntar documento firmado</button></div>':'')+'<p id="diag-archive-status" class="small" role="status"></p></section>';
}
function result({scroll=true}={}){
 const r=currentResult();setMode('new');$('diagnostic-history').hidden=true;$('diagnostic-questions').hidden=true;$('diagnostic-start').hidden=true;$('diagnostic-result').hidden=false;
 const saved=state.saved;
 const status=saved?'<p class="diag-saved-notice"><strong>Evaluación guardada</strong> · '+esc(dateLabel(saved.evaluation_date))+' · '+signaturesCount(saved.signatures)+' de 2 firmas dibujadas guardadas. El contenido original se conserva para comparaciones.</p>':manage?'<p class="diag-saved-notice pending"><strong>Informe listo para guardar.</strong> Revise las respuestas antes de conservar la línea base; podrá incorporar firmas y respaldos más adelante.</p>':'<p class="result-notice">Puede descargar este informe; el historial y el guardado pertenecen a la administración o Junta Directiva autorizada.</p>';
 const quickLinks='<div class="diag-quick-links"><button type="button" class="diag-text-action" id="diag-jump-sign">Ir a firmas ↓</button>'+(saved?'<button type="button" class="diag-text-action" id="diag-jump-archive">Adjuntar documento firmado ↓</button>':'')+'</div>';
 const actions='<div class="diag-actions">'+(manage?'<button class="button primary" id="diag-save" type="button">'+(saved?'Guardar firmas':'Guardar evaluación')+'</button>':'')+'<button class="button '+(manage?'outline':'primary')+'" id="diag-pdf" type="button">'+(manage&&!saved?'Guardar y descargar PDF':'Descargar informe en PDF')+'</button>'+(!saved?'<button class="button outline" id="diag-review" type="button">Revisar respuestas</button><button class="button outline" id="diag-meta" type="button">Editar datos de las personas</button>':'')+(manage?'<button class="button outline" id="diag-result-history" type="button">Historial y comparaciones</button>':'')+'</div>';
 $('diagnostic-result').innerHTML='<p class="eyebrow">LÍNEA BASE · '+esc((model?.title||'Diagnóstico de '+state.meta.role).toUpperCase())+'</p><h3 id="result-title" tabindex="-1">'+esc(state.meta.asada)+'</h3><p>'+esc(dateLabel(state.meta.date)+' · '+state.meta.role)+'</p>'+status+actions+quickLinks+'<p id="diag-report-status" role="status" aria-live="polite"></p><div class="score-heading"><div class="score">'+(r.score===null?'—':r.score)+'</div><div><strong>'+esc(r.status)+(r.provisional?' · resultado provisional':'')+'</strong><p>Índice orientativo de prácticas reportadas, de 0 a 100.</p></div></div><p class="result-notice">'+r.known+' preguntas valoradas · '+r.unknown+' por verificar · '+r.na+' no aplicables con explicación. Cobertura: '+r.coverage+' % de las preguntas aplicables. No tener información no equivale a una práctica inexistente.</p><h3>Una lectura para conversar con el equipo</h3><p>'+esc(r.narrative)+'</p><h3>Panorama de las '+r.areas.length+' áreas</h3><p class="small">Menos de 50: atención prioritaria. De 50 a 79: en desarrollo. Desde 80: buena base reportada. La puntuación no certifica cumplimiento.</p>'+r.areas.map(a=>'<div class="diag-chart-row"><div class="diag-chart-label"><strong>'+esc(a.short)+'</strong><span>'+score(a.score)+'</span></div><div class="diag-track" aria-hidden="true"><div class="diag-fill '+css(a.score)+'" style="width:'+(a.score??0)+'%"></div></div><small class="diag-coverage">'+a.known+' valoradas · '+a.unknown+' por verificar · '+a.na+' no aplicables · Cobertura '+a.coverage+' %</small></div>').join('')+'<h3>Plan de mejora inicial</h3><p class="small">Acciones orientativas para acordar responsables y plazos. Se selecciona una brecha relevante por área cuando está disponible y se ordena por menor puntuación.</p>'+(r.priorities.length?'<ol>'+r.priorities.map(q=>'<li class="diag-action-item">'+esc(q.action)+'<small>'+esc(r.areas[q.areaIndex].short)+' · Respuesta: '+esc(q.answer)+'</small></li>').join('')+'</ol>':'<p>Revisen los respaldos con el equipo y mantengan las prácticas reportadas. Si falta información, completen primero su verificación.</p>')+(r.verify.length?'<h3>Información pendiente</h3><p>'+r.verify.length+' preguntas requieren revisión con el equipo. El informe incluye el detalle para reunir los respaldos.</p>':'')+'<section class="diag-sign-box" id="diag-sign-section"><h3 id="diag-sign-title" tabindex="-1">Firma de ambas personas</h3><p class="small">Cada persona puede dibujar su propia firma con lápiz digital, mouse o dedo. También pueden dejar el espacio para firmar el informe impreso. La firma dibujada no es una firma digital certificada.</p><div class="diag-signatures-grid">'+signatureBox('evaluator','PERSONA EVALUADORA',state.meta.evaluator,state.meta.evaluatorRole)+signatureBox('interviewee','PERSONA ENTREVISTADA',state.meta.interviewee,state.meta.intervieweeRole)+'</div>'+(manage?'<div class="diag-actions"><button class="button primary" id="diag-save-signatures" type="button">'+(saved?'Guardar firmas':'Guardar evaluación y firmas')+'</button></div>':'')+'<p id="diag-sign-action-status" class="small" role="status"></p></section>'+attachmentsView()+'<p class="small">Evaluación realizada por '+esc(state.meta.evaluator)+' · '+esc(state.meta.evaluatorRole)+'. El informe conserva las respuestas, observaciones y recomendaciones.</p>';
 signature('evaluator');signature('interviewee');
 $('diag-review')?.addEventListener('click',()=>{state.step=0;render();});$('diag-meta')?.addEventListener('click',()=>showStart());
 $('diag-save')?.addEventListener('click',()=>performSave());$('diag-save-signatures')?.addEventListener('click',()=>performSave());$('diag-pdf').addEventListener('click',()=>downloadPDF());
 $('diag-result-history')?.addEventListener('click',()=>showHistory());$('diag-jump-sign').onclick=()=>revealBlock($('diag-sign-section'),$('diag-sign-title'));$('diag-jump-archive')?.addEventListener('click',()=>revealBlock($('diag-archive-section'),$('diag-archive-title')));$('diag-upload')?.addEventListener('click',()=>uploadSigned());
 updateSaveButtons();if(scroll)revealBlock($('diagnostic-result'),$('result-title'));
}
function updateSaveButtons(){
 const locked=Boolean(state.saved)&&!hasPendingSignatures();
 for(const id of ['diag-save','diag-save-signatures'])if($(id))$(id).disabled=busy||locked;
}
function signature(key){
 const canvas=$('diag-sign-'+key),ctx=canvas.getContext('2d');ctx.strokeStyle='#173b4b';ctx.fillStyle='#173b4b';ctx.lineWidth=2;ctx.lineCap='round';let down=false;
 if(state.signatures[key]){const img=new Image();img.onload=()=>{if(canvas.isConnected)ctx.drawImage(img,0,0,680,180);};img.src=state.signatures[key];}
 if(state.saved?.signatures?.[key])return;
 const point=e=>{const box=canvas.getBoundingClientRect();return [(e.clientX-box.left)*canvas.width/box.width,(e.clientY-box.top)*canvas.height/box.height];};
 canvas.onpointerdown=e=>{if(busy||e.button!==0||!e.isPrimary)return;e.preventDefault();down=true;canvas.setPointerCapture(e.pointerId);const [x,y]=point(e);ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(x,y);};
 canvas.onpointermove=e=>{if(!down||!e.isPrimary)return;e.preventDefault();ctx.lineTo(...point(e));ctx.stroke();};
 const end=()=>{if(!down)return;down=false;state.signatures[key]=canvas.toDataURL('image/png');$('diag-status-'+key).textContent=manage?'Firma dibujada; pendiente de guardar.':'Firma incorporada al informe.';updateSaveButtons();};canvas.onpointerup=end;canvas.onpointercancel=end;
 $('diag-clear-'+key).onclick=()=>{if(busy)return;ctx.clearRect(0,0,680,180);delete state.signatures[key];$('diag-status-'+key).textContent='Pendiente de firma';updateSaveButtons();};
}
function acceptSaved(record){
 state.saved=record;state.id=record.id;state.meta=record.payload.meta;state.answers=record.payload.answers;state.notes=record.payload.notes;state.signatures={...(record.signatures||{})};state.newProspect=false;model=catalog.forRole(state.meta.role);
 if(admin&&state.meta.prospectId){
  const select=$('diag-asada-select'),value='prospect:'+state.meta.prospectId;
  if(!Array.from(select.options).some(o=>o.value===value)){const opt=new Option(state.meta.asada+' · Prospecto',value);opt.dataset.name=state.meta.asada;const group=$('diag-prospect-options');(group||select).append(opt);}
  select.value=value;selection=value;subject={name:state.meta.asada,asadaId:'',prospectId:state.meta.prospectId};applySubjectFields();
 }
}
async function saveCurrent(){
 if(!manage)throw Error('No tiene permiso para guardar esta evaluación.');
 if(!state.saved){
  if(!state.meta.asadaId&&!state.meta.prospectId){if(!admin)throw Error('Seleccione una ASADA registrada.');state.meta.prospectId=newId();state.newProspect=true;}
  state.id ||= newId();
  const submittedSignatures={...state.signatures};const data=await api('diagnostic-save',{...scopeData(state.meta),newProspect:state.newProspect,id:state.id,payload:{modelVersion:catalog.version,meta:state.meta,answers:state.answers,notes:state.notes},signatures:state.signatures});
  acceptSaved(data.record);
  // A retry can find a previously committed record; retain any new signatures awaiting a separate append.
  for(const [k,v] of Object.entries(submittedSignatures))if(!state.saved.signatures?.[k])state.signatures[k]=v;
 }
 if(hasPendingSignatures()){
  const data=await api('diagnostic-signatures',{...scopeData(state.meta),id:state.saved.id,version:state.saved.version,signatures:state.signatures});acceptSaved(data.record);
 }
 return state.saved;
}
function setBusy(value){busy=value;const picker=$('diag-asada-select');if(picker)picker.disabled=value;document.querySelectorAll('#diagnostic-result button,#diag-mode-nav button,#diagnostic-history button').forEach(b=>b.disabled=value);if(!value)updateSaveButtons();}
function message(text){for(const id of ['diag-report-status','diag-archive-status','diag-sign-action-status']){const el=$(id);if(el)el.textContent=text;}}
async function performSave(){
 if(busy)return;setBusy(true);
 try{await saveCurrent();result({scroll:false});message('Evaluación guardada en el expediente privado. '+signaturesCount(state.saved.signatures)+' de 2 firmas dibujadas guardadas.');}catch(e){message(e.message);}finally{setBusy(false);}
}
async function downloadPDF(){
 if(busy)return;setBusy(true);
 try{
  if(manage)await saveCurrent();const r=currentResult(),useLetterhead=Boolean(state.meta.asadaId);
   await Promise.all([loadPdfAssets(),useLetterhead?window.SWLetterhead.load(state.meta.asadaId):Promise.resolve()]);
  const doc=window.buildDiagnosticPDF({meta:state.meta,result:r,notes:state.notes,signatures:state.signatures,useLetterhead});
  doc.save('Diagnostico_'+(state.meta.role==='Junta Directiva'?'Junta_Directiva_':'Administracion_')+state.meta.asada.replace(/[^\p{L}\p{N}_-]+/gu,'_').slice(0,80)+'_'+state.meta.date+'.pdf');
  result({scroll:false});message(manage?'Evaluación guardada. Informe PDF descargado.':'El informe se generó en PDF. Revise las descargas de su navegador.');
 }catch(e){message(e.message);}finally{setBusy(false);}
}
async function uploadSigned(){
 if(busy||!state.saved)return;const file=$('diag-signed-file')?.files[0];if(!file||!['application/pdf','image/jpeg','image/png'].includes(file.type)||file.size>4*1024*1024){message('Seleccione un PDF, JPG o PNG de hasta 4 MB.');return;}
 setBusy(true);try{
  await saveCurrent();
  const q=scopeQS(state.meta,{id:state.saved.id,version:String(state.saved.version)}),res=await fetch('/api/diagnostic-upload?'+q,{method:'POST',credentials:'same-origin',headers:{'Content-Type':file.type},body:file}),data=await res.json();
  if(!res.ok)throw Error(data.error||'No se pudo adjuntar el archivo.');
  acceptSaved(data.record);result({scroll:false});message('Documento firmado adjuntado y conservado en el expediente.');
 }catch(e){message(e.message);}finally{setBusy(false);}
}
function applySubjectFields(){
 $('diag-asada-id').value=subject.asadaId||'';$('diag-prospect-id').value=subject.prospectId||'';
 if(subject.name){$('asada-name').value=subject.name;$('asada-name').readOnly=true;}else $('asada-name').readOnly=false;
}
function chooseSubject(value){
 if(busy)return;
 if(value===selection)return;
 if(!canLeave()){$('diag-asada-select').value=selection;return;}
 resetAssessment();selection=value;historyRows=[];historyNext=null;historyFilter='all';compareGroup='';compareBase='';compareFollow='';
 const option=$('diag-asada-select').selectedOptions[0];
 subject=value.startsWith('prospect:')?{name:option.dataset.name||option.text.replace(/ · Prospecto$/,''),asadaId:'',prospectId:value.slice(9)}:value?{name:option.text,asadaId:value,prospectId:''}:{name:'',asadaId:'',prospectId:''};
 if(!value)$('asada-name').value='';
 applySubjectFields();
 if(mode==='history')loadHistory();else showStart(false);
}
function labelRow(r){return dateLabel(r.evaluation_date)+' · '+(r.summary?.evaluator||'Evaluación')+' · '+String(r.id).slice(0,6);}
const delta=n=>n===null?'No comparable':(n>0?'+':'')+n+' pts';
function comparison(){
 const group=historyRows.filter(r=>r.perspective+'|'+r.model_version===compareGroup),a=group.find(r=>r.id===compareBase),b=group.find(r=>r.id===compareFollow),c=catalog.compareAssessments(a,b),host=$('diag-compare-content');
 if(!c){host.innerHTML='<p class="small">Seleccione dos evaluaciones diferentes de la misma perspectiva y versión.</p>';return;}
 const row=(name,v,coverage)=>'<div class="diag-comparison-value"><strong>'+esc(v===null?'—':v+' / 100')+'</strong><div class="diag-comparison-track"><span class="'+name+'" style="width:'+Math.max(0,Math.min(100,v??0))+'%"></span></div><small>Cobertura '+coverage+' %</small></div>';
 host.innerHTML='<div class="diag-compare-kpis"><div><small>Evaluación base · '+esc(dateLabel(c.base.evaluation_date))+'</small><strong>'+esc(score(c.base.score))+'</strong><span>Cobertura '+c.base.coverage+' %</span></div><div><small>Seguimiento · '+esc(dateLabel(c.follow.evaluation_date))+'</small><strong>'+esc(score(c.follow.score))+'</strong><span>Cobertura '+c.follow.coverage+' %</span></div><div><small>Variación del índice</small><strong>'+esc(delta(c.delta))+'</strong><span>Cobertura: '+esc(c.coverageDelta===null?'No comparable':(c.coverageDelta>0?'+':'')+c.coverageDelta+' p. p.')+'</span></div></div>'+(c.provisional?'<p class="diag-saved-notice pending">Comparación provisional: alguna evaluación tiene información pendiente o cobertura limitada. Revise las evidencias antes de concluir una mejora o deterioro.</p>':'<p class="small">Comparación orientativa de las prácticas reportadas; la variación no certifica cumplimiento.</p>')+'<div class="diag-compare-rows">'+c.areas.map(a=>'<div class="diag-compare-row"><strong>'+esc(a.short)+'</strong>'+row('base',a.base,a.baseCoverage)+row('follow',a.follow,a.followCoverage)+'<span class="diag-delta '+(a.delta===null||a.delta===0?'neutral':a.delta>0?'positive':'negative')+'">'+esc(delta(a.delta))+'</span></div>').join('')+'</div><p class="small">Gris: evaluación base · Verde azulado: seguimiento. Las áreas sin valoración no se tratan como cero.</p>';
}
function renderHistory(){
 const host=$('diagnostic-history'),groups=new Map();
 for(const r of historyRows){const k=r.perspective+'|'+r.model_version;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const comparable=[...groups.entries()].filter(([,list])=>list.length>=2);
 if(!comparable.some(([k])=>k===compareGroup))compareGroup=comparable[0]?.[0]||'';
 const group=groups.get(compareGroup)||[];
 if(!group.some(r=>r.id===compareBase))compareBase=group.at(-1)?.id||'';
 if(!group.some(r=>r.id===compareFollow)||compareFollow===compareBase)compareFollow=group.find(r=>r.id!==compareBase)?.id||'';
 const filtered=historyRows.filter(r=>historyFilter==='all'||r.perspective===historyFilter);
 const optionList=value=>group.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===value?'selected':'')+'>'+esc(labelRow(r))+'</option>').join('');
 const compareHTML=comparable.length?'<div class="diag-history-compare" id="diag-compare-section"><h3 id="diag-compare-title" tabindex="-1">Comparar evaluaciones</h3><p class="small">Compare una línea base y un seguimiento del mismo instrumento. Se ordenan cronológicamente.</p><label>Perspectiva y versión<select id="diag-compare-group">'+comparable.map(([k,list])=>'<option value="'+esc(k)+'" '+(k===compareGroup?'selected':'')+'>'+esc(list[0].perspective)+' · instrumento v'+list[0].model_version+'</option>').join('')+'</select></label><div class="diag-fields"><label>Primera evaluación<select id="diag-compare-base">'+optionList(compareBase)+'</select></label><label>Segunda evaluación<select id="diag-compare-follow">'+optionList(compareFollow)+'</select></label></div><div id="diag-compare-content"></div></div>':'<p class="diag-history-empty">Cuando tenga dos evaluaciones de la misma perspectiva y versión, podrá comparar sus resultados aquí.</p>';
 host.innerHTML='<div class="diag-history-heading"><div><p class="eyebrow">EXPEDIENTE HISTÓRICO</p><h3 id="diag-history-title" tabindex="-1">'+esc(subject.name||'Seleccione una ASADA')+'</h3><p>Evaluaciones conservadas, informes y documentos firmados.</p></div><div class="diag-history-actions">'+(comparable.length?'<button class="button outline" type="button" id="diag-jump-compare">Comparar ↓</button>':'')+'<button type="button" class="button outline" id="diag-refresh-history">Actualizar</button></div></div>'+(!subject.asadaId&&!subject.prospectId?'<p>Seleccione una ASADA registrada o un prospecto existente. Puede crear su primera evaluación desde «Nueva evaluación».</p>':'<div class="diag-history-heading diag-history-list-head"><div><h3>Evaluaciones guardadas</h3><p class="small">'+historyRows.length+' registros cargados</p></div><label>Perspectiva<select id="diag-history-filter"><option value="all">Todas</option><option value="Junta Directiva">Junta Directiva</option><option value="Administración">Administración</option></select></label></div>'+(filtered.length?'<div class="diag-history-list">'+filtered.map(r=>'<article class="diag-history-item"><div><span class="diag-sign-kicker">'+esc(r.perspective.toUpperCase())+' · '+esc(dateLabel(r.evaluation_date))+'</span><h4>'+esc(r.summary?.evaluator||'Evaluación')+'</h4><p class="small">'+esc(r.summary?.interviewee||'')+' · Cobertura '+r.coverage+' %</p><span class="diag-sign-badge">'+r.signature_count+' / 2 firmas dibujadas · '+r.attachment_count+' respaldo(s)</span></div><div class="diag-history-score '+css(r.score)+'"><strong>'+esc(score(r.score))+'</strong><small>'+esc(r.summary?.status||'')+'</small></div><button type="button" class="button outline" data-diag-open="'+esc(r.id)+'">Abrir expediente →</button></article>').join('')+'</div>':'<p class="diag-history-empty">No hay evaluaciones guardadas para este filtro.</p>')+(historyNext!==null?'<button class="button outline" type="button" id="diag-more-history">Cargar más</button>':'')+compareHTML)+'<p id="diag-history-status" role="status"></p>';
 if($('diag-history-filter'))$('diag-history-filter').value=historyFilter;
 $('diag-refresh-history').onclick=()=>loadHistory();$('diag-jump-compare')?.addEventListener('click',()=>revealBlock($('diag-compare-section'),$('diag-compare-title')));
 $('diag-more-history')?.addEventListener('click',()=>loadHistory(true));
 if($('diag-history-filter'))$('diag-history-filter').onchange=e=>{historyFilter=e.target.value;renderHistory();};
 if($('diag-compare-group')){
  $('diag-compare-group').onchange=e=>{compareGroup=e.target.value;compareBase='';compareFollow='';renderHistory();};
  $('diag-compare-base').onchange=e=>{compareBase=e.target.value;comparison();};$('diag-compare-follow').onchange=e=>{compareFollow=e.target.value;comparison();};comparison();
 }
 host.querySelectorAll('[data-diag-open]').forEach(b=>b.onclick=()=>openAssessment(b.dataset.diagOpen));
}
async function loadHistory(append=false){
 const token=++historyToken,host=$('diagnostic-history');if(!append){historyRows=[];historyNext=null;host.innerHTML='<h3 tabindex="-1" id="diag-history-title">Historial y comparaciones</h3><p>Cargando evaluaciones…</p>';}
 if(!subject.asadaId&&!subject.prospectId){renderHistory();return;}
 try{const data=await api('diagnostic-list?'+scopeQS(subject,{offset:String(append?historyNext||0:0)}));if(token!==historyToken||mode!=='history')return;historyRows=append?[...historyRows,...data.rows.filter(r=>!historyRows.some(old=>old.id===r.id))]:data.rows;historyNext=data.next;renderHistory();}
 catch(e){if(token===historyToken){renderHistory();$('diag-history-status').textContent=e.message;}}
}
function showHistory(){
 if(busy||!manage||!canLeave())return;resetAssessment();setMode('history');$('diagnostic-start').hidden=true;$('diagnostic-questions').hidden=true;$('diagnostic-result').hidden=true;$('diagnostic-history').hidden=false;loadHistory().then(()=>{if(mode==='history'&&$('diag-history-title'))revealBlock($('diagnostic-history'),$('diag-history-title'));});
}
async function openAssessment(id){
 if(busy)return;setBusy(true);
 try{const data=await api('diagnostic-detail?'+scopeQS(subject,{id}));acceptSaved(data.record);result();}
 catch(e){$('diag-history-status').textContent=e.message;}finally{setBusy(false);}
}
$('start-form').onsubmit=e=>{
 e.preventDefault();const form=e.target,meta=Object.fromEntries(new FormData(form));for(const key of Object.keys(meta))meta[key]=meta[key].trim();
 const next=catalog.forRole(meta.role),required=['asada','date','evaluator','evaluatorRole','interviewee','intervieweeRole','role'];
 if(!next||required.some(k=>!meta[k])){const name=required.find(k=>!meta[k]),input=form.elements[name] instanceof HTMLElement?form.elements[name]:form.querySelector('input[name=role]');input?.setCustomValidity('Complete los datos con información válida.');input?.reportValidity();input?.setCustomValidity('');return;}
 const roleChanged=Boolean(state.meta.role&&state.meta.role!==meta.role);
 const asadaChanged=Boolean(state.meta.asada&&(state.meta.asada!==meta.asada||state.meta.asadaId!==meta.asadaId||state.meta.prospectId!==meta.prospectId));
 if(roleChanged||asadaChanged){
  if(Object.keys(state.answers).length&&!confirm('¿Iniciar una evaluación diferente? Las respuestas y observaciones actuales se descartarán para no mezclar perspectivas o ASADAS.')){
   form.querySelector('input[name=role][value="'+state.meta.role+'"]').checked=true;form.elements.asada.value=state.meta.asada;$('diag-asada-id').value=state.meta.asadaId||'';$('diag-prospect-id').value=state.meta.prospectId||'';updateChoice();return;
  }resetAssessment();
 }
 if(JSON.stringify(meta)!==JSON.stringify(state.meta))state.signatures={};
 state.meta=meta;model=next;state.id ||= newId();
 if(model.questions.every(q=>state.answers[q.id]?.value!==undefined))result();else render();
};
const updateChoice=()=>{const choice=catalog.forRole(document.querySelector('input[name=role]:checked')?.value);$('diagnostic-choice-note').textContent=choice?choice.questions.length+' preguntas · '+choice.areas.length+' áreas · '+choice.description:'Seleccione una de las dos perspectivas para iniciar.';};
$('start-form').addEventListener('change',e=>{if(e.target.name==='role')updateChoice();});updateChoice();
$('diag-mode-new').onclick=newEvaluation;$('diag-mode-history').onclick=showHistory;
(async()=>{
 try{
  const who=await api('me');admin=who.admin===true;manage=!who.external&&(admin||['Administración','Junta Directiva'].includes(who.role));
  if(!admin&&who.asada?.id){subject={name:who.asada.name,asadaId:who.asada.id,prospectId:''};applySubjectFields();}
  if(manage){
   const data=await api('diagnostic-subjects');
   $('diag-mode-nav').hidden=false;
   if(admin){
    const select=$('diag-asada-select'),registered=document.createElement('optgroup'),prospectGroup=document.createElement('optgroup');registered.label='ASADAS registradas';prospectGroup.label='ASADAS prospecto · privadas';prospectGroup.id='diag-prospect-options';
    for(const a of data.asadas||[])registered.append(new Option(a.name,a.id));
    for(const p of data.prospects||[]){const opt=new Option(p.name+' · Prospecto','prospect:'+p.id);opt.dataset.name=p.name;prospectGroup.append(opt);}
    select.replaceChildren(new Option('Nueva ASADA no registrada',''),registered,prospectGroup);$('diag-asada-picker').hidden=false;select.addEventListener('change',()=>chooseSubject(select.value));
   }
   $('diag-storage-note').textContent='Guarde las evaluaciones y sus firmas en el historial privado. Podrá comparar futuras evaluaciones y adjuntar el documento firmado.';
  }
 }catch(e){$('diag-storage-note').textContent='No se pudo cargar el historial: '+e.message+'. Puede intentar recargar antes de iniciar una evaluación.';manage=false;}
})();
$('questions-form').onchange=e=>{if(e.target.matches('input[type=radio]')){const q=model.questions.find(q=>q.id===e.target.name);if(!q)return;state.answers[q.id]={...state.answers[q.id],value:e.target.value};state.signatures={};const reason=$('reason-label-'+q.id);if(reason)reason.hidden=e.target.value!=='na';progress();$('question-error').hidden=true;}};
$('questions-form').oninput=e=>{if(e.target.name?.startsWith('reason-')){const id=e.target.name.slice(7);state.answers[id]={...state.answers[id],reason:e.target.value};state.signatures={};}if(e.target.id==='diag-area-note'){state.notes[state.step]=e.target.value;state.signatures={};}};
$('questions-form').onsubmit=e=>{e.preventDefault();const missing=model.areas[state.step].questions.find(q=>{const a=state.answers[q.id];return !a||a.value===undefined||(a.value==='na'&&!String(a.reason||'').trim());});if(missing){$('question-error').textContent='Responda las '+model.areas[state.step].questions.length+' preguntas de esta área para continuar. Si elige No aplica, explique el motivo.';$('question-error').hidden=false;const input=document.querySelector('[name="'+(state.answers[missing.id]?.value==='na'?'reason-':'')+missing.id+'"]');if(input)revealBlock(input.closest('.question')||input,input);return;}if(state.step===model.areas.length-1)result();else{state.step++;render();}};
$('previous').onclick=()=>{if(state.step===0){showStart();}else{state.step--;render();}};
const menu=document.querySelector('.menu-toggle');if(menu)menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));document.getElementById('nav-links')?.classList.toggle('open',open);});
window.addEventListener('beforeunload',e=>{if(unsaved()){e.preventDefault();e.returnValue='';}});
})();
