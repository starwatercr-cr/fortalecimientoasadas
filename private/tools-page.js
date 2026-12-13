import {filterTools,allowedTools,readPreferences,savePreferences,AREAS,toolHref,canOpenTool} from '/tools-catalog.js?v=87';
const root=document.getElementById('sw-tools'),$=id=>document.getElementById(id),safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={pie:'M11 3a9 9 0 1 0 10 10H11V3Zm3 0v7h7a9 9 0 0 0-7-7Z',target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 8-8m-1-2v3h3',flow:'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',wallet:'M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7m18 5h-5a2 2 0 0 0 0 4h5',check:'M14 4H6v17h13v-9M9 12l3 3 8-8M9 18h5',calendar:'M4 6h16v15H4zM4 10h16M8 3v5m8-5v5m-8 6h3m3 3h3',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',compass:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6-3-2 4-4 2 2-4 4-2Z',chart:'M4 19h16M6 16v-5m6 5V7m6 9V4',water:'M12 3C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-12Z',box:'M3 7l9-4 9 4v10l-9 4-9-4ZM3 7l9 4 9-4M12 11v10',file:'M14 3H5v18h14V8ZM14 3v5h5M8 12h8M8 16h6',clipboard:'M9 4H5v18h14V4h-4M9 2h6v5H9zm-1 10h8m-8 4h8',flask:'M9 3h6M10 3v7l-6 9v2h16v-2l-6-9V3M7 16h10',house:'M3 11l9-8 9 8M5 10v11h14V10M9 21v-7h6v7',list:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',users:'M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 21v-3a7 7 0 0 1 14 0v3M3 6v5M21 6v5',book:'M12 5C8 3 4 3 2 4v16c3-1 7-1 10 1 3-2 7-2 10-1V4c-2-1-6-1-10 1ZM12 5v16',map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16'};
const icon=name=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[name]||paths.file)+'"/></svg>';
root.querySelectorAll('[data-area]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(AREAS.find(a=>a.id===b.dataset.area)?.icon||'box')));
const accountToggle=$('sw-account-toggle');
if(accountToggle){
 accountToggle.hidden=false;
 accountToggle.addEventListener('click',()=>accountToggle.setAttribute('aria-expanded',String(accountToggle.getAttribute('aria-expanded')!=='true')));
 document.addEventListener?.('click',event=>{
  if(!event.target.closest('.sw-top, .sw-session'))accountToggle.setAttribute('aria-expanded','false');
 });
 document.addEventListener?.('keydown',event=>{
  if(event.key==='Escape'&&accountToggle.getAttribute('aria-expanded')==='true'){
   accountToggle.setAttribute('aria-expanded','false');accountToggle.focus();
  }
 });
}
const decisionIcon=$('sw-decision-icon');if(decisionIcon)decisionIcon.innerHTML=icon('compass');
let who=null,prefs={favorites:[],recent:[]},area='all',tab='all',search='';
const workspaceQuery=new URLSearchParams(location.search),requestedArea=workspaceQuery.get('area');
function withReturnArea(href){
 const url=new URL(href,location.href);
 if(url.origin!==location.origin)return href;
 url.searchParams.set('volverArea',area);
 return url.pathname+url.search+url.hash;
}
function card(tool) {
 const favorite=prefs.favorites.includes(tool.id);
 const name=safe(tool.name);
 const heading='<span class="sw-tool-icon" aria-hidden="true">'+icon(tool.icon)+'</span><h3>'+name+'</h3>';
 const star='<button class="sw-star" type="button" data-star="'+tool.id+'" aria-label="'+(favorite?'Quitar de':'Agregar a')+
  ' favoritas: '+name+'" aria-pressed="'+favorite+'">'+(favorite?'★':'☆')+'</button>';
 const article='<article class="sw-tool" data-tone="'+tool.areas[0]+'">';
 if(!canOpenTool(tool,who)){
  return article+'<div class="sw-tool-title">'+heading+'</div>'+star+
   '<span class="sw-open">'+safe(tool.status)+'</span></article>';
 }
 const href=toolHref(tool);
 const destination=' data-visit="'+tool.id+'" href="'+safe(tool.external?href:withReturnArea(href))+'"'+
  (tool.external?' target="_blank" rel="noopener noreferrer"':'');
 const externalLabel=tool.external?' (sitio externo, nueva pestaña)':'';
 const actionLabel=tool.external?'Consultar sitio externo':'Abrir herramienta';
 return article+
  '<a class="sw-tool-title"'+destination+(tool.external?' aria-label="'+name+externalLabel+'"':'')+'>'+heading+'</a>'+star+
  '<p>'+safe(tool.desc)+'</p>'+
  '<a class="sw-open"'+destination+' aria-label="Abrir '+name+externalLabel+'">'+
   safe(actionLabel)+'</a>'+
  '</article>';
}
function render(){if(!who)return;const initial=$('sw-initial-diagnostic');if(initial)initial.hidden=area!=='all'||tab!=='all'||Boolean(search.trim())||!allowedTools(who).some(t=>t.id==='diagnostico'&&canOpenTool(t,who));const decision=$('decision-center-entry');if(decision){const q=new URLSearchParams({vista:'prioridades'});if(who.admin===true)q.set('perfil','asadas');if(area!=='all')q.set('area',area);decision.href='herramientas.html?'+q;}const list=filterTools(who,{area,tab,search,prefs});$('sw-area-title').textContent=AREAS.find(a=>a.id===area)?.name||'Herramientas de su ASADA';$('sw-count').textContent=list.length+(list.length===1?' herramienta':' herramientas');
const choose=area==='all'&&tab==='all'&&!search.trim();
const descriptions={finanzas:'Contabilidad, presupuesto, caja y activos.',agua:'Operación, calidad del agua, estudios y mantenimiento.',cobros:'Atención, disponibilidades y seguimiento de cobros.',junta:'Diagnóstico, proyectos, acuerdos y planificación.',consulta:'Documentos, recurso humano y gestión de la organización.'};
if(choose&&list.length){const areas=AREAS.map(a=>({a,count:list.filter(t=>t.areas[0]===a.id).length})).filter(x=>x.count);$('sw-area-title').textContent='Explore por área';$('sw-count').textContent=areas.length+' áreas · '+list.length+' herramientas';$('sw-grid').innerHTML='<section class="sw-area-group sw-area-chooser" aria-label="Áreas de trabajo">'+areas.map(({a,count})=>'<button type="button" class="sw-area-choice" data-open-area="'+a.id+'" data-tone="'+a.id+'"><span class="sw-area-choice-icon">'+icon(a.icon)+'</span><span class="sw-area-choice-info"><strong>'+safe(a.name)+'</strong><small>'+safe(descriptions[a.id]||'')+'</small></span><span class="sw-area-choice-count">'+count+' '+(count===1?'herramienta':'herramientas')+'</span><span class="sw-area-choice-arrow" aria-hidden="true">→</span></button>').join('')+'</section>';return;}
const back=area!=='all'?'<button type="button" class="sw-area-back" data-open-area="all">← Todas las secciones</button>':'';
$('sw-grid').innerHTML=back+(list.length?list.map(card).join(''):'<p class="sw-empty">'+(tab==='favorites'?'Marque una herramienta con la estrella para tenerla aquí.':tab==='recent'?'Las herramientas que utilice aparecerán aquí.':'No hay herramientas autorizadas que coincidan con la búsqueda.')+'</p>');}
let prioritiesActive=false,prioritiesModule=null,prioritiesStarted=false;
function preparePriorities(){
 if(!who||who.external)return null;
 if(!prioritiesModule){prioritiesModule=import('./decision-center.js?v=81');prioritiesModule.catch(()=>{prioritiesModule=null;});}
 return prioritiesModule;
}
// Fetch the protected module on intent only; no ASADA data is requested until the view opens.
$('decision-center-entry')?.addEventListener('pointerenter',preparePriorities);
$('decision-center-entry')?.addEventListener('focus',preparePriorities);
function prioritiesURL(open){const u=new URL(location.href);if(open)u.searchParams.set('vista','prioridades');else u.searchParams.delete('vista');if(area==='all')u.searchParams.delete('area');else u.searchParams.set('area',area);return u.pathname+u.search+u.hash;}
async function openPriorities({navigate=true}={}){
 const panel=$('sw-priorities-panel');if(!panel||!who||who.external)return;
 prioritiesActive=true;$('sw-content').hidden=true;root.querySelector('.sw-heading').hidden=true;panel.hidden=false;root.classList.add('dc-shell');$('decision-center-entry')?.setAttribute('aria-expanded','true');
 if(navigate&&new URLSearchParams(location.search).get('vista')!=='prioridades')history.pushState({},'',prioritiesURL(true));
 $('sw-priorities-title').focus({preventScroll:true});panel.scrollIntoView({block:'start',behavior:'smooth'});
 try{
  if(!prioritiesStarted){$('dc-status').textContent='Preparando prioridades…';$('dc-content').innerHTML='<div class="dc-loading"><div class="dc-bars" aria-hidden="true"><i></i><i></i><i></i></div><p>Preparando prioridades de su ASADA…</p></div>';}
  const module=await preparePriorities();if(!prioritiesActive||!module)return;
  prioritiesStarted=true;await module.openDecisionCenter(who);
 }catch(error){prioritiesStarted=false;prioritiesModule=null;$('dc-status').textContent='No se pudieron cargar las prioridades. Vuelva a intentarlo.';$('dc-content').innerHTML='<div class="dc-empty">Vuelva a abrir Prioridades para intentar de nuevo.</div>';}
}
function closePriorities({navigate=true,focus=false}={}){
 if(!prioritiesActive)return;const panel=$('sw-priorities-panel');prioritiesActive=false;panel.hidden=true;$('sw-content').hidden=false;root.querySelector('.sw-heading').hidden=false;root.classList.remove('dc-shell');$('decision-center-entry')?.setAttribute('aria-expanded','false');
 if(navigate&&new URLSearchParams(location.search).get('vista')==='prioridades')history.pushState({},'',prioritiesURL(false));
 if(focus)$('decision-center-entry')?.focus();
}
globalThis.addEventListener?.('popstate',()=>{if(!who||$('sw-admin-home')?.hidden===false)return;const q=new URLSearchParams(location.search),requested=q.get('area');area=AREAS.some(a=>a.id===requested)&&allowedTools(who).some(t=>t.areas.includes(requested))?requested:'all';root.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===area)));render();if(q.get('vista')==='prioridades')openPriorities({navigate:false});else closePriorities({navigate:false});});
root.addEventListener('click',e=>{const b=e.target.closest('button,a');if(!b||!who)return;if(b.hasAttribute?.('data-priorities')){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();openPriorities();return;}if(b.hasAttribute?.('data-priorities-back')){e.preventDefault();closePriorities({focus:true});return;}if(b.dataset.area||b.dataset.openArea){area=b.dataset.area||b.dataset.openArea;closePriorities();const u=new URL(location.href);if(area==='all')u.searchParams.delete('area');else u.searchParams.set('area',area);history.replaceState(history.state,'',u.pathname+u.search+u.hash);root.querySelectorAll('[data-area]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.area===area)));render();if(b.dataset.openArea){$('sw-area-title').setAttribute('tabindex','-1');$('sw-area-title').focus?.({preventScroll:true});$('sw-area-title').scrollIntoView?.({block:'start',behavior:'smooth'});}}if(b.dataset.tab){tab=b.dataset.tab;root.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();}if(b.dataset.star){const id=b.dataset.star;if(!allowedTools(who).some(t=>t.id===id))return;prefs.favorites=prefs.favorites.includes(id)?prefs.favorites.filter(x=>x!==id):[...prefs.favorites,id];if(!savePreferences(who,prefs))$('sw-status').textContent='El navegador no permitió conservar las favoritas. Puede seguir utilizando todas sus herramientas.';render();}if(b.dataset.visit){const id=b.dataset.visit;prefs.recent=[id,...prefs.recent.filter(x=>x!==id)].slice(0,8);savePreferences(who,prefs);}});
const quickDialog=$('sw-quick-note-dialog'),quickForm=$('sw-quick-note-form');
let quickTargets=null,quickTargetsRequest=null;
function loadQuickTargets(){
 if(quickTargets)return Promise.resolve(quickTargets);
 if(!quickTargetsRequest)quickTargetsRequest=fetch('/api/panel-asadas',{credentials:'same-origin'}).then(async response=>{const data=await response.json();if(!response.ok)throw Error(data.error||'No se pudo consultar la ASADA.');if(!data.canEdit)throw Error('Tu perfil no permite guardar notas.');quickTargets=data.asadas||[];const select=$('sw-quick-note-asada'),last=sessionStorage.getItem('sw-quick-note-asada');select.replaceChildren(new Option('Seleccione una ASADA',''),...quickTargets.map(a=>new Option(a.name,a.id)));if(quickTargets.length===1)select.value=quickTargets[0].id;else if(quickTargets.some(a=>a.id===last))select.value=last;$('sw-quick-note-asada-wrap').hidden=quickTargets.length<=1;return quickTargets;}).catch(error=>{quickTargetsRequest=null;throw error;});
 return quickTargetsRequest;
}
$('quick-note-entry')?.addEventListener('click',()=>{if(!who||who.external)return;quickDialog.showModal();$('sw-quick-note-error').textContent='';$('sw-quick-note-title-input').focus();loadQuickTargets().catch(e=>{$('sw-quick-note-error').textContent=e.message;});});
$('sw-quick-note-cancel')?.addEventListener('click',()=>quickDialog.close());
quickDialog?.addEventListener('click',e=>{if(e.target===quickDialog)quickDialog.close();});
quickDialog?.addEventListener('close',()=>{$('quick-note-entry')?.focus();});
quickForm?.addEventListener('submit',async e=>{
 e.preventDefault();const save=$('sw-quick-note-save'),error=$('sw-quick-note-error');if(save.disabled)return;
 const title=$('sw-quick-note-title-input').value.trim();if(!title){error.textContent='Escribí la nota antes de guardarla.';return;}
 save.disabled=true;save.textContent='Guardando…';error.textContent='';
 try{
  await loadQuickTargets();const asada=$('sw-quick-note-asada').value;if(!asada)throw Error('Elegí la ASADA para esta nota.');
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica'}).format(new Date()),year=Number(date.slice(0,4));
  const payload={title,area:'Administración',date,due:date,responsible:'Por asignar',state:'Pendiente',approval:'Borrador',progress:0,budget:0,quickNote:true,scheduled:$('sw-quick-note-today').checked};
  const response=await fetch('/api/panel-save',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({asada,year,kind:'workplan',payload})});const result=await response.json();if(!response.ok)throw Error(result.error||'No se pudo guardar la nota.');
  sessionStorage.setItem('sw-quick-note-asada',asada);quickDialog.close();quickForm.reset();$('sw-quick-note-asada').value=asada;$('sw-status').textContent='Nota guardada en el Plan de trabajo de '+(quickTargets.find(a=>a.id===asada)?.name||'la ASADA')+'.';
 }catch(err){error.textContent=err.message||'No se pudo guardar la nota.';}finally{save.disabled=false;save.textContent='Guardar nota';}
});
const bookingDialog=$('sw-booking-dialog'),bookingOpen=$('sw-booking-open'),bookingClose=$('sw-booking-close'),bookingCalendar=$('sw-booking-calendar');
bookingOpen.addEventListener('click',()=>{
 if(!bookingCalendar.src)bookingCalendar.src=bookingCalendar.dataset.src;
 bookingDialog.showModal();
});
bookingClose.addEventListener('click',()=>bookingDialog.close());
bookingDialog.addEventListener('click',event=>{if(event.target===bookingDialog)bookingDialog.close();});
bookingDialog.addEventListener('close',()=>bookingOpen.focus());
$('sw-search').addEventListener('input',e=>{search=e.target.value;render();});$('sw-mobile').addEventListener('click',()=>{$('sw-mobile').setAttribute('aria-expanded',String(root.querySelector('.sw-side').classList.toggle('sw-expanded')));});
(async()=>{try{
 const initial=document.getElementById('sw-identity');
 const r=initial?null:await fetch('/api/me',{credentials:'same-origin',cache:'no-store'});
 const d=initial?JSON.parse(initial.textContent):await r.json();
 if(r&&!r.ok)throw Error(d.error||'No fue posible consultar su acceso.');
 if(d.termsPending){location.replace('/condiciones-prueba.html');return;}
 who=d;
 const admin=who.admin===true&&who.external!==true;
 $('sw-admin-presentation').hidden=!who.admin;
 $('sw-asada-name').textContent=who.admin?'Star Water · Administración':who.asada.name;
 $('sw-person-name').textContent=who.fullName||who.email;
 $('sw-person-role').textContent=who.role;
 $('sw-avatar').textContent=(who.fullName||who.email||'').slice(0,2).toUpperCase();
 const showAsadaTools=workspaceQuery.get('perfil')==='asadas'||
  AREAS.some(a=>a.id===requestedArea)||workspaceQuery.get('vista')==='prioridades';
 if(admin){
  $('sw-admin-nav').hidden=false;
  $('sw-mobile').textContent='Menú';
  $(showAsadaTools?'sw-admin-asadas-link':'sw-admin-commercial-link').setAttribute('aria-current','page');
  for(const node of root.querySelectorAll('[data-admin-icon]')){
   node.insertAdjacentHTML('afterbegin',icon(node.dataset.adminIcon));
  }
  if(!showAsadaTools){
   $('sw-asada-help').hidden=true;
   $('sw-admin-home').hidden=false;
   $('sw-status').textContent='';
   const section=location.hash?$(location.hash.slice(1)):null;
   if(section?.classList.contains('sw-admin-group'))section.scrollIntoView();
   return;
  }
 }
 const canWriteNotes=who.external!==true&&(who.admin===true||['Administración','Junta Directiva'].includes(who.role));
 const quickEntry=$('quick-note-entry');if(quickEntry)quickEntry.hidden=!canWriteNotes;
 if(canWriteNotes&&quickEntry)loadQuickTargets().catch(()=>{});
 const asadaNavigation=$('sw-nav'),asadaHeading=$('sw-asada-heading');
 if(asadaNavigation)asadaNavigation.hidden=false;
 if(asadaHeading)asadaHeading.hidden=false;
 if(admin){
  if(workspaceQuery.get('perfil')!=='asadas'){
   const url=new URL(location.href);
   url.searchParams.set('perfil','asadas');
   history.replaceState(history.state,'',url.pathname+url.search+url.hash);
  }
  $('sw-asada-heading-title').textContent='Gestión de ASADAS';
  $('sw-management-entry').hidden=false;
  bookingOpen.hidden=true;
  $('sw-asada-nav-label').textContent='Áreas de trabajo';
 }
 prefs=readPreferences(who);
 $('sw-decision').hidden=who.external===true;
 const allowed=allowedTools(who);
 root.querySelectorAll('[data-area]').forEach(b=>{
  b.hidden=b.dataset.area!=='all'&&!allowed.some(t=>t.areas.includes(b.dataset.area));
 });
 if(AREAS.some(a=>a.id===requestedArea)&&allowed.some(t=>t.areas.includes(requestedArea)))area=requestedArea;
 root.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===area)));
 render();
 $('sw-status').textContent=who.external?'Acceso externo de consulta: se muestran únicamente las áreas autorizadas.':'';
 $('sw-content').hidden=false;
 if(workspaceQuery.get('vista')==='prioridades'&&!who.external)openPriorities({navigate:false});
if(!who.admin){try{const r=await fetch('/api/letterhead-data',{credentials:'same-origin',cache:'no-store'});if(r.ok){const d=await r.json(),p=d.letterhead;if(p){$('sw-asada-location').textContent=p.address||'Mi espacio de trabajo';if(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.logo||'')){const img=document.createElement('img');img.src=p.logo;img.alt='Logo de la ASADA';$('sw-asada-icon').replaceChildren(img);}}}}catch{/* The ASADA name remains available if profile lookup fails. */}}
}catch(e){$('sw-status').textContent=e.message;$('sw-content').hidden=true;}})();
