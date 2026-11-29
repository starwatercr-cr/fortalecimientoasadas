import {laborRoles,laborFields,salaryCategories,laborReview,laborParagraphs,laborSources} from './labor-model.js';
import {loadLaborPDF,buildLaborPDF} from './labor-pdf.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash=n=>'₡'+Number(n||0).toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
const button=(text,attrs)=>'<button type="button" class="button outline" '+attrs+'>'+text+'</button>';
export function contractsView({records,selected,worker,picker}){
 const list=records.filter(r=>r.kind==='labor_contract'&&(!selected||r.related_id===selected));
 return '<div class="team-row"><div><h2>Contratos laborales</h2><p>Prepare las condiciones con claridad, revíselas con la persona trabajadora y conserve el contrato firmado en su expediente.</p></div>'+(selected?button('Preparar contrato','data-labor-new'): '')+'</div><div class="team-bar">'+picker()+'</div><p class="team-note">Seis modelos por tiempo indefinido para personas adultas. La categoría salarial se confirma según funciones y preparación; no se asigna por el nombre del puesto. Puede guardar un borrador y completarlo después. El PDF no acredita una firma.</p>'+list.map(r=>{const v=laborReview(r.payload);return '<section class="team-card"><div class="team-row"><div><h3>'+esc(r.payload.workerName||worker(r.related_id)?.payload.name||'Contrato en preparación')+'</h3><p>'+esc(laborRoles[r.payload.role].name)+' · '+(v.ready?'Condiciones registradas para revisión y firma':v.issues.length+' asuntos por completar o revisar')+'</p></div></div><p>Inicio: '+esc(r.payload.start||'Pendiente')+' · Salario bruto: '+cash(r.payload.salary)+' '+esc(r.payload.salaryUnit)+'</p><div class="team-buttons">'+button('Revisar / editar','data-labor-edit="'+r.id+'"')+button('Descargar PDF para firma','data-labor-pdf="'+r.id+'"')+button('Adjuntar contrato firmado','data-labor-attach="'+r.related_id+'"')+button('Archivar borrador','data-archive="'+r.id+'"')+'</div></section>';}).join('')+(list.length?'':'<section class="team-card">'+(selected?'Prepare el contrato de esta persona con el modelo que corresponda a sus funciones.':'Seleccione una persona del equipo para preparar su contrato. Si aún no existe, regístrela en Expedientes del equipo.')+'</section>');
}
const large=new Set(['functions','extras','schedule','safety','categoryReason','minimumSource','breaks','workplace']);
function control(k,label,value=''){
 const n=['salary','minimum','dailyHours','weeklyHours','age','representativeAge','salaryYear'].includes(k),date=['start','signDate'].includes(k);
 return '<label'+(large.has(k)?' class="team-wide"':'')+'>'+esc(label)+(large.has(k)?'<textarea name="'+k+'" maxlength="'+(['functions','extras'].includes(k)?1600:600)+'">'+esc(value)+'</textarea>':'<input name="'+k+'" type="'+(n?'number':date?'date':'text')+'" '+(n?'min="0" max="10000000000" step="'+(['age','representativeAge','salaryYear'].includes(k)?'1':'0.01')+'"':'maxlength="300"')+' value="'+esc(value)+'">')+'</label>';
}
const choose=(k,label,opts,val)=>'<label>'+label+'<select name="'+k+'">'+opts.map(x=>{const [v,l]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(v)+'" '+(v===val?'selected':'')+'>'+esc(l)+'</option>';}).join('')+'</select></label>';
export async function laborEditor(ctx,r=null){
 const {root,asada,worker,selected,api,lock,load,status,today}=ctx;
 const workerId=r?.related_id||selected,w=worker(workerId);if(!w)throw Error('Abra el expediente de una persona activa para preparar el contrato.');
 let profile={};if(!r){lock(true);try{const d=await api('profile-data?asada='+encodeURIComponent(asada));profile=d.profile?.payload||d.profile||{};}catch(e){status('Los datos generales no se precargaron: '+e.message);}finally{lock(false);}}
 const defaults={role:'administrador',asadaName:profile.name||ctx.asadaName,asadaTax:profile.tax||'',asadaAddress:profile.address||'',representative:profile.president||'',workerName:w.payload.name,workerId:w.payload.identity,residence:'',start:w.payload.start,supervisor:w.payload.supervisor,schedule:w.payload.schedule,salary:String(['Mensual','Por hora'].includes(w.payload.salaryPeriod)?w.payload.salary||'':''),salaryUnit:w.payload.salaryPeriod==='Por hora'?'Por hora':'Mensual',workday:'Diurna',workload:'Jornada ordinaria completa',category:'pending',salaryYear:'2026',minimumSource:'Lista de salarios mínimos MTSS 2026, Decreto 45303-MTSS. '+laborSources.salary,signDate:today(),confirmed:false};
 const c=r?.payload||defaults;
 const ed=root.querySelector('#team-editor');ed.hidden=false;
 const groups=[
  {name:'ASADA y representación',hint:'Identidad de la organización y persona representante',a:0,b:12},
  {name:'Persona trabajadora',hint:'Datos personales y domicilio',a:12,b:20},
  {name:'Puesto y funciones',hint:'Modelo de contrato, responsabilidades y supervisión',a:20,b:24},
  {name:'Jornada y descansos',hint:'Inicio de labores, horario y horas de trabajo',a:24,b:30},
  {name:'Salario y forma de pago',hint:'Remuneración, categoría ocupacional y referencia salarial',a:30,b:38},
  {name:'Celebración y otras condiciones',hint:'Lugar, fecha y condiciones adicionales',a:38,b:41},
  {name:'Revisión y descarga',hint:'Confirmar condiciones y consultar el documento'}
 ];
 const keysFor=g=>laborFields.slice(g.a,g.b).map(([k])=>k).filter(k=>!['otherResidence','extras'].includes(k));
 const reviewIndex=groups.length-1;
 const reviewFields='<label class="labor-check"><input type="checkbox" name="confirmed" '+(c.confirmed?'checked':'')+'><span>He revisado las funciones, la representación, el horario efectivo y la categoría y el mínimo salarial aplicables.</span></label><div id="labor-review" aria-live="polite"></div><details class="labor-preview-toggle"><summary>Vista previa del contrato</summary><div id="labor-preview" class="labor-document"></div></details><div class="team-buttons">'+button('Descargar borrador PDF','data-labor-draft')+button('Descargar PDF para firma','data-labor-final')+'</div><details class="labor-sources"><summary>Fuentes y consideraciones laborales</summary><p class="team-muted">Fuentes: <a href="'+laborSources.code+'" target="_blank" rel="noopener">Código de Trabajo · MTSS</a> y <a href="'+laborSources.salary+'" target="_blank" rel="noopener">Salarios mínimos 2026 · MTSS</a>. Para una jornada parcial o una referencia diaria con pago mensual, registre el mínimo aplicable y explique su fundamento; el sistema no prorratea automáticamente. Revise las condiciones particulares con asesoría laboral antes de firmar.</p></details>';
 const sections=groups.map((g,i)=>{
  let fields=i===reviewIndex?reviewFields:
   '<div class="team-grid">'+(g.a===20?choose('role','Modelo de contrato',Object.entries(laborRoles).map(([k,v])=>[k,v.name]),c.role)+'<div class="team-wide team-note" id="labor-role-guide"></div><div class="team-wide">'+button('Cargar funciones del modelo','data-labor-template')+'</div>':'')+
   laborFields.slice(g.a,g.b).map(([k,l])=>control(k,l,c[k]||'')).join('')+
   (g.a===24?choose('workday','Tipo de jornada',['Diurna','Mixta','Nocturna'],c.workday)+choose('workload','Referencia de jornada',['Jornada ordinaria completa','Jornada parcial / referencia ajustada'],c.workload):'')+
   (g.a===30?choose('salaryUnit','Período al que corresponde el salario bruto',['Mensual','Por jornada diaria','Por hora'],c.salaryUnit)+choose('category','Categoría ocupacional para revisar',salaryCategories.map(x=>[x.id,x.name]),c.category)+'<div id="labor-salary-guide" class="team-wide team-note"></div><div class="team-wide">'+button('Usar mínimo de referencia 2026','data-labor-reference')+'</div>':'')+'</div>';
  return '<section class="labor-step"><h3 class="labor-step-heading"><button type="button" id="labor-step-'+i+'" class="labor-step-toggle" data-labor-step="'+i+'" aria-expanded="false" aria-controls="labor-panel-'+i+'"><span class="labor-step-number">'+String(i+1).padStart(2,'0')+'</span><span class="labor-step-title"><strong>'+g.name+'</strong><small>'+g.hint+'</small></span><span class="labor-step-status" data-labor-status="'+i+'"></span><span class="labor-step-arrow" aria-hidden="true"></span></button></h3><div class="labor-step-panel" id="labor-panel-'+i+'" role="region" aria-labelledby="labor-step-'+i+'" hidden>'+fields+'<div class="labor-step-nav">'+(i>0?button('← Anterior','data-labor-go="'+(i-1)+'"'):'<span></span>')+(i<reviewIndex?button('Siguiente sección →','data-labor-go="'+(i+1)+'"'):'')+'</div></div></section>';
 }).join('');
 ed.innerHTML='<div class="labor-editor-head"><div><p class="labor-editor-kicker">CONTRATOS LABORALES · TIEMPO INDEFINIDO</p><h2>'+(r?'Revisar contrato laboral':'Preparar contrato laboral')+'</h2><p>Complete las secciones a su ritmo. Puede guardar un borrador y continuar después. Guardarlo no modifica el salario ni las condiciones del expediente. Los contratos temporales requieren revisar su causa.</p></div><div class="labor-progress"><strong id="labor-progress-text">Datos por completar</strong><progress id="labor-progress" value="0" max="1" aria-label="Datos obligatorios registrados"></progress><small>Registro de datos, no validación legal</small></div></div><form id="labor-form"><div class="labor-steps">'+sections+'</div><p id="labor-error" role="alert"></p><div class="labor-actions"><div><strong>Conserve su avance</strong><small>Puede guardar incluso si faltan datos.</small></div><div class="team-buttons"><button class="button primary" type="submit">Guardar borrador en la nube</button>'+button('Revisar y descargar','data-labor-go="'+reviewIndex+'"')+button('Cancelar','data-cancel')+'</div></div></form>';
 const f=ed.querySelector('form'),read=()=>{const p=Object.fromEntries(new FormData(f));p.confirmed=f.elements.confirmed.checked;return p;};
 let activeStep=-1;
 const openStep=(index,{focus=false}={})=>{
  activeStep=index;
  for(let i=0;i<groups.length;i++){
   const open=i===index;
   ed.querySelector('#labor-step-'+i).setAttribute('aria-expanded',String(open));
   ed.querySelector('#labor-panel-'+i).hidden=!open;
  }
  if(focus&&index>=0){const header=ed.querySelector('#labor-step-'+index);header.focus({preventScroll:true});header.scrollIntoView({block:'nearest'});}
 };
 // Native constraints still apply to hidden fields; open the first invalid section so the browser can focus it.
 let invalidScheduled=false;
 f.addEventListener('invalid',e=>{
  if(invalidScheduled)return;
  const panel=e.target.closest('.labor-step-panel');
  if(panel){openStep(Number(panel.id.slice('labor-panel-'.length)));invalidScheduled=true;queueMicrotask(()=>{invalidScheduled=false;});}
 },true);
 const render=()=>{
  const p=read(),v=laborReview(p),cat=salaryCategories.find(x=>x.id===p.category);
  ed.querySelector('#labor-error').textContent='';
  let filled=0,total=0;
  for(const [i,g] of groups.entries()){
   const badge=ed.querySelector('[data-labor-status="'+i+'"]');
   if(i===reviewIndex){badge.textContent=v.ready?'Para revisión y firma':v.issues.length+' pendientes';badge.classList.toggle('is-complete',v.ready);continue;}
   const keys=keysFor(g),count=keys.filter(k=>String(p[k]??'').trim()).length;filled+=count;total+=keys.length;
   badge.textContent=count===keys.length?'Datos registrados':count+' de '+keys.length+' datos';
   badge.classList.toggle('is-complete',count===keys.length);
  }
  ed.querySelector('#labor-progress').max=total;
  ed.querySelector('#labor-progress').value=filled;
  ed.querySelector('#labor-progress-text').textContent=filled+' de '+total+' datos registrados';
  ed.querySelector('#labor-role-guide').textContent=laborRoles[p.role].guide;
  ed.querySelector('#labor-salary-guide').textContent=cat.amount?'Referencia MTSS 2026: '+cash(cat.amount)+' · '+cat.unit+'. Esta es la unidad de la lista. Confirme que corresponde a sus funciones.':'Confirme la clasificación antes de emitir para firma. Si utiliza otra vigencia, identifique categoría, monto, fuente y año.';
  ed.querySelector('#labor-review').innerHTML=v.ready?'<p class="team-note">Los datos necesarios están registrados y el salario alcanza el mínimo ingresado. Confirme su exactitud y revise el contrato con ambas partes antes de firmar. Esto no certifica cumplimiento legal integral.</p>':'<p><strong>Pendientes de revisión: '+v.issues.length+'</strong></p><ul>'+v.issues.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';
  const rows=laborParagraphs(p,{draft:true}).paragraphs;
  const signatures=rows.filter(x=>x.signature);
  let signatureRendered=false;
  ed.querySelector('#labor-preview').innerHTML=rows.map(x=>{
   if(x.title)return '<p class="labor-kicker">BORRADOR · EXPEDIENTE LABORAL</p><h2>Contrato individual de trabajo <small>por tiempo indefinido</small></h2>';
   if(x.section)return '<div class="labor-kicker labor-section">'+esc(x.text)+'</div>';
   if(x.heading)return '<h3>'+esc(x.text)+'</h3>';
   if(x.label)return '<div class="labor-field"><strong>'+esc(x.label)+'</strong><span>'+esc(x.value)+'</span></div>';
   if(x.signature){if(signatureRendered)return '';signatureRendered=true;return '<div class="labor-signatures">'+signatures.map(r=>'<div>'+esc(r.text).replace(/\n/g,'<br>')+'</div>').join('')+'</div>';}
   return '<p>'+esc(x.text).replace(/\n/g,'<br>')+'</p>';
  }).join('');
 };
 const resetReview=()=>{f.elements.confirmed.checked=false;};
 f.addEventListener('input',e=>{if(e.target.name!=='confirmed')resetReview();try{render();}catch(e){ed.querySelector('#labor-error').textContent=e.message;}});
 f.addEventListener('change',e=>{if(e.target.name!=='confirmed')resetReview();try{render();}catch(e){ed.querySelector('#labor-error').textContent=e.message;}});
 f.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{
  if(b.hasAttribute('data-labor-step')){const i=Number(b.dataset.laborStep);openStep(i===activeStep?-1:i,{focus:true});return;}
  if(b.hasAttribute('data-labor-go')){openStep(Number(b.dataset.laborGo),{focus:true});return;}
  if(b.hasAttribute('data-labor-template')){if(!confirm('¿Reemplazar funciones, supervisión y seguridad con el modelo seleccionado?'))return;const t=laborRoles[f.elements.role.value];for(const k of ['functions','supervisor','safety'])f.elements[k].value=t[k];resetReview();render();}
  if(b.hasAttribute('data-labor-reference')){const cat=salaryCategories.find(x=>x.id===f.elements.category.value);if(!cat.amount)throw Error('Seleccione una categoría con referencia 2026.');if(f.elements.salaryUnit.value!==cat.unit)throw Error('Las unidades son distintas. No convertimos automáticamente salarios diarios, mensuales ni jornadas parciales. Registre el mínimo aplicable y el fundamento revisado.');if(f.elements.workload.value!=='Jornada ordinaria completa'||f.elements.salaryYear.value!=='2026')throw Error('Este botón utiliza referencias 2026 de jornada completa. Registre y fundamente el mínimo de su caso.');f.elements.minimum.value=cat.amount;resetReview();render();}
  if(b.hasAttribute('data-labor-draft')||b.hasAttribute('data-labor-final')){const p=read(),draft=b.hasAttribute('data-labor-draft');if(!draft&&!laborReview(p).ready)throw Error('Complete los pendientes de revisión antes de descargar para firma. Puede descargar un borrador.');lock(true);try{await loadLaborPDF();await window.SWLetterhead.load();buildLaborPDF(p,{draft}).save((draft?'Borrador_':'Contrato_')+p.workerName.replace(/[^\p{L}\p{N}_-]/gu,'_')+'.pdf');status('PDF descargado. Guarde el borrador en la nube si desea conservar estos cambios.');}finally{lock(false);}}
 }catch(e){ed.querySelector('#labor-error').textContent=e.message;status(e.message);}});
 f.addEventListener('submit',async e=>{e.preventDefault();const payload=read();lock(true);try{await api('team-save',{asada,kind:'labor_contract',payload,...(r?{id:r.id,version:r.version}:{related_id:workerId})});lock(false);await load();status('Borrador del contrato guardado en el expediente privado. La firma se acredita con el documento firmado que adjunte.');}catch(e){ed.querySelector('#labor-error').textContent=e.message;status(e.message);}finally{lock(false);}});
 render();ed.scrollIntoView({behavior:'smooth',block:'start'});
}
export async function downloadSavedLabor(c,ctx){const v=laborReview(c);if(!v.ready)throw Error('El contrato tiene '+v.issues.length+' pendientes. Pulse Revisar / editar para completarlos o descargar un borrador.');ctx.lock(true);try{await loadLaborPDF();await window.SWLetterhead.load();buildLaborPDF(c).save('Contrato_'+c.workerName.replace(/[^\p{L}\p{N}_-]/gu,'_')+'.pdf');ctx.status('PDF descargado para revisión y firma de ambas partes.');}finally{ctx.lock(false);}}
