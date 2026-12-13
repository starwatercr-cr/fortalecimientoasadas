import {randomBytes,randomUUID,createHash} from 'node:crypto';
const table='/rest/v1/panel_records',hash=s=>createHash('sha256').update(s).digest('hex'),tokenOK=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s),mime={'image/jpeg':'jpg','image/png':'png'},maxPhoto=2*1048576;
const clearLink=p=>({...p,fieldTokenHash:'',fieldExpiresAt:''});
export function preserveFieldReport(p,old){if(!old)return p;const fields=['fieldReceivedAt','fieldStartedAt','fieldCompletedAt','fieldMaterials','fieldPhoto','fieldReportedBy','fieldReviewedAt','fieldReviewedBy'];const out={...p};for(const k of fields)if(old[k]!==undefined)out[k]=old[k];if(old.state==='Terminada'&&p.state!=='Terminada'){for(const k of fields)delete out[k];}if(p.state!==old.state||p.resolution!==old.resolution||p.documentId!==old.documentId){delete out.fieldReviewedAt;delete out.fieldReviewedBy;}return clearLink(out);}
export function validateFieldReport(input,fail){
 const text=typeof input.resolution==='string'?input.resolution.trim():'';
 if(!text||text.length>1500)fail('Describa el trabajo realizado (hasta 1500 caracteres).');
 const raw=input.materials??[];if(!Array.isArray(raw)||raw.length>20)fail('Registre hasta 20 materiales.');
 const materials=raw.map(m=>{if(typeof m?.name!=='string'||!m.name.trim()||m.name.length>100||typeof m.unit!=='string'||!m.unit.trim()||m.unit.length>30||typeof m.quantity!=='number'||!Number.isFinite(m.quantity)||m.quantity<=0||m.quantity>1e8)fail('Revise la descripción, cantidad y unidad de cada material.');return {name:m.name.trim(),unit:m.unit.trim(),quantity:Math.round(m.quantity*1000)/1000};});
 if(materials.some(m=>m.quantity<=0))fail('La cantidad mínima es 0,001.');
 const reportedBy=typeof input.reportedBy==='string'?input.reportedBy.trim():'';
 if(!reportedBy||reportedBy.length>160)fail('Indique su nombre.');
 let photo=null;
 if(input.photo){const a=input.photo;if(!Object.hasOwn(mime,a.type)||typeof a.data!=='string'||a.data.length>Math.ceil(maxPhoto/3)*4||a.data.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(a.data))fail('Adjunte una imagen JPG o PNG de hasta 2 MB.');const bytes=Buffer.from(a.data,'base64');if(!bytes.length||bytes.length>maxPhoto||a.type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff'||a.type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')fail('La fotografía no es válida.');photo={bytes,type:a.type};}
 return {resolution:text,materials,reportedBy,photo};
}
export async function fieldOrdersAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},u=new URL(request.url),method=request.method,now=new Date().toISOString();
 const update=async(r,p,actor)=>{if(Buffer.byteLength(JSON.stringify(p))>9500)fail('El informe supera el tamaño permitido.',413);const rows=await sb(table+'?asada_id=eq.'+r.asada_id+'&id=eq.'+r.id+'&kind=eq.service_order&deleted=eq.false&version=eq.'+r.version+'&select=id,version,payload',{method:'PATCH',body:{payload:p,version:r.version+1,updated_by:actor,updated_at:now},prefer:'return=representation'});if(!rows?.length)fail('La orden cambió. Actualice el enlace antes de continuar.',409);return rows[0];};
 const publicView=(r,a)=>{const p=r.payload;return {asada:a.name,version:r.version,title:p.title,sector:p.sector,responsible:p.responsible,due:p.due,priority:p.priority,description:p.description||'',state:p.state,received:!!p.fieldReceivedAt,started:!!p.fieldStartedAt};};
 if(['field-order-check','field-order-progress','field-order-finish'].includes(api)&&method==='POST'){
  const input=await body(request,2900000);
  if(!tokenOK(input?.token))fail('El enlace no está disponible.',404);
  const key=hash(input.token);
  const r=(await sb(table+'?kind=eq.service_order&deleted=eq.false&'+encodeURIComponent('payload->>fieldTokenHash')+'=eq.'+key+'&select=id,asada_id,version,payload,updated_by&limit=1'))?.[0];
  if(!r||r.payload.fieldTokenHash!==key||!Number.isFinite(Date.parse(r.payload.fieldExpiresAt))||Date.parse(r.payload.fieldExpiresAt)<=Date.now()||r.payload.state==='Terminada')fail('El enlace venció, fue revocado o la orden ya se cerró.',410);
  const a=(await sb('/rest/v1/asadas?id=eq.'+r.asada_id+'&active=eq.true&select=id,name'))?.[0];if(!a)fail('La orden no está disponible.',410);
  if(api==='field-order-check')return json(publicView(r,a));
  if(input.version!==r.version)fail('La orden cambió. Actualice el enlace antes de continuar.',409);
  const p={...r.payload};
  // Actor remains the account that authorized the restricted link, not a falsely attributed worker identity.
  const actor=p.fieldIssuedBy||r.updated_by;
  if(api==='field-order-progress'){
   if(!['received','started'].includes(input.step))fail('Seleccione una acción válida.');
   p.fieldReceivedAt||=now;if(input.step==='started'){p.fieldStartedAt||=now;p.state='En proceso';}
   const next=await update(r,p,actor);return json(publicView(next,a));
  }
  const report=validateFieldReport(input,fail);p.fieldReceivedAt||=now;p.fieldStartedAt||=now;p.fieldCompletedAt=now;p.completedAt=now;p.state='Terminada';p.resolution=report.resolution;p.fieldMaterials=report.materials;p.fieldReportedBy=report.reportedBy;delete p.fieldReviewedAt;delete p.fieldReviewedBy;
  let path='';
  if(report.photo){path=r.asada_id+'/'+r.id+'/'+randomUUID()+'.'+mime[report.photo.type];p.fieldPhoto={path,type:report.photo.type};await storage('POST',path,report.photo.bytes,report.photo.type);}
  try{await update(r,clearLink(p),actor);}catch(e){if(path)try{await storage('DELETE',path);}catch{}throw e;}
  return json({ok:true});
 }
 const who=await authorized(sessionToken(request));if(who.termsPending)fail('Acepte las condiciones de la prueba.',428);if(who.external)fail('La gestión de órdenes es interna.',403);
 const input=method==='POST'?await body(request):null,requested=input?.asada||u.searchParams.get('asada');
 let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))?.[0];if(!asada)fail('ASADA no disponible.',403);}else if(!asada?.id||requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const id=input?.id||u.searchParams.get('id');if(!uuid(id))fail('Orden inválida.');
 const r=(await sb(table+'?asada_id=eq.'+asada.id+'&id=eq.'+id+'&kind=eq.service_order&deleted=eq.false&select=id,asada_id,version,payload,updated_by'))?.[0];if(!r)fail('Orden no disponible.',404);
 if(api==='field-order-photo'&&method==='GET'){
  const img=r.payload.fieldPhoto;if(!img||!Object.hasOwn(mime,img.type)||!img.path.startsWith(asada.id+'/'+r.id+'/'))fail('Fotografía no disponible.',404);
  const signed=await storage('SIGN_DOWNLOAD',img.path),link=new URL(signed.url);link.searchParams.set('download','Evidencia-'+r.id.slice(0,8)+'.'+mime[img.type]);
  return new Response(null,{status:302,headers:{Location:link.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});
 }
 if(!who.admin&&!['Administración','Junta Directiva'].includes(who.role))fail('La administración o Junta Directiva comparten y revisan órdenes.',403);
 if(method!=='POST'||input.version!==r.version)fail('Actualice la orden antes de continuar.',409);
 const p=r.payload;
 if(api==='field-order-share'){
  if(p.state==='Terminada')fail('La orden ya está terminada.',409);
  if(p.needsScheduling===true||p.responsible==='Pendiente de asignar')fail('Asigne un fontanero y programe la visita antes de compartir la orden.',409);
  const token=randomBytes(32).toString('base64url'),expiresAt=new Date(Date.now()+7*86400000).toISOString();
  await update(r,{...p,fieldTokenHash:hash(token),fieldExpiresAt:expiresAt,fieldIssuedBy:who.user.id},who.user.id);
  return json({url:'https://solucionesstarwater.com/orden-de-trabajo.html#'+token,expiresAt},201);
 }
 if(api==='field-order-revoke'){await update(r,clearLink(p),who.user.id);return json({ok:true});}
 if(api==='field-order-review'){
  if(p.state!=='Terminada')fail('Termine la orden antes de revisarla.',409);
  await update(r,{...clearLink(p),fieldReviewedAt:now,fieldReviewedBy:who.user.id},who.user.id);return json({ok:true});
 }
 fail('Operación no disponible.',404);
}
