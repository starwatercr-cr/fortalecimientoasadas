import {randomUUID} from 'node:crypto';
export const visitTypes=['Proveedor','AyA','Ministerio de Salud','Usuario o abonado','Desarrollador','ARESEP','MINAE · Dirección de Agua','Otro'];
const route='/rest/v1/meeting_minutes',mime={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'},maxFile=4*1024*1024;
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(new Date(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export function validateMinute(p,fail){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Revise los datos de la minuta.');
 const str=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Revise los campos de la minuta.');return v.trim();};
 const date=p.date,time=p.time||'';
 if(!validDate(date)||time&&(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))fail('Revise la fecha y la hora.');
 if(!visitTypes.includes(p.type))fail('Seleccione el tipo de visita.');
 if(!Array.isArray(p.participants)||p.participants.length>30||!Array.isArray(p.agreements)||p.agreements.length>30)fail('Registre hasta 30 participantes y 30 acuerdos.');
 const participants=p.participants.map(x=>({name:str(x?.name,160,true),role:str(x?.role??'',160)}));
 const agreements=p.agreements.map(x=>{if(!['Pendiente','En proceso','Cumplido'].includes(x?.status))fail('Revise el estado del acuerdo.');if(x.due&&!validDate(x.due))fail('Revise la fecha límite del acuerdo.');return {action:str(x.action,1000,true),responsible:str(x.responsible??'',160),due:x.due||'',status:x.status};});
 return {date,time,type:p.type,visitor:str(p.visitor,200,true),subject:str(p.subject,200,true),place:str(p.place??'',200),participants,notes:str(p.notes??'',8000),agreements};
}
export async function minutesAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},who=await authorized(sessionToken(request)),u=new URL(request.url),method=request.method;
 if(who.termsPending)fail('Acepte las condiciones de la prueba.',428);
 if(who.external)fail('Las minutas son de uso interno de la ASADA.',403);
 const canEdit=who.admin||['Administración','Junta Directiva'].includes(who.role);
 if(api==='minutes-asadas'&&method==='GET')return json({canEdit,asadas:who.admin?await sb('/rest/v1/asadas?active=eq.true&select=id,name&order=name.asc'):[who.asada]});
 const input=method==='POST'&&api!=='minutes-upload'?await body(request,65000):null,requested=input?.asada||u.searchParams.get('asada');
 let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))?.[0];if(!asada)fail('ASADA no disponible.',403);}
 else if(!asada?.id||requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const scope='asada_id=eq.'+asada.id;
 const get=async id=>{if(!uuid(id))fail('Minuta inválida.');const row=(await sb(route+'?'+scope+'&id=eq.'+id+'&select=*'))?.[0];if(!row)fail('Minuta no disponible.',404);return row;};
 if(api==='minutes-list'&&method==='GET'){
  const raw=u.searchParams.get('year')||'',y=Number(raw),offset=Number(u.searchParams.get('offset')||0);if(raw&&(!Number.isInteger(y)||y<1900||y>2200)||!Number.isInteger(offset)||offset<0||offset>100000)fail('Revise el período.');
  const period=raw?'&visit_date=gte.'+y+'-01-01&visit_date=lte.'+y+'-12-31':'';
  const rows=await sb(route+'?'+scope+period+'&select=*&order=visit_date.desc,created_at.desc,id.asc&limit=101&offset='+offset);
  return json({asada,rows:rows.slice(0,100),next:rows.length>100?offset+100:null,canEdit});
 }
 if(api==='minutes-file'&&method==='GET'){
  const r=await get(u.searchParams.get('id'));const key=u.searchParams.get('file');
  const a=r.attachments?.find(x=>x.id===key);
  if(!a||!a.path.startsWith(asada.id+'/'+r.id+'/')||!Object.hasOwn(mime,a.type))fail('Documento no disponible.',404);
  const signed=await storage('SIGN_DOWNLOAD',a.path),url=new URL(signed.url);url.searchParams.set('download',a.name);
  return new Response(null,{status:302,headers:{Location:url.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});
 }
 if(!canEdit)fail('La administración o Junta Directiva registran y actualizan las minutas.',403);
 const now=new Date().toISOString();
 if(api==='minutes-save'&&method==='POST'){
  const payload=validateMinute(input?.payload,fail),data={payload,visit_date:payload.date,updated_by:who.user.id,updated_at:now};
  if(input.id){
   const old=await get(input.id);if(input.version!==old.version)fail('Otra persona actualizó la minuta. Recargue antes de guardar.',409);
   const rows=await sb(route+'?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&select=*',{method:'PATCH',body:{...data,version:old.version+1,revision:old.revision+1},prefer:'return=representation'});
   if(!rows?.length)fail('La minuta cambió. Actualice e intente nuevamente.',409);
   return json({record:rows[0]});
  }
  const rows=await sb(route+'?select=*',{method:'POST',body:{...data,asada_id:asada.id,created_by:who.user.id},prefer:'return=representation'});
  return json({record:rows[0]},201);
 }
 if(api==='minutes-upload'&&method==='POST'){
  const r=await get(u.searchParams.get('id'));if(Number(u.searchParams.get('version'))!==r.version)fail('La minuta cambió. Actualice antes de adjuntar.',409);
  if(r.attachments.length>=5)fail('Esta minuta tiene cinco documentos adjuntos.');
  const type=request.headers.get('content-type');if(!Object.hasOwn(mime,type)||Number(request.headers.get('content-length'))>maxFile)fail('Adjunte PDF, JPG o PNG de hasta 4 MB.');
  const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');
  const chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>maxFile){await reader.cancel();fail('El archivo supera 4 MB.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);
  if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('El formato del documento no es válido.');
  const id=randomUUID(),path=asada.id+'/'+r.id+'/'+id+'.'+mime[type],attachment={id,path,type,size,revision:r.revision,name:'Minuta-firmada-'+r.visit_date+'-v'+r.revision+'.'+mime[type],uploaded_at:now};
  await storage('POST',path,bytes,type);
  try{
   const rows=await sb(route+'?'+scope+'&id=eq.'+r.id+'&version=eq.'+r.version+'&select=*',{method:'PATCH',body:{attachments:[...r.attachments,attachment],version:r.version+1,updated_by:who.user.id,updated_at:now},prefer:'return=representation'});
   if(!rows?.length)fail('La minuta cambió. Recargue e intente nuevamente.',409);
   return json({record:rows[0]});
  }catch(e){try{await storage('DELETE',path);}catch{}throw e;}
 }
 fail('Operación no disponible.',404);
}
