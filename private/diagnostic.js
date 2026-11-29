(()=>{
'use strict';
const catalog=window.AsadaDiagnostic,$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={step:0,answers:{},meta:{},notes:{},signature:null};
let model=null;
$('evaluation-date').value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
const score=n=>n===null?'Sin valoración':n+' / 100',css=n=>n===null?'unknown':n<50?'priority':n<80?'developing':'strong';
function progress(){const n=model.questions.filter(q=>state.answers[q.id]?.value!==undefined).length;$('diagnostic-progress').max=model.questions.length;$('diagnostic-progress').value=n;$('answered-count').textContent=n+' de '+model.questions.length+' respondidas';}
// Move to the top of the new block after rendering, keeping it below the sticky header.
let scrollFrame=0;
function revealBlock(block,heading=block){
 heading.focus({preventScroll:true});
 cancelAnimationFrame(scrollFrame);
 scrollFrame=requestAnimationFrame(()=>{
  if(!block.isConnected||block.hidden)return;
  const header=document.querySelector('.site-header');
  const offset=header?Math.max(0,header.getBoundingClientRect().bottom):0;
  const top=Math.max(0,window.scrollY+block.getBoundingClientRect().top-offset-18);
  window.scrollTo({top,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 });
}
function showStart(){
 $('diagnostic-questions').hidden=true;$('diagnostic-result').hidden=true;$('diagnostic-start').hidden=false;
 revealBlock($('diagnostic-start'),$('diag-start-title'));
}
function render(){
 $('diagnostic-start').hidden=true;$('diagnostic-result').hidden=true;$('diagnostic-questions').hidden=false;
 const a=model.areas[state.step];$('step-label').textContent='Área '+(state.step+1)+' de '+model.areas.length;$('group-title').textContent=a.name;$('active-diagnostic').textContent=model.title;progress();$('question-error').hidden=true;
 $('question-list').innerHTML=a.questions.map(q=>{const answer=state.answers[q.id]||{},options=[...q.options.map((label,i)=>[String(i),label]),['unknown','No tengo información para responder'],...(q.allowNA?[['na','No aplica en esta ASADA (explique el motivo)']]:[])];return '<fieldset class="question"><legend>'+esc(q.text)+'</legend><div class="question-options">'+options.map(([value,label])=>'<label><input type="radio" name="'+q.id+'" value="'+value+'" '+(answer.value===value?'checked':'')+'>'+esc(label)+'</label>').join('')+'</div>'+(q.allowNA?'<label id="reason-label-'+q.id+'" '+(answer.value==='na'?'':'hidden')+'>¿Por qué no aplica?<textarea class="diag-answer-reason" name="reason-'+q.id+'" maxlength="500">'+esc(answer.reason||'')+'</textarea></label>':'')+'</fieldset>';}).join('')+'<label>Observaciones de esta área (opcional)<textarea class="diag-answer-reason" id="diag-area-note" maxlength="1000" placeholder="Puede anotar respaldos revisados, ejemplos o aclaraciones.">'+esc(state.notes[state.step]||'')+'</textarea></label>';
 $('previous').textContent=state.step===0?'Volver a los datos generales':'Anterior';$('next').textContent=state.step===model.areas.length-1?'Ver resultado e informe':'Continuar';revealBlock($('diagnostic-questions'),$('group-title'));
}
function result(){
 const r=model.result(state.answers);$('diagnostic-questions').hidden=true;$('diagnostic-start').hidden=true;$('diagnostic-result').hidden=false;
 $('diagnostic-result').innerHTML='<p class="eyebrow">LÍNEA BASE · '+esc(model.title.toUpperCase())+'</p><h3 id="result-title" tabindex="-1">'+esc(state.meta.asada)+'</h3><p>'+esc(state.meta.date+' · '+state.meta.role)+'</p><div class="score-heading"><div class="score">'+(r.score===null?'—':r.score)+'</div><div><strong>'+esc(r.status)+(r.provisional?' · resultado provisional':'')+'</strong><p>Índice orientativo de prácticas reportadas, de 0 a 100.</p></div></div><p class="result-notice">'+r.known+' preguntas valoradas · '+r.unknown+' por verificar · '+r.na+' no aplicables con explicación. Cobertura: '+r.coverage+' % de las preguntas aplicables. No tener información no equivale a una práctica inexistente.</p><h3>Una lectura para conversar con el equipo</h3><p>'+esc(r.narrative)+'</p><h3>Panorama de las '+r.areas.length+' áreas</h3><p class="small">Menos de 50: atención prioritaria. De 50 a 79: en desarrollo. Desde 80: buena base reportada. La puntuación no certifica cumplimiento.</p>'+r.areas.map(a=>'<div class="diag-chart-row"><div class="diag-chart-label"><strong>'+esc(a.short)+'</strong><span>'+score(a.score)+'</span></div><div class="diag-track" aria-hidden="true"><div class="diag-fill '+css(a.score)+'" style="width:'+(a.score??0)+'%"></div></div><small class="diag-coverage">'+a.known+' valoradas · '+a.unknown+' por verificar · '+a.na+' no aplicables · Cobertura '+a.coverage+' %</small></div>').join('')+'<h3>Plan de mejora inicial</h3><p class="small">Acciones orientativas para acordar responsables y plazos. Se selecciona una brecha relevante por área cuando está disponible y se ordena por menor puntuación.</p>'+(r.priorities.length?'<ol>'+r.priorities.map(q=>'<li class="diag-action-item">'+esc(q.action)+'<small>'+esc(model.areas[q.areaIndex].short)+' · Respuesta: '+esc(q.answer)+'</small></li>').join(''):'<p>Revisen los respaldos con el equipo y mantengan las prácticas reportadas. Si falta información, completen primero su verificación.</p>')+(r.verify.length?'<h3>Información pendiente</h3><p>'+r.verify.length+' preguntas requieren revisión con el equipo. El informe incluye el detalle para reunir los respaldos.</p>':'')+'<section class="diag-sign-box"><h3>Persona entrevistada y firma</h3><p><strong>'+esc(state.meta.interviewee)+'</strong> · '+esc(state.meta.intervieweeRole)+'</p><p class="small">Puede dibujar su firma con el mouse o con el dedo, o dejar el espacio para firmar el informe impreso. Esta es una firma dibujada; no es una firma digital certificada.</p><canvas id="diag-signature" class="diag-signature" width="680" height="180" aria-label="Espacio para dibujar la firma de la persona entrevistada"></canvas><button class="button outline" type="button" id="diag-clear-signature">Borrar firma</button><p id="diag-signature-status" class="small" role="status">'+(state.signature?'Firma incorporada.':'Firma pendiente; se dejará un espacio en el PDF.')+'</p></section><p class="small">Evaluación realizada por '+esc(state.meta.evaluator)+' · '+esc(state.meta.evaluatorRole)+'. El informe incluye las respuestas, observaciones y recomendaciones. Descárguelo antes de salir.</p><div class="diag-actions"><button class="button primary" id="diag-pdf" type="button">Descargar informe en PDF</button><button class="button outline" id="diag-review" type="button">Revisar respuestas</button><button class="button outline" id="diag-meta" type="button">Editar datos de las personas</button></div><p id="diag-report-status" role="status"></p>';
 signature();$('diag-review').onclick=()=>{state.step=0;render();};$('diag-meta').onclick=showStart;
 $('diag-pdf').onclick=async()=>{const b=$('diag-pdf');b.disabled=true;try{if(!window.buildDiagnosticPDF)throw Error('No se pudo cargar el generador del informe. Actualice la página e intente de nuevo.');const useLetterhead=Boolean(state.meta.asadaId);if(useLetterhead)await window.SWLetterhead.load(state.meta.asadaId);const doc=window.buildDiagnosticPDF({meta:state.meta,result:r,notes:state.notes,signature:state.signature,useLetterhead});doc.save('Diagnostico_'+(state.meta.role==='Junta Directiva'?'Junta_Directiva_':'Administracion_')+state.meta.asada.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]+/g,'_').slice(0,80)+'_'+state.meta.date+'.pdf');$('diag-report-status').textContent='El informe se generó en PDF. Revise las descargas de su navegador.';}catch(e){$('diag-report-status').textContent=e.message;}finally{b.disabled=false;}};
 revealBlock($('diagnostic-result'),$('result-title'));
}
function signature(){
 const canvas=$('diag-signature'),ctx=canvas.getContext('2d');ctx.strokeStyle='#173b4b';ctx.fillStyle='#173b4b';ctx.lineWidth=2;ctx.lineCap='round';let down=false;
 if(state.signature){const img=new Image();img.onload=()=>ctx.drawImage(img,0,0,680,180);img.src=state.signature;}
 const point=e=>{const box=canvas.getBoundingClientRect();return [(e.clientX-box.left)*canvas.width/box.width,(e.clientY-box.top)*canvas.height/box.height];};
 canvas.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();down=true;canvas.setPointerCapture(e.pointerId);const [x,y]=point(e);ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(x,y);};
 canvas.onpointermove=e=>{if(!down)return;e.preventDefault();ctx.lineTo(...point(e));ctx.stroke();};
 const end=()=>{if(!down)return;down=false;state.signature=canvas.toDataURL('image/png');$('diag-signature-status').textContent='Firma incorporada al informe.';};canvas.onpointerup=end;canvas.onpointercancel=end;
 $('diag-clear-signature').onclick=()=>{ctx.clearRect(0,0,680,180);state.signature=null;$('diag-signature-status').textContent='Firma pendiente; se dejará un espacio en el PDF.';};
}
$('start-form').onsubmit=e=>{
 e.preventDefault();const form=e.target,meta=Object.fromEntries(new FormData(form));for(const key of Object.keys(meta))meta[key]=meta[key].trim();
 const next=catalog.forRole(meta.role);const required=['asada','date','evaluator','evaluatorRole','interviewee','intervieweeRole','role'];
 if(!next||required.some(k=>!meta[k])){const name=required.find(k=>!meta[k]);const input=form.elements[name] instanceof HTMLElement?form.elements[name]:form.querySelector('input[name=role]');input?.setCustomValidity('Complete los datos con información válida.');input?.reportValidity();input?.setCustomValidity('');return;}
 const roleChanged=Boolean(state.meta.role&&state.meta.role!==meta.role);
 const asadaChanged=Boolean(state.meta.asada&&(state.meta.asada!==meta.asada||state.meta.asadaId!==meta.asadaId));
 if(roleChanged||asadaChanged){
  if(Object.keys(state.answers).length&&!confirm('¿Iniciar una evaluación diferente? Las respuestas y observaciones actuales se descartarán para no mezclar perspectivas o ASADAS.')){
   form.querySelector('input[name=role][value="'+state.meta.role+'"]').checked=true;
   form.elements.asada.value=state.meta.asada;$('diag-asada-id').value=state.meta.asadaId||'';
   $('diag-asada-select').value=state.meta.asadaId||'';form.elements.asada.readOnly=Boolean(state.meta.asadaId);
   updateChoice();return;
  }
  state.step=0;state.answers={};state.notes={};state.signature=null;
 }
 if(JSON.stringify(meta)!==JSON.stringify(state.meta))state.signature=null;
 state.meta=meta;model=next;
 if(model.questions.every(q=>state.answers[q.id]?.value!==undefined))result();else render();
};
const updateChoice=()=>{const selected=document.querySelector('input[name=role]:checked');const choice=catalog.forRole(selected?.value);$('diagnostic-choice-note').textContent=choice?choice.questions.length+' preguntas · '+choice.areas.length+' áreas · '+choice.description:'Seleccione una de las dos perspectivas para iniciar.';};
$('start-form').addEventListener('change',e=>{if(e.target.name==='role')updateChoice();});
updateChoice();
// Preselect the authenticated ASADA. Administrators can evaluate a registered ASADA
// or enter a prospective ASADA without borrowing another organization's letterhead.
(async()=>{
 try{
  const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return;const who=await r.json(),name=$('asada-name'),id=$('diag-asada-id');
  if(!who.admin&&who.asada?.id){name.value=who.asada.name;name.readOnly=true;id.value=who.asada.id;}
  if(who.admin){
   const res=await fetch('/api/panel-asadas',{credentials:'same-origin',cache:'no-store'});if(!res.ok)return;const data=await res.json(),select=$('diag-asada-select');
   select.replaceChildren(new Option('Otra ASADA / potencial cliente',''),...(data.asadas||[]).map(a=>new Option(a.name,a.id)));
   $('diag-asada-picker').hidden=false;
   select.addEventListener('change',()=>{id.value=select.value;name.readOnly=Boolean(select.value);name.value=select.value?select.selectedOptions[0].text:'';});
  }
 }catch{/* A manually entered ASADA can still receive a report without a stored letterhead. */}
})();
$('questions-form').onchange=e=>{if(e.target.matches('input[type=radio]')){const q=model.questions.find(q=>q.id===e.target.name);if(!q)return;state.answers[q.id]={...state.answers[q.id],value:e.target.value};state.signature=null;const reason=$('reason-label-'+q.id);if(reason)reason.hidden=e.target.value!=='na';progress();$('question-error').hidden=true;}};
$('questions-form').oninput=e=>{if(e.target.name?.startsWith('reason-')){const id=e.target.name.slice(7);state.answers[id]={...state.answers[id],reason:e.target.value};state.signature=null;}if(e.target.id==='diag-area-note'){state.notes[state.step]=e.target.value;state.signature=null;}};
$('questions-form').onsubmit=e=>{e.preventDefault();const missing=model.areas[state.step].questions.find(q=>{const a=state.answers[q.id];return !a||a.value===undefined||(a.value==='na'&&!String(a.reason||'').trim());});if(missing){$('question-error').textContent='Responda las '+model.areas[state.step].questions.length+' preguntas de esta área para continuar. Si elige No aplica, explique el motivo.';$('question-error').hidden=false;const input=document.querySelector('[name="'+(state.answers[missing.id]?.value==='na'?'reason-':'')+missing.id+'"]');if(input)revealBlock(input.closest('.question')||input,input);return;}if(state.step===model.areas.length-1)result();else{state.step++;render();}};
$('previous').onclick=()=>{if(state.step===0){showStart();}else{state.step--;render();}};
const menu=document.querySelector('.menu-toggle');if(menu)menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));document.getElementById('nav-links')?.classList.toggle('open',open);});
window.addEventListener('beforeunload',e=>{if(Object.keys(state.answers).length){e.preventDefault();e.returnValue='';}});
})();
