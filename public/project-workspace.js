/* Guided project editor and printable profile for the authenticated financial workspace. */
(()=>{
'use strict';
const M=globalThis.SWProjectModel;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'₡'+Number(n||0).toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
const percent=n=>Number(n).toLocaleString('es-CR',{maximumFractionDigits:2})+' %';
const val=v=>esc(v??'');
const input=(key,label,value='',type='text',limit=160,required=false)=>'<label>'+esc(label)+'<input name="'+key+'" type="'+type+'" '+(type==='text'?'maxlength="'+limit+'"':'')+' value="'+val(value)+'" '+(required?'required':'')+'></label>';
const area=(key,label,value='',limit=1200,required=false)=>'<label class="wide">'+esc(label)+'<textarea name="'+key+'" maxlength="'+limit+'" rows="3" '+(required?'required':'')+'>'+val(value)+'</textarea></label>';
const numeric=(key,label,value='',max=1e12,required=false)=>'<label>'+esc(label)+'<input name="'+key+'" type="number" min="0" max="'+max+'" step="0.01" value="'+val(value)+'" '+(required?'required':'')+'></label>';
const select=(key,label,options,value)=>'<label>'+esc(label)+'<select name="'+key+'">'+options.map(o=>'<option value="'+esc(o)+'" '+(o===value?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>';
const button=(label,attrs='',primary=false)=>'<button class="sw-btn'+(primary?' primary':'')+'" type="button" '+attrs+'>'+esc(label)+'</button>';
const states=['Idea','En estudio','Listo para financiar','En ejecución','Finalizado'];
const info=(title,text)=>'<p class="wide pj-help"><strong>'+esc(title)+'</strong> '+esc(text)+'</p>';
function methodFields(section,m){return section.fields.map(([key,label,max,type])=>type==='money'?numeric('m_'+key,label,m[key]??''):type==='text'||type==='date'?input('m_'+key,label,m[key]||'',type,max):area('m_'+key,label,m[key]||'',max)).join('');}
function ratingFields(m){
 return '<div class="wide pj-rating"><div class="pj-rating-head"><div><h3>Matriz de priorización</h3><p>Califique de 1 (bajo) a 5 (alto). En preparación y sostenibilidad, 5 significa mayor capacidad demostrada.</p></div><div class="pj-score"><strong id="pj-score">Por verificar</strong><small>Prioridad orientativa / 100</small></div></div>'+M.criteria.map(([k,label,w])=>'<div class="pj-rating-row"><div><strong>'+esc(label)+'</strong><small>Peso: '+w+' %</small></div><select aria-label="'+esc(label)+'" name="rating_'+k+'"><option value="">Por verificar</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(m.ratings?.[k]===n?'selected':'')+'>'+n+' — '+['Bajo','Medio bajo','Medio','Medio alto','Alto'][n-1]+'</option>').join('')+'</select></div>').join('')+'<p class="sw-note">Un puntaje alto no sustituye los requisitos pendientes ni autoriza iniciar obras.</p></div>';
}
function budgetFields(p){
 const plan=p.budgetPlan||{estimate:p.budget||0,contingency:0,lines:[]};
 return '<div class="wide pj-budget"><div class="pj-budget-heading"><div><h3>Presupuesto estimado del proyecto</h3><p>Agregue partidas de preinversión, inversión y operación anual. El total se calcula automáticamente.</p></div>'+button('+ Agregar partida','data-pj-add',true)+'</div><div class="pj-budget-top">'+numeric('budget','Estimación global sin desglose (₡)',plan.estimate,1e12,true)+numeric('pj_contingency','Reserva para imprevistos (%)',plan.contingency,100,true)+'</div><p class="pj-caption">Si agrega partidas de preinversión o inversión, su suma sustituye la estimación global. El IVA se calcula por partida sobre cantidad × precio unitario sin IVA; ingrese la tasa que corresponda según el respaldo. La reserva se aplica sobre la inversión total con IVA y no se aplica a la operación anual.</p><div id="pj-lines"></div><div id="pj-budget-totals" aria-live="polite"></div></div>'+numeric('secured','Financiamiento confirmado (₡)',p.secured||0,1e12,true)+area('funding','Fuente de financiamiento prevista o confirmada',p.funding||'',800);
}
function attachmentFields(p){
 return '<div class="wide pj-docs"><h3>Respaldos del proyecto</h3>'+(p.documents?.length?p.documents.map(d=>'<label class="pj-document"><input type="checkbox" name="removeDocument" value="'+esc(d.id)+'"><span>'+esc(d.category)+' · '+esc(d.name)+'<small>Marcar para quitar la referencia al guardar</small></span></label>').join(''):'<p class="sw-note">Aún no hay archivos adjuntos.</p>')+'<div class="sw-form">'+select('fileCategory','Categoría del archivo',['Estudio técnico','Presupuesto','Acuerdo de Junta','Permiso','Fotografía','Otro respaldo'],'Estudio técnico')+'<label>Agregar respaldo (PDF, JPG o PNG; máximo 5 MB)<input type="file" name="projectFile" accept="application/pdf,image/jpeg,image/png"></label></div><p class="sw-note">Puede adjuntar otro documento al volver a editar el proyecto. Adjunte estudios, cotizaciones, actas y respaldos de recepción.</p></div>';
}
function editor(p,existing=false){
 const m=p.method||{};
 const base={
  identify:input('title','Nombre del proyecto',p.title,'text',200,true)+input('sector','Sector o comunidad',p.sector,'text',160,true)+select('type','Tipo de proyecto',['Tanque','Tubería','Macromedición','Fuente de agua','Calidad del agua','Otro'],p.type||'Tanque')+select('state','Estado actual del proyecto',states,p.state||'Idea')+input('responsible','Responsable del expediente',p.responsible)+input('start','Fecha de inicio',p.start,'date')+area('problem','Problema o necesidad: desde cuándo y a quién afecta',p.problem,2500,true),
  formulate:area('solution','Solución propuesta',p.solution,2500)+area('scope','Alcance y actividades principales',p.scope,2000)+area('benefit','Beneficio esperado para la comunidad',p.benefit,1500)+input('target','Fecha meta del proyecto',p.target,'date')+info('Compare antes de escoger.','Registre al menos dos alternativas; distinga hechos medidos de supuestos.'),
  prioritize:select('priority','Prioridad acordada',['Normal','Alta','Urgente'],p.priority||'Normal')+area('agreement','Acuerdo de Junta Directiva / acta y condiciones',p.agreement,500)+ratingFields(m),
  budget:budgetFields(p),
  prepare:area('technical','Estudio técnico, diagnóstico o referencia',p.technical,1200)+area('permits','Permisos necesarios y estado de gestiones',p.permits,1000)+info('Antes de comprometer recursos.','Verifique con los responsables técnicos y jurídicos los requisitos aplicables a la etapa; un perfil no acredita factibilidad ni permisos.'),
  execute:numeric('progress','Avance físico estimado (%)',p.progress||0,100,true)+area('notes','Observaciones y próximos pasos',p.notes,1500)+info('Corte de seguimiento.','Registre por separado el monto autorizado, comprometido y pagado, y verifique la recepción de productos.'),
  documents:attachmentFields(p)
 };
 const html=M.methodSections.map((s,i)=>'<section class="pj-step"><h3><button type="button" class="pj-toggle" id="pj-step-'+i+'" aria-expanded="'+(!existing&&i===0)+'" aria-controls="pj-panel-'+i+'" data-pj-step="'+i+'"><span class="pj-number">'+String(i+1).padStart(2,'0')+'</span><span class="pj-label"><strong>'+esc(s.title)+'</strong><small>'+esc(s.hint)+'</small></span><span class="pj-chevron" aria-hidden="true"></span></button></h3><div class="pj-panel" id="pj-panel-'+i+'" role="region" aria-labelledby="pj-step-'+i+'" '+(!existing&&i===0?'':'hidden')+'><div class="sw-form">'+base[s.id]+methodFields(s,m)+'</div><div class="pj-nav">'+(i?button('← Anterior','data-pj-go="'+(i-1)+'"'):'<span></span>')+(i<M.methodSections.length-1?button('Siguiente sección →','data-pj-go="'+(i+1)+'"'):'')+'</div></div></section>').join('');
 return '<div class="wide pj-editor"><div class="pj-editor-header"><div><span class="sw-project-kicker">METODOLOGÍA DE PROYECTOS</span><h3>'+esc(p.title||'De la necesidad a la ejecución')+'</h3><p>Complete cada apartado a su ritmo. Solo nombre, sector y problema son necesarios para abrir un expediente; registre los demás datos conforme estén disponibles.</p></div><div class="pj-guide"><strong>7 apartados</strong><small>Guía de formulación y gestión</small></div></div><div class="pj-steps">'+html+'</div></div>';
}
function wire(form,p){
 const panels=[...form.querySelectorAll('.pj-panel')],toggles=[...form.querySelectorAll('[data-pj-step]')],holder=form.querySelector('#pj-lines');
 let active=panels.findIndex(x=>!x.hidden);
 const error=()=>form.querySelector('#sw-error');
 const open=(i,focus=false)=>{active=i;panels.forEach((el,k)=>{el.hidden=i!==k;toggles[k].setAttribute('aria-expanded',String(i===k));});if(focus&&i>=0){toggles[i].focus({preventScroll:true});toggles[i].scrollIntoView({block:'nearest'});}};
 const row=(l={})=>{
  const r=document.createElement('div');r.className='pj-line';
  r.innerHTML='<div class="pj-line-head"><strong class="pj-line-no">Partida</strong>'+button('Quitar','data-pj-remove')+'</div><div class="pj-line-fields"><label>Clasificación<select data-pj-category>'+M.categories.map(c=>'<option '+(c===(l.category||'Inversión')?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label><label class="pj-concept">Concepto<input data-pj-description maxlength="200" required placeholder="Ej. Tubería PVC" value="'+val(l.description)+'"></label><label>Unidad<input data-pj-unit maxlength="30" placeholder="m, unidad..." value="'+val(l.unit)+'"></label><label>Cantidad<input data-pj-qty type="number" min=".001" max="1000000000" step=".001" required value="'+val(l.qty??1)+'"></label><label>Precio unitario sin IVA (₡)<input data-pj-cost type="number" min="0" max="1000000000000" step=".01" required value="'+val(l.cost??'')+'"></label><label>IVA (%)<input data-pj-vat type="number" min="0" max="100" step=".01" required placeholder="Tasa aplicable" value="'+val(l.vat??'')+'"></label><label class="pj-source">Fuente y fecha del estimado<input data-pj-source maxlength="240" placeholder="Cotización, fecha o referencia" value="'+val(l.source)+'"></label><div class="pj-line-total"><small>Importe con IVA</small><strong data-pj-line-total>—</strong></div></div>';
  holder.append(r);return r;
 };
 const rows=()=>[...holder.querySelectorAll('.pj-line')].map(r=>{
  const q=k=>r.querySelector('[data-pj-'+k+']').value,n=k=>q(k)===''?null:Number(q(k));
  return {category:q('category'),description:q('description'),unit:q('unit'),qty:n('qty'),cost:n('cost'),vat:n('vat'),source:q('source')};
 });
 const readMethod=()=>{const m={};for(const s of M.methodSections)for(const [k,,,type] of s.fields){const v=form.elements['m_'+k].value;m[k]=type==='money'?(v===''?null:Number(v)):v;}m.ratings=Object.fromEntries(M.criteria.map(([k])=>[k,form.elements['rating_'+k].value===''?null:Number(form.elements['rating_'+k].value)]));return m;};
 const readPlan=()=>({estimate:Number(form.elements.budget.value),contingency:Number(form.elements.pj_contingency.value),lines:rows()});
 const update=()=>{
  const all=rows(),plan=readPlan(),t=M.totals(plan,p.budget),incomplete=all.some(l=>!l.description.trim()||l.qty===null||l.cost===null||l.vat===null);
  [...holder.children].forEach((r,i)=>{r.querySelector('.pj-line-no').textContent='Partida '+(i+1);r.querySelector('[data-pj-line-total]').textContent=all[i].qty===null||all[i].cost===null||all[i].vat===null?'Por completar':money(M.lineAmounts(all[i]).gross);});
  form.elements.budget.readOnly=t.detailed;
  form.querySelector('#pj-budget-totals').innerHTML=budgetSummary(t,plan.contingency,incomplete,Number(form.elements.secured.value)||0);
  const score=M.score(readMethod());form.querySelector('#pj-score').textContent=score===null?'Por verificar':score+' / 100';
 };
 (p.budgetPlan?.lines||[]).forEach(row);
 form.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-pj-step')){const i=Number(b.dataset.pjStep);open(active===i?-1:i,true);}
  if(b.hasAttribute('data-pj-go'))open(Number(b.dataset.pjGo),true);
  if(b.hasAttribute('data-pj-add')){if(holder.children.length>=40){error().textContent='Máximo 40 partidas por presupuesto.';return;}row().querySelector('[data-pj-description]').focus();update();}
  if(b.hasAttribute('data-pj-remove')){b.closest('.pj-line').remove();update();}
 });
 let invalidPending=false;
 form.addEventListener('invalid',ev=>{if(invalidPending)return;const panel=ev.target.closest('.pj-panel');if(panel){invalidPending=true;open(panels.indexOf(panel));queueMicrotask(()=>{invalidPending=false;});}},true);
 form.addEventListener('input',update);form.addEventListener('change',update);update();
 return {collect(payload){
  try{
   const plan=M.normalizePlan(readPlan()),method=M.normalizeMethod(readMethod()),t=M.totals(plan,p.budget);
   if(Number(payload.secured)>t.total)throw Error('El financiamiento confirmado supera el presupuesto. Revise los montos.');
   for(const k of Object.keys(payload))if(k.startsWith('m_')||k.startsWith('rating_')||k==='pj_contingency'||k==='')delete payload[k];
   payload.budgetPlan=plan;payload.method=method;payload.budget=t.total;return true;
  }catch(e){error().textContent=e.message;open(3,true);return false;}
 }};
}
function budgetSummary(t,contingency,incomplete=false,secured=0){
 const breakdown=t.detailed?[['Preinversión + inversión (sin IVA)',money(t.net)],['IVA sobre inversión',money(t.tax)],['Imprevistos ('+percent(contingency)+')',money(t.reserve)]]:[['Estimación global sin desglose',money(t.total)],['IVA e imprevistos','Sin desglose']];
 return '<div class="pj-budget-summary"><div class="pj-budget-breakdown">'+[...breakdown,['Financiamiento confirmado',money(secured)],['Por financiar',money(Math.max(0,t.total-secured))]].map(([k,v])=>'<div><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div><div class="pj-budget-grand"><small>'+(!t.detailed?'ESTIMACIÓN GLOBAL':'INVERSIÓN TOTAL ESTIMADA')+(incomplete?' · PARCIAL':'')+'</small><strong>'+money(t.total)+'</strong><span>Operación anual separada: '+money(t.annual)+'</span></div></div>'+(incomplete?'<p class="sw-note">Complete todos los datos de las partidas antes de guardar. El importe mostrado es parcial.</p>':'');
}
function budgetReport(p){
 const plan=p.budgetPlan,t=M.totals(plan,p.budget),rows=plan?.lines||[];
 const breakdown=t.detailed?[['Preinversión con IVA',t.pre],['Inversión con IVA',t.investment],['IVA de la inversión',t.tax],['Reserva para imprevistos',t.reserve]]:[];
 return '<h4>Desglose de costos</h4><dl>'+[...breakdown,['Inversión total estimada',t.total],['Operación anual (separada)',t.annual],['Financiamiento confirmado',p.secured],['Por financiar',Math.max(0,t.total-Number(p.secured||0))]].map(([label,n])=>'<div><dt>'+esc(label)+'</dt><dd>'+money(n)+'</dd></div>').join('')+'</dl>'+(rows.length?'<div class="pj-table-wrap"><table class="pj-budget-table"><thead><tr><th>Partida / fuente</th><th>Tipo</th><th>Cant. / unidad</th><th>Precio unit.</th><th>IVA</th><th>Total</th></tr></thead><tbody>'+rows.map(l=>'<tr><td>'+esc(l.description)+(l.source?'<br><small>'+esc(l.source)+'</small>':'')+'</td><td>'+esc(l.category)+'</td><td>'+esc(l.qty)+' '+esc(l.unit)+'</td><td>'+money(l.cost)+'</td><td>'+percent(l.vat)+'<br>'+money(M.lineAmounts(l).tax)+'</td><td>'+money(M.lineAmounts(l).gross)+'</td></tr>').join('')+'</tbody></table></div><p>'+(t.detailed?'Imprevistos: '+percent(plan.contingency)+' sobre el importe de inversión con IVA.':'Estimación global de inversión sin desglose.')+' Operación anual no incluida en la inversión.</p>':'<p>Estimación global, sin desglose de partidas registrado.</p>');
}
function profile(r,asadaName,forPrint=false){
 const p=r.payload,m=p.method||{},score=M.score(m),base={
  identify:[['Problema y necesidad',p.problem]],
  formulate:[['Solución propuesta',p.solution],['Alcance y actividades',p.scope],['Beneficio esperado',p.benefit]],
  prioritize:[['Acuerdo de Junta Directiva',p.agreement]],
  budget:[['Fuente de financiamiento',p.funding]],
  prepare:[['Respaldo técnico',p.technical],['Permisos y gestiones',p.permits]],
  execute:[['Observaciones y próximos pasos',p.notes]],documents:[]
 };
 const meta=[['Código',m.code||'Sin código'],['Tipo',p.type],['Sector',p.sector],['Estado',p.state],['Prioridad',p.priority],['Puntaje orientativo',score===null?'Por verificar':score+' / 100'],['Avance físico',Number(p.progress||0)+' %'],['Responsable',p.responsible||'Por definir'],['Inicio',p.start||'Por definir'],['Fecha meta',p.target||'Por definir']];
 const blocks=M.methodSections.map((s,i)=>{
  const pairs=[...base[s.id],...s.fields.filter(([k])=>k!=='code').map(([k,label,,type])=>[label,type==='money'?(m[k]===undefined||m[k]===null?'':money(m[k])):m[k]])].filter(([,v])=>v!==undefined&&v!==null&&v!=='');
  const fields=pairs.map(([k,v])=>'<h4>'+esc(k)+'</h4><p>'+esc(v)+'</p>').join('');
  const extra=s.id==='budget'?budgetReport(p):s.id==='prioritize'?'<p><strong>Matriz:</strong> '+M.criteria.map(([k,l,w])=>esc(l)+' ('+w+' %): '+esc(m.ratings?.[k]??'Por verificar')).join(' · ')+'</p>':s.id==='execute'&&[m.approved,m.committed,m.paid].every(n=>typeof n==='number')?'<h4>Lectura financiera del corte</h4><dl><div><dt>Disponible por comprometer</dt><dd>'+money(m.approved-m.committed)+'</dd></div><div><dt>Comprometido pendiente de pago</dt><dd>'+money(m.committed-m.paid)+'</dd></div></dl>'+((m.committed>m.approved||m.paid>m.committed)?'<p class="sw-note">Revise los montos: el compromiso supera lo autorizado o lo pagado supera lo comprometido.</p>':''):s.id==='documents'?((p.documents||[]).length?'<ul>'+p.documents.map(d=>'<li>'+esc(d.category)+' · '+esc(d.name)+'</li>').join('')+'</ul>':'<p>Sin documentos adjuntos.</p>'):'';
  return '<section class="pj-report-section"><h3>'+String(i+1).padStart(2,'0')+' · '+esc(s.title)+'</h3>'+(fields||extra?fields+extra:'<p>Información pendiente de registrar.</p>')+'</section>';
 }).join('');
 return '<div class="sw-project-profile">'+(forPrint?'<h2>Perfil del proyecto</h2>':'<h2>'+esc(p.title)+'</h2>')+'<p>Perfil del proyecto · '+esc(asadaName)+' · Iniciado en '+esc(r.year)+' · Versión '+esc(r.version||1)+'</p><dl>'+meta.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+blocks+'<p class="sw-note">Perfil de gestión con datos ingresados por la ASADA. No sustituye el estudio técnico, permisos, acuerdos de aprobación ni requisitos del financiador.</p></div>';
}
globalThis.SWProjectWorkspace={editor,wire,profile,budgetReport};
})();
