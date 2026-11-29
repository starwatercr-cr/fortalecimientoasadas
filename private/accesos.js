(() => {
 const $=id=>document.getElementById(id),f=$('access-form');
 let asada='',members=[],self='',modules={},saving=false,loadSequence=0,limit=3,ready=false;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function say(t,error=false,form=false){const el=$(form?'access-form-message':'access-message');el.textContent=t;el.classList.toggle('aw-error',error);}
 async function api(route,data){const r=await fetch('/api/'+route,{method:data?'POST':'GET',credentials:'same-origin',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||'No fue posible completar la operación.');return d;}
 const live=m=>m.active&&(!m.expires_at||Date.parse(m.expires_at)>Date.now());
 const status=m=>live(m)?'active':m.active?'expired':'suspended';
 const statusLabel={active:'Activo',expired:'Vencido',suspended:'Suspendido'};
 const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const date=d=>new Date(d).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'});
 function type(){const external=f.elements.type.value==='external';$('external-options').hidden=!external;$('access-role-label').hidden=external;f.elements.expires.required=external;f.elements.reason.required=external;$('access-type-help').textContent=external?'Para una colaboración temporal con permisos específicos.':'Para quienes forman parte del equipo de la ASADA.';}
 function passwordVisible(on=false){f.elements.password.type=on?'text':'password';$('access-show-password').setAttribute('aria-pressed',String(on));$('access-show-password').textContent=on?'Ocultar contraseña':'Mostrar contraseña';}
 function reset(){f.reset();f.elements.user.value='';f.elements.email.disabled=false;f.elements.email.required=true;$('access-email-label').hidden=false;$('access-password-label').hidden=false;f.elements.password.required=true;$('access-password-hint').hidden=false;$('access-form-title').textContent='Agregar una persona';$('access-mode').textContent='NUEVO ACCESO';$('access-form-desc').textContent='Configure la cuenta y sus permisos.';f.querySelector('[type=submit]').textContent='Crear acceso';passwordVisible();type();say('',false,true);}
 function openEditor(){ $('access-editor').hidden=false;$('access-layout').classList.add('aw-editing');$('access-form-title').focus({preventScroll:true});$('access-editor').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
 function closeEditor(focus=false){reset();$('access-editor').hidden=true;$('access-layout').classList.remove('aw-editing');if(focus)$('access-add').focus();}
 function render(){
  const query=normalize($('access-search').value.trim()),filter=$('access-filter').value;
  const list=members.filter(m=>(filter==='all'||status(m)===filter)&&normalize([m.full_name,m.email,m.role].join(' ')).includes(query));
  $('access-result-count').textContent=list.length+' de '+members.length;
  $('access-list').innerHTML=list.length?list.map(m=>{
   const name=m.full_name||m.email,initials=String(name||'?').trim().split(/\s+/).slice(0,2).map(t=>t[0]||'').join('').toUpperCase();
   const state=status(m),allowed=(m.allowed_modules||[]).map(k=>modules[k]||k);
   return `<article class="aw-member"><span class="aw-avatar" aria-hidden="true">${esc(initials)}</span><div><h3>${esc(name)}</h3><p>${esc(m.email)}</p><div class="aw-badges"><span class="aw-badge">${esc(m.external?'Colaboración externa':m.role)}</span><span class="aw-badge aw-badge-${state}">${statusLabel[state]}</span></div>${m.external&&allowed.length?'<p><strong>Permisos:</strong> '+esc(allowed.join(' · '))+'</p>':''}${m.expires_at?'<p>Vence: '+esc(date(m.expires_at))+'</p>':''}${m.access_reason?'<p>Motivo: '+esc(m.access_reason)+'</p>':''}</div>${m.user_id===self?'<span class="aw-self">Su cuenta</span>':`<button class="button outline" type="button" data-edit="${esc(m.user_id)}" aria-label="Editar permisos de ${esc(name)}">Editar permisos</button>`}</article>`;
  }).join(''):'<div class="aw-empty">'+(members.length?'No hay personas que coincidan con esta consulta.':'Aún no hay cuentas registradas.')+'</div>';
 }
 async function load(){
  const sequence=++loadSequence;ready=false;$('access-add').disabled=true;
  const d=await api('access-list?asada='+encodeURIComponent(asada));if(sequence!==loadSequence)return false;
  members=d.members;self=d.self;modules=d.modules;asada=d.asada.id;limit=d.limit;$('access-search').disabled=false;$('access-filter').disabled=false;
  const active=members.filter(live).length,external=members.filter(m=>m.external&&live(m)).length,available=Math.max(0,limit-active);
  $('access-count').textContent=d.asada.name;$('access-active').textContent=active+' / '+limit;$('access-available').textContent=available;$('access-external-count').textContent=external;
  const meter=document.querySelector('.aw-meter');meter.setAttribute('aria-valuemax',String(limit));meter.setAttribute('aria-valuenow',String(Math.min(active,limit)));meter.querySelector('i').style.width=Math.min(100,limit>0?active/limit*100:0)+'%';
  $('access-capacity').textContent=available?'Los permisos externos vigentes también ocupan un cupo.':'No quedan cupos activos. Puede suspender una cuenta que ya no necesite.';
  $('access-modules').innerHTML=Object.entries(modules).map(([id,label])=>`<label><input name="modules" type="checkbox" value="${esc(id)}"><span>${esc(label)}</span></label>`).join('');
  $('access-search').value='';$('access-filter').value='all';render();closeEditor();$('access-content').hidden=false;$('access-add').hidden=false;$('access-add').disabled=false;ready=true;return true;
 }
 $('access-asada').addEventListener('change',async e=>{asada=e.target.value;closeEditor();members=[];['access-search','access-filter'].forEach(id=>$(id).disabled=true);['access-active','access-available','access-external-count'].forEach(id=>$(id).textContent='—');$('access-count').textContent='Consultando ASADA…';$('access-capacity').textContent='';document.querySelector('.aw-meter i').style.width='0';$('access-content').classList.add('aw-loading');$('access-list').innerHTML='<div class="aw-empty">Consultando personas…</div>';try{if(await load())say('Seleccione una persona o agregue un acceso.');}catch(err){say(err.message,true);$('access-list').innerHTML='<div class="aw-empty">No se pudieron consultar las cuentas.</div>';}finally{$('access-content').classList.remove('aw-loading');}});
 f.elements.type.addEventListener('change',()=>{type();say('',false,true);});
 $('access-search').addEventListener('input',render);$('access-filter').addEventListener('change',render);
 $('access-add').addEventListener('click',()=>{if(!ready||saving)return;reset();openEditor();});
 ['access-cancel','access-close'].forEach(id=>$(id).addEventListener('click',()=>{if(!saving)closeEditor(true);}));
 $('access-show-password').addEventListener('click',()=>passwordVisible(f.elements.password.type==='password'));
 $('access-list').addEventListener('click',e=>{
  if(!ready||saving)return;const id=e.target.closest('[data-edit]')?.dataset.edit,m=members.find(x=>x.user_id===id);if(!m||m.user_id===self)return;
  reset();f.elements.user.value=m.user_id;f.elements.name.value=m.full_name||m.email;f.elements.email.value=m.email;f.elements.email.disabled=true;f.elements.email.required=false;$('access-password-label').hidden=true;f.elements.password.required=false;$('access-password-hint').hidden=true;f.elements.type.value=m.external?'external':'internal';f.elements.role.value=m.role;f.elements.active.value=String(m.active);f.elements.reason.value=m.access_reason||'';
  if(m.expires_at){const d=new Date(m.expires_at);f.elements.expires.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
  f.querySelectorAll('[name=modules]').forEach(x=>x.checked=(m.allowed_modules||[]).includes(x.value));$('access-form-title').textContent='Editar acceso';$('access-mode').textContent='ACTUALIZAR PERMISOS';$('access-form-desc').textContent=m.full_name||m.email;f.querySelector('[type=submit]').textContent='Guardar cambios';type();openEditor();
 });
 f.addEventListener('submit',async e=>{
  e.preventDefault();if(saving||!ready)return;
  const b=f.querySelector('[type=submit]'),d=Object.fromEntries(new FormData(f)),external=d.type==='external';const data={...d,asada,external,active:d.active==='true',modules:[...f.querySelectorAll('[name=modules]:checked')].map(x=>x.value),expires:external&&d.expires?new Date(d.expires).toISOString():null};
  if(external&&!data.modules.length){say('Seleccione al menos un área para la consulta externa.',true,true);return;}
  saving=true;b.disabled=true;$('access-add').disabled=true;$('access-asada').disabled=true;['access-close','access-cancel'].forEach(id=>$(id).disabled=true);say('Guardando autorización…',false,true);
  try{await api(d.user?'access-update':'access-create',data);await load();say(d.user?'Permisos actualizados. Se aplican en las próximas solicitudes a la plataforma.':'Cuenta creada. Comparta el correo y la contraseña inicial de forma privada.');$('access-message').scrollIntoView({block:'nearest'});}
  catch(err){say(err.message,true,!$('access-editor').hidden);}
  finally{saving=false;b.disabled=false;$('access-add').disabled=!ready;$('access-asada').disabled=false;['access-close','access-cancel'].forEach(id=>$(id).disabled=false);}
 });
 api('me').then(async who=>{if(who.termsPending){location.replace('/condiciones-prueba.html');return;}if(!who.admin&&who.role!=='Administración')throw Error('Esta sección corresponde a la administración de la ASADA.');if(who.admin){const d=await api('access-asadas');$('access-asada-label').hidden=false;$('access-asada').innerHTML=d.asadas.map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('');asada=d.asadas[0]?.id;if(!asada)throw Error('Primero registre una ASADA en Administrar accesos.');}else asada=who.asada.id;await load();say('');}).catch(e=>say(e.message,true));
})();
