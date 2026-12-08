/* Shared navigation for authenticated Star Water tools.
   Existing session and module handlers stay in place. */
const toolAreas={
 'abonados.html':'cobros','accesos.html':'','aforos.html':'agua','anc.html':'agua',
 'asamblea.html':'junta','biblioteca.html':'consulta','bodega.html':'agua','calidad.html':'agua',
 'contabilidad.html':'finanzas','decision-center.html':'','diagnostico.html':'junta',
 'disponibilidades.html':'cobros','equipo.html':'consulta','facturacion.html':'cobros',
 'facturacion-en-construccion.html':'cobros','guia-operativa.html':'agua','herramientas.html':'',
 'proyecto-ejecucion.html':'junta','reporte-calidad.html':'agua','morosidad.html':'cobros','nuestra-agua.html':'agua','nuestra-asada.html':'consulta',
 'nuestras-finanzas.html':'finanzas','operacion.html':'agua','panel-gestion.html':'finanzas',
 'planes.html':'junta','presentacion-plataforma.html':'','solicitudes-clientes.html':'',
 'solicitudes-acceso-restringido.html':'','uso-plataforma.html':'','minutas.html':'consulta',
 'oficios.html':'consulta','atencion-abonados.html':'cobros','propuestas-asesoria.html':'','cotizador-comercial.html':'','estudio-tecnico.html':'agua',
 'administrar-accesos.html':'','seguimiento-asadas.html':''
};
const labels={finanzas:'Finanzas',agua:'Agua y operación',cobros:'Abonados y cobros',junta:'Junta Directiva y planificación',consulta:'Organización y consultas'};
const route=(location.pathname.split('/').pop()||'').replace(/\/$/,'');
const page=route.endsWith('.html')?route:route+'.html';
const params=new URLSearchParams(location.search);
const panelAreas={orders:'agua',outages:'agua',network:'agua',board:'junta',workplan:'junta',payments:'junta',calendar:'junta',monthly:'junta',projects:'junta',properties:'consulta'};
function returnTarget(){
 if(page==='seguimiento-asadas.html')return {href:'/herramientas.html?perfil=asadas',text:'Volver a Gestión de ASADAS',label:'Volver a Gestión de ASADAS'};
 if(page==='proyecto-ejecucion.html'){const q=new URLSearchParams({module:'projects',from:'herramientas',volverArea:'junta'});if(params.has('asada'))q.set('asada',params.get('asada'));return {href:'/panel-gestion.html?'+q.toString(),text:'Volver al portafolio',label:'Volver al portafolio de proyectos'};}
 if(params.get('from')==='centro'){
   const q=new URLSearchParams({vista:'prioridades'});
   for(const key of ['asada','year','month'])if(params.has(key))q.set(key,params.get(key));
   return {href:'/herramientas.html?'+q.toString(),text:'Volver a prioridades',label:'Volver a Prioridades de la Administración'};
 }
 let area=Object.hasOwn(labels,params.get('volverArea'))?params.get('volverArea'):params.get('volverArea')==='all'?'':toolAreas[page];
 if(!params.has('volverArea')&&page==='panel-gestion.html')area=params.get('module')==='workplan'&&params.get('planArea')==='administracion'?'consulta':panelAreas[params.get('module')]||'finanzas';
 if(page==='estudio-tecnico.html'&&params.get('vista')==='cotizaciones'&&!params.has('volverArea'))area='';
 return {href:'/herramientas.html'+(area?'?area='+encodeURIComponent(area):''),text:area?'Volver a '+labels[area]:'Volver a herramientas',label:area?'Volver a '+labels[area]:'Volver a herramientas'};
}
function suppress(el){
 if(!el)return;
 el.hidden=true;el.dataset.swNavReplaced='true';
 const parent=el.parentElement;
 if(parent?.tagName==='P'&&parent.children.length===1&&parent.textContent.trim()===el.textContent.trim()){parent.hidden=true;parent.dataset.swNavReplaced='true';}
}
function makeHost(){
 const host=document.querySelector('.site-header .nav')||document.querySelector('.advisory-nav-inner')||document.querySelector('#sw-tools .sw-top')||document.querySelector('.shell>.bar');
 if(host)return host;
 const header=document.createElement('header');header.className='site-header sw-nav-fallback';
 const inner=document.createElement('div');inner.className='wrap nav';
 const brand=document.createElement('a');brand.className='brand';brand.href='/herramientas.html';brand.setAttribute('aria-label','Star Water · Mi espacio de trabajo');
 const image=document.createElement('img');image.src='/assets/logo.png';image.alt='Star Water';image.width=452;image.height=128;brand.append(image);inner.append(brand);header.append(inner);document.body.prepend(header);return inner;
}
function mountSupport(){
 const existing=[...document.querySelectorAll('a.whatsapp-float')];
 const button=existing.shift()||document.createElement('a');
 existing.forEach(a=>a.remove());
 button.classList.add('whatsapp-float','sw-support-float');
 button.href='https://wa.me/50673006172?text='+encodeURIComponent('Hola, necesito apoyo con la plataforma de Star Water para ASADAS.');
 button.target='_blank';button.rel='noopener noreferrer';
 button.setAttribute('aria-label','Soporte Star Water por WhatsApp (abre una nueva pestaña)');
 button.title='Soporte Star Water por WhatsApp';
 const image=document.createElement('img');image.src='/assets/whatsapp.svg';image.width=30;image.height=30;image.alt='';
 const tip=document.createElement('span');tip.className='whatsapp-tip sw-support-tip';tip.textContent='Soporte Star Water';tip.setAttribute('aria-hidden','true');
 button.replaceChildren(image,tip);
 document.body.append(button);
}
function mount(){
 if(!Object.hasOwn(toolAreas,page)||document.querySelector('.sw-workspace-navigation'))return;
 const protectedAdmin=document.getElementById('portal-admin');if(page==='administrar-accesos.html'&&protectedAdmin?.hidden){
   const observer=new MutationObserver(()=>{if(!protectedAdmin.hidden){observer.disconnect();mount();}});
   observer.observe(protectedAdmin,{attributes:true,attributeFilter:['hidden']});return;
 }
 const style=document.createElement('link');style.rel='stylesheet';style.href='/workspace-navigation.css?v=5';document.head.append(style);
 document.body.classList.add('sw-nav-unified');
 const host=makeHost();host.classList.add('sw-navigation-host');
 const home=page==='herramientas.html',target=returnTarget();
 // The account page is the only place to edit users; tools retain their role checks.
 if(!home)for(const a of document.querySelectorAll('a[href]')){
   const u=new URL(a.href,location.href);
   if(u.origin!==location.origin)continue;
   const label=a.textContent.trim().replace(/\s+/g,' ');
   if((['/accesos','/accesos.html'].includes(u.pathname)&&/^Usuarios y permisos$/i.test(label))||
      (['/panel-gestion','/panel-gestion.html'].includes(u.pathname)&&/^(?:←\s*)?(?:(?:Volver al|Consultar) )?Panel de gestión$/i.test(label)))suppress(a);
 }
 if(!home){for(const brand of host.querySelectorAll('a.brand,a.ab-brand')){const u=new URL(brand.href,location.href);if(u.origin===location.origin&&['/herramientas','/herramientas.html'].includes(u.pathname))brand.href=target.href;}}
 const controls=document.createElement('nav');controls.className='sw-workspace-navigation';controls.setAttribute('aria-label','Navegación de herramientas');
 if(!home){
   const back=document.createElement('a');back.className='sw-workspace-action sw-workspace-back';back.href=target.href;
   back.setAttribute('aria-label',target.label);back.innerHTML='<span aria-hidden="true">←</span><span></span>';back.lastElementChild.textContent=target.text;controls.append(back);
 }
 let logout=document.getElementById('portal-logout');
 if(!logout){
   logout=document.createElement('button');logout.id='sw-workspace-logout';logout.type='button';logout.textContent='Cerrar sesión';
   logout.addEventListener('click',async()=>{if(logout.disabled)return;logout.disabled=true;status.textContent='Cerrando sesión…';
      try{const result=await fetch('/api/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'});if(!result.ok&&result.status!==401)throw Error('No se pudo cerrar sesión. Intente de nuevo.');location.assign('/acceso.html');}
      catch{status.textContent='No se pudo cerrar sesión. Intente de nuevo.';logout.disabled=false;}
   });
 }
 logout.classList.add('sw-workspace-action','sw-workspace-logout');logout.hidden=false;controls.append(logout);
 const status=document.createElement('p');status.className='sw-workspace-nav-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');controls.append(status);
 // Hide only duplicate links to the tool directory, not contextual links or module actions.
 const duplicates=[...document.querySelectorAll('a[href]')].filter(a=>{
   if(a.closest('.sw-side')||a.querySelector('img,svg')&&a.classList.contains('brand'))return false;
   let u;try{u=new URL(a.href,location.href);}catch{return false;}
   if(u.origin!==location.origin||!['/herramientas.html','/herramientas'].includes(u.pathname))return false;
   const t=a.textContent.trim().replace(/\s+/g,' ');
   return /^(?:←\s*)?(?:Volver a (?:mis |las )?herramientas\b|Volver a (?:Finanzas|Agua y operación|Abonados y cobros|Organización y consultas|Junta Directiva y planificación|Prioridades de la Administración|mi espacio de trabajo)|Mi espacio de trabajo)$/i.test(t)||/^(?:←\s*)(?:Abonados y cobros|Finanzas|Agua y operación)$/i.test(t)||(a.closest('.portal-session')&&t==='Todas las herramientas');
 });
 duplicates.forEach(suppress);
 // Retain parent-tool links, but identify them as contextual shortcuts rather than directory back buttons.
 if(page==='abonados.html'){
   const oldHeader=document.querySelector('.ab-header'),parent=oldHeader?.querySelector('a[href="panel-gestion.html"]');
   if(parent)suppress(parent);
   if(oldHeader&&host.closest('.site-header'))suppress(oldHeader);
 }
 if(['anc.html','aforos.html'].includes(page)){
   document.querySelectorAll('main a[href="nuestra-agua.html"]').forEach(a=>{if(/Volver a Nuestra agua/i.test(a.textContent)){a.textContent='Consultar Nuestra agua';a.classList.add('sw-workspace-parent');}});
 }
 for(const legacy of host.querySelectorAll('#nav-links,.workspace-header-nav')){suppress(legacy);const button=host.querySelector('.menu-toggle');if(button)suppress(button);}
 if(host.matches('.sw-top')){const person=host.querySelector('.sw-person');if(person&&person.children.length===1&&person.firstElementChild?.dataset.swNavReplaced==='true')suppress(person);}
 host.append(controls);
 if(home){
   const priorities=document.getElementById('sw-priorities-panel');
   const syncSupport=()=>{if(priorities&&!priorities.hidden){if(!document.querySelector('.sw-support-float'))mountSupport();}else document.querySelectorAll('a.whatsapp-float').forEach(a=>a.remove());};
   syncSupport();
   if(priorities)new MutationObserver(syncSupport).observe(priorities,{attributes:true,attributeFilter:['hidden']});
 }else mountSupport();
}
if(Object.hasOwn(toolAreas,page)){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
}

