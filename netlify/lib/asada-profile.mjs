export function validateLetterhead(value,fail){
 if(value===undefined)return {enabled:true,logo:''};
 if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.enabled!=='boolean'||typeof value.logo!=='string')fail('Revise el membrete.');
 const logo=value.logo;
 if(logo){
  if(logo.length>220000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(logo))fail('Use el selector para preparar un logo PNG válido.');
  const b=Buffer.from(logo.split(',')[1],'base64');
  if(b.length>160000||b.length<33||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.subarray(12,16).toString()!=='IHDR'||b.readUInt32BE(16)<1||b.readUInt32BE(20)<1||b.readUInt32BE(16)>1024||b.readUInt32BE(20)>1024)fail('El logo debe ser una imagen PNG de tamaño reducido.');
 }
 return {enabled:value.enabled,logo};
}
import {validateContract,contractNumberValid,findContractPlan} from '../../private/contract-model.js';
import {randomUUID,createHmac,timingSafeEqual} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const LARGE_MAX=40*1024*1024;
const largeCategories=['Personería jurídica','Convenio de delegación','Cédula del representante legal','Estudio técnico','Estado financiero'];
export function validateProfile(p,fail){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Revise la ficha de la ASADA.');
 const out={},str=(k,max=160)=>{const v=p[k]??'';if(typeof v!=='string'||v.length>max)fail('Revise el campo '+k+'.');return v.trim();};
 for(const k of ['name','president','province','canton','district','phone','email','boardPeriod','agreement'])out[k]=str(k,k==='email'?254:160);
 if(!out.name)fail('Ingrese el nombre de la ASADA.');
 out.tax=str('tax',50);out.communities=str('communities',1000);out.address=str('address',500);
 if(out.email&&!/^\S+@\S+\.\S+$/.test(out.email))fail('Revise el correo oficial.');
 for(const k of ['users','population','pipeKm']){const n=p[k];if(n===null||n===''||n===undefined)out[k]=null;else {if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1e8||k!=='pipeKm'&&!Number.isInteger(n))fail('Revise servicios, población o kilómetros de tubería.');out[k]=k==='pipeKm'?Math.round(n*1000)/1000:n;}}
 for(const k of ['mission','vision','values','priorities','who','service','commitment','future','principles'])out[k]=str(k,2000);
 out.identityStatus=str('identityStatus',30)||'Borrador';if(!['Borrador','Aprobado'].includes(out.identityStatus))fail('Seleccione borrador o aprobado.');
 out.approvedDate=str('approvedDate',10);if(out.approvedDate&&!validDate(out.approvedDate))fail('Revise la fecha de aprobación.');
 if(out.identityStatus==='Aprobado'&&(!out.mission||!out.vision||!out.values||!out.agreement||!out.approvedDate))fail('Para registrar la aprobación complete misión, visión, valores, fecha y acuerdo de Junta Directiva.');
 out.letterhead=validateLetterhead(p.letterhead,fail);
 if(p.contract!==undefined)out.contract=validateContract(p.contract,fail);
 return out;
}
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
export async function profileAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,profileStorage,uploadSecret}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},who=await authorized(sessionToken(request)),u=new URL(request.url);
 const input=request.method==='POST'&&api!=='profile-upload'?await body(request):null;
 const requested=input?.asada||u.searchParams.get('asada');let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))[0];if(!asada)fail('ASADA no disponible.',403);}else if(requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const scope='asada_id=eq.'+asada.id,canEdit=who.admin||['Administración','Junta Directiva'].includes(who.role);
 const visibleProfile=row=>{if(!row||who.admin)return row;const {contract,...payload}=row.payload||{};return {...row,payload};};
 const get=async()=> (await sb('/rest/v1/asada_profiles?'+scope+'&select=*'))[0]||null;
 if(api==='letterhead-data'&&request.method==='GET'){const p=(await get())?.payload||{};return json({asada,letterhead:{name:p.name||asada.name,tax:p.tax||'',phone:p.phone||'',email:p.email||'',address:p.address||'',enabled:p.letterhead?.enabled!==false,logo:p.letterhead?.logo||''}});}
 // The timestamp and id together give a stable cursor even when files have the same timestamp.
 const documentPage=async cursor=>{
  const size=100;
  const q=new URLSearchParams(scope);
  q.set('select','id,name,category,filename,type,size,start_date,end_date,created_at');
  q.set('order','created_at.desc,id.desc');
  q.set('limit',String(size+1));
  if(cursor){
   const [stamp,id,extra]=cursor.split('|');
   if(extra!==undefined||!uuid(id)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)||!Number.isFinite(Date.parse(stamp)))fail('Página de documentos no válida.');
   q.set('or','(created_at.lt.'+stamp+',and(created_at.eq.'+stamp+',id.lt.'+id+'))');
  }
  const results=await sb('/rest/v1/asada_documents?'+q);
  const documents=results.slice(0,size),last=documents.at(-1);
  return {documents,documentsNext:results.length>size?last.created_at+'|'+last.id:null};
 };
 if(api==='profile-data'&&request.method==='GET'){
  const [profile,files]=await Promise.all([get(),canEdit?documentPage(null):{documents:[],documentsNext:null}]);
  return json({asada,profile:visibleProfile(profile),canEdit,isPlatformAdmin:who.admin===true,...files});
 }
 if(api==='profile-documents'&&request.method==='GET'){
  if(!canEdit)fail('Los documentos están disponibles para la Junta y la administración.',403);
  return json(await documentPage(u.searchParams.get('cursor')));
 }
 if(api==='profile-history'&&request.method==='GET'){if(!canEdit)fail('El historial corresponde a la Junta y la administración.',403);const changes=await sb('/rest/v1/asada_profile_changes?'+scope+'&select=actor,changed_at,current_data&order=changed_at.desc&limit=100');return json({changes:changes.map(c=>({...c,current_data:visibleProfile(c.current_data)}))});}
 if(api==='profile-save'&&request.method==='POST'){
  if(!canEdit)fail('La Junta Directiva y la administración actualizan esta ficha.',403);
  const old=await get();if(!Number.isInteger(input.version)||input.version!==(old?.version||0))fail('Otra persona actualizó la ficha. Recargue antes de guardar.',409);
  const proposed={...input.payload};if(input.payload?.letterhead===undefined&&old?.payload?.letterhead)proposed.letterhead=old.payload.letterhead;
  if(!who.admin){if(proposed.contract!==undefined&&!isDeepStrictEqual(proposed.contract,old?.payload?.contract))fail('Solo Star Water puede preparar o modificar el contrato.',403);delete proposed.contract;}
  const payload=validateProfile(proposed,fail);
  if(old?.payload?.contract&&!payload.contract)payload.contract=old.payload.contract;
  if(who.admin&&payload.contract){const prev=old?.payload?.contract,plan=findContractPlan(payload.contract.plan);payload.contract.contractNumber=contractNumberValid(prev?.contractNumber)?prev.contractNumber:plan&&!plan.legacy?'SW-'+new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}).slice(0,4)+'-'+randomUUID().replace(/-/g,'').slice(0,10).toUpperCase():'';}
  const row={payload,updated_by:who.user.id,updated_at:new Date().toISOString()};
  const rows=old?await sb('/rest/v1/asada_profiles?'+scope+'&version=eq.'+old.version,{method:'PATCH',body:{...row,version:old.version+1},prefer:'return=representation'}):await sb('/rest/v1/asada_profiles',{method:'POST',body:{...row,asada_id:asada.id},prefer:'return=representation'});
  if(!rows.length)fail('La ficha cambió. Recargue antes de guardar.',409);return json({profile:visibleProfile(rows[0])});
 }
 if(api==='profile-file'&&request.method==='GET'){
  if(!canEdit)fail('Los documentos están disponibles para la Junta y la administración.',403);
  const id=u.searchParams.get('id');if(!uuid(id))fail('Documento inválido.');const r=(await sb('/rest/v1/asada_documents?'+scope+'&id=eq.'+id+'&select=*'))[0];if(!r||!r.path.startsWith(asada.id+'/'))fail('Documento no disponible.',404);
  if(r.size>5*1024*1024){const signed=await profileStorage('SIGN_DOWNLOAD',r.path);const url=new URL(signed.url);url.searchParams.set('download',r.filename);return new Response(null,{status:302,headers:{Location:url.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});}
  return new Response(await profileStorage('GET',r.path),{headers:{'Content-Type':r.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(r.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if((api==='profile-upload-init'||api==='profile-upload-complete')&&request.method==='POST'){
  if(!canEdit)fail('Los documentos corresponden a la Junta y la administración.',403);
  if(!uploadSecret)fail('La carga de archivos grandes no está configurada.',503);
  const mac=s=>createHmac('sha256',uploadSecret).update(s).digest();
  if(api==='profile-upload-init'){
   const {name,category,start=null,end=null,size,type}=input||{};
   if(typeof name!=='string'||!name.trim()||name.length>160||!largeCategories.includes(category)||start&&!validDate(start)||end&&!validDate(end)||start&&end&&end<start||!Number.isInteger(size)||size<1||size>LARGE_MAX||type!=='application/pdf'&&type!=='image/png'&&type!=='image/jpeg')fail('Revise el documento, el tipo y el tamaño máximo de 40 MB.');
   if(category==='Estado financiero'&&(type!=='application/pdf'||!validDate(start)||Number(start.slice(0,4))<1900||Number(start.slice(0,4))>2200||end))fail('El estado financiero requiere un PDF y una fecha de corte válida.');
   const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[type],path=asada.id+'/'+randomUUID()+'.'+ext;
   const data={path,name:name.trim(),category,start,end,size,type,asada:asada.id,user:who.user.id,expires:Date.now()+15*60*1000};
   const payload=Buffer.from(JSON.stringify(data)).toString('base64url');
   const signed=await profileStorage('SIGN_UPLOAD',path);
   return json({url:signed.url,receipt:payload+'.'+mac(payload).toString('base64url')});
  }
  const receipt=input?.receipt;
  if(typeof receipt!=='string'||receipt.length>1500)fail('La autorización de carga no es válida.');
  const [payload,signature,...extra]=receipt.split('.');
  if(extra.length||!payload||!signature)fail('La autorización de carga no es válida.');
  const actual=Buffer.from(signature,'base64url'),expected=mac(payload);
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))fail('La autorización de carga no es válida.');
  let data;try{data=JSON.parse(Buffer.from(payload,'base64url').toString());}catch{fail('La autorización de carga no es válida.');}
  if(data.asada!==asada.id||data.user!==who.user.id||!Number.isFinite(data.expires)||data.expires<Date.now()||!data.path?.startsWith(asada.id+'/')||!largeCategories.includes(data.category)||!Number.isInteger(data.size)||data.size>LARGE_MAX)fail('La autorización de carga venció o no corresponde a esta ASADA.',403);
  const info=await profileStorage('INFO',data.path);
  if(Number(info.metadata?.size)!==data.size||info.metadata?.mimetype!==data.type)fail('El archivo cargado no coincide con el seleccionado. Vuelva a adjuntarlo.');
  const ext=data.path.split('.').pop();
  const rows=await sb('/rest/v1/asada_documents',{method:'POST',body:{asada_id:asada.id,name:data.name,category:data.category,start_date:data.start,end_date:data.end,path:data.path,type:data.type,size:data.size,filename:data.name.replace(/[\\/\r\n]/g,'_')+'.'+ext,created_by:who.user.id},prefer:'return=representation'});
  return json({document:rows[0]},201);
 }
 if(api==='profile-upload'&&request.method==='POST'){
  if(!canEdit&&!(who.role==='Operación'&&u.searchParams.get('category')==='Evidencia de trabajo'))fail('La Junta, la administración y operación autorizada adjuntan documentos.',403);
  const name=u.searchParams.get('name')?.trim(),category=u.searchParams.get('category'),start=u.searchParams.get('start')||null,end=u.searchParams.get('end')||null;
  if(!name||name.length>160||!['Contrato con Star Water','Contrato generado','Contrato firmado por ASADA','Contrato final con ambas firmas','Personería jurídica','Otro documento','Acuerdo de Junta Directiva','Evidencia de trabajo'].includes(category)||start&&!validDate(start)||end&&!validDate(end)||start&&end&&end<start)fail('Revise el nombre, categoría y vigencia del documento.');
  if(['Contrato generado','Contrato final con ambas firmas'].includes(category)&&!who.admin)fail('Solo Star Water puede guardar contratos generados o versiones finales.',403);
  const type=request.headers.get('content-type'),MAX=5*1024*1024;if(category.startsWith('Contrato')&&category!=='Contrato con Star Water'&&type!=='application/pdf')fail('Adjunte el contrato completo en PDF.');if(!['application/pdf','image/png','image/jpeg'].includes(type))fail('Adjunte un PDF o imagen JPG/PNG.');if(Number(request.headers.get('content-length'))>MAX)fail('El archivo debe pesar como máximo 5 MB.',413);
  const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');const chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();fail('El archivo debe pesar como máximo 5 MB.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('Revise el formato del documento.');
  const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[type],path=asada.id+'/'+randomUUID()+'.'+ext;
  await profileStorage('POST',path,bytes,type);
  try{const rows=await sb('/rest/v1/asada_documents',{method:'POST',body:{asada_id:asada.id,name,category,start_date:start,end_date:end,path,type,size,filename:name.replace(/[\\/\r\n]/g,'_')+'.'+ext,created_by:who.user.id},prefer:'return=representation'});return json({document:rows[0]},201);}catch(e){try{await profileStorage('DELETE',path);}catch{}throw e;}
 }
 fail('Operación no disponible.',404);
}
