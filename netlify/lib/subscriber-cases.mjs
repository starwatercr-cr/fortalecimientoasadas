import {randomUUID,randomBytes,createHash} from 'node:crypto';
const table='/rest/v1/subscriber_cases',invites='/rest/v1/subscriber_case_invites',mime={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'},maxFile=4*1048576;
export const caseTypes=['Consulta','Solicitud de servicio','Reclamo de consumo o facturación','Calidad del agua','Falla o interrupción','Cambio de titular o medidor','Otro'];
const states=['Recibido','En trámite','Pendiente de información','Resuelto','Cerrado'],channels=['Presencial','Teléfono','WhatsApp','Correo','Formulario web','Otro'];
const closedStates=['Resuelto','Cerrado'],signerRoles=['Presidencia de Junta Directiva','Administración'];
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica'}).format(new Date());
const hash=v=>createHash('sha256').update(v).digest('hex'),validToken=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
const reference=r=>'AT-'+r.case_year+'-'+String(r.case_no).padStart(4,'0');
export function validateCase(p,fail,{publicIntake=false}={}){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Revise los datos del expediente.');
 const str=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Complete los campos solicitados.');return v.trim();};
 const date=publicIntake?today():p.date;
 if(!validDate(date)||Number(date.slice(0,4))<1900||Number(date.slice(0,4))>2200||!caseTypes.includes(p.type))fail('Revise la fecha y el tipo de solicitud.');
 const name=str(p.name,160,true),subscriber=str(p.subscriber??'',100),contact=str(p.contact??'',160,publicIntake),subject=str(p.subject,200,true),description=str(p.description,5000,true);
 if(publicIntake)return {date,type:p.type,name,subscriber,contact,subject,description,channel:'Formulario web',state:'Recibido',responsible:'',due:'',response:'',responseDate:'',origin:'web'};
 if(!states.includes(p.state)||!channels.includes(p.channel))fail('Revise el estado y canal.');
 const due=p.due||'',responseDate=p.responseDate||'',response=str(p.response??'',8000);
 if(due&&(!validDate(due)||due<date)||responseDate&&(!validDate(responseDate)||responseDate<date))fail('Revise las fechas de seguimiento y respuesta.');
 if(closedStates.includes(p.state)&&(!response||!responseDate))fail('Registre la respuesta y su fecha antes de resolver o cerrar.');
 const signer=str(p.signer??'',160),signerRole=p.signerRole??'',sentDate=p.sentDate??'';
 if((signer||signerRole)&&(!signer||!signerRoles.includes(signerRole)))fail('Indique el nombre y el cargo de quien firma el oficio.');
 if(sentDate&&(!closedStates.includes(p.state)||!validDate(sentDate)||sentDate<responseDate))fail('La fecha de envío debe ser igual o posterior a la fecha del oficio.');
 return {date,type:p.type,name,subscriber,contact,subject,description,channel:p.channel,state:p.state,responsible:str(p.responsible??'',160),due,response,responseDate,...(signer?{signer,signerRole}:{}),...(sentDate?{sentDate}:{})};
}
export async function casesAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},url=new URL(request.url),method=request.method,now=new Date().toISOString();
 if(['cases-public-check','cases-public-submit'].includes(api)&&method==='POST'){
  const input=await body(request,22000);if(!validToken(input.token))fail('El enlace no está disponible.',404);
  const scope='token_hash=eq.'+hash(input.token)+'&used_at=is.null&revoked_at=is.null&expires_at=gt.'+encodeURIComponent(now);
  if(api==='cases-public-check'){
   const found=(await sb(invites+'?'+scope+'&select=asada_id'))?.[0];if(!found)fail('El enlace venció o ya fue utilizado.',410);
   const a=(await sb('/rest/v1/asadas?id=eq.'+found.asada_id+'&active=eq.true&select=name'))?.[0];if(!a)fail('La ASADA no está disponible.',410);
   return json({name:a.name});
  }
  if(input.accept!==true||input.website)fail('Confirme que desea remitir la información a la ASADA.');
  const p=validateCase(input.payload,fail,{publicIntake:true});
  const result=await sb('/rest/v1/rpc/submit_subscriber_case',{method:'POST',body:{p_hash:hash(input.token),p_payload:{...p,log:[]},p_date:p.date}});
  if(!result?.length)fail('El enlace venció o ya fue utilizado.',410);
  return json({reference:reference(result[0])},201);
 }
 const who=await authorized(sessionToken(request));if(who.termsPending)fail('Acepte las condiciones de la prueba.',428);if(who.external)fail('Los expedientes son internos de la ASADA.',403);
 const canEdit=who.admin||['Administración','Junta Directiva'].includes(who.role);
 if(api==='cases-asadas'&&method==='GET')return json({canEdit,asadas:who.admin?await sb('/rest/v1/asadas?active=eq.true&select=id,name&order=name.asc'):[who.asada]});
 const input=method==='POST'&&api!=='cases-upload'?await body(request,26000):null,requested=input?.asada||url.searchParams.get('asada');
 let asada=who.asada;if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))?.[0];if(!asada)fail('ASADA no disponible.',403);}else if(!asada?.id||requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const scope='asada_id=eq.'+asada.id;
 const get=async id=>{if(!uuid(id))fail('Expediente inválido.');const r=(await sb(table+'?'+scope+'&id=eq.'+id+'&select=*'))?.[0];if(!r)fail('Expediente no disponible.',404);return r;};
 if(api==='cases-get'&&method==='GET')return json({record:await get(url.searchParams.get('id'))});
 if(api==='cases-list'&&method==='GET'){
  const raw=url.searchParams.get('year')||'',y=Number(raw),offset=Number(url.searchParams.get('offset')||0);if(raw&&(!Number.isInteger(y)||y<1900||y>2200)||!Number.isInteger(offset)||offset<0||offset>100000)fail('Revise el período.');
  const rows=await sb(table+'?'+scope+(raw?'&case_year=eq.'+y:'')+'&select=*&order=updated_at.desc,id.desc&limit=101&offset='+offset);
  return json({asada,canEdit,rows:rows.slice(0,100),next:rows.length>100?offset+100:null});
 }
 if(api==='cases-activity'&&method==='GET'){
  const co=Number(url.searchParams.get('caseOffset')||0),oo=Number(url.searchParams.get('orderOffset')||0);
  if(!Number.isInteger(co)||co<0||co>100000||!Number.isInteger(oo)||oo<0||oo>100000)fail('Revise la paginación.');
  const [cases,orders]=await Promise.all([
   sb(table+'?'+scope+'&select=id,case_year,case_no,updated_at,received_date,payload&order=updated_at.desc,id.desc&limit=26&offset='+co),
   sb('/rest/v1/panel_records?'+scope+'&kind=eq.service_order&deleted=eq.false&select=id,year,updated_at,payload&order=updated_at.desc,id.desc&limit=26&offset='+oo)
  ]);
  const all=[...cases.map(r=>({kind:'case',id:r.id,reference:reference(r),title:r.payload.subject,state:r.payload.state,person:r.payload.name,date:r.received_date,updatedAt:r.updated_at})),...orders.map(r=>({kind:'order',id:r.id,year:r.year,caseId:r.payload.sourceCaseId||'',title:r.payload.title,state:r.payload.state,person:r.payload.responsible,date:r.payload.due,updatedAt:r.updated_at}))].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||b.id.localeCompare(a.id));
  const items=all.slice(0,25),nextCase=co+items.filter(x=>x.kind==='case').length,nextOrder=oo+items.filter(x=>x.kind==='order').length;
  return json({items,next:all.length>25||cases.length===26||orders.length===26?{caseOffset:nextCase,orderOffset:nextOrder}:null});
 }
 if(api==='cases-calendar'&&method==='GET'){
  const month=url.searchParams.get('month')||'';if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail('Seleccione un mes válido.');
  const start=month+'-01',end=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),1)).toISOString().slice(0,10);
  const [received,followups,orders,replies,completed]=await Promise.all([
   sb(table+'?'+scope+'&received_date=gte.'+start+'&received_date=lt.'+end+'&select=id,case_year,case_no,received_date,payload&order=received_date.asc&limit=501'),
   sb(table+'?'+scope+'&'+encodeURIComponent('payload->>due')+'=gte.'+start+'&'+encodeURIComponent('payload->>due')+'=lt.'+end+'&select=id,case_year,case_no,payload&limit=501'),
   sb('/rest/v1/panel_records?'+scope+'&kind=eq.service_order&deleted=eq.false&'+encodeURIComponent('payload->>due')+'=gte.'+start+'&'+encodeURIComponent('payload->>due')+'=lt.'+end+'&select=id,year,payload&limit=501'),
   sb(table+'?'+scope+'&'+encodeURIComponent('payload->>responseDate')+'=gte.'+start+'&'+encodeURIComponent('payload->>responseDate')+'=lt.'+end+'&select=id,case_year,case_no,payload&limit=501'),
   sb('/rest/v1/panel_records?'+scope+'&kind=eq.service_order&deleted=eq.false&'+encodeURIComponent('payload->>fieldCompletedAt')+'=gte.'+start+'&'+encodeURIComponent('payload->>fieldCompletedAt')+'=lt.'+end+'&select=id,year,payload&limit=501')
  ]);
  const items=[...received.map(r=>({kind:'case',date:r.received_date,id:r.id,title:r.payload.subject,label:reference(r),state:r.payload.state,type:'Recibida'})),...followups.filter(r=>r.payload.due>=start&&r.payload.due<end).map(r=>({kind:'case',date:r.payload.due,id:r.id,title:r.payload.subject,label:reference(r),state:r.payload.state,type:'Seguimiento'})),...replies.filter(r=>r.payload.responseDate>=start&&r.payload.responseDate<end).map(r=>({kind:'case',date:r.payload.responseDate,id:r.id,title:r.payload.subject,label:reference(r),state:r.payload.state,type:'Oficio'})),...orders.filter(r=>r.payload.due>=start&&r.payload.due<end).map(r=>({kind:'order',date:r.payload.due,id:r.id,year:r.year,caseId:r.payload.sourceCaseId||'',title:r.payload.title,label:'Orden de trabajo',state:r.payload.state,type:'Trabajo previsto'})),...completed.filter(r=>r.payload.fieldCompletedAt?.slice(0,10)>=start&&r.payload.fieldCompletedAt?.slice(0,10)<end).map(r=>({kind:'order',date:r.payload.fieldCompletedAt.slice(0,10),id:r.id,year:r.year,caseId:r.payload.sourceCaseId||'',title:r.payload.title,label:'Orden de trabajo',state:r.payload.state,type:'Trabajo reportado'}))].sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type));
  return json({items,limited:[received,followups,orders,replies,completed].some(rows=>rows.length===501)});
 }
 if(api==='cases-file'&&method==='GET'){
  const r=await get(url.searchParams.get('id')),a=r.attachments.find(x=>x.id===url.searchParams.get('file'));
  if(!a||!a.path.startsWith(asada.id+'/'+r.id+'/')||!Object.hasOwn(mime,a.type))fail('Archivo no disponible.',404);
  const signed=await storage('SIGN_DOWNLOAD',a.path),link=new URL(signed.url);link.searchParams.set('download',a.name);
  return new Response(null,{status:302,headers:{Location:link.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});
 }
 if(api==='cases-orders'&&method==='GET'){
  const r=await get(url.searchParams.get('id'));
  const orders=await sb('/rest/v1/panel_records?'+scope+'&kind=eq.service_order&deleted=eq.false&'+encodeURIComponent('payload->>sourceCaseId')+'=eq.'+r.id+'&select=id,year,version,payload&order=created_at.desc&limit=30');
  return json({orders});
 }
 if(!canEdit)fail('La administración o Junta Directiva gestionan los expedientes.',403);
 if(api==='cases-order-create'&&method==='POST'){
  const r=await get(input.id);
  if(input.version!==r.version)fail('El expediente cambió. Actualice antes de crear la orden.',409);
  const str=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max?v.trim():fail('Complete los datos de la orden.');
  const responsible=str(input.responsible,160),sector=str(input.sector,160),due=input.due,priority=input.priority;
  if(!validDate(due)||!['Normal','Prioritaria','Urgente'].includes(priority))fail('Revise la fecha y la prioridad.');
  const existing=await sb('/rest/v1/panel_records?'+scope+'&kind=eq.service_order&deleted=eq.false&'+encodeURIComponent('payload->>sourceCaseId')+'=eq.'+r.id+'&select=id,payload&limit=30');
  if(existing.some(o=>o.payload.state!=='Terminada'))fail('Ya hay una orden abierta para este expediente. Revísela antes de crear otra.',409);
  const title=('Atender '+reference(r)+' · '+r.payload.subject).slice(0,300),description=('Expediente '+reference(r)+' · Paja '+(r.payload.subscriber||'sin indicar')+'\n'+r.payload.description).slice(0,1500);
  const date=today(),payload={date,title,sector,responsible,due,priority,state:'Pendiente',pointId:'',description,resolution:'',documentId:'',sourceCaseId:r.id};
  const created=(await sb('/rest/v1/panel_records?select=id,year,version,payload',{method:'POST',body:{asada_id:asada.id,year:Number(date.slice(0,4)),kind:'service_order',payload,created_by:who.user.id,updated_by:who.user.id},prefer:'return=representation'}))?.[0];
  if(!created)fail('No se pudo crear la orden.',500);
  return json({order:created},201);
 }
 if(api==='cases-invites'&&method==='GET')return json({rows:await sb(invites+'?'+scope+'&used_at=is.null&revoked_at=is.null&expires_at=gt.'+encodeURIComponent(now)+'&select=id,created_at,expires_at&order=created_at.desc&limit=50')});
 if(api==='cases-invite-revoke'&&method==='POST'){
  if(!uuid(input.id))fail('Enlace inválido.');
  const rows=await sb(invites+'?'+scope+'&id=eq.'+input.id+'&used_at=is.null&revoked_at=is.null&select=id',{method:'PATCH',body:{revoked_at:now},prefer:'return=representation'});
  if(!rows.length)fail('El enlace ya no está disponible.',409);return json({ok:true});
 }
 if(api==='cases-invite'&&method==='POST'){
  const token=randomBytes(32).toString('base64url'),expires_at=new Date(Date.now()+7*86400000).toISOString();
  await sb(invites,{method:'POST',body:{asada_id:asada.id,created_by:who.user.id,token_hash:hash(token),expires_at},prefer:'return=minimal'});
  return json({url:'https://solucionesstarwater.com/solicitud-abonado.html#'+token,expires_at},201);
 }
 if(api==='cases-save'&&method==='POST'){
  const old=input.id?await get(input.id):null,operation=input.operation;
  if(old&&input.version!==old.version)fail('El expediente cambió. Actualice antes de guardar.',409);
  if(operation!==undefined&&!['new','followup','letter'].includes(operation))fail('Operación no disponible.');
  if(operation!==undefined&&(operation==='new')===Boolean(old))fail('Revise el expediente.');
  const changes=input.payload;
  if(!changes||typeof changes!=='object'||Array.isArray(changes))fail('Revise los datos del expediente.');
  let draft=changes;
  if(operation==='new')draft={...changes,state:'Recibido',responsible:'',due:'',response:'',responseDate:'',signer:'',signerRole:'',sentDate:''};
  if(old&&closedStates.includes(old.payload.state)){
   if(operation!=='followup')fail('El expediente ya está cerrado. Puede registrar un seguimiento.',409);
   draft={...old.payload,due:changes.due??old.payload.due,sentDate:changes.sentDate??old.payload.sentDate};
  }else if(operation==='followup'){
   draft={...old.payload,...changes};
   for(const key of ['response','responseDate','signer','signerRole','sentDate'])draft[key]=old.payload[key];
   if(closedStates.includes(draft.state))fail('Use Preparar oficio de respuesta para cerrar el expediente.');
  }else if(operation==='letter'){
   draft={...old.payload,state:'Cerrado',response:changes.response,responseDate:changes.responseDate,signer:changes.signer,signerRole:changes.signerRole};
   if(typeof draft.signer!=='string'||!draft.signer.trim()||!signerRoles.includes(draft.signerRole))fail('Indique el nombre y el cargo de quien firma el oficio.');
  }
  const p=validateCase(draft,fail);
  if(old&&Number(p.date.slice(0,4))!==old.case_year)fail('La fecha corresponde a otro año.',409);
  const note=typeof input.followup==='string'?input.followup.trim():'';
  if(note.length>1500)fail('La nota de seguimiento admite hasta 1500 caracteres.');
  const log=[...(old?.payload.log||[])];if(note)log.push({date:now,note,by:who.fullName||who.role||'Administración'});
  if(log.length>25)fail('Este expediente admite hasta 25 seguimientos. Conserve el resto como documento adjunto.');
  const payload={...p,log,origin:old?.payload.origin||'manual'},data={payload,received_date:p.date,updated_by:who.user.id,updated_at:now};
  if(Buffer.byteLength(JSON.stringify(payload))>55000)fail('El expediente es demasiado extenso.');
  const rows=old?await sb(table+'?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&select=*',{method:'PATCH',body:{...data,version:old.version+1},prefer:'return=representation'}):await sb(table+'?select=*',{method:'POST',body:{...data,asada_id:asada.id,case_year:Number(p.date.slice(0,4)),created_by:who.user.id},prefer:'return=representation'});
  if(!rows?.length)fail('El expediente cambió. Actualice e intente nuevamente.',409);
  return json({record:rows[0]},old?200:201);
 }
 if(api==='cases-upload'&&method==='POST'){
  const r=await get(url.searchParams.get('id'));if(Number(url.searchParams.get('version'))!==r.version)fail('El expediente cambió. Actualice antes de adjuntar.',409);
  if(r.attachments.length>=8)fail('Este expediente tiene ocho adjuntos.');
  const type=request.headers.get('content-type');if(!Object.hasOwn(mime,type)||Number(request.headers.get('content-length'))>maxFile)fail('Seleccione PDF, JPG o PNG de hasta 4 MB.');
  const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');let size=0;const chunks=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>maxFile){await reader.cancel();fail('El archivo supera 4 MB.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('El formato del archivo no es válido.');
  const id=randomUUID(),path=asada.id+'/'+r.id+'/'+id+'.'+mime[type],label=(url.searchParams.get('name')||'Respaldo').trim().replace(/[\\/\r\n]/g,'_').slice(0,120),a={id,path,type,size,name:label+'.'+mime[type],uploaded_at:now};
  await storage('POST',path,bytes,type);
  try{const rows=await sb(table+'?'+scope+'&id=eq.'+r.id+'&version=eq.'+r.version+'&select=*',{method:'PATCH',body:{attachments:[...r.attachments,a],version:r.version+1,updated_at:now,updated_by:who.user.id},prefer:'return=representation'});if(!rows?.length)fail('El expediente cambió. Actualice e intente de nuevo.',409);return json({record:rows[0]});}catch(e){try{await storage('DELETE',path);}catch{}throw e;}
 }
 fail('Operación no disponible.',404);
}
