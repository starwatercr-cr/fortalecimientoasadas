import {randomUUID} from 'node:crypto';
const route='/rest/v1/asada_office_letters',series='/rest/v1/asada_office_series';
export const officeRoles=['Administrador(a)','Presidente de Junta Directiva','Junta Directiva de la ASADA','Secretario(a) de Junta Directiva','Otro cargo'];
export const officeStates=['Borrador','Emitido','En seguimiento','Atendido','Cerrado','Anulado'];
const MIME={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'},MAX=4*1024*1024;
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s&&Number(s.slice(0,4))>=2000&&Number(s.slice(0,4))<=2200;
const prefixOK=s=>typeof s==='string'&&s.length<=24&&/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(s);
export function validateOffice(input,fail){
 if(!input||typeof input!=='object'||Array.isArray(input))fail('Revise el oficio.');
 const str=(key,max,required=false)=>{const v=input[key]??'';if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Revise '+key+'.');return v.trim();};
 const date=str('date',10,true),prefix=str('prefix',24,true).toUpperCase(),start=Number(input.start??1);
 if(!validDate(date))fail('Seleccione una fecha válida.');
 if(!prefixOK(prefix))fail('Use un prefijo de letras, números y guiones, sin espacios.');
 if(!Number.isInteger(start)||start<1||start>999999)fail('El número inicial debe estar entre 1 y 999999.');
 const role=str('role',60,true),state=str('state',40,true),followDate=str('followDate',10);
 if(!officeRoles.includes(role)||!officeStates.includes(state))fail('Revise el cargo y estado.');
 if(followDate&&(!validDate(followDate)||followDate<date))fail('El plazo de seguimiento no puede ser anterior al oficio.');
 const customRole=str('customRole',100,role==='Otro cargo');
 const payload={recipient:str('recipient',180,true),recipientRole:str('recipientRole',150),institution:str('institution',180),subject:str('subject',220,true),salutation:str('salutation',150),context:str('context',6000),body:str('body',12000,true),closing:str('closing',2000),signer:str('signer',160,true),role,customRole,copy:str('copy',300),state,followDate,followResponsible:str('followResponsible',160),followNote:str('followNote',3000)};
 return {date,prefix,year:Number(date.slice(0,4)),start,payload};
}
export async function officesAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},who=await authorized(sessionToken(request)),u=new URL(request.url),method=request.method;
 if(who.termsPending)fail('Acepte las condiciones de la prueba.',428);
 if(who.external||!who.admin&&!['Administración','Junta Directiva'].includes(who.role))fail('Oficios y correspondencia está reservado a Administración y Junta Directiva.',403);
 if(api==='offices-asadas'&&method==='GET')return json({asadas:who.admin?await sb('/rest/v1/asadas?active=eq.true&select=id,name&order=name.asc'):[who.asada]});
 const input=method==='POST'&&api!=='offices-upload'?await body(request,75000):null,requested=input?.asada||u.searchParams.get('asada');let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+encodeURIComponent(requested)+'&active=eq.true&select=id,name'))?.[0];if(!asada)fail('La ASADA no está activa.',403);}
 else if(!asada?.id||requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const scope='asada_id=eq.'+encodeURIComponent(asada.id),get=async id=>{if(!uuid(id))fail('Oficio inválido.');const r=(await sb(route+'?'+scope+'&id=eq.'+id+'&select=*'))?.[0];if(!r)fail('Oficio no disponible.',404);return r;};
 const clean=r=>({...r,attachments:(r.attachments||[]).map(({path,...f})=>f)});
 if(api==='offices-list'&&method==='GET'){
  const rows=[];for(let offset=0;offset<20000;offset+=1000){const page=await sb(route+'?'+scope+'&select=id,office_number,prefix,year,sequence,letter_date,payload,attachments,version,created_at,updated_at&order=letter_date.desc,sequence.desc,id.asc&limit=1000&offset='+offset);rows.push(...page);if(page.length<1000){const all=await sb(series+'?'+scope+'&select=prefix,year,last_number&order=year.desc,prefix.asc&limit=1000');return json({asada,records:rows.map(clean),series:all});}}fail('El historial requiere una consulta por bloques.',413);
 }
 if(api==='offices-next'&&method==='GET'){
  const prefix=(u.searchParams.get('prefix')||'').trim().toUpperCase(),year=Number(u.searchParams.get('year'));if(!prefixOK(prefix)||!Number.isInteger(year)||year<2000||year>2200)fail('Revise serie y año.');
  const r=(await sb(series+'?'+scope+'&prefix=eq.'+encodeURIComponent(prefix)+'&year=eq.'+year+'&select=last_number'))?.[0];return json({exists:!!r,next:r?r.last_number+1:1});
 }
 if(api==='offices-file'&&method==='GET'){
  const r=await get(u.searchParams.get('office')),file=r.attachments.find(x=>x.id===u.searchParams.get('id'));
  if(!file||!Object.hasOwn(MIME,file.type)||!file.path.startsWith(asada.id+'/'+r.id+'/'))fail('Anexo no disponible.',404);
  return new Response(await storage('GET',file.path),{headers:{'Content-Type':file.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.name+'.'+MIME[file.type]),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}});
 }
 if(api==='offices-save'&&method==='POST'){
  const p=validateOffice(input.payload,fail),id=input.id;
  if(input.version!==undefined&&input.version!==null){
   const old=await get(id);if(!Number.isInteger(input.version)||old.version!==input.version)fail('El oficio cambió. Actualice antes de guardar.',409);
   if(old.prefix!==p.prefix||old.year!==p.year)fail('El prefijo y año del consecutivo ya asignado no se pueden cambiar. Cree otro oficio si corresponde.',409);
   const rows=await sb(route+'?'+scope+'&id=eq.'+id+'&version=eq.'+old.version,{method:'PATCH',body:{payload:p.payload,letter_date:p.date,version:old.version+1,updated_by:who.user.id,updated_at:new Date().toISOString()},prefer:'return=representation'});if(!rows?.length)fail('El oficio cambió. Actualice antes de guardar.',409);return json({record:clean(rows[0])});
  }
  if(!uuid(id))fail('Solicitud de guardado inválida.');
  const saved=await sb('/rest/v1/rpc/create_asada_office',{method:'POST',body:{p_id:id,p_asada:asada.id,p_prefix:p.prefix,p_year:p.year,p_start:p.start,p_date:p.date,p_payload:p.payload,p_actor:who.user.id}});
  const row=Array.isArray(saved)?saved[0]:saved;if(!row?.id||row.asada_id!==asada.id)fail('No se pudo confirmar el oficio.',502);return json({record:clean(row)},201);
 }
 if(api==='offices-upload'&&method==='POST'){
  const r=await get(u.searchParams.get('office'));if(Number(u.searchParams.get('version'))!==r.version)fail('El oficio cambió. Actualice antes de adjuntar.',409);if(r.attachments.length>=8)fail('Puede adjuntar hasta ocho anexos.');
  const name=(u.searchParams.get('name')||'').trim();if(!name||name.length>150||/[\r\n\u0000]/.test(name))fail('Indique el nombre del anexo.');
  const type=request.headers.get('content-type');if(!Object.hasOwn(MIME,type)||Number(request.headers.get('content-length'))>MAX)fail('Adjunte PDF, JPG o PNG de hasta 4 MB.');
  const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');let size=0;const chunks=[];
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();fail('El archivo supera 4 MB.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('El formato del archivo no es válido.');
  const id=randomUUID(),path=asada.id+'/'+r.id+'/'+id+'.'+MIME[type],attachment={id,name,type,size,path,uploaded_at:new Date().toISOString()};
  await storage('POST',path,bytes,type);try{const rows=await sb(route+'?'+scope+'&id=eq.'+r.id+'&version=eq.'+r.version,{method:'PATCH',body:{attachments:[...r.attachments,attachment],version:r.version+1,updated_by:who.user.id,updated_at:new Date().toISOString()},prefer:'return=representation'});if(!rows?.length)fail('El oficio cambió. Actualice antes de adjuntar.',409);return json({record:clean(rows[0])});}catch(e){try{await storage('DELETE',path);}catch{}throw e;}
 }
 fail('Operación no disponible.',404);
}
