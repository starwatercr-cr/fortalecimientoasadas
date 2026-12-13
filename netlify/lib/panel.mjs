import {reportDates,buildBoardReport} from './board-report.mjs';
import '../../public/project-model.js';
import {preserveFieldReport} from './field-orders.mjs';
import {agreementMatches,agreementProgress,agreementWithProgress} from './agreement-search.mjs';
import {computeWater} from '../../private/water-model.js';
import {QUALITY_PARAMS,parameterUnits} from '../../private/water-parameters.js';
const kinds=['settings','movement','petty','budget','statement','asset','agreement','payment','workplan','water','cash_projection','service_order','service_outage','service_point','deadline','project','quality_analysis'];
export async function panelAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,profileStorage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);};
 const who=await authorized(sessionToken(request));const url=new URL(request.url);
 if(api==='panel-asadas')return json({isPlatformAdmin:who.admin===true,asadas:who.admin?await sb('/rest/v1/asadas?active=eq.true&select=id,name&order=name.asc'):[who.asada],canEdit:who.admin||['Administración','Junta Directiva'].includes(who.role),canEditOperations:who.admin||['Administración','Junta Directiva'].includes(who.role),canCompleteOrders:who.admin||['Administración','Junta Directiva','Operación'].includes(who.role),canRestoreOutages:who.admin||['Administración','Junta Directiva','Operación'].includes(who.role)});
 const input=request.method==='POST'?await body(request,api==='panel-save'?65536:undefined):null;
 const requested=input?.asada||url.searchParams.get('asada');
 let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+encodeURIComponent(requested)+'&active=eq.true&select=id,name'))?.[0];if(!asada)fail('La ASADA no está activa.',403);}
 else if(requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 if(api==='panel-statement-overview'&&request.method==='GET'){
  const y=Number(url.searchParams.get('year'));if(!Number.isInteger(y)||y<1900||y>2200)fail('Seleccione un año válido.');
  const rows=await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&kind=eq.statement&deleted=eq.false&select=id,year,payload,version&order=year.desc&limit=301');
  const docs=who.external?[]:await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&category=eq.'+encodeURIComponent('Estado financiero')+'&type=eq.application%2Fpdf&start_date=gte.'+y+'-01-01&start_date=lte.'+y+'-12-31&select=id,name,filename,start_date,size,created_at&order=start_date.desc,created_at.desc&limit=100');
  return json({statements:rows,documents:docs,canViewDocuments:!who.external,canUpload:!who.external&&(who.admin||['Administración','Junta Directiva'].includes(who.role))});
 }
 if(api==='panel-statement-file'&&request.method==='GET'){
  if(who.external)fail('Los respaldos financieros son de uso interno de la ASADA.',403);
  const id=url.searchParams.get('id');if(!uuid(id))fail('Documento inválido.');
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&category=eq.'+encodeURIComponent('Estado financiero')+'&id=eq.'+id+'&select=id,path,type,filename'))?.[0];
  if(!doc||doc.type!=='application/pdf'||typeof doc.path!=='string'||!doc.path.startsWith(asada.id+'/'))fail('Documento no disponible.',404);
  const signed=await profileStorage('SIGN_DOWNLOAD',doc.path),link=new URL(signed.url);link.searchParams.set('download',doc.filename);
  return new Response(null,{status:302,headers:{Location:link.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});
 }
 if(api==='panel-quality-list'&&request.method==='GET'){
  const records=[];
  for(let offset=0;offset<5000;offset+=1000){
   const rows=await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&kind=eq.quality_analysis&deleted=eq.false&select=id,year,kind,payload,version,created_at,updated_at&order=created_at.desc,id.asc&limit=1000&offset='+offset);
   records.push(...rows);if(rows.length<1000)return json({asada,records,canEdit:who.admin||['Administración','Junta Directiva'].includes(who.role)});
  }
  fail('Hay demasiados análisis para mostrar. Contacte a Star Water.',413);
 }
 if(api==='panel-quality-file'&&request.method==='GET'){
  const id=url.searchParams.get('id');if(!uuid(id))fail('Análisis inválido.');
  const record=(await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&id=eq.'+id+'&kind=eq.quality_analysis&deleted=eq.false&select=payload'))?.[0];
  if(!record||!uuid(record.payload?.documentId))fail('El análisis no está disponible.',404);
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+record.payload.documentId+'&select=*'))?.[0];
  if(!doc||doc.category!=='Otro documento'||!doc.path.startsWith(asada.id+'/'))fail('Documento no disponible.',404);
  return new Response(await profileStorage('GET',doc.path),{headers:{'Content-Type':doc.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if(api==='panel-projects'&&request.method==='GET'){
  const records=[];
  for(let offset=0;offset<10000;offset+=1000){
   const rows=await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&kind=eq.project&deleted=eq.false&select=id,year,kind,payload,version,created_at,updated_at&order=created_at.desc,id.asc&limit=1000&offset='+offset);
   records.push(...rows);
   if(rows.length<1000)return json({asada,records,canEdit:who.admin||['Administración','Junta Directiva'].includes(who.role)});
  }
  fail('Hay demasiados proyectos para mostrar. Contacte a Star Water.',413);
 }
 if(api==='panel-project-file'&&request.method==='GET'){
  const id=url.searchParams.get('id'),documentId=url.searchParams.get('document');
  if(!uuid(id)||!uuid(documentId))fail('Documento inválido.');
  const record=(await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&id=eq.'+id+'&kind=eq.project&deleted=eq.false&select=payload'))?.[0];
  if(!record||!record.payload?.documents?.some(d=>d.id===documentId))fail('El documento no pertenece a este proyecto.',404);
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+documentId+'&select=*'))?.[0];
  if(!doc||!['Otro documento','Estudio técnico'].includes(doc.category)||!doc.path.startsWith(asada.id+'/'))fail('Documento no disponible.',404);
  if(doc.category==='Estudio técnico'||doc.size>5*1024*1024){const signed=await profileStorage('SIGN_DOWNLOAD',doc.path);const target=new URL(signed.url);target.searchParams.set('download',doc.filename);return new Response(null,{status:302,headers:{Location:target.toString(),'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer'}});}
  return new Response(await profileStorage('GET',doc.path),{headers:{'Content-Type':doc.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if(api==='panel-agreements'&&request.method==='GET'){
  const raw=url.searchParams.get('year'),y=raw&&raw!=='all'?Number(raw):null; if(y!==null&&(!Number.isInteger(y)||y<1900||y>2200))fail('Seleccione un año válido.');const q=(url.searchParams.get('q')||'').trim(),offset=Number(url.searchParams.get('offset')||0);
  if(q.length>200||!Number.isInteger(offset)||offset<0||offset>50000)fail('Revise la búsqueda.');
  let matches=[];
  for(let start=0;start<50000;start+=1000){
   const rows=await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&kind=eq.agreement&deleted=eq.false'+(y?'&year=eq.'+y:'')+'&select=id,year,kind,payload,version,created_at,updated_at&order=year.desc,created_at.desc,id.asc&offset='+start+'&limit=1000');
   matches.push(...rows.filter(r=>r.kind==='agreement'&&!r.deleted&&agreementMatches(r,q)));
   if(rows.length<1000)return json({asada,year:y,query:q,records:matches.slice(offset,offset+50).map(agreementWithProgress),total:matches.length,offset,limit:50,canEdit:who.admin||['Administración','Junta Directiva'].includes(who.role)});
  }
  fail('Seleccione un año para reducir la consulta.',413);
 }
 if(api==='panel-agreement-file'&&request.method==='GET'){
  const id=url.searchParams.get('id');if(!uuid(id))fail('Acuerdo inválido.');
  const record=(await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&id=eq.'+id+'&kind=eq.agreement&deleted=eq.false&select=id,kind,payload'))?.[0];
  if(!record||record.kind!=='agreement'||!uuid(record.payload?.documentId))fail('Este acuerdo no tiene un respaldo disponible.',404);
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+record.payload.documentId+'&select=*'))?.[0];
  if(!doc||doc.category!=='Acuerdo de Junta Directiva'||typeof doc.path!=='string'||!doc.path.startsWith(asada.id+'/'))fail('El respaldo no está disponible para este acuerdo.',404);
  return new Response(await profileStorage('GET',doc.path),{headers:{'Content-Type':doc.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 const year=Number(input?.year||url.searchParams.get('year'));if(!Number.isInteger(year)||year<1900||year>2200)fail('Seleccione un año válido.');
 const scope='asada_id=eq.'+asada.id+'&year=eq.'+year;
 if(['panel-data','panel-planning'].includes(api)&&request.method==='GET'){
  let records=[];for(let offset=0;offset<50000;offset+=1000){const rows=await sb('/rest/v1/panel_records?'+scope+(api==='panel-planning'?'&kind=in.(workplan,water)':url.searchParams.get('view')==='priorities'?'&kind=in.(movement,petty,budget,agreement,settings,payment,statement,workplan,water)':'')+'&deleted=eq.false&select=id,year,kind,payload,version,created_at,updated_at&order=created_at.asc,id.asc&limit=1000&offset='+offset);records.push(...rows);if(rows.length<1000)return json({asada,year,records:records.map(agreementWithProgress),canEdit:who.admin||['Administración','Junta Directiva'].includes(who.role),canSaveWater:who.admin||['Administración','Junta Directiva','Operación'].includes(who.role),canEditOperations:who.admin||['Administración','Junta Directiva'].includes(who.role),canCompleteOrders:who.admin||['Administración','Junta Directiva','Operación'].includes(who.role),canRestoreOutages:who.admin||['Administración','Junta Directiva','Operación'].includes(who.role)});}
  fail('Este período requiere una consulta por bloques. Contacte a Star Water.',413);
 }
 if(api==='panel-order-file'&&request.method==='GET'){
  const id=url.searchParams.get('id');if(!uuid(id))fail('Orden inválida.');
  const order=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+id+'&kind=eq.service_order&deleted=eq.false&select=payload'))?.[0];
  if(!order||!uuid(order.payload?.documentId))fail('Esta orden no tiene evidencia adjunta.',404);
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+order.payload.documentId+'&select=*'))?.[0];
  if(!doc||doc.category!=='Evidencia de trabajo'||!doc.path.startsWith(asada.id+'/'))fail('Evidencia no disponible.',404);
  return new Response(await profileStorage('GET',doc.path),{headers:{'Content-Type':doc.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if(api==='panel-order-complete'&&request.method==='POST'){
  if(!who.admin&&!['Administración','Junta Directiva','Operación'].includes(who.role))fail('Su perfil no puede finalizar órdenes.',403);
  if(!uuid(input.id)||!Number.isInteger(input.version)||input.version<1||!uuid(input.documentId))fail('Revise la orden y la fotografía.');
  const note=typeof input.resolution==='string'?input.resolution.trim():'';
  if(note.length>1500)fail('La nota del trabajo es demasiado extensa.');
  const old=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+input.id+'&kind=eq.service_order&deleted=eq.false&select=id,version,payload'))?.[0];
  if(!old)fail('La orden no está disponible.',404);
  if(old.version!==input.version)fail('Otra persona actualizó la orden. Pulse Actualizar y vuelva a intentarlo.',409);
  if(old.payload.state==='Terminada')fail('La orden ya está terminada. Solicite a la administración cualquier corrección.',409);
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+input.documentId+'&category=eq.'+encodeURIComponent('Evidencia de trabajo')+'&select=id,type'))?.[0];
  if(!doc||!['image/jpeg','image/png'].includes(doc.type))fail('Adjunte una fotografía JPG o PNG de esta ASADA.',400);
  const now=new Date().toISOString();
  const payload={...old.payload,state:'Terminada',resolution:note,documentId:doc.id,completedAt:now,completedBy:who.user.id,fieldTokenHash:'',fieldExpiresAt:'',fieldReviewedAt:'',fieldReviewedBy:''};
  const updated=await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&deleted=eq.false',{method:'PATCH',body:{payload,version:old.version+1,updated_by:who.user.id,updated_at:now},prefer:'return=representation'});
  if(!updated.length)fail('Otra persona actualizó la orden. Pulse Actualizar y vuelva a intentarlo.',409);
  return json({record:updated[0]});
 }
 if(api==='panel-outage-file'&&request.method==='GET'){
  const id=url.searchParams.get('id');if(!uuid(id))fail('Interrupción inválida.');
  const outage=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+id+'&kind=eq.service_outage&deleted=eq.false&select=payload'))?.[0];
  if(!outage||!uuid(outage.payload?.documentId))fail('Esta interrupción no tiene evidencia adjunta.',404);
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+outage.payload.documentId+'&select=*'))?.[0];
  if(!doc||doc.category!=='Evidencia de trabajo'||typeof doc.path!=='string'||!doc.path.startsWith(asada.id+'/'))fail('Evidencia no disponible.',404);
  return new Response(await profileStorage('GET',doc.path),{headers:{'Content-Type':doc.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(doc.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if(api==='panel-outage-restore'&&request.method==='POST'){
  if(!who.admin&&!['Administración','Junta Directiva','Operación'].includes(who.role))fail('Su perfil no puede confirmar el restablecimiento.',403);
  if(!uuid(input.id)||!Number.isInteger(input.version)||input.version<1||input.documentId&&!uuid(input.documentId))fail('Revise la interrupción y la fotografía.');
  const note=typeof input.note==='string'?input.note.trim():'';
  if(note.length>500)fail('La nota del restablecimiento es demasiado extensa.');
  const old=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+input.id+'&kind=eq.service_outage&deleted=eq.false&select=id,version,payload'))?.[0];
  if(!old)fail('La interrupción no está disponible.',404);
  if(old.version!==input.version)fail('Otra persona actualizó la interrupción. Pulse Actualizar y vuelva a intentarlo.',409);
  if(old.payload.state==='Restablecido')fail('Este servicio ya figura como restablecido.',409);
  const now=new Date(),parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now),part=k=>parts.find(x=>x.type===k)?.value;
  const currentDate=part('year')+'-'+part('month')+'-'+part('day'),currentTime=part('hour')+':'+part('minute');
  let endDate=currentDate,endTime=currentTime;
  if(input.endDate!==undefined||input.endTime!==undefined){
   if(typeof input.endDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)||typeof input.endTime!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.endTime))fail('Indique una fecha y hora válidas de restablecimiento.');
   const date=new Date(input.endDate+'T00:00:00Z');
   if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==input.endDate)fail('Indique una fecha válida de restablecimiento.');
   endDate=input.endDate;endTime=input.endTime;
  }
  if(endDate+'T'+endTime>currentDate+'T'+currentTime)fail('La fecha y hora de restablecimiento no pueden estar en el futuro.');
  if(endDate+'T'+endTime<old.payload.date+'T'+old.payload.time)fail('La fecha de restablecimiento no puede ser anterior al inicio. Pida a la administración revisar el registro.',409);
  let documentId=old.payload.documentId||'';
  if(input.documentId){
   const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+input.documentId+'&category=eq.'+encodeURIComponent('Evidencia de trabajo')+'&select=id,type'))?.[0];
   if(!doc||!['image/jpeg','image/png'].includes(doc.type))fail('Adjunte una fotografía JPG o PNG de esta ASADA.');
   documentId=doc.id;
  }
  const payload={...old.payload,state:'Restablecido',endDate,endTime,documentId,restoredAt:now.toISOString(),restoredBy:who.user.id,restorationNote:note};
  const updated=await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&deleted=eq.false',{method:'PATCH',body:{payload,version:old.version+1,updated_by:who.user.id,updated_at:now.toISOString()},prefer:'return=representation'});
  if(!updated.length)fail('Otra persona actualizó la interrupción. Pulse Actualizar y vuelva a intentarlo.',409);
  return json({record:updated[0]});
 }
 if(api==='panel-outage-evidence'&&request.method==='POST'){
  if(!who.admin&&!['Administración','Junta Directiva','Operación'].includes(who.role))fail('Su perfil no puede agregar evidencia.',403);
  if(!uuid(input.id)||!Number.isInteger(input.version)||input.version<1||input.documentId&&!uuid(input.documentId))fail('Revise la interrupción y la fotografía.');
  const note=typeof input.note==='string'?input.note.trim():'';
  if(note.length>500||!note&&!input.documentId)fail('Agregue una fotografía o una nota breve.');
  const old=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+input.id+'&kind=eq.service_outage&deleted=eq.false&select=id,version,payload'))?.[0];
  if(!old)fail('La interrupción no está disponible.',404);
  if(old.version!==input.version)fail('Otra persona actualizó la interrupción. Pulse Actualizar y vuelva a intentarlo.',409);
  if(old.payload.state!=='Restablecido')fail('Confirme primero que el servicio está restablecido.',409);
  let documentId=old.payload.documentId||'';
  if(input.documentId){
   const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+input.documentId+'&category=eq.'+encodeURIComponent('Evidencia de trabajo')+'&select=id,type'))?.[0];
   if(!doc||!['image/jpeg','image/png'].includes(doc.type))fail('Adjunte una fotografía JPG o PNG de esta ASADA.');
   documentId=doc.id;
  }
  const now=new Date().toISOString(),payload={...old.payload,documentId,restorationNote:note||old.payload.restorationNote||'',evidenceAt:now,evidenceBy:who.user.id};
  const updated=await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&deleted=eq.false',{method:'PATCH',body:{payload,version:old.version+1,updated_by:who.user.id,updated_at:now},prefer:'return=representation'});
  if(!updated.length)fail('Otra persona actualizó la interrupción. Pulse Actualizar y vuelva a intentarlo.',409);
  return json({record:updated[0]});
 }
 if(api==='panel-monthly'&&request.method==='GET'){
  if(url.searchParams.has('start')||url.searchParams.has('end')){
   if(who.external||!who.admin&&!['Administración','Junta Directiva'].includes(who.role))fail('El informe integral está reservado a la Administración y la Junta Directiva de la ASADA.',403);
   const {start,end}=reportDates(year,url.searchParams,fail);
   const session=url.searchParams.get('session')||'integral';if(!['first','second','integral'].includes(session))fail('Seleccione una modalidad de informe válida.');
   return json(await buildBoardReport({sb,asada,year,start,end,uuid,session}));
  }
  const month=Number(url.searchParams.get('month'));if(!Number.isInteger(month)||month<1||month>12)fail('Seleccione un mes válido.');
  const first=year+'-'+String(month).padStart(2,'0')+'-01',last=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
  const rows=await sb('/rest/v1/operation_records?asada_id=eq.'+asada.id+'&deleted=eq.false&date=gte.'+first+'&date=lte.'+last+'&select=kind,payload,reviewed_at&limit=1000');
  return json({month,waterMeasurements:rows.filter(r=>r.kind==='chlorine').length,operationalLogs:rows.filter(r=>r.kind==='log').length,qualityRecords:rows.filter(r=>r.kind==='chlorine'&&r.reviewed_at).length,limited:rows.length===1000});
 }
 if(api==='panel-history'&&request.method==='GET')return json({changes:await sb('/rest/v1/panel_changes?'+scope+'&select=id,record_id,actor,action,changed_at,current_data&order=changed_at.desc&limit=200')});
 if(api!=='panel-save'||request.method!=='POST')fail('Operación no disponible.',404);
 if(!who.admin&&!['Administración','Junta Directiva'].includes(who.role)&&!(input.kind==='water'&&who.role==='Operación'))fail('Su perfil permite consultar. La administración o la Junta pueden guardar cambios.',403);
 if(!kinds.includes(input.kind))fail('Seleccione un tipo de registro válido.');
 let old=null;if(input.id){if(!uuid(input.id)||!Number.isInteger(input.version)||input.version<1)fail('El registro no es válido.');old=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+input.id+'&deleted=eq.false&select=id,kind,version,payload'))?.[0];if(!old||old.kind!==input.kind)fail('El registro no está disponible.',404);if(old.version!==input.version)fail('Otra persona actualizó este registro. Recargue los datos antes de editarlo.',409);}
 if(input.archive&&!old)fail('Seleccione el registro que desea archivar.');
 if(input.kind==='budget'&&!input.archive){
  const historic=old?.payload.adjustments?.find(a=>a.month===11),requested=Array.isArray(input.payload?.adjustments)?input.payload.adjustments.find(a=>a?.month===11):null;
  if(Boolean(historic)!==Boolean(requested)||historic&&['month','date','delta','reference','reason'].some(k=>historic[k]!==requested[k]))fail('Noviembre se conserva solo como historial; registre nuevas modificaciones exclusivamente en junio.',409);
 }
 if(input.kind==='budget'&&old&&(old.payload.adjustments?.length||input.payload?.adjustments?.length)){
  if(input.archive)fail('La partida tiene modificaciones respaldadas. Conserve el historial y corrija la modificación si corresponde.',409);
  const prev=old.payload,next=input.payload||{};
  if(!Array.isArray(next.adjustments)||(prev.adjustments||[]).some(a=>!next.adjustments.some(n=>n?.month===a.month))||next.originalAmount!==(prev.originalAmount??prev.amount)||next.part?.trim()!==prev.part||String(next.reference||'').trim()!==String(prev.reference||'')||['service','budgetType','group'].some(k=>(next[k]||({service:'Sin clasificar',budgetType:'expense',group:'Sin clasificar'})[k])!==(prev[k]||({service:'Sin clasificar',budgetType:'expense',group:'Sin clasificar'})[k])))fail('Conserve el presupuesto original y las modificaciones registradas. Actualice únicamente el respaldo o el monto de cada modificación.',409);
 }

 let payload=input.archive?old.payload:validate(input.kind,input.kind==='project'&&old?{...input.payload,...(input.payload?.method===undefined&&old.payload.method?{method:old.payload.method}:{}),...(input.payload?.budgetPlan===undefined&&old.payload.budgetPlan?{budgetPlan:{...old.payload.budgetPlan,estimate:globalThis.SWProjectModel.totals(old.payload.budgetPlan).detailed?old.payload.budgetPlan.estimate:input.payload?.budget}}:{})}:input.payload,year,fail);
 if(!input.archive&&input.kind==='budget'){
  const transfer=payload.adjustments?.find(a=>a.month===6&&a.redirect);
  if(transfer){
   if(!old)fail('Registre primero la partida original aprobada para reasignar recursos.');
   const key=p=>JSON.stringify([p.service||'Sin clasificar',p.budgetType||(p.type==='in'?'income':'expense'),p.group||'Sin clasificar',p.part||'Administración']);
   const origin=key(payload);let paid=0,done=false;
   for(let offset=0;offset<50000;offset+=1000){
    const rows=await sb('/rest/v1/panel_records?'+scope+'&kind=in.(movement,petty)&deleted=eq.false&select=kind,payload&order=id.asc&limit=1000&offset='+offset);
    for(const r of rows){const p=r.payload;if(['movement','petty'].includes(r.kind)&&(r.kind==='petty'||p.type==='out')&&p.date>=year+'-01-01'&&p.date<=year+'-06-30'&&key(p)===origin)paid+=Math.round(p.amount*100);}
    if(rows.length<1000){done=true;break;}
   }
   if(!done)fail('No se pudo verificar el saldo de junio. Consulte a Star Water.',413);
   if(Math.round(Math.abs(transfer.delta)*100)>Math.max(0,Math.round(payload.originalAmount*100)-paid))fail('La reasignación supera el saldo original no ejecutado al 30 de junio. Revise los movimientos de la partida.');
  }
 }
 if(!input.archive&&input.kind==='service_order'&&old)payload=preserveFieldReport(payload,old.payload);
 if(!input.archive&&input.kind==='service_order'&&old?.payload.sourceCaseId)payload.sourceCaseId=old.payload.sourceCaseId;
 if(!input.archive&&input.kind==='service_order'&&payload.sourceCaseId){
  const related=(await sb('/rest/v1/subscriber_cases?asada_id=eq.'+asada.id+'&id=eq.'+payload.sourceCaseId+'&select=id'))?.[0];
  if(!related)fail('El expediente relacionado no pertenece a esta ASADA.',403);
 }
 if(!input.archive&&input.kind==='service_outage'&&old)payload={...payload,documentId:old.payload.documentId||'',restoredAt:old.payload.restoredAt||'',restoredBy:old.payload.restoredBy||'',restorationNote:old.payload.restorationNote||''};
 if(!input.archive&&['service_order','service_outage'].includes(input.kind)&&payload.pointId){
  if(!uuid(payload.pointId))fail('Seleccione un punto válido.');
  const point=(await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+payload.pointId+'&kind=eq.service_point&deleted=eq.false&select=id'))?.[0];
  if(!point)fail('El punto relacionado no está disponible para esta ASADA y año.');
 }
 if(!input.archive&&input.kind==='service_order'&&payload.documentId){
  if(!uuid(payload.documentId))fail('La evidencia adjunta no es válida.');
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+payload.documentId+'&category=eq.'+encodeURIComponent('Evidencia de trabajo')+'&select=id'))?.[0];
  if(!doc)fail('La evidencia no pertenece a esta ASADA.');
 }
 if(!input.archive&&input.kind==='service_outage'&&payload.documentId){
  if(!uuid(payload.documentId))fail('La evidencia adjunta no es válida.');
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+payload.documentId+'&category=eq.'+encodeURIComponent('Evidencia de trabajo')+'&select=id'))?.[0];
  if(!doc)fail('La evidencia no pertenece a esta ASADA.');
 }
 if(input.kind==='payment'){
  if(input.archive&&['Aprobado','Pagado'].includes(old?.payload.state))fail('Los pagos aprobados o pagados se conservan. Registre una devolución para revisión antes de archivar.',409);
  if(!input.archive){
   if(old?.payload.state==='Aprobado'&&payload.state==='Pendiente de aprobación')fail('Devuelva el pago a revisión y explique el motivo antes de volver a presentarlo.',409);
   if(old?.payload.state==='Pagado'&&payload.state!=='Pagado')fail('Un pago realizado no puede volver a pendiente.',409);
   if(old&&['Aprobado','Pagado'].includes(old.payload.state)&&['Aprobado','Pagado'].includes(payload.state)&&['date','supplier','supplierTax','invoice','concept','amount','session','sessionDate','agreement','approvalDate','approvalBy','paidDate','paymentRef'].some(k=>old.payload[k]!==payload[k]&&!(old.payload.state==='Aprobado'&&['paidDate','paymentRef'].includes(k))))fail('Para modificar un pago aprobado, devuélvalo primero a revisión. Un pago realizado conserva sus datos.',409);
   if(payload.state==='Pagado'&&(!old||!['Aprobado','Pagado'].includes(old.payload.state)))fail('Registre primero la aprobación de Junta Directiva antes de marcarlo pagado.');
   if(payload.documentId){if(!uuid(payload.documentId))fail('Adjunto inválido.');const document=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+payload.documentId+'&select=id'))?.[0];if(!document)fail('El documento no pertenece a esta ASADA.',403);}
  }
 }
 if(input.kind==='agreement'&&payload.documentId){
  if(!uuid(payload.documentId))fail('Adjunto del acuerdo inválido.');
  const document=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+payload.documentId+'&select=id,category'))?.[0];
  if(!document||document.category!=='Acuerdo de Junta Directiva')fail('El respaldo del acuerdo no pertenece a esta ASADA o no corresponde a un acuerdo.',403);
 }
 if(!input.archive&&input.kind==='quality_analysis'){
  if(!uuid(payload.documentId))fail('El documento del análisis no es válido.');
  const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+payload.documentId+'&category=eq.'+encodeURIComponent('Otro documento')+'&select=id,type'))?.[0];
  if(!doc||!['application/pdf','image/png','image/jpeg'].includes(doc.type))fail('El archivo no pertenece a esta ASADA.',403);
 }
 if(!input.archive&&input.kind==='project'){
  for(const docRef of payload.documents){
   if(!uuid(docRef.id))fail('Adjunto de proyecto inválido.');
   const doc=(await sb('/rest/v1/asada_documents?asada_id=eq.'+asada.id+'&id=eq.'+docRef.id+'&category=in.('+encodeURIComponent('Otro documento')+','+encodeURIComponent('Estudio técnico')+')&select=id,type,filename'))?.[0];
   if(!doc||doc.filename!==docRef.name||doc.type!==docRef.type)fail('El adjunto no pertenece a esta ASADA.',403);
  }
 }
 if(new TextEncoder().encode(JSON.stringify(payload)).length>(input.kind==='project'?50000:input.kind==='cash_projection'?90000:10000))fail('El registro es demasiado extenso. Reduzca las observaciones o la cantidad de fuentes.',413);
 const row={payload,updated_by:who.user.id,updated_at:new Date().toISOString()};
 let result;
 if(old){result=await sb('/rest/v1/panel_records?'+scope+'&id=eq.'+old.id+'&version=eq.'+input.version+'&deleted=eq.false',{method:'PATCH',body:{...row,version:input.version+1,deleted:input.archive===true},prefer:'return=representation'});if(!result.length)fail('Otra persona actualizó este registro. Recargue los datos antes de editarlo.',409);}
 else result=await sb('/rest/v1/panel_records',{method:'POST',body:{...row,asada_id:asada.id,year,kind:input.kind,created_by:who.user.id},prefer:'return=representation'});
 return json({record:result[0]},old?200:201);
}
function validate(kind,p,y,fail){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Revise los datos del formulario.');
 const str=(k,max=160,required=true)=>{if(typeof p[k]!=='string'||p[k].length>max||(required&&!p[k].trim()))fail('Revise el campo '+k+'.');return p[k].trim();};
 const num=(k,negative=false)=>{const n=p[k];if(typeof n!=='number'||!Number.isFinite(n)||(!negative&&n<0)||Math.abs(n)>1e12)fail('Revise el monto '+k+'.');return Math.round(n*100)/100;};
 const date=(k,rule='same')=>{const s=str(k,10),d=new Date(s+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==s||rule==='same'&&!s.startsWith(y+'-')||rule==='before'&&Number(s.slice(0,4))>y)fail('Revise la fecha '+k+' y el período del registro.');return s;};
 const classification=()=>{
  const result={};
  const choices={service:['Sin clasificar','Acueducto','Alcantarillado','Hidrantes','Protección del recurso hídrico'],budgetType:['income','expense','investment'],group:['Sin clasificar','Ingresos','Operativos','Administrativos','Financieros','Inversiones']};
  for(const [key,list] of Object.entries(choices))if(p[key]!==undefined){if(!list.includes(p[key]))fail('Revise la clasificación presupuestaria.');result[key]=p[key];}
  const type=result.budgetType||(kind==='movement'&&p.type==='in'?'income':'expense');
  if(kind==='movement'&&((p.type==='in')!==(type==='income')))fail('Las entradas corresponden a ingresos; las salidas a gastos o inversiones.');
  if(kind==='petty'&&type==='income')fail('Caja chica registra salidas, no ingresos.');
  if(result.group&&result.group!=='Sin clasificar'&&!(type==='income'?result.group==='Ingresos':type==='investment'?result.group==='Inversiones':['Operativos','Administrativos','Financieros'].includes(result.group)))fail('El grupo no corresponde al tipo de presupuesto.');
  return result;
 };

 if(kind==='cash_projection'){
  const opening=num('opening',true);
  if(!Array.isArray(p.lines)||!p.lines.length||p.lines.length>24)fail('Agregue entre 1 y 24 rubros.');
  const lines=p.lines.map(line=>{
   if(!line||!['in','out'].includes(line.type)||typeof line.label!=='string'||!line.label.trim()||line.label.length>60||!Array.isArray(line.values)||line.values.length!==12)fail('Revise el nombre y los 12 meses de cada rubro.');
   const values=line.values.map(n=>{if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1e12)fail('Revise los montos mensuales.');return Math.round(n*100)/100;});
   const notes=line.notes===undefined?Array(12).fill(''):line.notes;
   if(!Array.isArray(notes)||notes.length!==12||notes.some(note=>typeof note!=='string'||note.length>240))fail('Revise las notas mensuales de la proyección.');
   if(line.note!==undefined&&(typeof line.note!=='string'||line.note.length>3000))fail('Revise la descripción del concepto.');
   return {type:line.type,label:line.label.trim(),values,notes:notes.map(note=>note.trim()),note:(line.note||'').trim()};
  });
  return {opening,lines};
 }
 if(kind==='workplan'){
  if(p.quickNote===true)p={objective:'',indicator:'',target:'',part:'',agreement:'',note:'',...p};
  if(!['Junta Directiva','Administración','Operación'].includes(p.area))fail('Seleccione el área responsable.');
  if(!['Pendiente','En proceso','Cumplido','Cancelado'].includes(p.state))fail('Seleccione el estado de la actividad.');
  if(!['Borrador','Aprobado'].includes(p.approval))fail('Revise la aprobación del plan.');
  const progress=num('progress');if(progress>100||p.state==='Cumplido'&&progress!==100||p.state!=='Cumplido'&&progress===100)fail('El avance de 100 % corresponde al estado Cumplido.');
  const start=date('date'),due=date('due');if(due<start)fail('La fecha final no puede ser anterior al inicio.');
  const approvalDate=p.approvalDate?date('approvalDate','any'):'',agreement=str('agreement',160,false);
  if(p.approval==='Aprobado'&&(!approvalDate||!agreement))fail('Registre la fecha y referencia del acuerdo que aprueba esta actividad.');
  const activityType=p.activityType||'',time=p.time||'';
  if(activityType&&!['Reunión','Sello Regulatorio','Gestión administrativa','Trabajo operativo','Otra actividad'].includes(activityType))fail('Seleccione un tipo de actividad válido.');
  if(time&&(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))fail('Ingrese una hora válida.');
  const quickNote=p.quickNote===true,scheduled=p.scheduled!==false;
  if(!scheduled&&!quickNote)fail('Solo las notas rápidas pueden quedar sin programar.');
  return {...(activityType?{activityType}:{}),...(time?{time}:{}),...(quickNote?{quickNote:true,scheduled}:{}),objective:str('objective',500,false),title:str('title',500),indicator:str('indicator',300,false),target:str('target',300,false),area:p.area,responsible:str('responsible'),date:start,due,budget:num('budget'),part:str('part',160,false),progress,state:p.state,approval:p.approval,approvalDate,agreement,note:str('note',1500,false)};
 }
 if(kind==='water'){
  const numeric=(obj,key,max,integer=false,nullable=true)=>{const n=obj[key];if(nullable&&n===null)return null;if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>max||integer&&!Number.isInteger(n))fail('Revise el dato '+key+' del balance hídrico.');return n;};
  if(p.example===true)fail('Los ejemplos ficticios no se guardan como datos de la ASADA.');
  if(!['summer','winter'].includes(p.season))fail('Seleccione la época del escenario.');
  if(!Array.isArray(p.sources)||!p.sources.length||p.sources.length>20)fail('Ingrese entre 1 y 20 fuentes.');
  const sources=p.sources.map(source=>{if(!source||typeof source!=='object')fail('Revise las fuentes.');const name=source.name;if(typeof name!=='string'||!name.trim()||name.length>80)fail('Revise el nombre de la fuente.');const out={name:name.trim(),summer:numeric(source,'summer',1e6),winter:numeric(source,'winter',1e6)};for(const key of ['summerDate','winterDate']){const value=source[key];if(typeof value!=='string')fail('Revise la fecha de aforo.');if(value){const d=new Date(value+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)fail('Revise la fecha de aforo.');}out[key]=value;}return out;});
  const days=numeric(p,'days',366,true,false);if(days<1)fail('El período debe tener al menos un día.');
  const d={days,flows:sources.map(source=>source[p.season]),connections:numeric(p,'connections',1e6,true),average:numeric(p,'average',1e5),loss:numeric(p,'loss',95),input:numeric(p,'input',1e9),recorded:numeric(p,'recorded',1e9),reduction:numeric(p,'reduction',100,false,false),added:numeric(p,'added',1e6,true,false),improvement:numeric(p,'improvement',50,false,false)};
  if(d.connections===0||d.average===0)fail('Conexiones y consumo promedio deben ser positivos o quedar pendientes.');
  // Optional planning assumptions; legacy scenarios retain their previous calculation.
  const opt=(key,max,defaultValue=null)=>p[key]===undefined?defaultValue:numeric(p,key,max);
  const demandBasis=p.demandBasis??'connections';if(!['connections','population'].includes(demandBasis))fail('Seleccione el método de demanda.');
  const occupancy=opt('occupancy',20,3.5),perCapita=opt('perCapita',10000),climate=opt('climate',10,0),reserveHours=opt('reserveHours',168,24),peakFactor=opt('peakFactor',5,1),tankCapacity=opt('tankCapacity',1e8),tankStored=opt('tankStored',1e8);
  if(occupancy!==null&&occupancy<1||perCapita!==null&&perCapita<=0||climate===null||reserveHours!==null&&reserveHours<=0||peakFactor===null||peakFactor<1||tankStored!==null&&(tankCapacity===null||tankStored>tankCapacity))fail('Revise ocupación, dotación, clima, autonomía y volumen útil de los tanques.');
  Object.assign(d,{demandBasis,occupancy,perCapita,climate,reserveHours,peakFactor,tankCapacity,tankStored});
  const results=computeWater(d);
  return {name:str('name',120),date:date('date'),note:str('note',1000,false),season:p.season,sources,...Object.fromEntries(Object.entries(d).filter(([key])=>key!=='flows')),results,modelVersion:2};
 }
 if(kind==='settings'){
 const out={opening:num('opening',true),fund:num('fund'),note:str('note',1000,false)};
 for(const k of ['bankCash','hydrants','protection'])out[k]=p[k]===undefined||p[k]===null?null:num(k);
 const present=['bankCash','hydrants','protection'].some(k=>out[k]!==null);
 out.bankDate=present?date('bankDate'):'';
 if(p.bankVerified!==undefined&&typeof p.bankVerified!=='boolean')fail('Revise la verificación de saldos.');out.bankVerified=present&&p.bankVerified===true;
 if(out.bankCash!==null&&(out.hydrants||0)+(out.protection||0)>out.bankCash+.01)fail('Los saldos de Hidrantes y Protección no pueden superar el total consolidado de caja y bancos.');
 return out;
 }
 if(kind==='movement'){if(!['in','out'].includes(p.type))fail('Seleccione entrada o salida.');if(num('amount')<=0)fail('El monto debe ser mayor que cero.');return {date:date('date'),type:p.type,amount:num('amount'),part:str('part'),concept:str('concept',500),reference:str('reference',160,false),...classification()};}
 if(kind==='petty'){if(num('amount')<=0)fail('El monto debe ser mayor que cero.');if(typeof p.reimbursed!=='boolean')fail('Revise el reintegro.');const voucherDate=date('date'),reimbursementDate=p.reimbursed&&p.reimbursementDate?date('reimbursementDate','any'):'';if(reimbursementDate&&reimbursementDate<voucherDate)fail('La fecha del reintegro no puede ser anterior al comprobante.');return {date:voucherDate,amount:num('amount'),concept:str('concept',500),reference:str('reference',160),responsible:str('responsible'),reimbursed:p.reimbursed,...(p.part!==undefined?{part:str('part')}:{}),...classification(),...(p.reimbursementDate!==undefined||reimbursementDate?{reimbursementDate}:{}),...(p.reimbursementReference!==undefined?{reimbursementReference:p.reimbursed?str('reimbursementReference',160,false):''}:{}),...(p.notes!==undefined?{notes:str('notes',1000,false)}:{})};}
 if(kind==='budget'){
 const base={part:str('part'),amount:num('amount'),reference:str('reference',500,false),...classification()};
 if(p.adjustments===undefined&&p.originalAmount===undefined)return base;
 if(!Array.isArray(p.adjustments)||p.adjustments.length<1||p.adjustments.length>2)fail('Registre la modificación de junio; noviembre se conserva solo como historial.');
 const originalAmount=num('originalAmount'),seen=new Set(),adjustments=p.adjustments.map(a=>{
  if(!a||typeof a!=='object'||![6,11].includes(a.month)||seen.has(a.month))fail('Seleccione una modificación de junio sin duplicarla; noviembre solo se conserva como historial.');seen.add(a.month);
  if(typeof a.delta!=='number'||!Number.isFinite(a.delta)||Math.abs(a.delta)>1e12||Math.round(a.delta*100)===0)fail('Revise el monto de la modificación.');
  const dt=typeof a.date==='string'?new Date(a.date+'T12:00:00Z'):new Date(NaN);
  if(typeof a.date!=='string'||!a.date.startsWith(y+'-'+String(a.month).padStart(2,'0')+'-')||!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||Number.isNaN(dt.getTime())||dt.toISOString().slice(0,10)!==a.date)fail('La fecha debe corresponder al mes de modificación y año de la partida.');
  const text=(key,max)=>{if(typeof a[key]!=='string'||!a[key].trim()||a[key].length>max)fail('Indique el acuerdo o referencia y la justificación de la modificación.');return a[key].trim();};
  const out={month:a.month,date:a.date,delta:Math.round(a.delta*100)/100,reference:text('reference',500),reason:text('reason',1000)};
  if(a.month===6){if(a.approvalConfirmed!==true)fail('Confirme que la Junta Directiva aprobó la modificación de junio.');out.approvalConfirmed=true;}
  if(a.redirect!==undefined){
   const r=a.redirect;
   if(a.month!==6||out.delta>=0||base.budgetType==='income'||!r||typeof r!=='object'||!['Proyecto','Labor','Compra de activo','Otra prioridad'].includes(r.purpose)||!['expense','investment'].includes(r.budgetType)||!(r.budgetType==='investment'?r.group==='Inversiones':['Operativos','Administrativos','Financieros'].includes(r.group))||typeof r.part!=='string'||!r.part.trim()||r.part.length>160)fail('Revise el destino de la reasignación de junio.');
   const part=r.part.trim();
   if(r.budgetType===(base.budgetType||'expense')&&r.group===(base.group||'Sin clasificar')&&part===base.part)fail('El destino debe ser diferente de la partida de origen.');
   out.redirect={purpose:r.purpose,budgetType:r.budgetType,group:r.group,part};
  }
  return out;
 }).sort((a,b)=>a.month-b.month);
 let cents=Math.round(originalAmount*100);for(const a of adjustments){cents+=Math.round(a.delta*100);if(cents<0||cents>1e14)fail('El presupuesto vigente después de cada modificación debe ser no negativo y no superar el límite.');}
 return {...base,amount:cents/100,originalAmount,adjustments};
 }
 if(kind==='statement'){
  const result={},groups=['cash','receivables','fixed','other','liabilities','payables','equity','income','expenses'];
  for(const k of groups)result[k]=num(k,k==='equity');
  if(result.payables>result.liabilities)fail('Las cuentas por pagar no pueden superar el total de pasivos.');
  const raw=p.lines??[];if(!Array.isArray(raw)||raw.length>60)fail('Registre hasta 60 cuentas de detalle.');
  const lines=raw.map(l=>{if(!groups.includes(l?.group)||typeof l.name!=='string'||!l.name.trim()||l.name.length>100||typeof l.amount!=='number'||!Number.isFinite(l.amount)||Math.abs(l.amount)>1e12||l.group!=='equity'&&l.amount<0)fail('Revise las cuentas de detalle del estado financiero.');return {group:l.group,name:l.name.trim(),amount:Math.round(l.amount*100)/100};});
  for(const k of groups){const rows=lines.filter(l=>l.group===k);if(rows.length&&Math.abs(rows.reduce((a,l)=>a+l.amount,0)-result[k])>.011)fail('La suma de las cuentas de detalle no coincide con el monto de '+k+'.');}
  return {...result,date:date('date'),note:str('note',1000,false),...(lines.length?{lines}:{})};
 }
 if(kind==='quality_analysis'){
  if(typeof p.documentId!=='string'||!/^[-0-9a-f]{36}$/i.test(p.documentId))fail('Adjunte un análisis de agua válido.');
  const context=p.context;if(!context||typeof context!=='object'||Array.isArray(context))fail('Revise los datos de la muestra.');
  const cs=(k,max=150)=>typeof context[k]==='string'&&context[k].length<=max?context[k].trim():fail('Revise el dato '+k+'.');
  if(!['treated','raw','unknown'].includes(context.stage)||!['groundwater','surface','mixed','unknown'].includes(context.origin)||!['free','combined','unknown'].includes(context.disinfection))fail('Revise el tipo de muestra.');
  const sampleDate=context.date?cs('date',10):'';if(sampleDate){const parsed=new Date(sampleDate+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(sampleDate)||Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==sampleDate)fail('Revise la fecha de la muestra.');}
  if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>50)fail('No se identificaron resultados suficientes.');
  const rows=p.rows.map(row=>{
   const param=QUALITY_PARAMS.find(x=>x.id===row?.param);
   if(!param||typeof row.value!=='string'||!row.value.trim()||row.value.length>80||typeof row.unit!=='string'||!parameterUnits(param).includes(row.unit)||typeof row.ld!=='string'||row.ld.length>40||typeof row.source!=='string'||row.source.length>180||!Number.isInteger(row.page)||row.page<1||row.page>12)fail('Revise los resultados reconocidos.');
   return {param:param.id,value:row.value.trim(),unit:row.unit,ld:row.ld.trim(),source:row.source.trim(),page:row.page};
  });
  if(new Set(rows.map(r=>r.param)).size!==rows.length)fail('El análisis contiene parámetros duplicados.');
  if(typeof p.filename!=='string'||!p.filename.trim()||p.filename.length>160||typeof p.ocr!=='boolean'||!Array.isArray(p.warnings)||p.warnings.length>20||p.warnings.some(w=>typeof w!=='string'||w.length>180))fail('Revise los datos del archivo.');
  return {documentId:p.documentId,filename:p.filename.trim(),ocr:p.ocr,context:{name:cs('name'),sample:cs('sample',200),date:sampleDate,lab:cs('lab'),report:cs('report',100),stage:context.stage,origin:context.origin,disinfection:context.disinfection,temperature:cs('temperature',30)},rows,warnings:p.warnings};
 }
 if(kind==='project'){
  const type=str('type',80),state=str('state',80);
  if(!['Tanque','Tubería','Macromedición','Fuente de agua','Calidad del agua','Otro'].includes(type))fail('Seleccione el tipo de proyecto.');
  if(!['Idea','En estudio','Listo para financiar','En ejecución','Finalizado'].includes(state))fail('Seleccione el estado del proyecto.');
  const progress=num('progress');if(progress>100)fail('El avance debe estar entre 0 y 100 %.');
  const legacyBudget=num('budget'),budgetPlan=globalThis.SWProjectModel.normalizePlan(p.budgetPlan,fail),method=globalThis.SWProjectModel.normalizeMethod(p.method,fail),budget=globalThis.SWProjectModel.totals(budgetPlan,legacyBudget).total,secured=num('secured');if(secured>budget)fail('El financiamiento confirmado supera el presupuesto.');
  if(!Array.isArray(p.documents)||p.documents.length>12)fail('Adjunte hasta 12 documentos por proyecto.');
  const documents=p.documents.map(d=>{
   if(!d||typeof d.id!=='string'||!/^[-0-9a-f]{36}$/i.test(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.length>180||!['application/pdf','image/jpeg','image/png'].includes(d.type)||!['Estudio técnico','Presupuesto','Acuerdo de Junta','Permiso','Fotografía','Otro respaldo'].includes(d.category))fail('Revise los documentos adjuntos.');
   return {id:d.id,name:d.name.trim(),type:d.type,category:d.category};
  });
  if(new Set(documents.map(d=>d.id)).size!==documents.length)fail('Un documento está repetido.');
  if(!['Normal','Alta','Urgente'].includes(p.priority))fail('Seleccione la prioridad.');
  return {title:str('title',200),type,sector:str('sector',160),state,priority:str('priority',30),problem:str('problem',2500),solution:str('solution',2500,false),benefit:str('benefit',1500,false),scope:str('scope',2000,false),technical:str('technical',1200,false),budget,secured,funding:str('funding',800,false),responsible:str('responsible',160,false),agreement:str('agreement',500,false),permits:str('permits',1000,false),start:p.start?date('start','any'):'',target:p.target?date('target','any'):'',progress,notes:str('notes',1500,false),documents,...(method?{method}:{}),...(budgetPlan?{budgetPlan}:{})};
 }
 if(kind==='service_order'){
  if(!['Pendiente','En proceso','Terminada'].includes(p.state)||!['Normal','Prioritaria','Urgente'].includes(p.priority))fail('Revise el estado y la prioridad.');
  const sourceCaseId=p.sourceCaseId?str('sourceCaseId',36):'';
  if(sourceCaseId&&!/^[-0-9a-f]{36}$/i.test(sourceCaseId))fail('El expediente relacionado no es válido.');
  return {date:date('date'),title:str('title',300),sector:str('sector',160),responsible:str('responsible',160),due:date('due','any'),priority:p.priority,state:p.state,pointId:p.pointId?str('pointId',36):'',description:str('description',1500,false),resolution:str('resolution',1500,false),documentId:p.documentId?str('documentId',36):'',...(sourceCaseId?{sourceCaseId}:{})};
 }
 if(kind==='service_outage'){
  if(!['En curso','Restablecido'].includes(p.state))fail('Revise el estado de la interrupción.');
  const dateStart=date('date'),dateEnd=p.endDate?date('endDate','any'):'',time=str('time',5),endTime=p.endTime?str('endTime',5):'';
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||endTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime))fail('Revise la hora de la interrupción.');
  const finalState=p.state==='En curso'&&dateEnd&&endTime?'Restablecido':p.state;
  if((dateEnd&&!endTime)||(!dateEnd&&endTime)||finalState==='Restablecido'&&(!dateEnd||!endTime||dateEnd+'T'+endTime<dateStart+'T'+time))fail('Complete una fecha y hora de restablecimiento posterior al inicio.');
  const affected=num('affected');if(!Number.isInteger(affected))fail('Revise los abonados afectados.');
  return {date:dateStart,time,sector:str('sector',160),cause:str('cause',500),affected,state:finalState,endDate:dateEnd,endTime,notice:str('notice',500,false),pointId:p.pointId?str('pointId',36):'',documentId:p.documentId?str('documentId',36):'',restoredAt:typeof p.restoredAt==='string'?p.restoredAt:'',restoredBy:typeof p.restoredBy==='string'?p.restoredBy:'',restorationNote:typeof p.restorationNote==='string'?p.restorationNote:''};
 }
 if(kind==='service_point'){
  const latitude=num('latitude',true),longitude=num('longitude',true);
  if(latitude<8||latitude>12||longitude< -86||longitude> -82)fail('Revise las coordenadas en Costa Rica.');
  return {date:date('date'),name:str('name',160),type:str('type',80),sector:str('sector',160),latitude,longitude,note:str('note',1000,false)};
 }
 if(kind==='deadline'){
  if(!['Pendiente','Cumplido'].includes(p.state))fail('Revise el estado del compromiso.');
  return {date:date('date'),title:str('title',300),category:str('category',100),responsible:str('responsible',160),state:p.state,note:str('note',1000,false)};
 }
 if(kind==='asset'){const cost=num('cost'),depreciation=num('depreciation');if(depreciation>cost)fail('La depreciación acumulada no puede superar el costo.');return {code:str('code',80),name:str('name'),category:str('category'),date:date('date','before'),cost,depreciation,life:num('life'),location:str('location'),responsible:str('responsible'),state:str('state',80),...Object.fromEntries(['brand','serial','supplier','documentReference','notes'].filter(k=>p[k]!==undefined).map(k=>[k,str(k,k==='notes'?1000:160,false)]))};}
 if(kind==='payment'){
  if(!['Pendiente de aprobación','Aprobado','Devuelto para revisión','Pagado'].includes(p.state))fail('Seleccione el estado del pago.');
  const out={date:date('date'),supplier:str('supplier'),supplierTax:str('supplierTax',50,false),invoice:str('invoice',100),concept:str('concept',1000),amount:num('amount'),state:p.state,session:str('session',80,false),sessionDate:p.sessionDate?date('sessionDate','any'):'',agreement:str('agreement',80,false),approvalDate:p.approvalDate?date('approvalDate','any'):'',approvalBy:str('approvalBy',160,false),paidDate:p.paidDate?date('paidDate','any'):'',paymentRef:str('paymentRef',160,false),note:str('note',1500,false),documentId:p.documentId===undefined?'':str('documentId',36,false)};
  if(out.amount<=0)fail('El monto a pagar debe ser mayor que cero.');
  if(['Aprobado','Pagado'].includes(out.state)&&(!out.session||!out.sessionDate||!out.agreement||!out.approvalDate||!out.approvalBy||p.confirmApproval!==true))fail('Complete sesión, fecha, acuerdo y responsable; confirme que la aprobación consta en el acta.');
  if(out.state==='Pagado'&&(!out.paidDate||!out.paymentRef||out.paidDate<out.approvalDate))fail('Complete la fecha y referencia del pago; no puede ser anterior a la aprobación.');
  if(out.state==='Devuelto para revisión'&&!out.note)fail('Explique por qué se devuelve el pago para revisión.');
  if(!['Aprobado','Pagado'].includes(out.state)){out.agreement='';out.approvalDate='';out.approvalBy='';out.paidDate='';out.paymentRef='';}
  if(out.state==='Aprobado'){out.paidDate='';out.paymentRef='';}
  return out;
 }
 if(kind==='agreement'){if(!['Pendiente','En proceso','Cumplido'].includes(p.state))fail('Seleccione el estado del acuerdo.');const progress=agreementProgress(p.state);return {code:str('code',80),title:str('title',500),date:date('date'),due:date('due','any'),responsible:str('responsible'),progress,state:p.state,note:str('note',1500,false),text:p.text===undefined?'':str('text',4000,false),keywords:p.keywords===undefined?'':str('keywords',300,false),documentId:p.documentId===undefined?'':str('documentId',36,false)};}
}

