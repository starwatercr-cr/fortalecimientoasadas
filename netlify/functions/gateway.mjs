import {officesAPI} from '../lib/offices.mjs';
import {fieldOrdersAPI} from '../lib/field-orders.mjs';
import {casesAPI} from '../lib/subscriber-cases.mjs';
import {minutesAPI} from '../lib/minutes.mjs';
import {diagnosticsAPI} from '../lib/diagnostics.mjs';
import {asadaManagementAPI} from '../lib/asada-management.mjs';
import {technicalStudies} from '../lib/technical-studies.mjs';
import {starwaterBusiness} from '../lib/starwater-business.mjs';
import {advisoryProposals} from '../lib/advisory-proposals.mjs';
import {administrationContracts} from '../lib/administration-contracts.mjs';
import {billingAPI,canManageBilling} from '../lib/billing.mjs';
import {clientRequests} from '../lib/client-requests.mjs';
import {accountingAPI} from '../lib/cras.mjs';
import {usageAPI} from '../lib/usage.mjs';
import {availabilityAPI} from '../lib/availability.mjs';
import {plansAPI} from '../lib/plans.mjs';
import {ancAPI} from '../lib/anc.mjs';
import {abonadosAPI} from '../lib/abonados.mjs';
import {accessAPI,externalAllowed,TRIAL_TERMS_VERSION} from '../lib/access.mjs';
import {arrearsAPI} from '../lib/arrears.mjs';
import {profileAPI} from '../lib/asada-profile.mjs';
import {warehouseAPI} from '../lib/warehouse.mjs';
import {assemblyAPI} from '../lib/assembly.mjs';
import {aforosAPI} from '../lib/aforos.mjs';
import {projectExecutionAPI} from '../lib/project-execution.mjs';
import {waterSemesterAPI} from '../lib/water-semester.mjs';
import {operationAPI} from '../lib/operation.mjs';
import {teamAPI,canManageTeam} from '../lib/team.mjs';
import {panelAPI} from '../lib/panel.mjs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('private');
const cookieName='__Host-asada-session';
const refreshName='__Host-asada-refresh',rememberSeconds=30*24*60*60;
const requestTokens=new WeakMap();
const cookieValue=(request,name)=>{const part=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));const value=part?.slice(name.length+1);return value&&value.length<=16384&&/^[A-Za-z0-9._~-]+$/.test(value)?value:null;};
const cookie=(name,value,age)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
const clearCookies=()=>[cookie(cookieName,'',0),cookie(refreshName,'',0)];
function withCookies(response,values){for(const value of values)response.headers.append('Set-Cookie',value);return response;}
function sessionCookies(session,remember){const access=session?.access_token,refresh=session?.refresh_token;if(typeof access!=='string'||access.length>16384||! /^[A-Za-z0-9._~-]+$/.test(access)||(remember&&(typeof refresh!=='string'||refresh.length>16384||! /^[A-Za-z0-9._~-]+$/.test(refresh))))throw new PublicError(502,'No pudimos preparar la sesión. Intente de nuevo.');return [cookie(cookieName,access,Math.max(1,Math.min(Number(session.expires_in)||3600,3600))),remember?cookie(refreshName,refresh,rememberSeconds):cookie(refreshName,'',0)];}
const maxBody=12000;
const exampleModules=new Set(['aforos.html','bodega.html','morosidad.html','nuestras-finanzas.html']);
const exampleFiles=new Set(['asada-ejemplo.html','asada-ejemplo.js']);
const canExploreExample=who=>who.admin||(!who.external&&who.asada?.access_kind==='trial');
const billingFiles=new Set(['facturacion.html','facturacion.js','facturacion-model.js','billing-registry-model.js','billing-registry.js']);
const poaProposal='assets/propuesta-poa-presupuesto-2027.pdf';
const advisoryFiles=new Set([poaProposal,'contrato-administracion.html','contrato-administracion.js','cotizador-comercial.html','commercial-quote.js','commercial-quote-model.js','commercial-quote-pdf.js','propuestas-asesoria.html','propuestas-asesoria.js','advisory-proposal-pdf.js']);
const protectedFiles=new Set(['mi-negocio.html','mi-negocio.js','mi-negocio.css','seguimiento-asadas.html','seguimiento-asadas.js','seguimiento-asadas.css','asada-management-catalog.js','oficios.html','oficios.js','oficios-export.js','proyecto-ejecucion.html','project-execution.js','project-execution-export.js','project-execution-model.js','reporte-calidad.html','water-semester.js','water-semester-doc.js',...advisoryFiles,'atencion-abonados.html','atencion-abonados.js','minutas.html','minutas.js','assets/minutes-fonts.js','estudio-tecnico.html','estudio-tecnico.js','study-proposal-ui.js','study-proposal-pdf.js',...exampleFiles,...billingFiles,'solicitudes-clientes.html','solicitudes-clientes.js','presentacion-plataforma.html','contabilidad.html','contabilidad.js','contabilidad.css','financial-home-model.js','tools-page.js','uso-plataforma.html','usage.js','disponibilidades.html','availability.js','availability-model.js','availability-export.js','letterhead.js','planes.html','plans.js','plans-model.js','plans-export.js','anc.html','anc.js','anc-model.js','anc-export.js','abonados.html','abonados.js','abonados-model.js','abonados-files.js','abonados-export.js','accesos.html','accesos.js','condiciones-prueba.html','condiciones-prueba.js','aforos.html','aforos.js','aforos-model.js','aforos-export.js','contract-model.js','contract-template.js','contract-pdf.js','contract-ui.js','decision-center.html','decision-center.js','decision-model.js','morosidad.html','morosidad.js','morosidad-model.js','morosidad-excel.js','nuestra-asada.html','nuestra-asada.js','asada-profile-model.js','bodega.html','bodega.js','warehouse-model.js','warehouse-excel.js','assets/warehouse-template.xlsx','operacion.html','operacion.js','water-parameters.js','water-guidance.js','operation-excel.js','assets/operation-template.xlsx','equipo.html','equipo.js','evaluation-model.js','labor-model.js','labor-ui.js','labor-pdf.js','panel-gestion.html','panel-gestion.js','herramientas.html','diagnostico.html','diagnostic-model.js','diagnostic.js','diagnostic-pdf.js','assets/jspdf.umd.min.js','assets/diagnostic-fonts.js','nuestra-agua.html','nuestras-finanzas.html','asamblea.html','calidad.html','biblioteca.html','agua.js','water-model.js','finanzas.js','finance-word.js','asamblea.js','calidad.js','biblioteca.js','normativa-data.js','assets/docx.js','assets/normativa/agua-potable.pdf','assets/normativa/calidad.pdf','assets/normativa/asadas.pdf','assets/normativa/servicios-aya.pdf','assets/normativa/pozos.pdf','assets/normativa/hidrantes.pdf','assets/normativa/sicop-solicitud.pdf','assets/normativa/aresep-contratacion.pdf']);
const mime={'.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.pdf':'application/pdf','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const headers={'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'};
const json=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8',...extra}});
const clientIdentity=who=>({email:who.user.email,admin:who.admin,billingAccess:canManageBilling(who),asada:who.asada,role:who.role,external:who.external===true,modules:who.modules||[],fullName:who.fullName||'',expires:who.expires||null,termsPending:who.termsPending===true,termsVersion:TRIAL_TERMS_VERSION});
function config(){const base=process.env.SUPABASE_URL?.replace(/\/$/,'');const publicKey=process.env.SUPABASE_ANON_KEY;const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!base||!publicKey||!secret)throw new PublicError(503,'El acceso privado está pendiente de configuración. Contacte a Star Water.');return {base,publicKey,secret};}
async function sb(endpoint,{method='GET',body,token,publicKey=false,prefer,count=false}={}){
 const c=config();const key=publicKey?c.publicKey:c.secret;
 const h={apikey:key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;else if(!publicKey&&!c.secret.startsWith('sb_secret_'))h.Authorization='Bearer '+c.secret;if(prefer)h.Prefer=prefer;
 let res;try{res=await fetch(c.base+endpoint,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});}catch{throw new PublicError(503,'No pudimos conectar con el servicio de cuentas. Intente de nuevo.');}
 const raw=await res.text();let data;try{data=raw?JSON.parse(raw):null;}catch{data=null;}
 if(!res.ok){if(endpoint==='/auth/v1/token?grant_type=password'&&[400,401].includes(res.status))throw new PublicError(401,'Correo o contraseña incorrectos. Use «¿Olvidó su contraseña?» para restablecerla.');if(endpoint.startsWith('/rest/v1/platform_registration_requests')&&data?.code==='23505')throw new PublicError(409,'Ya hay una solicitud pendiente.');if(endpoint.startsWith('/rest/v1/billing_services')&&data?.code==='23505')throw new PublicError(409,'Número de paja o medidor activo duplicado. Actualice el padrón.');if(endpoint.startsWith('/rest/v1/billing_batches')&&data?.code==='23505')throw new PublicError(409,'Ya existe un lote para este mes. Vuelva a cargarlo.');if(endpoint==='/rest/v1/rpc/billing_register_payment'&&data?.code==='P0001'&&data.message?.startsWith('FACT: '))throw new PublicError(409,data.message.slice(6));if(endpoint.includes('billing_')&&['42P01','PGRST202','PGRST205'].includes(data?.code))throw new PublicError(503,'El guardado de lotes aún no está habilitado.');if(endpoint.startsWith('/rest/v1/rpc/cras_')&&data?.code==='P0001'&&data.message?.startsWith('CRAS: '))throw new PublicError(409,data.message.slice(6));if(endpoint.startsWith('/rest/v1/water_availability_records')&&data?.code==='23505')throw new PublicError(409,'Ya existe ese número de oficio o machote. Recargue los expedientes y revise antes de guardar.');if(endpoint.startsWith('/rest/v1/water_anc_periods')&&data?.code==='23505')throw new PublicError(409,'Ya existe un balance ANC para ese mes. Abra el registro guardado para actualizarlo.');if(endpoint.startsWith('/rest/v1/subscriber_imports')&&data?.code==='23505')throw new PublicError(409,'Este conjunto de datos ya fue guardado. Actualice la lista de importaciones.');if(data?.message==='La ASADA ya tiene tres cuentas activas.')throw new PublicError(409,data.message);if(endpoint==='/rest/v1/rpc/reserve_asada_trial'&&['Ese correo ya tiene una cuenta. Ingrese con su acceso actual.','La prueba de esta ASADA ya fue utilizada.','Espere un minuto antes de volver a solicitar la prueba.','Ya existe una solicitud para esa cédula jurídica. Consulte a Star Water.','Hay muchas solicitudes. Intente más tarde.'].includes(data?.message))throw new PublicError(data.message.startsWith('Espere')||data.message.startsWith('Hay muchas')?429:409,data.message);if(endpoint.startsWith('/auth/v1/signup'))throw new PublicError(res.status===429?429:400,res.status===429?'Espere unos minutos antes de solicitar otro correo.':'No pudimos enviar la confirmación. Si ya tiene cuenta, ingrese. Si el problema continúa, contacte a Star Water.');if(endpoint.startsWith('/rest/v1/panel_records')&&data?.code==='23505')throw new PublicError(409,'Ya existe ese registro para el período. Si es un pago, revise el proveedor y el número de factura antes de guardar.');if(endpoint.startsWith('/rest/v1/arrears_records')&&body?.kind==='notice'&&data?.code==='23514'&&/arrears_records_(?:kind_)?check/.test(data?.message||''))throw new PublicError(409,'El guardado de oficios aún no está habilitado en la base de datos. Solicite a la administración aplicar la actualización de oficios.');if(endpoint.startsWith('/rest/v1/arrears_records')&&data?.code==='23505')throw new PublicError(409,'Ya existe un registro con ese número de abonado o factura. Actualice los datos.');if(endpoint==='/rest/v1/rpc/arrears_import'){if(data?.code==='23505')throw new PublicError(409,'Una factura ya fue guardada. Actualice y revise el archivo de nuevo.');if(['Los saldos cambiaron. Actualice y revise el archivo de nuevo','Solicitud repetida con datos distintos','Revise la identidad y fecha de corte'].includes(data?.message))throw new PublicError(409,data.message);}if(endpoint==='/rest/v1/rpc/warehouse_move'&&['El material cambió. Actualice antes de registrar','La salida supera las existencias disponibles','Material no disponible','Solicitud repetida con datos distintos','Proveedor no disponible','Revise cantidad, fecha, motivo y responsable'].includes(data?.message))throw new PublicError(409,data.message);if(endpoint.startsWith('/rest/v1/asada_profiles')&&data?.code==='23505')throw new PublicError(409,'Otra persona creó la ficha. Recargue antes de guardar.');if(endpoint.startsWith('/rest/v1/water_flow_records')&&data?.code==='23505')throw new PublicError(409,'Ya existe una fuente con ese nombre o un aforo de esa fuente en la misma fecha y campaña. Revise el historial.');if(endpoint.startsWith('/rest/v1/warehouse_records')&&data?.code==='23505')throw new PublicError(409,'Ya existe un material activo con ese código. Actualice los registros.');if(endpoint==='/rest/v1/rpc/create_asada_office'&&[400,409].includes(res.status))throw new PublicError(409,'No se pudo asignar el consecutivo. Revise la serie o actualice los oficios guardados.');if(res.status===429)throw new PublicError(429,'Se hicieron demasiados intentos. Espere unos minutos.');throw new PublicError(res.status===400||res.status===401||res.status===403?401:502,'No fue posible completar la operación. Verifique los datos o consulte a Star Water.');}if(count){
  const total=res.headers.get('content-range')?.split('/').pop();
  if(!total||!/^\d+$/.test(total))throw new PublicError(502,'No se pudo contar las solicitudes.');
  return Number(total);
 }return data;
}
async function teamStorage(method,object,bytes,type,bucket='asada-team-private'){
 const c=config(),h={apikey:c.secret};if(!c.secret.startsWith('sb_secret_'))h.Authorization='Bearer '+c.secret;
 const call=(endpoint,options={})=>fetch(c.base+'/storage/v1/'+endpoint,{...options,headers:{...h,...options.headers},signal:AbortSignal.timeout(20000)});
 if(method==='SIGN_UPLOAD'||method==='SIGN_DOWNLOAD'||method==='INFO'){
  const endpoint=method==='SIGN_UPLOAD'?'object/upload/sign/':method==='SIGN_DOWNLOAD'?'object/sign/':'object/info/';
  const res=await call(endpoint+bucket+'/'+object,{method:method==='INFO'?'GET':'POST',headers:method==='INFO'?{}:{'Content-Type':'application/json'},body:method==='SIGN_UPLOAD'?JSON.stringify({}):method==='SIGN_DOWNLOAD'?JSON.stringify({expiresIn:120}):undefined});
  if(!res.ok)throw new PublicError(502,'No fue posible preparar el archivo privado.');
  const data=await res.json();
  if(method==='INFO')return data;
  if(method==='SIGN_UPLOAD')return {url:c.base+'/storage/v1/object/upload/sign/'+bucket+'/'+object+'?token='+encodeURIComponent(data.token)};
  return {url:c.base+'/storage/v1'+data.signedURL};
 }
 if(method==='POST'){
  let b=await call('bucket/'+bucket);
  if(b.status===404||b.status===400){
   const created=await call('bucket',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:bucket,name:bucket,public:false,file_size_limit:['asada-profile-private','asada-plans-private','asada-availability-private','asada-minutes-private','asada-offices-private','asada-subscriber-cases-private','asada-diagnostics-private'].includes(bucket)?5242880:2097152,allowed_mime_types:['application/pdf','image/jpeg','image/png']})});
   if(!created.ok&&created.status!==409&&created.status!==400)throw new PublicError(502,'No se pudo preparar el archivo privado.');
   b=await call('bucket/'+bucket);
  }
  if(!b.ok)throw new PublicError(502,'No se pudo acceder a los documentos privados.');
  const metadata=await b.json();if(metadata.public!==false)throw new PublicError(503,'El archivo privado requiere revisión de su configuración.');
 }
 const resource=method==='GET'?'object/authenticated/':'object/';
 const res=await call(resource+bucket+'/'+object,{method,headers:type?{'Content-Type':type,'x-upsert':'false'}:{},body:bytes});
 if(!res.ok)throw new PublicError(502,'No fue posible '+(method==='GET'?'descargar':'guardar')+' el documento. Intente de nuevo.');
 return method==='GET'?await res.arrayBuffer():null;
}
function sessionToken(request){return requestTokens.get(request)||cookieValue(request,cookieName);}
async function authorizeToken(token){if(!token)throw new PublicError(401,'Inicie sesión para acceder.');let user;try{user=await sb('/auth/v1/user',{token,publicKey:true});}catch(e){if(e.status===401)throw new PublicError(401,'La sesión terminó. Inicie sesión de nuevo.');throw e;}
 if(!user?.id)throw new PublicError(401,'Inicie sesión de nuevo.');
 const uid=encodeURIComponent(user.id);
 const membershipQuery='/rest/v1/memberships?user_id=eq.'+uid+'&active=eq.true&select=user_id,role,asada_id,full_name,external,allowed_modules,expires_at,asadas(id,name,active,access_kind,trial_started_at,trial_ends_at)';
 // Both lookups depend on the verified identity, but not on each other.
 const [adminLookup,membershipLookup]=await Promise.allSettled([
  sb('/rest/v1/platform_admins?user_id=eq.'+uid+'&active=eq.true&select=user_id'),
  sb(membershipQuery)
 ]);
 if(adminLookup.status==='rejected')throw adminLookup.reason;
 if(adminLookup.value?.length)return {user,admin:true,asada:null,role:'Star Water'};
 if(membershipLookup.status==='rejected')throw membershipLookup.reason;
 let rows=membershipLookup.value;
 if(!rows?.length&&user.email_confirmed_at){
  // Do not recreate an inactive membership or use editable user metadata.
  const existing=await sb('/rest/v1/memberships?user_id=eq.'+uid+'&select=user_id');
  if(!existing?.length){const created=await sb('/rest/v1/rpc/start_asada_trial',{method:'POST',body:{p_user:user.id}});if(created)rows=await sb(membershipQuery);}
 }
 const membership=rows?.[0];
 if(!membership?.asadas?.active)throw new PublicError(403,'Su acceso no está activo. Consulte a Star Water.');
 if(membership.asadas.access_kind==='trial'&&(!Number.isFinite(Date.parse(membership.asadas.trial_ends_at))||Date.now()>=Date.parse(membership.asadas.trial_ends_at)))throw new PublicError(402,'Su prueba gratuita terminó. Contacte a Star Water para contratar y continuar con la información registrada.');
 if(membership.expires_at&&(!Number.isFinite(Date.parse(membership.expires_at))||Date.now()>=Date.parse(membership.expires_at)))throw new PublicError(403,'Su acceso temporal ha vencido. Consulte a la administración de la ASADA.');
 let termsPending=false;
 if(membership.asadas.access_kind==='trial'){
  const accepted=await sb('/rest/v1/trial_terms_acceptances?user_id=eq.'+uid+'&version=eq.'+TRIAL_TERMS_VERSION+'&select=user_id');
  termsPending=!accepted?.length;
 }
 return {user,admin:false,asada:membership.asadas,role:membership.external?'Consulta externa':membership.role,external:membership.external===true,modules:membership.allowed_modules||[],fullName:membership.full_name||'',expires:membership.expires_at||null,termsPending};
}
async function body(request,limit=maxBody){if(Number(request.headers.get('content-length'))>limit)throw new PublicError(413,'La solicitud es demasiado extensa.');const text=await request.text();if(text.length>limit)throw new PublicError(413,'La solicitud es demasiado extensa.');try{return JSON.parse(text);}catch{throw new PublicError(400,'La información enviada no es válida.');}}
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const text=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
async function owner(request,auth=authorizeToken){const who=await auth(sessionToken(request));if(!who.admin)throw new PublicError(403,'Esta acción corresponde a Star Water.');return who;}
async function dispatch(request,authorize=authorizeToken){
 // Keep one authorization result per request. A new request still checks the
 // session and current permissions, including after an account is suspended.
 const verified=new Map();
 const authorized=token=>{
  if(!token)return authorize(token);
  if(!verified.has(token))verified.set(token,Promise.resolve().then(()=>authorize(token)));
  return verified.get(token);
 };
 const url=new URL(request.url);const api=url.pathname.startsWith('/api/')?url.pathname.slice(5):url.searchParams.get('api');
 try{
  if(request.method!=='GET'&&request.method!=='POST')return json({error:'Método no permitido.'},405);
  if(request.method==='POST'&&request.headers.get('origin')!==url.origin)throw new PublicError(403,'Origen de la solicitud no autorizado.');
  if(api){
   if(api.startsWith('field-order-'))return await fieldOrdersAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-field-orders-private')});
   if(api.startsWith('cases-'))return await casesAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-subscriber-cases-private')});
   if(api.startsWith('asada-management-'))return await asadaManagementAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('diagnostic-'))return await diagnosticsAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-diagnostics-private')});
   if(api.startsWith('offices-'))return await officesAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-offices-private')});
   if(api.startsWith('minutes-'))return await minutesAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-minutes-private')});
   if(api.startsWith('administration-contract-'))return await administrationContracts(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('advisory-proposal-'))return await advisoryProposals(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('business-'))return await starwaterBusiness(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('study-'))return await technicalStudies(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,profileStorage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-profile-private')});
   if(api.startsWith('client-request-'))return await clientRequests(api,request,{sb,owner:()=>owner(request,authorized),body,uuid,json,PublicError,storage:(method,path,bytes,type)=>teamStorage(method,path,bytes,type,'star-water-negative-cases-private')});
   if(api.startsWith('usage-'))return await usageAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   const moduleAPI=/^(availability|plans|anc|abonados|profile|arrears|warehouse|flow|ops|team|assembly|panel|access|water-semester|project-execution)-/.test(api);
   if(moduleAPI){const who=await authorized(sessionToken(request));if(who.termsPending)throw new PublicError(428,'Lea y acepte las condiciones de la prueba antes de continuar.');if(!externalAllowed(who,api,true,request.method))throw new PublicError(403,'Esta área o acción no está autorizada para su acceso externo.');}
   if(api.startsWith('billing-')){
    const who=await authorized(sessionToken(request));
    if(who.termsPending)throw new PublicError(428,'Acepte las condiciones de la prueba.');
    return await billingAPI(api,request,{who,sb,body:r=>body(r,450000),uuid,json,PublicError});
   }
   if(api.startsWith('access-'))return await accessAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api==='trial-accept'&&request.method==='POST'){
    const who=await authorized(sessionToken(request)),input=await body(request);
    if(who.admin||who.asada?.access_kind!=='trial'||input.accept!==true||input.version!==TRIAL_TERMS_VERSION)throw new PublicError(400,'Lea y acepte las condiciones vigentes de la prueba.');
    await sb('/rest/v1/trial_terms_acceptances?on_conflict=user_id,version',{method:'POST',prefer:'resolution=ignore-duplicates',body:{user_id:who.user.id,asada_id:who.asada.id,version:TRIAL_TERMS_VERSION}});return json({ok:true});
   }
   if(api.startsWith('availability-'))return await availabilityAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,60000),uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-availability-private')});
   if(api.startsWith('cras-'))return await accountingAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('plans-'))return await plansAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,700000),uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-plans-private')});
   if(api.startsWith('anc-'))return await ancAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,45000),uuid,json,PublicError});
   if(api.startsWith('abonados-'))return await abonadosAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,5500000),uuid,json,PublicError});
   if(api.startsWith('profile-')||api==='letterhead-data')return await profileAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,300000),uuid,json,PublicError,uploadSecret:config().secret,profileStorage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-profile-private')});
   if(api.startsWith('arrears-'))return await arrearsAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage:(method,path,bytes,type)=>teamStorage(method,path,bytes,type,'asada-arrears-private')});
   if(api.startsWith('warehouse-'))return await warehouseAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('flow-'))return await aforosAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('project-execution-'))return await projectExecutionAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,24000),uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-profile-private')});
   if(api.startsWith('water-semester-'))return await waterSemesterAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,40000),uuid,json,PublicError,storage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-profile-private')});
   if(api.startsWith('ops-'))return await operationAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError});
   if(api.startsWith('team-'))return await teamAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,24000),uuid,json,PublicError,teamStorage});
   if(api.startsWith('assembly-'))return await assemblyAPI(api,request,{sb,authorized,sessionToken,body:r=>body(r,160000),uuid,json,PublicError});
   if(api.startsWith('panel-')){const who=await authorized(sessionToken(request));const r=await panelAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,profileStorage:(method,object,bytes,type)=>teamStorage(method,object,bytes,type,'asada-profile-private')});if(who.external&&!who.modules.includes('panel')&&api==='panel-planning'&&r.ok){const d=await r.json();d.records=d.records.filter(x=>x.kind==='water');return json(d);}return r;}
   if(api==='logout'&&request.method==='POST'){let token=sessionToken(request);try{if(!token&&cookieValue(request,refreshName)){const session=await sb('/auth/v1/token?grant_type=refresh_token',{method:'POST',publicKey:true,body:{refresh_token:cookieValue(request,refreshName)}});token=session?.access_token;}if(token){try{await sb('/auth/v1/logout?scope=local',{method:'POST',publicKey:true,token});}catch(error){if(error.status!==401||!cookieValue(request,refreshName))throw error;const session=await sb('/auth/v1/token?grant_type=refresh_token',{method:'POST',publicKey:true,body:{refresh_token:cookieValue(request,refreshName)}});await sb('/auth/v1/logout?scope=local',{method:'POST',publicKey:true,token:session.access_token});}}}catch{/* Browser credentials are cleared even if the account service is unavailable. */}return withCookies(json({ok:true}),clearCookies());}
   if(api==='trial-register'&&request.method==='POST'){
    const input=await body(request),email=text(input.email,254).toLowerCase(),name=text(input.name,160),contact=text(input.contact,120),phone=text(input.phone,30),legal=text(input.legal,30).replace(/[\s-]/g,''),role=input.role;
    if(!/^\S+@\S+\.\S+$/.test(email)||name.length<3||contact.length<3||!/^[0-9]{10}$/.test(legal)||phone.replace(/\D/g,'').length<8||!['Administración','Junta Directiva'].includes(role)||typeof input.password!=='string'||input.password.length<8||input.password.length>128||input.accept!==true||input.rights!==true||input.termsVersion!==TRIAL_TERMS_VERSION)throw new PublicError(400,'Complete los datos, la cédula jurídica de 10 dígitos y una contraseña de al menos 8 caracteres. Acepte las condiciones de la prueba.');
    await sb('/rest/v1/rpc/reserve_asada_trial',{method:'POST',body:{p_email:email,p_legal:legal,p_name:name,p_contact:contact,p_phone:phone,p_role:role}});
    await sb('/rest/v1/trial_requests?email=eq.'+encodeURIComponent(email),{method:'PATCH',body:{terms_version:TRIAL_TERMS_VERSION,terms_accepted_at:new Date().toISOString()}});
    const session=await sb('/auth/v1/signup?redirect_to='+encodeURIComponent(url.origin+'/acceso.html?prueba=confirmada'),{method:'POST',publicKey:true,body:{email,password:input.password}});
    if(session?.access_token){await authorized(session.access_token);return withCookies(json({ok:true,ready:true},201),sessionCookies(session,false));}
    return json({ok:true,ready:false,message:'Revise su correo para confirmar el acceso. Después ingrese con su correo y contraseña. Los 5 días comienzan con su primer ingreso.'},201);
   }
   if(api==='registration-request'&&request.method==='POST'){
    const input=await body(request,4096),email=text(input.email,254).toLowerCase(),name=text(input.name,160),contact=text(input.contact,120),phone=text(input.phone,30),legal=text(input.legal,30).replace(/\D/g,''),role=input.role;
    if(input.website)return json({ok:true},201); // Honeypot for automated form submissions.
    if(name.length<3)throw new PublicError(400,'Escriba el nombre completo de la ASADA.');
    if(!/^[0-9]{10}$/.test(legal))throw new PublicError(400,'La cédula jurídica debe tener 10 dígitos. Puede escribirla con o sin guiones.');
    if(contact.length<3)throw new PublicError(400,'Escriba el nombre de la persona encargada.');
    if(phone.replace(/\D/g,'').length<8)throw new PublicError(400,'Escriba un teléfono de contacto con al menos 8 dígitos.');
    if(!['Administración','Junta Directiva'].includes(role))throw new PublicError(400,'Seleccione su función en la ASADA.');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new PublicError(400,'Revise el correo electrónico para recibir el acceso.');
    if(input.accept!==true)throw new PublicError(400,'Confirme que está autorizado para enviar la solicitud.');
    const since=new Date(Date.now()-3600000).toISOString();
    const recent=await sb('/rest/v1/platform_registration_requests?select=id&created_at=gte.'+encodeURIComponent(since),{count:true,prefer:'count=exact'});
    if(recent>=50)throw new PublicError(429,'Hay muchas solicitudes. Intente más tarde.');
    const pending=await sb('/rest/v1/platform_registration_requests?select=id&status=in.(pending,processing)&or=(legal_id.eq.'+legal+',email.eq.'+encodeURIComponent(email)+')&limit=1');
    if(pending?.length)return json({ok:true},201);
    try{await sb('/rest/v1/platform_registration_requests',{method:'POST',body:{asada_name:name,legal_id:legal,contact_name:contact,phone,role,email}});}
    catch(error){if(error.status===409)return json({ok:true},201);throw error;}
    return json({ok:true},201);
   }
   if(api==='trial-confirm'&&request.method==='POST'){
    const input=await body(request);if(typeof input.token!=='string'||input.token.length>16384||! /^[A-Za-z0-9._~-]+$/.test(input.token))throw new PublicError(400,'El enlace no es válido. Ingrese con su correo y contraseña.');
    await authorized(input.token);
    return withCookies(json({ok:true}),[cookie(cookieName,input.token,3600),cookie(refreshName,'',0)]);
   }
   if(api==='admin-trial-extend'&&request.method==='POST'){
    await owner(request,authorized);const input=await body(request);
    if(!uuid(input.id)||typeof input.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.date))throw new PublicError(400,'Seleccione una fecha válida.');
    const end=Date.parse(input.date+'T23:59:59.999-06:00'),now=Date.now();
    if(!Number.isFinite(end)||new Date(end-21600000).toISOString().slice(0,10)!==input.date||end<=now)throw new PublicError(400,'Seleccione una fecha futura.');
    const route='/rest/v1/asadas?id=eq.'+encodeURIComponent(input.id)+'&access_kind=eq.trial';
    const [asada]=await sb(route+'&select=id,trial_ends_at');
    if(!asada)throw new PublicError(409,'Esta ASADA no tiene una prueba.');
    const previous=Date.parse(asada.trial_ends_at);
    if(Number.isFinite(previous)&&end<=previous)throw new PublicError(400,'La nueva fecha debe ser posterior al vencimiento actual.');
    const guard=asada.trial_ends_at==null?'&trial_ends_at=is.null':'&trial_ends_at=eq.'+encodeURIComponent(asada.trial_ends_at);
    const updated=await sb(route+guard,{method:'PATCH',body:{trial_ends_at:new Date(end).toISOString(),active:true},prefer:'return=representation'});
    if(!updated?.length)throw new PublicError(409,'El acceso cambió. Recargue el listado.');
    return json({ok:true,expires:new Date(end).toISOString()});
   }
   if(api==='admin-trial-convert'&&request.method==='POST'){
    await owner(request,authorized);const input=await body(request);if(!uuid(input.id)||input.confirm!==true)throw new PublicError(400,'Confirme la contratación antes de activar el acceso.');
    const found=await sb('/rest/v1/asadas?id=eq.'+input.id+'&access_kind=eq.trial&select=id');if(!found?.length)throw new PublicError(409,'Esta ASADA no tiene un acceso de prueba.');
    await sb('/rest/v1/asadas?id=eq.'+input.id+'&access_kind=eq.trial',{method:'PATCH',body:{access_kind:'standard',active:true}});return json({ok:true});
   }
      if(api==='recovery-request'&&request.method==='POST'){
    const input=await body(request,4096);
    const email=text(input.email,254).toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new PublicError(400,'Ingrese un correo válido.');
    const redirect='https://fortalecimientoasadas.netlify.app/recuperar.html';
    try{await sb('/auth/v1/recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',publicKey:true,body:{email}});}
    catch(error){if(error.status!==401&&error.status!==429)throw error;}
    return json({ok:true});
   }
   if(api==='recovery-save'&&request.method==='POST'){
    const input=await body(request,16384);
    const token=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_.-]{20,12000})$/)?.[1];
    if(!token)throw new PublicError(401,'Solicite un enlace nuevo para continuar.');
    if(typeof input.password!=='string'||input.password.length<8||input.password.length>128)throw new PublicError(400,'Use una contraseña de 8 a 128 caracteres.');
    try{await sb('/auth/v1/user',{method:'PUT',publicKey:true,token,body:{password:input.password}});}
    catch(error){if(error.status===401)throw new PublicError(400,'No se pudo guardar. Revise los requisitos de la contraseña o solicite un enlace nuevo si venció.');throw error;}
    return json({ok:true});
   }
if(api==='login'&&request.method==='POST'){
    const input=await body(request);const email=text(input.email,254).toLowerCase(),password=input.password;
    if(!email||typeof password!=='string'||password.length<1||password.length>256)throw new PublicError(400,'Ingrese su correo y contraseña.');
    const session=await sb('/auth/v1/token?grant_type=password',{method:'POST',publicKey:true,body:{email,password}});
    const who=await authorized(session?.access_token);
    return withCookies(json({ok:true,admin:who.admin}),sessionCookies(session,input.remember===true));
   }
   if(api==='me'&&request.method==='GET'){const who=await authorized(sessionToken(request));return json(clientIdentity(who));}
   if(api==='password'&&request.method==='POST'){
    const token=sessionToken(request);await authorized(token);const input=await body(request);if(typeof input.password!=='string'||input.password.length<8||input.password.length>128)throw new PublicError(400,'Use una contraseña de 8 a 128 caracteres.');
    await sb('/auth/v1/user',{method:'PUT',publicKey:true,token,body:{password:input.password}});return json({ok:true});
   }
   if(api==='admin-list'&&request.method==='GET'){await owner(request,authorized);const [asadas,members]=await Promise.all([sb('/rest/v1/asadas?select=id,name,active,access_kind,trial_started_at,trial_ends_at&order=name.asc'),sb('/rest/v1/memberships?select=user_id,asada_id,email,full_name,role,active&order=email.asc')]);return json({asadas,members});}
   if(api==='admin-registration-list'&&request.method==='GET'){
    await owner(request,authorized);
    const requests=await sb('/rest/v1/platform_registration_requests?select=id,asada_name,legal_id,contact_name,phone,role,email,status,created_at&status=eq.pending&order=created_at.asc&limit=100');
    return json({requests});
   }
   if(api==='admin-registration-decide'&&request.method==='POST'){
    const admin=await owner(request,authorized),input=await body(request);
    if(!uuid(input.id)||!['approve','reject'].includes(input.action))throw new PublicError(400,'Seleccione una solicitud válida.');
    const route='/rest/v1/platform_registration_requests?id=eq.'+input.id;
    if(input.action==='reject'){
     const changed=await sb(route+'&status=eq.pending',{method:'PATCH',body:{status:'rejected',decided_at:new Date().toISOString(),decided_by:admin.user.id},prefer:'return=representation'});
     if(!changed?.length)throw new PublicError(409,'La solicitud ya fue atendida. Actualice el listado.');
     return json({ok:true});
    }
    const [entry]=await sb(route+'&status=eq.pending&select=*');
    if(!entry)throw new PublicError(409,'La solicitud ya fue atendida. Actualice el listado.');
    const existing=await sb('/rest/v1/memberships?email=eq.'+encodeURIComponent(entry.email)+'&select=user_id,asada_id&limit=1');
    if(existing?.length)throw new PublicError(409,'Este correo ya tiene una cuenta. Revise la ASADA registrada antes de aprobar.');
    const [claimed]=await sb(route+'&status=eq.pending',{method:'PATCH',body:{status:'processing'},prefer:'return=representation'});
    if(!claimed)throw new PublicError(409,'La solicitud ya fue atendida. Actualice el listado.');
    let asadaId,userId;
    try{
     const [asada]=await sb('/rest/v1/asadas',{method:'POST',body:{name:entry.asada_name,active:false,access_kind:'standard'},prefer:'return=representation'});
     asadaId=asada?.id;if(!uuid(asadaId))throw new PublicError(502,'No fue posible crear el espacio de la ASADA.');
     const invited=await sb('/auth/v1/invite?redirect_to='+encodeURIComponent('https://fortalecimientoasadas.netlify.app/recuperar.html'),{method:'POST',body:{email:entry.email}});
     userId=invited?.id||invited?.user?.id;if(!uuid(userId))throw new PublicError(502,'No fue posible enviar la invitación.');
     await sb('/rest/v1/memberships',{method:'POST',body:{user_id:userId,asada_id:asadaId,email:entry.email,role:entry.role,full_name:entry.contact_name,authorized_by:admin.user.id}});
     await sb('/rest/v1/asadas?id=eq.'+asadaId,{method:'PATCH',body:{active:true}});
     const finished=await sb(route+'&status=eq.processing',{method:'PATCH',body:{status:'approved',asada_id:asadaId,decided_at:new Date().toISOString(),decided_by:admin.user.id},prefer:'return=representation'});
     if(!finished?.length)throw new PublicError(409,'La solicitud cambió. Actualice el listado.');
     return json({ok:true},201);
    }catch(error){
     if(userId){try{await sb('/rest/v1/memberships?user_id=eq.'+userId,{method:'DELETE'});await sb('/auth/v1/admin/users/'+userId,{method:'DELETE'});}catch{throw new PublicError(502,'La invitación quedó pendiente de revisión. Contacte soporte antes de volver a aprobar.');}}
     if(asadaId){try{await sb('/rest/v1/asadas?id=eq.'+asadaId,{method:'DELETE'});}catch{throw new PublicError(502,'El espacio quedó pendiente de revisión. Contacte soporte antes de volver a aprobar.');}}
     await sb(route+'&status=eq.processing',{method:'PATCH',body:{status:'pending'}});
     throw error;
    }
   }
   if(api==='admin-asada'&&request.method==='POST'){
    await owner(request,authorized);const input=await body(request);const name=text(input.name,160);if(!name)throw new PublicError(400,'Ingrese el nombre de la ASADA.');
    const created=await sb('/rest/v1/asadas',{method:'POST',body:{name},prefer:'return=representation'});return json({asada:created?.[0]},201);
   }
   if(api==='admin-toggle'&&request.method==='POST'){
    await owner(request,authorized);
    const input=await body(request);
    if(!uuid(input.id)||typeof input.active!=='boolean'||!['asada','member'].includes(input.kind))throw new PublicError(400,'Seleccione un acceso válido.');
    const id=encodeURIComponent(input.id);
    let route=input.kind==='asada'?'/rest/v1/asadas?id=eq.'+id:'/rest/v1/memberships?user_id=eq.'+id;
    const changes={active:input.active};
    let renewed=false;
    if(input.kind==='asada'&&input.active){
     const [asada]=await sb(route+'&select=access_kind,trial_ends_at');
     if(!asada)throw new PublicError(404,'No se encontró la ASADA.');
     route+='&access_kind=eq.'+encodeURIComponent(asada.access_kind);
     if(asada.access_kind==='trial'){
      route+=asada.trial_ends_at==null?'&trial_ends_at=is.null':'&trial_ends_at=eq.'+encodeURIComponent(asada.trial_ends_at);
      const now=Date.now(),end=Date.parse(asada.trial_ends_at);
      if(!Number.isFinite(end)||end<=now){
       changes.trial_started_at=new Date(now).toISOString();
       changes.trial_ends_at=new Date(now+5*86400000).toISOString();
       renewed=true;
      }
     }
    }
    const updated=await sb(route,{method:'PATCH',body:changes,prefer:'return=representation'});
    if(!updated?.length)throw new PublicError(409,'No se pudo guardar. Recargue el listado e inténtelo de nuevo.');
    return json({ok:true,renewed});
   }
   if(api==='admin-reset'&&request.method==='POST'){
    await owner(request,authorized);const input=await body(request);if(!uuid(input.user)||typeof input.password!=='string'||input.password.length<8||input.password.length>128)throw new PublicError(400,'Seleccione una cuenta y una contraseña de al menos 8 caracteres.');
    const member=await sb('/rest/v1/memberships?user_id=eq.'+encodeURIComponent(input.user)+'&select=user_id');if(!member?.length)throw new PublicError(400,'Esta cuenta no corresponde a una ASADA.');
    await sb('/auth/v1/admin/users/'+input.user,{method:'PUT',body:{password:input.password}});return json({ok:true});
   }
   if(api==='admin-user'&&request.method==='POST'){
    await owner(request,authorized);const input=await body(request);const email=text(input.email,254).toLowerCase();const roles=['Administración','Junta Directiva','Operación'];
    if(!uuid(input.asada)||!/^\S+@\S+\.\S+$/.test(email)||!roles.includes(input.role)||typeof input.password!=='string'||input.password.length<8||input.password.length>128)throw new PublicError(400,'Revise la ASADA, el correo, la función y la contraseña de al menos 8 caracteres.');
    const current=await sb('/rest/v1/memberships?asada_id=eq.'+input.asada+'&active=eq.true&select=expires_at');if(current.filter(m=>!m.expires_at||Date.parse(m.expires_at)>Date.now()).length>=3)throw new PublicError(409,'La ASADA ya tiene tres cuentas activas. Suspenda una antes de crear otra.');
    const exists=await sb('/rest/v1/asadas?id=eq.'+encodeURIComponent(input.asada)+'&select=id');if(!exists?.length)throw new PublicError(400,'La ASADA seleccionada no existe.');
    const user=await sb('/auth/v1/admin/users',{method:'POST',body:{email,password:input.password,email_confirm:true}});const id=user?.id||user?.user?.id;if(!uuid(id))throw new PublicError(502,'No fue posible crear la cuenta.');
    try{await sb('/rest/v1/memberships',{method:'POST',body:{user_id:id,asada_id:input.asada,email,role:input.role,full_name:text(input.name,120),authorized_by:(await owner(request,authorized)).user.id}});}catch(error){try{await sb('/auth/v1/admin/users/'+id,{method:'DELETE'});}catch{throw new PublicError(502,'La cuenta quedó pendiente de vincular. Revísela en el servicio de cuentas antes de reintentar.');}throw error;}
    return json({ok:true},201);
   }
   throw new PublicError(404,'Operación no disponible.');
  }
  const file=protectedFiles.has(url.pathname.slice(1))?url.pathname.slice(1):url.searchParams.get('file');if(!protectedFiles.has(file))throw new PublicError(404,'Página no disponible.');
  let who;
  try{who=await authorized(sessionToken(request));if(['mi-negocio.html','mi-negocio.js','mi-negocio.css','seguimiento-asadas.html','seguimiento-asadas.js','seguimiento-asadas.css','asada-management-catalog.js'].includes(file)&&!who.admin)throw new PublicError(403,'Este seguimiento corresponde a Star Water.');if(who.termsPending&&!['condiciones-prueba.html','condiciones-prueba.js'].includes(file)){if(file.endsWith('.html'))return new Response(null,{status:303,headers:{...headers,Location:'/condiciones-prueba.html'}});throw new PublicError(428,'Acepte las condiciones de la prueba.');}if(!who.admin&&file==='solicitudes-clientes.html')return new Response(await readFile(path.join(root,'solicitudes-acceso-restringido.html')),{status:403,headers:{...headers,'Content-Type':mime['.html']}});if(!who.admin&&file==='solicitudes-clientes.js')throw new PublicError(403,'Solicitudes de clientes es una bandeja privada de Star Water.');if(advisoryFiles.has(file)&&(who.admin!==true||who.external))throw new PublicError(403,'Las propuestas comerciales son exclusivas de Star Water.');if(['uso-plataforma.html','usage.js','presentacion-plataforma.html'].includes(file)&&!who.admin)throw new PublicError(403,'Uso de la plataforma está disponible únicamente para Star Water.');if(exampleFiles.has(file)&&!canExploreExample(who))throw new PublicError(403,'ASADA Ejemplo está disponible durante la prueba.');
   if(billingFiles.has(file)&&!canManageBilling(who)){
    if(file!=='facturacion.html')throw new PublicError(403,'La facturación de agua está en construcción.');
    const notice=await readFile(path.join(root,'facturacion-en-construccion.html'));
    return new Response(notice,{status:403,headers:{...headers,'Content-Type':mime['.html']}});
   }
   if(!externalAllowed(who,file))throw new PublicError(403,'Esta herramienta no está autorizada para su acceso externo.');if(['accesos.html','accesos.js'].includes(file)&&!who.admin&&who.role!=='Administración')throw new PublicError(403,'Usuarios y permisos corresponde a la administración de la ASADA.');if(['equipo.html','equipo.js','evaluation-model.js','labor-model.js','labor-ui.js','labor-pdf.js'].includes(file)&&!canManageTeam(who))throw new PublicError(403,'La herramienta Recurso Humano está disponible para la administración de la ASADA.');}catch(e){if(e.status===402&&file.endsWith('.html'))return new Response(null,{status:303,headers:{...headers,Location:'/acceso.html?prueba=vencida'}});if(e.status===401&&file.endsWith('.html'))return new Response(null,{status:303,headers:{...headers,Location:'/acceso.html?return='+encodeURIComponent('/'+file)+(file==='solicitudes-clientes.html'&&uuid(url.searchParams.get('caso'))?'&caso='+url.searchParams.get('caso'):'')}});throw e;}
  if(file==='asada-ejemplo.html')return new Response(null,{status:303,headers:{...headers,Location:'/herramientas.html'}});
  const responseHeaders={...headers,'Content-Type':mime[path.extname(file)]||'application/octet-stream'};
  const withIcons=html=>{const icons=html.includes('/site-icons.js')?'':'<link rel="stylesheet" href="/site-icons.css?v=1"><script defer src="/site-icons.js?v=1"></script>';const fonts=!html.includes('/document-fonts.js')&&/letterhead\.js|jspdf|diagnostic-fonts|study-proposal-ui|contract-ui|contabilidad\.js/.test(html)?'<script defer src="/document-fonts.js?v=1"></script>':'';return html.replace('</head>',icons+fonts+'</head>');};
  const billingLink=['abonados.html','morosidad.html','panel-gestion.html'].includes(file);
  if(exampleModules.has(file)||billingLink){
   const html=await readFile(path.join(root,file),'utf8');
   const eligible=canExploreExample(who),exploring=eligible&&url.searchParams.get('ejemplo')==='1';
   const actions=exploring
    ? '<div class="actions"><a id="example-return" class="button outline" href="/'+file+'">Volver a los datos de mi ASADA</a></div><p class="water-notice"><strong>ASADA Ejemplo</strong> · Datos ficticios para explorar esta herramienta.</p>'
    : eligible?'<div class="actions"><a class="button primary" href="/'+file+'?ejemplo=1">Explorar un ejemplo</a></div>':'';
   const billingMarker=billingLink&&canManageBilling(who)&&!exploring?'<span id="billing-access" hidden></span>':'';
   return new Response(withIcons(html.replace('<!--asada-example-->',actions).replace('<!--billing-access-->',billingMarker)),{headers:responseHeaders});
  }
  if(file==='mi-negocio.html'){
   const [html,css,script]=await Promise.all(['mi-negocio.html','mi-negocio.css','mi-negocio.js'].map(name=>readFile(path.join(root,name),'utf8')));
   // One authenticated document avoids two more account checks for its CSS and JS.
   const bundled=html.replace(/<link rel="stylesheet" href="\/mi-negocio\.css\?v=\d+">/,`<style>${css}</style>`).replace(/<script defer src="\/mi-negocio\.js\?v=\d+"><\/script>/,'').replace('</body>',`<script>${script}</script></body>`);
   return new Response(withIcons(bundled),{headers:responseHeaders});
  }
  if(file==='herramientas.html'){
   const [html,script]=await Promise.all(['herramientas.html','tools-page.js'].map(name=>readFile(path.join(root,name),'utf8')));
   // The document already passed authorization: render its identity and module
   // together, so opening the workspace needs no extra guarded asset or /api/me.
   const identity=JSON.stringify(clientIdentity(who)).replace(/</g,'\\u003c').replace(/&/g,'\\u0026');
   const bundled=html.replace(/<script type="module" src="tools-page\.js\?v=[^"]+"><\/script>/,'')
    .replace('</body>',`<script type="application/json" id="sw-identity">${identity}</script><script type="module">${script.replace(/<\/script/gi,'<\\/script')}</script></body>`);
   return new Response(withIcons(bundled),{headers:responseHeaders});
  }
  if(file.endsWith('.html'))return new Response(withIcons(await readFile(path.join(root,file),'utf8')),{headers:responseHeaders});
  if(file===poaProposal)responseHeaders['Content-Disposition']='attachment; filename="Propuesta_POA_y_Presupuesto_2027_Star_Water.pdf"';
  const bytes=await readFile(path.join(root,file));return new Response(bytes,{headers:responseHeaders});
 }catch(error){return json({error:error instanceof PublicError?error.message:'No fue posible completar la operación. Intente de nuevo.'},error instanceof PublicError?error.status:500);}
}
export default async function handler(request){
 const url=new URL(request.url),api=url.pathname.startsWith('/api/')?url.pathname.slice(5):url.searchParams.get('api');
 // Reject cross-origin writes before inspecting or renewing any credentials.
 if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return json({error:'Origen de la solicitud no autorizado.'},403);
 const refresh=cookieValue(request,refreshName);if(!refresh||['recovery-request','recovery-save','client-request-submit','client-request-public-view','study-quote-check','study-quote-submit'].includes(api)||api==='login'||api==='logout'||api==='trial-register'||api==='registration-request'||api==='trial-confirm'||!['GET','POST'].includes(request.method))return dispatch(request);
 let renewed=[];
 try{let token=sessionToken(request),who;
  try{who=await authorizeToken(token);}catch(error){if(error.status!==401)throw error;const session=await sb('/auth/v1/token?grant_type=refresh_token',{method:'POST',publicKey:true,body:{refresh_token:refresh}});renewed=sessionCookies(session,true);token=session.access_token;who=await authorizeToken(token);requestTokens.set(request,token);}
  return withCookies(await dispatch(request,t=>t===token?Promise.resolve(who):authorizeToken(t)),renewed);
 }catch(error){const code=error instanceof PublicError?error.status:500,values=[401,403].includes(code)?clearCookies():[];const file=protectedFiles.has(url.pathname.slice(1))?url.pathname.slice(1):url.searchParams.get('file');if(code===402&&protectedFiles.has(file)&&file.endsWith('.html'))return new Response(null,{status:303,headers:{...headers,Location:'/acceso.html?prueba=vencida'}});if(code===401&&protectedFiles.has(file)&&file.endsWith('.html'))return withCookies(new Response(null,{status:303,headers:{...headers,Location:'/acceso.html?return='+encodeURIComponent('/'+file)+(file==='solicitudes-clientes.html'&&uuid(url.searchParams.get('caso'))?'&caso='+url.searchParams.get('caso'):'')}}),values);return withCookies(json({error:error instanceof PublicError?error.message:'No fue posible completar la operación. Intente de nuevo.'},code),values);
 }finally{requestTokens.delete(request);}
}
export {protectedFiles};
