import {createHash,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {suggestedDueDate,dueFollowups,openFollowups,costaRicaToday} from './negative-followup.mjs';
const route = '/rest/v1/client_requests';
const kinds = {disponibilidad:'Disponibilidad de agua', negativa:'Negativa de agua', proyecto:'Proyecto de agua', fuente:'Inscripción de fuente o concesión', poa:'POA y presupuesto', sello:'Sello Regulatorio de Calidad'};
const statuses = ['Nuevo','En revisión','Pendiente de información','Cerrado'];
const negativeStages = ['Pendiente de revisión','Revisado por Starlen','Pendiente de elaborar el primer documento','Revisión del primer documento con el cliente','Borrador revisado por el cliente','Primer documento remitido','En seguimiento del primer documento','Borrador del segundo documento','Revisión del segundo borrador','Segundo documento enviado'];
const types = {'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'};
const negativeBundleType = 'star-water/negative-documents';
const negativeFileTypes = {'application/pdf':'JVBERi0','image/png':'iVBORw0KGgo','image/jpeg':'/9j/'};
function deleteAfter(closedAt){
  if(typeof closedAt!=='string'||!/^\d{4}-\d\d-\d\dT/.test(closedAt))return null;
  const date=new Date(closedAt);
  if(!Number.isFinite(date.getTime()))return null;
  const day=date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth()+9);
  const lastDay=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(day,lastDay));
  return date;
}
function validateNegativeDocuments(documents, PublicError) {
  if (!Array.isArray(documents) || documents.length<1 || documents.length>6) throw new PublicError(400,'Adjunte entre uno y seis documentos.');
  const slots=new Set();
  let total=0;
  for(const document of documents){
    const {slot,value,type}=document || {};
    if(![1,2,3,4,5,6].includes(slot) || slots.has(slot) || typeof value!=='string' || value.length>2796204 ||
      !Object.hasOwn(negativeFileTypes,type) || !value.startsWith(negativeFileTypes[type]) ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new PublicError(400,'Revise los documentos. Use PDF, PNG o JPG de hasta 2 MB cada uno.');
    total+=Buffer.from(value,'base64').length;
    if(total>6291456 || Buffer.from(value,'base64').length>2097152) throw new PublicError(400,'Los archivos deben pesar hasta 2 MB cada uno y 6 MB por expediente.');
    slots.add(slot);
  }
  return [...slots].sort();
}
const fields = {
  disponibilidad: ['use','operator'],
  negativa: ['operator','responseDate','reason'],
  proyecto: ['projectType','stage','units'],
  poa: ['asadaName','subscribers','financialStatements'],
  sello: ['asadaName','subscribers','financialStatements','cluster','currentStatus'],
  fuente: ['sourceProcedure','sourceType','sourceName','sourceLocation','sourceUse','sourceFlow','hasMeasurements','interestedIdentification','sourceDemand']
};
const required = {disponibilidad:'use', negativa:'operator', proyecto:'projectType'};

export async function clientRequests(api, request, {sb, owner, body, uuid, json, PublicError, storage}) {
  if(api==='client-request-public-view'&&request.method==='POST'){
    const input=await body(request,1000);
    if(!uuid(input?.id)||!/^[-_A-Za-z0-9]{43}$/.test(input?.token||''))throw new PublicError(404,'Enlace no disponible.');
    const [row]=await sb(route+'?id=eq.'+input.id+'&kind=eq.negativa&select=case_number,kind,status,details,created_at');
    const stored=row?.details?.clientAccessHash;
    const received=createHash('sha256').update(input.token).digest();
    const expected=/^[a-f0-9]{64}$/.test(stored||'')?Buffer.from(stored,'hex'):Buffer.alloc(32);
    if(!stored||!timingSafeEqual(received,expected))throw new PublicError(404,'Enlace no disponible.');
    const steps=(Array.isArray(row.details.timeline)?row.details.timeline:[]).filter(step=>step.visibility==='client').map(({date,title,note,dueDate,completedAt,voidedAt})=>({date,title,note,dueDate,completed:!!completedAt,voided:!!voidedAt}));
    const payments=(Array.isArray(row.details.payments)?row.details.payments:[]).map(({id,number,date,amount,currency,method,concept,payer,reference,voidedAt})=>({id,number,date,amount,currency,method,concept,payer,reference,voided:!!voidedAt}));
    const phone=String(row.details.phone||'').replace(/\D/g,'');
    const reference=String(row.details.caseReference||'')||'SW-'+(phone.length===11&&phone.startsWith('506')?phone.slice(3):phone||row.case_number);
    return json({reference,status:row.status,createdAt:row.created_at,summary:{name:row.details.name||'',ownerName:row.details.ownerName||'',location:row.details.location||'',operator:row.details.operator||''},steps,payments});
  }
  if (['client-request-submit','client-request-create'].includes(api) && request.method==='POST') {
    const internal=api==='client-request-create';
    if(internal) await owner();
    const input=await body(request,4250000);
    const clean=(key,max)=>typeof input?.[key]==='string' ? input[key].trim().slice(0,max) : '';
    const kind=clean('kind',20), id=clean('id',36);
    if (!uuid(id) || !Object.hasOwn(kinds,kind) || (internal ? kind!=='negativa' : input.accept!==true || kind==='negativa') || clean('website',150)) throw new PublicError(400,'Revise los datos de la consulta.');
    const details={name:clean('name',140),email:clean('email',254),phone:clean('phone',35),location:clean('location',250),ownerName:clean('ownerName',140),ownerIdentification:clean('ownerIdentification',40),description:clean('description',3000)};
    for (const field of fields[kind]) details[field]=clean(field,500);
    const validContact=details.name && (internal && !details.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) && details.location;
    if(internal) {details.intakeSource='WhatsApp · registrado por Star Water';const phone=details.phone.replace(/\D/g,'');details.caseReference='SW-'+(phone.length===11&&phone.startsWith('506')?phone.slice(3):phone);}
    const validPhone=details.phone.replace(/\D/g,'').length>=8;
    if (kind==='poa' || kind==='sello') {
      if (details.phone && !validPhone) {
        throw new PublicError(400,'El teléfono o WhatsApp debe tener al menos 8 dígitos. También puede dejarlo en blanco.');
      }
      if (!validContact || !details.asadaName ||
          !/^[1-9]\d{0,6}$/.test(details.subscribers) ||
          !['Sí','No','En preparación','No lo sé'].includes(details.financialStatements) ||
          (kind==='sello' && (!['A','B','C','D','No lo sé'].includes(details.cluster) ||
            !['Primera solicitud','Renovación','No lo sé'].includes(details.currentStatus)))) {
        throw new PublicError(400,'Revise el nombre de la ASADA, la cantidad de usuarios, la ubicación, los estados financieros y los datos de contacto.');
      }
    } else if (!validContact || !validPhone || !details.description || (required[kind] && !details[required[kind]])) {
      throw new PublicError(400,'Complete los datos de contacto y del caso.');
    }
    if (kind==='fuente' && (!details.sourceProcedure || !details.sourceType || !details.sourceUse || !details.sourceDemand || !['Sí','No'].includes(details.hasMeasurements) || (details.sourceFlow && (!Number.isFinite(Number(details.sourceFlow)) || Number(details.sourceFlow)<=0)))) throw new PublicError(400,'Complete el trámite, el tipo de fuente, el uso y la información de aforos. El caudal debe ser mayor que cero.');
    const magic={'application/pdf':'JVBERi0','image/png':'iVBORw0KGgo','image/jpeg':'/9j/'};
    const recordFiles={};
    let totalBytes=0;
    const validateFile=(value,type)=>{
      if (typeof value!=='string' || value.length>2796204 || !Object.hasOwn(types,type) || !value.startsWith(magic[type]) || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new PublicError(400,'Adjunte un archivo PDF, PNG o JPG de hasta 2 MB.');
      const bytes=Buffer.from(value,'base64').length;
      totalBytes+=bytes;
      if (bytes>2097152 || totalBytes>3145728) throw new PublicError(400,'Adjunte hasta 2 MB por archivo y 3 MB en total.');
    };
    for (const [key,column,allowed] of [['attachment','attachment',['negativa','fuente']],['sourcePlan','source_plan',['fuente']]]) {
      const value=input[key], type=clean(key+'Type',30);
      if (!value) continue;
      if (!allowed.includes(kind)) throw new PublicError(400,'Documento no permitido para este trámite.');
      validateFile(value,type);
      recordFiles[column]=value;
      recordFiles[column+'_type']=type;
    }
    if (input.documents!==undefined) {
      const documents=input.documents;
      if (kind!=='negativa' || input.attachment) throw new PublicError(400,'Documento no permitido para este trámite.');
      details.documentSlots=validateNegativeDocuments(documents,PublicError);
      recordFiles.attachment=JSON.stringify(documents.map(({slot,value,type})=>({slot,value,type})));
      recordFiles.attachment_type=negativeBundleType;
    }
    const inserted=await sb(route+'?on_conflict=id&select=case_number',{method:'POST',prefer:'resolution=ignore-duplicates,return=representation',body:{id,kind,details,...recordFiles}});
    const [record]=inserted?.length ? inserted : await sb(route+'?id=eq.'+id+'&select=case_number');
    if (!record?.case_number) throw new PublicError(503,'No pudimos recuperar el número de caso. Intente de nuevo.');
    const caseNumber=kind==='negativa'?details.caseReference:'6009-'+record.case_number;
    return json({id,caseNumber},201);
  }
  await owner();
  if(api==='client-request-deadlines'&&request.method==='GET'){
    const rows=[];
    for(let offset=0;offset<10000;offset+=500){
      const page=await sb(route+'?kind=eq.negativa&archived_at=is.null&status=neq.Cerrado&select=id,case_number,details&order=created_at.desc&limit=500&offset='+offset);
      rows.push(...page);if(page.length<500)break;
    }
    return json({alerts:dueFollowups(rows),followups:openFollowups(rows)});
  }
  if (api==='client-request-new-count' && request.method==='GET') {
    const count=await sb(route+'?status=eq.Nuevo&archived_at=is.null&select=id&limit=1',{prefer:'count=exact',count:true});
    return json({count});
  }
  const params=new URL(request.url).searchParams;
  const id=params.get('id');
  if (api==='client-request-list' && request.method==='GET') {
    const kind=params.get('kind'), folder=params.get('folder') ?? 'inbox', q=(params.get('q')||'').trim();
    if (!['inbox','archive','closed'].includes(folder)) throw new PublicError(400,'Carpeta inválida.');
    if (kind!==null && !Object.hasOwn(kinds,kind)) throw new PublicError(400,'Servicio inválido.');
    if(q.length>80||/[^\p{L}\p{N} .-]/u.test(q))throw new PublicError(400,'Revise el texto de búsqueda.');
    const limit=30, offset=Math.max(0,Math.min(100000,parseInt(params.get('offset'),10)||0));
    if (id!==null && !uuid(id)) throw new PublicError(400,'Número de caso inválido.');
    const filter=id?'&id=eq.'+id:(folder==='closed'?'&status=eq.Cerrado':'&archived_at='+(folder==='archive'?'not.is.null':'is.null')+'&status=neq.Cerrado')+
      '&order=updated_at.desc,id.desc&limit='+(limit+1)+'&offset='+offset+(q?'&search_text=ilike.*'+encodeURIComponent(q)+'*':'');
    const rows=await sb(route+'?select=id,case_number,kind,status,created_at,updated_at,details,identification,appointment,attachment_type,source_plan_type,archived_at'+(kind?'&kind=eq.'+kind:'')+filter);
    return json({rows:rows.slice(0,limit),next:rows.length>limit?offset+limit:null});
  }
  if (!uuid(id)) throw new PublicError(400,'Número de caso inválido.');
  if(api==='client-request-history-file'&&request.method==='GET'){
    const stepId=params.get('step');
    if(!(uuid(stepId)||/^[a-f0-9]{32}$/.test(stepId)))throw new PublicError(404,'Documento no disponible.');
    const [row]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=details');
    const step=row?.details?.timeline?.find(item=>item.id===stepId);
    const file=step?.documentPath?{path:step.documentPath,type:step.documentType,name:step.documentName}:
      Array.isArray(step?.documentFiles)?step.documentFiles.find(item=>item.path===params.get('path')):null;
    if(!file||!Object.hasOwn(types,file.type)||!file.path.startsWith('star-water/negative-cases/'+id+'/'+stepId+'/')&&
      !file.path.startsWith('star-water/negative-cases/'+id+'/'+stepId+'.'))throw new PublicError(404,'Documento no disponible.');
    if(!storage)throw new PublicError(503,'El almacenamiento privado no está disponible.');
    const name=String(file.name||'Documento').replace(/[\r\n]/g,' ').slice(0,120);
    return new Response(await storage('GET',file.path),{headers:{'Content-Type':file.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(name),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}});
  }
  if(api==='client-request-payment'&&request.method==='POST'){
    const input=await body(request,3000);
    const [row]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=case_number,details');
    if(!row)throw new PublicError(404,'Expediente no encontrado.');
    const payments=Array.isArray(row.details.payments)?row.details.payments:[];
    const clean=(key,max)=>typeof input?.[key]==='string'?input[key].trim().slice(0,max):'';
    let next,payment;
    if(input?.action==='void'){
      const paymentId=clean('paymentId',36),reason=clean('reason',300);
      if(!uuid(paymentId)||!reason||!payments.some(item=>item.id===paymentId&&!item.voidedAt))throw new PublicError(400,'Indique el comprobante vigente y el motivo de anulación.');
      next=payments.map(item=>item.id===paymentId?{...item,voidedAt:new Date().toISOString(),voidReason:reason}:item);
    }else if(input?.action==='add'){
      const date=clean('date',10),amount=clean('amount',20),currency=clean('currency',3),method=clean('method',30),concept=clean('concept',180),payer=clean('payer',140),reference=clean('reference',100);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!suggestedDueDate(date,'month')||date>costaRicaToday()||
        !/^[1-9]\d{0,9}(?:\.\d{1,2})?$/.test(amount)||!['CRC','USD'].includes(currency)||
        !['SINPE Móvil','Transferencia','Efectivo','Tarjeta','Otro'].includes(method)||!concept||!payer||payments.length>=100)
        throw new PublicError(400,'Revise la fecha, el monto, la moneda, la forma de pago, el concepto y quién pagó.');
      payment={id:randomUUID(),number:'SW-'+String(row.case_number).padStart(5,'0')+'-P'+String(payments.length+1).padStart(2,'0'),date,amount,currency,method,concept,payer,reference,createdAt:new Date().toISOString(),voidedAt:null};
      next=[...payments,payment];
    }else throw new PublicError(400,'Acción inválida.');
    const [saved]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=id',{method:'PATCH',prefer:'return=representation',body:{details:{...row.details,payments:next}}});
    if(!saved)throw new PublicError(404,'Expediente no encontrado.');
    return json({ok:true,payment});
  }
  if(api==='client-request-access'&&request.method==='POST'){
    const input=await body(request,1000);
    if(typeof input.enabled!=='boolean')throw new PublicError(400,'Indique si desea habilitar el enlace.');
    const [row]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=details');
    if(!row)throw new PublicError(404,'Expediente no encontrado.');
    const token=input.enabled?randomBytes(32).toString('base64url'):null;
    const details={...row.details,clientAccessHash:token?createHash('sha256').update(token).digest('hex'):null};
    await sb(route+'?id=eq.'+id+'&kind=eq.negativa',{method:'PATCH',body:{details}});
    return json({ok:true,token});
  }
  if(api==='client-request-timeline'&&request.method==='POST'){
    const input=await body(request,4250000);
    const hasDocument=input?.document!==undefined;
    const [row]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=details'+(hasDocument?',attachment,attachment_type':''));
    if(!row)throw new PublicError(404,'Expediente no encontrado.');
    const timeline=Array.isArray(row.details.timeline)?row.details.timeline:[];
    const clean=(key,max)=>typeof input[key]==='string'?input[key].trim().slice(0,max):'';
    const action=clean('action',20),stepId=clean('stepId',36);
    let next,storedPath;
    if(action==='complete'||action==='void'){
      if(hasDocument)throw new PublicError(400,'No adjunte un archivo al cambiar una gestión anterior.');
      if(!(uuid(stepId)||/^[a-f0-9]{32}$/.test(stepId))||!timeline.some(step=>step.id===stepId))throw new PublicError(404,'Gestión no encontrada.');
      if(action==='void'){
        const reason=clean('reason',300);
        if(!reason||timeline.some(step=>step.id===stepId&&step.voidedAt))throw new PublicError(400,'Indique un motivo para anular una gestión vigente.');
        next=timeline.map(step=>step.id===stepId?{...step,voidedAt:new Date().toISOString(),voidReason:reason}:step);
      }else next=timeline.map(step=>step.id===stepId&&!step.voidedAt?{...step,completedAt:step.completedAt?null:new Date().toISOString()}:step);
    }else if(action==='add'){
      const date=clean('date',10),title=clean('title',150),note=clean('note',2000),term=clean('term',20),dueDate=clean('dueDate',10),visibility=clean('visibility',10);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!suggestedDueDate(date,'month')||!title||!['none','month','business30','custom'].includes(term)||!['client','internal'].includes(visibility)||
        (term==='none'&&dueDate)||(term!=='none'&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!suggestedDueDate(dueDate,'month')||dueDate<date)))throw new PublicError(400,'Revise la fecha, el plazo y el detalle de la gestión.');
      if(timeline.length>=100)throw new PublicError(409,'El expediente llegó al límite de gestiones.');
      const step={id:randomUUID(),date,title,note,term,dueDate,visibility,createdAt:new Date().toISOString(),completedAt:null};
      if(hasDocument){
        const recipient=clean('recipient',50);
        if(!['AyA','ASADA','Municipalidad','ARESEP','Dirección de Aguas (MINAE)','Otra entidad'].includes(recipient)||!dueDate)
          throw new PublicError(400,'Seleccione la entidad destinataria y una fecha de seguimiento para el documento enviado.');
        validateNegativeDocuments([{slot:1,type:input.document?.type,value:input.document?.value}],PublicError);
        if(!storage)throw new PublicError(503,'El almacenamiento privado no está disponible.');
        step.recipient=recipient;
        step.documentName=typeof input.document?.name==='string'?input.document.name.replace(/[\r\n]/g,' ').trim().slice(0,120):'Documento enviado';
        step.documentType=input.document.type;
        storedPath='star-water/negative-cases/'+id+'/'+step.id+'.'+types[step.documentType];
        step.documentPath=storedPath;
      }
      next=[...timeline,step];
    }else throw new PublicError(400,'Acción inválida.');
    const details={...row.details,timeline:next};
    if(storedPath)await storage('POST',storedPath,Buffer.from(input.document.value,'base64'),input.document.type);
    try{await sb(route+'?id=eq.'+id+'&kind=eq.negativa',{method:'PATCH',body:{details}});}
    catch(error){if(storedPath)try{await storage('DELETE',storedPath);}catch{}throw error;}
    return json({ok:true,timeline:next});
  }
  if (api==='client-request-edit' && request.method==='POST') {
    const input=await body(request,12000);
    const clean=(key,max)=>typeof input?.[key]==='string'?input[key].trim().slice(0,max):'';
    const changes={name:clean('name',140),phone:clean('phone',35),email:clean('email',254),location:clean('location',250),ownerName:clean('ownerName',140),ownerIdentification:clean('ownerIdentification',40),operator:clean('operator',500),responseDate:clean('responseDate',30),reason:clean('reason',500),description:clean('description',3000)};
    if(!changes.name || changes.phone.replace(/\D/g,'').length<8 || !changes.location || !changes.operator || !changes.description ||
      (changes.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) ||
      (changes.responseDate&&!/^\d{4}-\d{2}-\d{2}$/.test(changes.responseDate))) throw new PublicError(400,'Complete el nombre, teléfono, ubicación, entidad y detalle. Revise la fecha y el correo.');
    const [row]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=details');
    if(!row)throw new PublicError(404,'Expediente no encontrado.');
    const details={...row.details,...changes};
    const [saved]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=id',{method:'PATCH',prefer:'return=representation',body:{details}});
    if(!saved)throw new PublicError(404,'Expediente no encontrado.');
    return json({ok:true,details});
  }
  if (api==='client-request-document-remove' && request.method==='POST') {
    const input=await body(request,1000),slot=input?.slot;
    if(!Number.isInteger(slot)||slot<1||slot>6)throw new PublicError(400,'Seleccione un documento válido.');
    const [row]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=details,attachment,attachment_type');
    if(!row)throw new PublicError(404,'Expediente no encontrado.');
    if((row.details?.timeline||[]).some(step=>step.documentSlot===slot||step.documentSlots?.includes(slot)))throw new PublicError(409,'Este documento respalda una gestión del historial y no se puede quitar.');
    const existing=row.attachment_type===negativeBundleType?JSON.parse(row.attachment||'[]'):
      row.attachment&&Object.hasOwn(types,row.attachment_type)?[{slot:1,value:row.attachment,type:row.attachment_type}]:[];
    if(!existing.some(document=>document.slot===slot))throw new PublicError(404,'Documento no encontrado. Actualice el expediente.');
    const remaining=existing.filter(document=>document.slot!==slot);
    const [saved]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=id',{method:'PATCH',prefer:'return=representation',body:{attachment:remaining.length?JSON.stringify(remaining):null,attachment_type:remaining.length?negativeBundleType:null,details:{...row.details,documentSlots:remaining.map(document=>document.slot)}}});
    if(!saved)throw new PublicError(404,'Expediente no encontrado.');
    return json({ok:true});
  }
  if (api==='client-request-documents' && request.method==='POST') {
    const input=await body(request,4250000);
    const incoming=input?.documents;
    validateNegativeDocuments(incoming,PublicError);
    if(incoming.reduce((total,document)=>total+Buffer.from(document.value,'base64').length,0)>3145728) throw new PublicError(400,'Guarde hasta 3 MB de documentos por vez.');
    const [row]=await sb(route+'?id=eq.'+id+'&select=kind,details,attachment,attachment_type');
    if(!row || row.kind!=='negativa') throw new PublicError(404,'Caso no encontrado.');
    if(incoming.some(document=>document.slot<1||document.slot>6))throw new PublicError(400,'Espacio de documento inválido.');
    if(incoming.some(document=>(row.details?.timeline||[]).some(step=>step.documentSlot===document.slot||step.documentSlots?.includes(document.slot))))throw new PublicError(409,'Un documento de este espacio respalda una gestión anterior. Conserve ese archivo y use otro espacio.');
    const existing=row.attachment_type===negativeBundleType ? JSON.parse(row.attachment || '[]') :
      row.attachment && Object.hasOwn(types,row.attachment_type) ? [{slot:1,value:row.attachment,type:row.attachment_type}] : [];
    const updated=[...new Map([...existing,...incoming].map(document=>[document.slot,document])).values()].sort((a,b)=>a.slot-b.slot);
    const slots=validateNegativeDocuments(updated,PublicError);
    let timeline=Array.isArray(row.details.timeline)?row.details.timeline:[];
    const storedFiles=[];
    if(input.submission!==undefined){
      const submission=input.submission;
      const recipient=typeof submission?.recipient==='string'?submission.recipient.trim():'';
      const date=typeof submission?.date==='string'?submission.date.trim():'';
      const dueDate=typeof submission?.dueDate==='string'?submission.dueDate.trim():'';
      const note=typeof submission?.note==='string'?submission.note.trim():'';
      if(!['AyA','ASADA','Municipalidad','ARESEP','Dirección de Aguas (MINAE)','Otra entidad'].includes(recipient)||
        !/^\d{4}-\d{2}-\d{2}$/.test(date)||!suggestedDueDate(date,'month')||
        !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!suggestedDueDate(dueDate,'month')||dueDate<date||note.length>1000)
        throw new PublicError(400,'Indique la entidad, la fecha del envío y la próxima fecha de seguimiento.');
      if(timeline.length>=100)throw new PublicError(409,'El expediente llegó al límite de gestiones.');
      if(!storage)throw new PublicError(503,'El almacenamiento privado no está disponible.');
      const stepId=randomUUID();
      for(const document of incoming)storedFiles.push({path:'star-water/negative-cases/'+id+'/'+stepId+'/'+randomUUID()+'.'+types[document.type],type:document.type,name:'Documento enviado '+document.slot+'.'+types[document.type],value:document.value});
      timeline=[...timeline,{id:stepId,date,title:'Documento enviado a '+recipient,note,recipient,documentFiles:storedFiles.map(({path,type,name})=>({path,type,name})),term:'custom',dueDate,visibility:'internal',createdAt:new Date().toISOString(),completedAt:null}];
    }
    const uploaded=[];
    try{
      for(const file of storedFiles){await storage('POST',file.path,Buffer.from(file.value,'base64'),file.type);uploaded.push(file.path);}
      const [saved]=await sb(route+'?id=eq.'+id+'&kind=eq.negativa&select=id',{method:'PATCH',prefer:'return=representation',body:{attachment:JSON.stringify(updated),attachment_type:negativeBundleType,details:{...row.details,documentSlots:slots,timeline}}});
      if(!saved) throw new PublicError(404,'Caso no encontrado.');
    }catch(error){for(const path of uploaded)try{await storage('DELETE',path);}catch{}throw error;}
    return json({ok:true,documentSlots:slots});
  }
  if (api==='client-request-archive' && request.method==='POST') {
    const input=await body(request);
    if (typeof input.archived!=='boolean') throw new PublicError(400,'Indique si desea archivar o devolver la solicitud.');
    const [record]=await sb(route+'?id=eq.'+id+'&select=id,archived_at',{
      method:'PATCH',prefer:'return=representation',
      body:{archived_at:input.archived?new Date().toISOString():null}
    });
    if (!record) throw new PublicError(404,'Caso no encontrado.');
    return json({archived:record.archived_at!==null});
  }
  if (api==='client-request-delete' && request.method==='POST') {
    const input=await body(request);
    const reference=typeof input?.reference==='string' && /^6009-([1-9][0-9]{0,17})$/.exec(input.reference);
    if (!reference) throw new PublicError(400,'Confirme el número de la solicitud que desea eliminar.');
    const [record]=await sb(route+'?id=eq.'+id+'&case_number=eq.'+reference[1]+'&select=status,details');
    if(!record)throw new PublicError(404,'Expediente no encontrado.');
    const eligible=record.status==='Cerrado'&&deleteAfter(record.details?.closedAt);
    if(!eligible||eligible.getTime()>Date.now())throw new PublicError(409,'Este expediente solo se puede eliminar nueve meses después de cerrarlo.');
    const files=new Set();
    for(const step of Array.isArray(record.details?.timeline)?record.details.timeline:[]){
      for(const path of [step.documentPath,...(Array.isArray(step.documentFiles)?step.documentFiles.map(file=>file.path):[])]){
        if(typeof path==='string'&&path.startsWith('star-water/negative-cases/'+id+'/'))files.add(path);
      }
    }
    const rows=await sb(route+'?id=eq.'+id+'&case_number=eq.'+reference[1]+'&status=eq.Cerrado&details->>closedAt=eq.'+encodeURIComponent(record.details.closedAt)+'&select=id',{
      method:'DELETE',prefer:'return=representation'
    });
    if (!rows?.length) throw new PublicError(409,'El expediente cambió de estado. Actualice la bandeja.');
    const cleanup=storage?await Promise.allSettled([...files].map(path=>storage('DELETE',path))):[];
    return json({ok:true,cleanupWarning:cleanup.some(result=>result.status==='rejected')||(!storage&&files.size>0)});
  }
  if (api==='client-request-update' && request.method==='POST') {
    const input=await body(request);
    const appointment=input.appointment ? new Date(input.appointment) : null;
    const [record]=await sb(route+'?id=eq.'+id+'&select=kind,status,details');
    if(!record)throw new PublicError(404,'Caso no encontrado.');
    const allowed=record.kind==='negativa'?[...statuses,...negativeStages]:statuses;
    const note=input.workflowNote;
    if (!allowed.includes(input.status) || (appointment && !Number.isFinite(appointment.getTime())) ||
      (record.kind==='negativa' && (typeof note!=='string'||note.length>1200)) ||
      (record.kind!=='negativa' && note!==undefined)) throw new PublicError(400,'Revise el estado, la nota y la fecha.');
    const changes={status:input.status,appointment:record.kind==='negativa'?null:appointment?.toISOString()||null};
    const details={...record.details};
    if(record.kind==='negativa')details.workflowNote=note.trim();
    if(input.status==='Cerrado')details.closedAt=record.status==='Cerrado'&&deleteAfter(details.closedAt)?details.closedAt:new Date().toISOString();
    else delete details.closedAt;
    changes.details=details;
    const rows=await sb(route+'?id=eq.'+id+'&select=id',{method:'PATCH',prefer:'return=representation',body:changes});
    if (!rows?.length) throw new PublicError(404,'Caso no encontrado.');
    return json({ok:true,closedAt:details.closedAt||null});
  }
  if (api==='client-request-file' && request.method==='GET') {
    const file=new URL(request.url).searchParams.get('document');
    const slot=file?.match(/^negativa-([1-6])$/);
    if (file!==null && file!=='plano' && !slot) throw new PublicError(404,'Documento no disponible.');
    const column=file==='plano'?'source_plan':'attachment';
    const [row]=await sb(route+'?id=eq.'+id+'&select=kind,'+column+','+column+'_type');
    let value=row?.[column], type=row?.[column+'_type'];
    if (slot && row?.kind==='negativa' && type===negativeBundleType) {
      const document=JSON.parse(value).find(item=>item.slot===Number(slot[1]));
      value=document?.value;
      type=document?.type;
    } else if (slot) {
      throw new PublicError(404,'Documento no disponible.');
    }
    if (!value || !Object.hasOwn(types,type)) throw new PublicError(404,'Documento no disponible.');
    const filename=slot?['respuesta','solicitud-original','respaldo','adicional-1','adicional-2','adicional-3'][Number(slot[1])-1]:file==='plano'?'plano':row.kind==='fuente'?'aforos':'respuesta';
    return new Response(Buffer.from(value,'base64'),{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Disposition':'attachment; filename="'+filename+'.'+types[type]+'"' }});
  }
  throw new PublicError(404,'Acción no disponible.');
}
