import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import '../../private/diagnostic-model.js';
const catalog=globalThis.AsadaDiagnostic,table='/rest/v1/diagnostic_evaluations',prospects='/rest/v1/diagnostic_prospects',mime={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'},maxFile=4*1024*1024;
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v&&Number(v.slice(0,4))>=1900&&Number(v.slice(0,4))<=2200;
function str(v,max,fail,required=false){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail('Complete los datos de la evaluación.');return v.trim();}
function object(v){return v&&typeof v==='object'&&!Array.isArray(v);}
export function validateDiagnostic(input,subject,fail){
 if(!object(input)||!object(input.meta)||!object(input.answers)||!object(input.notes)||input.modelVersion!==catalog.version)fail('Actualice la herramienta y complete la evaluación.');
 const m=input.meta,model=catalog.forRole(m.role);
 if(!model||!validDate(m.date))fail('Revise la perspectiva y la fecha.');
 const meta={asada:subject.name,asadaId:subject.asadaId||'',prospectId:subject.prospectId||'',date:m.date,role:model.role,evaluator:str(m.evaluator,160,fail,true),evaluatorRole:str(m.evaluatorRole,160,fail,true),interviewee:str(m.interviewee,160,fail,true),intervieweeRole:str(m.intervieweeRole,160,fail,true)};
 const answers={};
 for(const q of model.questions){
  const a=input.answers[q.id];if(!object(a)||!['0','1','2','3','unknown','na'].includes(a.value)||a.value==='na'&&!q.allowNA)fail('Responda todas las preguntas de la perspectiva seleccionada.');
  const reason=a.value==='na'?str(a.reason,500,fail,true):'';answers[q.id]={value:a.value,...(reason?{reason}:{})};
 }
 const notes={};for(let i=0;i<model.areas.length;i++){const v=str(input.notes[i]??'',1000,fail);if(v)notes[i]=v;}
 const result=model.result(answers);
 const payload={modelVersion:catalog.version,meta,answers,notes,result};
 const summary={status:result.status,provisional:result.provisional,evaluator:meta.evaluator,interviewee:meta.interviewee,areas:result.areas.map(a=>({index:a.index,name:a.name,short:a.short,score:a.score,coverage:a.coverage,known:a.known,unknown:a.unknown,na:a.na}))};
 if(Buffer.byteLength(JSON.stringify(payload))>105000)fail('El expediente es demasiado extenso.',413);
 return {payload,summary,score:result.score,coverage:result.coverage,evaluation_date:meta.date,perspective:meta.role,model_version:catalog.version};
}
export function validateSignatures(raw,fail){
 if(raw===undefined||raw===null)return {};
 if(!object(raw)||Object.keys(raw).some(k=>!['evaluator','interviewee'].includes(k)))fail('Revise las firmas.');
 const out={};
 for(const k of ['evaluator','interviewee']){
  const v=raw[k];if(v===undefined||v===null||v==='')continue;
  if(typeof v!=='string'||v.length>220000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))fail('La firma debe dibujarse en pantalla.');
  const b=Buffer.from(v.slice(v.indexOf(',')+1),'base64');
  if(b.length<33||b.length>160000||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||b.subarray(12,16).toString()!=='IHDR'||b.readUInt32BE(16)<1||b.readUInt32BE(16)>1024||b.readUInt32BE(20)<1||b.readUInt32BE(20)>512)fail('La firma no es una imagen válida. Dibújela nuevamente.');
  out[k]=v;
 }
 return out;
}
export async function diagnosticsAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},u=new URL(request.url),method=request.method,who=await authorized(sessionToken(request));
 if(who.termsPending)fail('Lea y acepte las condiciones antes de continuar.',428);
 if(who.external||!who.admin&&!['Administración','Junta Directiva'].includes(who.role))fail('El historial de diagnósticos es privado de la administración y la Junta Directiva.',403);
 if(api==='diagnostic-subjects'&&method==='GET'){
  return json({admin:who.admin===true,asadas:who.admin?await sb('/rest/v1/asadas?active=eq.true&select=id,name&order=name.asc'):[who.asada],prospects:who.admin?await sb(prospects+'?select=id,name&order=name.asc,id.asc&limit=1000'):[]});
 }
 const input=method==='POST'&&api!=='diagnostic-upload'?await body(request,520000):null,requested=input?.asada||u.searchParams.get('asada')||'',prospect=input?.prospect||u.searchParams.get('prospect')||'';
 let subject;
 if(who.admin){
  if(requested&&prospect)fail('Seleccione una sola ASADA.');
  if(requested){if(!uuid(requested))fail('Seleccione una ASADA válida.');const a=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))?.[0];if(!a)fail('ASADA no disponible.',403);subject={name:a.name,asadaId:a.id};}
  else if(prospect){
   if(!uuid(prospect))fail('Seleccione una evaluación válida.');
   const p=(await sb(prospects+'?id=eq.'+prospect+'&select=id,name'))?.[0];
   if(p){subject={name:p.name,prospectId:p.id};if(input?.newProspect&&str(input.payload?.meta?.asada,160,fail,true)!==p.name)fail('El nombre del prospecto cambió. Seleccione nuevamente la ASADA.',409);}
   else if(api==='diagnostic-save'&&method==='POST'&&input?.newProspect===true)subject={name:str(input.payload?.meta?.asada,160,fail,true),prospectId:prospect,pending:true};
   else fail('ASADA no registrada no disponible.',404);
  }else fail('Seleccione una ASADA para consultar el historial.');
 }else{
  if(!who.asada?.id||prospect||requested&&requested!==who.asada.id)fail('No tiene acceso a esta ASADA.',403);
  subject={name:who.asada.name,asadaId:who.asada.id};
 }
 const scope=subject.asadaId?'asada_id=eq.'+subject.asadaId:'prospect_id=eq.'+subject.prospectId;
 const storageScope=subject.asadaId?'asada/'+subject.asadaId:'prospect/'+subject.prospectId;
 const get=async(id,required=true)=>{if(!uuid(id))fail('Evaluación inválida.');const r=(await sb(table+'?'+scope+'&id=eq.'+id+'&select=*'))?.[0];if(!r&&required)fail('Evaluación no disponible.',404);return r;};
 const now=new Date().toISOString();
 if(api==='diagnostic-list'&&method==='GET'){
  const offset=Number(u.searchParams.get('offset')||0);if(!Number.isInteger(offset)||offset<0||offset>100000)fail('Revise la página del historial.');
  const rows=await sb(table+'?'+scope+'&select=id,evaluation_date,perspective,model_version,score,coverage,summary,signature_count,attachment_count,version,created_at&order=evaluation_date.desc,created_at.desc,id.asc&limit=101&offset='+offset);
  return json({subject,rows:rows.slice(0,100),next:rows.length>100?offset+100:null});
 }
 if(api==='diagnostic-detail'&&method==='GET')return json({record:await get(u.searchParams.get('id'))});
 if(api==='diagnostic-file'&&method==='GET'){
  const row=await get(u.searchParams.get('id')),a=(row.attachments||[]).find(a=>a.id===u.searchParams.get('file'));
  if(!a||!a.path.startsWith(storageScope+'/'+row.id+'/')||!Object.hasOwn(mime,a.type))fail('Documento no disponible.',404);
  const signed=await storage('SIGN_DOWNLOAD',a.path),link=new URL(signed.url);link.searchParams.set('download',a.name);
  return new Response(null,{status:302,headers:{Location:link.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});
 }
 if(api==='diagnostic-save'&&method==='POST'){
  if(!uuid(input?.id))fail('Evaluación inválida.');
  const data=validateDiagnostic(input.payload,subject,fail),signatures=validateSignatures(input.signatures,fail);
  if(subject.pending)await sb(prospects+'?select=id',{method:'POST',body:{id:subject.prospectId,name:subject.name,created_by:who.user.id},prefer:'return=representation'});
  const old=await get(input.id,false);
  if(old){if(!isDeepStrictEqual(old.payload,data.payload))fail('La evaluación ya está guardada. Inicie una nueva para realizar cambios.',409);return json({record:old});}
  const rows=await sb(table+'?select=*',{method:'POST',body:{id:input.id,asada_id:subject.asadaId||null,prospect_id:subject.prospectId||null,...data,signatures,created_by:who.user.id,updated_by:who.user.id},prefer:'return=representation'});
  if(!rows?.length)fail('No fue posible conservar la evaluación.',502);
  return json({record:rows[0]},201);
 }
 if(api==='diagnostic-signatures'&&method==='POST'){
  const old=await get(input?.id),signatures=validateSignatures(input?.signatures,fail),previous=old.signatures||{};
  for(const [k,v] of Object.entries(signatures))if(previous[k]&&previous[k]!==v)fail('Las firmas guardadas no pueden reemplazarse.',409);
  const next={...previous,...signatures};
  if(isDeepStrictEqual(next,previous))return json({record:old});
  if(input.version!==old.version)fail('La evaluación cambió. Abra el expediente nuevamente antes de guardar firmas.',409);
  const rows=await sb(table+'?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&select=*',{method:'PATCH',body:{signatures:next,version:old.version+1,updated_by:who.user.id,updated_at:now},prefer:'return=representation'});
  if(!rows?.length)fail('La evaluación cambió. Abra el expediente nuevamente.',409);
  return json({record:rows[0]});
 }
 if(api==='diagnostic-upload'&&method==='POST'){
  const row=await get(u.searchParams.get('id'));if(Number(u.searchParams.get('version'))!==row.version)fail('La evaluación cambió. Abra el expediente nuevamente.',409);
  if((row.attachments||[]).length>=5)fail('Esta evaluación ya tiene cinco respaldos adjuntos.');
  const type=request.headers.get('content-type');if(!Object.hasOwn(mime,type)||Number(request.headers.get('content-length'))>maxFile)fail('Adjunte PDF, JPG o PNG de hasta 4 MB.');
  const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');
  const chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>maxFile){await reader.cancel();fail('El archivo supera 4 MB.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);
  if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('El formato del documento no es válido.');
  const id=randomUUID(),path=storageScope+'/'+row.id+'/'+id+'.'+mime[type],attachment={id,path,type,size,name:'Diagnostico-firmado-'+row.evaluation_date+'-'+row.perspective.replace(/[^a-zA-Z]/g,'')+'-'+id.slice(0,8)+'.'+mime[type],uploaded_at:now};
  await storage('POST',path,bytes,type);
  try{
   const rows=await sb(table+'?'+scope+'&id=eq.'+row.id+'&version=eq.'+row.version+'&select=*',{method:'PATCH',body:{attachments:[...(row.attachments||[]),attachment],version:row.version+1,updated_by:who.user.id,updated_at:now},prefer:'return=representation'});
   if(!rows?.length)fail('La evaluación cambió. Recargue el expediente.',409);
   return json({record:rows[0]});
  }catch(e){try{await storage('DELETE',path);}catch{}throw e;}
 }
 fail('Operación no disponible.',404);
}
