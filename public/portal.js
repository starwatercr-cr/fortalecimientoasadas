(() => {
 const $=id=>document.getElementById(id),message=$('portal-message');
 // All authenticated tools use the same header navigation; the module ignores public routes.
 if(!document.getElementById('portal-login-form')&&!document.getElementById('trial-register-form'))import('/workspace-navigation.js?v=6').catch(()=>{});
 function notify(text){if(message)message.textContent=text;}
 async function api(route,body){const res=await fetch('/api/'+route,{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});let data;try{data=await res.json();}catch{throw new Error('No pudimos conectar con la plataforma. Revise que el acceso privado esté configurado.');}if(!res.ok)throw new Error(data.error||'No fue posible completar la operación.');return data;}
 const fields=form=>Object.fromEntries(new FormData(form));
 async function submit(form,route,transform=x=>x,after=()=>{}){const button=form.querySelector('[type=submit]');button.disabled=true;notify('Procesando…');try{await api(route,transform(fields(form)));await after();}catch(e){notify(e.message);}finally{button.disabled=false;}}
 const trialMode=new URLSearchParams(location.search).get('prueba');
 if(new URLSearchParams(location.search).get('registro')==='solicitud'&&$('registration-request')){
  document.querySelector('.access-page')?.classList.add('is-registration');$('registration-request').hidden=false;$('portal-login-form').hidden=true;$('trial-access-link').hidden=true;$('direct-access-note').hidden=true;
  document.querySelector('h1').textContent='Registre su ASADA.';$('access-intro').textContent='Envíe los datos para solicitar acceso a la plataforma.';
  $('registration-request-form').addEventListener('submit',async e=>{
   e.preventDefault();const f=e.currentTarget,b=f.querySelector('[type=submit]'),m=$('registration-message');b.disabled=true;m.textContent='Enviando solicitud…';
   try{const d=fields(f);if(d.legal.replace(/\D/g,'').length!==10){f.elements.legal.focus();throw new Error('La cédula jurídica debe tener 10 dígitos. Puede escribirla con o sin guiones.');}if(d.phone.replace(/\D/g,'').length<8){f.elements.phone.focus();throw new Error('Escriba un teléfono de contacto con al menos 8 dígitos.');}await api('registration-request',{...d,accept:f.elements.accept.checked});f.reset();m.textContent='¡Gracias! Recibimos la solicitud de su ASADA. El equipo de Star Water revisará la información y, si se aprueba el acceso, le enviará un correo para crear su contraseña.';f.querySelectorAll('input,select,button').forEach(x=>x.disabled=true);}
   catch(err){m.textContent=err.message;b.disabled=false;}
  });return;
 }
 if(trialMode==='registro'&&$('trial-registration')){
  document.querySelector('.access-page')?.classList.add('is-trial');$('trial-registration').hidden=false;$('portal-login-form').hidden=true;$('trial-access-link').hidden=true;$('direct-access-note').hidden=true;
  document.querySelector('h1').textContent='Conozca lo que su ASADA puede lograr.';$('access-intro').textContent='Pruebe las herramientas antes de contratar.';
  $('trial-register-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('[type=submit]'),m=$('trial-message');b.disabled=true;m.textContent='Preparando su acceso…';try{const d=fields(f);if(d.password!==d.repeat)throw new Error('Las contraseñas no coinciden.');const r=await api('trial-register',{...d,accept:f.elements.accept.checked,rights:f.elements.rights.checked,termsVersion:'2026-10-07-v1'});f.elements.password.value='';f.elements.repeat.value='';if(r.ready){location.assign('/condiciones-prueba.html');return;}m.textContent=r.message;f.querySelectorAll('input,select,button').forEach(x=>x.disabled=true);}catch(err){m.textContent=err.message;b.disabled=false;}});return;
 }
 if(trialMode==='vencida'&&$('trial-expired')){$('trial-expired').hidden=false;$('trial-access-link').hidden=true;$('direct-access-note').hidden=true;notify('Su prueba gratuita ha terminado. Puede contratar para continuar.');}
 const login=$('portal-login-form');
 if(login){const next=new URLSearchParams(location.search).get('return');const allowed=['/mi-negocio.html','/seguimiento-asadas.html','/oficios.html','/atencion-abonados.html','/disponibilidades.html','/minutas.html','/estudio-tecnico.html','/solicitudes-clientes.html','/uso-plataforma.html','/decision-center.html','/morosidad.html','/nuestra-asada.html','/bodega.html','/operacion.html','/equipo.html','/panel-gestion.html','/herramientas.html','/diagnostico.html','/nuestra-agua.html','/nuestras-finanzas.html','/asamblea.html','/calidad.html','/biblioteca.html'];const redirect=d=>{
  if(d.termsPending){location.replace('/condiciones-prueba.html');return;}
  const query=new URLSearchParams(location.search);
  let destination=allowed.includes(next)?next:'/herramientas.html';
  if(next==='/solicitudes-clientes.html'&&query.has('caso'))destination+='?caso='+encodeURIComponent(query.get('caso'));
  if(next==='/panel-gestion.html'&&query.has('interrupcion')){
   const interrupcion=query.get('interrupcion'),asada=query.get('asada'),year=query.get('year');
   const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
   if(uuid.test(interrupcion||'')&&uuid.test(asada||'')&&/^\d{4}$/.test(year||'')&&Number(year)>=1900&&Number(year)<=2200){
    destination+='?'+new URLSearchParams({module:'outages',volverArea:'agua',asada,year,interrupcion});
   }
  }
  location.replace(destination);
 };const enter=async()=>redirect(await api('me'));let submitting=false;login.addEventListener('submit',e=>{e.preventDefault();submitting=true;submit(login,'login',x=>({...x,remember:login.elements.remember.checked}),()=>enter()).finally(()=>{submitting=false;});});const fragment=new URLSearchParams(location.hash.slice(1)),token=fragment.get('access_token');
 if(token&&trialMode==='confirmada'){history.replaceState(null,'',location.pathname+'?prueba=confirmada');api('trial-confirm',{token}).then(enter).catch(e=>notify(e.message));}
 else{if(trialMode==='confirmada')notify('Correo confirmado. Ingrese con la contraseña que creó para comenzar.');if(fragment.get('error_description')){notify('El enlace de confirmación venció o no es válido. Contacte a Star Water.');history.replaceState(null,'',location.pathname);}api('me').then(d=>{if(!submitting)redirect(d);}).catch(()=>{});}return;}
 const context=new URLSearchParams(location.search);if(context.get('from')==='centro'){const host=document.querySelector('.portal-session>div');if(host){const back=document.createElement('a');back.className='button primary';back.textContent='Volver a Prioridades de la administración';back.href='/herramientas.html?vista=prioridades&'+new URLSearchParams({asada:context.get('asada')||'',year:context.get('year')||'',month:context.get('month')||''});host.prepend(back);}}
 $('portal-logout')?.addEventListener('click',async()=>{try{await api('logout',{});location.assign('/acceso.html');}catch(e){notify(e.message);}});
 $('portal-password-form')?.addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget;submit(f,'password',x=>{if(x.password!==x.repeat)throw new Error('Las contraseñas no coinciden.');return {password:x.password};},()=>{f.reset();notify('Su contraseña se actualizó.');});});
 const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const trialExpired=x=>x.access_kind==='trial'&&(!Number.isFinite(Date.parse(x.trial_ends_at))||Date.parse(x.trial_ends_at)<=Date.now());
 const accessSwitch=(id,kind,on,label)=>`<button class="button outline" type="button" role="switch" aria-checked="${on}" aria-label="Acceso de ${safe(label)}" data-id="${safe(id)}" data-kind="${kind}" data-active="${on}"><svg width="44" height="24" viewBox="0 0 44 24" aria-hidden="true" style="vertical-align:middle;margin-inline-end:.5em"><rect width="44" height="24" rx="12" fill="${on?'#087755':'#616c75'}"/><circle cx="${on?32:12}" cy="12" r="8" fill="white"/></svg>${on?'Desactivar':'Activar'}</button>`;

 const adminList=$('portal-asadas-list');
 const registrationInbox=$('registration-inbox');
 async function loadRegistrationInbox(){
  if(!registrationInbox)return;
  const {requests}=await api('admin-registration-list');
  $('registration-count').textContent=requests.length?'('+requests.length+')':'';
  if($('admin-pending-count'))$('admin-pending-count').textContent=String(requests.length);
  registrationInbox.innerHTML=requests.length?requests.map(x=>`<article class="portal-registration-item"><div><h3>${safe(x.asada_name)}</h3><p>Cédula jurídica: ${safe(x.legal_id)} · ${safe(x.contact_name)} · ${safe(x.role)}</p><p><a href="mailto:${encodeURIComponent(x.email)}">${safe(x.email)}</a> · ${safe(x.phone)} · ${new Date(x.created_at).toLocaleDateString('es-CR',{timeZone:'America/Costa_Rica'})}</p></div><div class="access-options"><button class="button primary" data-registration="approve" data-id="${safe(x.id)}" type="button">Aprobar acceso</button><button class="button outline" data-registration="reject" data-id="${safe(x.id)}" type="button">Rechazar</button></div></article>`).join(''):'<p>No hay solicitudes pendientes.</p>';
 }
 registrationInbox?.addEventListener('click',async e=>{
  const btn=e.target.closest('button[data-registration]');if(!btn||accessSaving)return;
  const action=btn.dataset.registration,id=btn.dataset.id,asada=btn.closest('article')?.querySelector('h3')?.textContent||'esta ASADA';
  if(!confirm(action==='approve'?'¿Aprobar el acceso de '+asada+' y enviar la invitación por correo?':'¿Rechazar la solicitud de '+asada+'?'))return;
  accessSaving=true;btn.disabled=true;const status=$('registration-admin-message');status.textContent='Procesando solicitud…';
  try{await api('admin-registration-decide',{id,action});await Promise.all([loadRegistrationInbox(),loadAdmin()]);status.textContent=action==='approve'?'Acceso aprobado. Se envió una invitación al correo registrado.':'Solicitud rechazada.';}
  catch(error){status.textContent=error.message;btn.disabled=false;}
  finally{accessSaving=false;}
 });
 async function loadAdmin(openId){
  const d=await api('admin-list');
  if($('admin-total-count'))$('admin-total-count').textContent=String(d.asadas.length);
  if($('admin-active-count'))$('admin-active-count').textContent=String(d.asadas.filter(x=>x.active&&!trialExpired(x)).length);
  const open=new Set([...adminList.querySelectorAll('details[open]')].map(x=>x.dataset.asada));
  if(openId)open.add(openId);
  const members=new Map();
  for(const member of d.members){
   if(!members.has(member.asada_id))members.set(member.asada_id,[]);
   members.get(member.asada_id).push(member);
  }
  adminList.innerHTML=d.asadas.map(x=>{
   const expired=trialExpired(x),on=x.active&&!expired,trial=x.access_kind==='trial';
   const detail=trial?(expired?'Prueba vencida · Activar concede 5 días':'En prueba · vence '+new Date(x.trial_ends_at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'})):'Contratada';
   const team=members.get(x.id)||[];
   return `<article class="water-panel admin-asada-card" data-name="${safe(x.name.toLowerCase())}" data-state="${on?'active':'inactive'}">
    <div class="portal-access-row"><div><h3>${safe(x.name)}</h3><p><span class="admin-status ${on?'':'is-inactive'}">${on?'Activa':'Inactiva'}</span> ${safe(detail)}</p></div>${accessSwitch(x.id,'asada',on,x.name)}</div>
    ${trial?`<details class="admin-trial"><summary>Gestionar período de prueba</summary><form data-extend-trial><input type="hidden" name="id" value="${safe(x.id)}"><label>Fecha de vencimiento<input type="date" name="date" required></label><button class="button outline" type="submit">Guardar nueva fecha</button><p role="status"></p></form></details>`:""}
    <details data-asada="${safe(x.id)}"${open.has(x.id)?' open':''}>
     <summary><strong>Usuarios (${team.length})</strong></summary>
     ${team.length?'<ul>'+team.map(m=>`<li><strong>${safe(m.full_name||m.email)}</strong> · ${safe(m.role)} · ${safe(m.email)}${m.active?'':' · Suspendida'}<details class="portal-user-reset"><summary>Cambiar contraseña</summary><form data-reset-user><input type="hidden" name="user" value="${safe(m.user_id)}"><label>Nueva contraseña<input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label><button class="button outline" type="submit">Guardar contraseña</button><p role="status" aria-live="polite"></p></form></details></li>`).join('')+'</ul>':'<p>Todavía no hay usuarios.</p>'}
     <form data-add-user>
      <input type="hidden" name="asada" value="${safe(x.id)}">
      <label>Nombre completo<input name="name" minlength="3" maxlength="120" required></label>
      <label>Correo electrónico<input name="email" type="email" maxlength="254" required></label>
      <label>Función<select name="role"><option>Administración</option><option>Junta Directiva</option><option>Operación</option></select></label>
      <label>Contraseña inicial<input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" required></label>
      <button class="button primary" type="submit">Agregar usuario</button>
      <p role="status"></p>
     </form>
     ${trial?'<button class="button outline" type="button" data-convert="'+safe(x.id)+'">Pasar a contratada</button>':''}
    </details>
   </article>`;
  }).join('')||'<p>Aún no hay ASADAS registradas.</p>';
  applyAdminFilters();
 }
 function applyAdminFilters(){
  if(!adminList||!$('admin-asada-search'))return;
  const query=$('admin-asada-search').value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const state=$('admin-asada-filter').value;
  const cards=[...adminList.querySelectorAll('.admin-asada-card')];
  let visible=0;
  for(const card of cards){
   const name=card.dataset.name.normalize('NFD').replace(/\p{M}/gu,'');
   card.hidden=Boolean(query&&!name.includes(query)||state!=='all'&&card.dataset.state!==state);
   if(!card.hidden)visible++;
  }
  $('admin-list-empty').hidden=visible!==0||cards.length===0;
  $('admin-results').textContent=cards.length?visible+' de '+cards.length+' ASADAS':'Sin ASADAS registradas';
 }
 $('admin-asada-search')?.addEventListener('input',applyAdminFilters);
 $('admin-asada-filter')?.addEventListener('change',applyAdminFilters);
 let accessSaving=false;
 adminList?.addEventListener('click',async e=>{
  const btn=e.target.closest('button[data-id],button[data-convert]');
  if(!btn||accessSaving)return;
  const convert=btn.dataset.convert,target=convert||btn.dataset.id,active=btn.dataset.active!=='true';
  if(convert&&!confirm('¿Confirmás la contratación de esta ASADA? Conserva sus usuarios y registros.'))return;
  accessSaving=true;btn.disabled=true;
  try{
   const result=convert?await api('admin-trial-convert',{id:target,confirm:true}):await api('admin-toggle',{id:target,kind:'asada',active});
   await loadAdmin();
   [...adminList.querySelectorAll('button[data-id]')].find(x=>x.dataset.id===target)?.focus({preventScroll:true});
   notify(convert?'ASADA contratada y activa.':result.renewed?'Prueba reactivada por 5 días.':active?'ASADA activada.':'ASADA desactivada.');
  }catch(err){notify(err.message);btn.disabled=false;}
  finally{accessSaving=false;}
 });
 adminList?.addEventListener('submit',async e=>{
  const reset=e.target.closest('form[data-reset-user]');
  if(reset){e.preventDefault();if(accessSaving)return;const data=fields(reset),btn=reset.querySelector('button'),status=reset.querySelector('[role=status]');accessSaving=true;btn.disabled=true;status.textContent='Guardando…';try{await api('admin-reset',data);status.textContent='Contraseña actualizada. La persona ya puede ingresar con la nueva contraseña.';}catch(err){status.textContent=err.message;}finally{reset.elements.password.value='';accessSaving=false;btn.disabled=false;}return;}
  const extend=e.target.closest('form[data-extend-trial]');
  if(extend){e.preventDefault();if(accessSaving)return;const data=fields(extend),btn=extend.querySelector('button'),status=extend.querySelector('[role=status]');if(!confirm('¿Ampliar la prueba hasta el '+data.date+' inclusive y activar el acceso?'))return;accessSaving=true;btn.disabled=true;try{await api('admin-trial-extend',data);await loadAdmin(data.id);notify('Período de prueba ampliado correctamente.');}catch(err){status.textContent=err.message;}finally{accessSaving=false;btn.disabled=false;}return;}
  const f=e.target.closest('form[data-add-user]');if(!f)return;
  e.preventDefault();if(accessSaving)return;
  const btn=f.querySelector('button[type=submit]'),status=f.querySelector('[role=status]'),data=fields(f);
  accessSaving=true;btn.disabled=true;status.textContent='Guardando…';
  try{
   await api('admin-user',data);
   f.reset();
   await loadAdmin(data.asada);
   const opened=[...adminList.querySelectorAll('details')].find(x=>x.dataset.asada===data.asada);
   if(opened){opened.querySelector('[role=status]').textContent='Usuario agregado. Compartí su contraseña por un medio seguro.';opened.querySelector('input[name=name]').focus({preventScroll:true});}
  }catch(err){status.textContent=err.message;}
  finally{accessSaving=false;btn.disabled=false;}
 });
 $('portal-asada-form')?.addEventListener('submit',e=>{
  e.preventDefault();const f=e.currentTarget,button=f.querySelector('[type=submit]');
  if(accessSaving)return;
  accessSaving=true;button.disabled=true;
  (async()=>{
   try{
    const result=await api('admin-asada',fields(f));f.reset();
    f.closest('details').open=false;
    await loadAdmin(result.asada?.id);notify('ASADA registrada. Ya podés agregar sus usuarios.');
    [...adminList.querySelectorAll('details')].find(x=>x.dataset.asada===result.asada?.id)?.querySelector('input[name=name]').focus();
   }catch(err){notify(err.message);}
   finally{accessSaving=false;button.disabled=false;}
  })();
 });
  api('me').then(async who=>{if(who.termsPending){location.replace('/condiciones-prueba.html');return;}import('/tools-catalog.js?v=86').then(m=>m.rememberVisit(who,location.pathname,undefined,location.search)).catch(()=>{});if(who.admin){const host=document.querySelector('.portal-session>div')||document.querySelector('.portal-session');if(host&&!host.querySelector('[href="/solicitudes-clientes.html?servicio=todos"]')){const a=document.createElement('a');a.href='/solicitudes-clientes.html?servicio=todos';a.className='button outline';a.textContent='Solicitudes de clientes';host.prepend(a);const badge=document.createElement('span');badge.setAttribute('aria-live','polite');a.append(badge);const refreshRequests=async()=>{if(document.hidden)return;try{const {count}=await api('client-request-new-count');const label=count?' · '+count+(count===1?' nueva':' nuevas'):'';if(badge.textContent!==label)badge.textContent=label;}catch{}};refreshRequests();window.addEventListener('pageshow',refreshRequests);document.addEventListener('visibilitychange',refreshRequests);window.setInterval(refreshRequests,60000);}if(host&&!host.querySelector('[href="uso-plataforma.html"]')){const a=document.createElement('a');a.href='uso-plataforma.html';a.className='button outline';a.textContent='Uso de la plataforma';host.prepend(a);}}else if(who.asada&&location.pathname!=='/condiciones-prueba.html'){import('/usage-tracker.js').then(m=>m.startUsageTracker()).catch(()=>{});}if(/^\/herramientas(?:\.html)?\/?$/.test(location.pathname)&&(who.admin||who.role==='Administración')){const host=document.querySelector('.portal-session>div')||document.querySelector('.portal-session');if(host&&!host.querySelector('[href="accesos.html"]')){const a=document.createElement('a');a.href='accesos.html';a.className='button outline';a.textContent='Usuarios y permisos';host.prepend(a);}}if(who.external){const mapping={'planes.html':'planes','abonados.html':'abonados','panel-gestion.html':'panel','nuestras-finanzas.html':'panel','nuestra-agua.html':'agua','bodega.html':'bodega','asamblea.html':'asamblea','calidad.html':'calidad','biblioteca.html':'biblioteca','diagnostico.html':'diagnostico','morosidad.html':'morosidad','operacion.html':'operacion'};document.querySelector('.tools-decision')?.setAttribute('hidden','');document.querySelectorAll('.tool-card').forEach(card=>{const href=card.querySelector('a.button')?.getAttribute('href')?.split('?')[0];if(!who.modules.includes(mapping[href]))card.hidden=true;});const info=document.createElement('p');info.className='water-panel';info.textContent='Acceso externo de consulta · '+(who.fullName||who.email)+' · vence '+new Date(who.expires).toLocaleString('es-CR');document.querySelector('main')?.prepend(info);}if(who.asada?.access_kind==='trial'){
 const banner=document.createElement('aside');banner.className='trial-banner';banner.setAttribute('aria-label','Prueba gratuita');
 const label=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p'),link=document.createElement('a');title.textContent='Está explorando la plataforma · Prueba gratuita';label.append(title,detail);link.className='button primary';link.textContent='Consultar para contratar';link.href='https://wa.me/50673006172?text='+encodeURIComponent('Hola, quisiera contratar la plataforma para '+who.asada.name+'.');banner.append(label,link);document.querySelector('main')?.prepend(banner);
 const update=()=>{const left=Date.parse(who.asada.trial_ends_at)-Date.now();if(left<=0){location.replace('/acceso.html?prueba=vencida');return;}const hours=Math.ceil(left/3600000);detail.textContent='Le quedan aproximadamente '+hours+' horas. Vence el '+new Date(who.asada.trial_ends_at).toLocaleString('es-CR')+'. Sus registros pertenecen a su espacio privado.';};update();setInterval(update,60000);
 }
if($('profile-quick-info')&&who.asada){try{const d=await api('profile-data?asada='+encodeURIComponent(who.asada.id)),p=d.profile?.payload;if(p){$('profile-quick-info').textContent=[p.name,'Presidencia: '+(p.president||'por completar'),'Servicios activos: '+(p.users??'por confirmar'),[p.district,p.canton,p.province].filter(Boolean).join(', ')].filter(Boolean).join(' · ');}}catch{$('profile-quick-info').textContent='Abra Nuestra ASADA para consultar o completar la ficha.';}}if($('team-tool-card'))$('team-tool-card').hidden=!(who.admin||who.role==='Administración');if($('portal-user-label'))$('portal-user-label').textContent=who.admin?'Star Water · '+who.email:who.asada.name+' · '+who.role+' · '+who.email;if($('portal-admin-link')){const link=$('portal-admin-link');link.hidden=!who.admin||!/^\/herramientas(?:\.html)?\/?$/.test(location.pathname);if(!link.hidden)api('admin-registration-list').then(d=>{if(d.requests.length)link.textContent='Administrar accesos · '+d.requests.length+' pendiente'+(d.requests.length===1?'':'s');}).catch(()=>{});}if($('portal-admin')){if(!who.admin){notify('El control de accesos corresponde a Star Water.');return;}$('portal-admin').hidden=false;await Promise.all([loadAdmin(),loadRegistrationInbox()]);notify('Accesos listos para administrar.');}}).catch(e=>{notify(e.message);});
})();
