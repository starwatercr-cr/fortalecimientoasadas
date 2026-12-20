const types={disponibilidad:'Disponibilidad de agua',negativa:'Negativa de agua',proyecto:'Proyecto de agua',fuente:'Inscripción de fuente o concesión',poa:'POA y presupuesto para ASADAS',sello:'Sello Regulatorio de Calidad'};
const negativeStages=['Pendiente de revisión','Revisado por Starlen','Pendiente de elaborar el primer documento','Revisión del primer documento con el cliente','Borrador revisado por el cliente','Primer documento remitido','En seguimiento del primer documento','Borrador del segundo documento','Revisión del segundo borrador','Segundo documento enviado'];
const labels={asadaName:'Nombre de la ASADA',subscribers:'Número de usuarios',financialStatements:'Estados financieros actualizados',cluster:'Clúster',currentStatus:'Tipo de solicitud',name:'Nombre de contacto',email:'Correo',phone:'Teléfono',location:'Ubicación',ownerName:'Nombre de la persona propietaria',ownerIdentification:'Identificación de la persona propietaria',legacyIdentification:'Identificación registrada anteriormente',description:'Consulta',intakeSource:'Origen del caso',use:'Uso previsto',operator:'Operador o entidad',responseDate:'Fecha de respuesta',reason:'Motivo',projectType:'Tipo de proyecto',stage:'Etapa',units:'Unidades',sourceProcedure:'Trámite',sourceType:'Tipo de fuente',sourceName:'Nombre de la fuente',sourceLocation:'Coordenadas o enlace de ubicación',sourceUse:'Uso previsto del agua',sourceFlow:'Caudal solicitado (L/s)',hasMeasurements:'Cuenta con aforos',interestedIdentification:'Cédula de la persona interesada',sourceDemand:'Detalle del aprovechamiento'};
const list=document.getElementById('requests'), notice=document.getElementById('status'), more=document.getElementById('more');
const params=new URLSearchParams(location.search);
const requested=params.get('caso');
const serviceFilter=['poa','sello','todos'].includes(params.get('servicio')) ? (params.get('servicio')==='todos'?null:params.get('servicio')) : 'negativa';
const archiveFolder=params.get('carpeta')==='archivadas';
function folderLink(archived,allServices=false){
  const query=new URLSearchParams();
  if(allServices)query.set('servicio','todos');
  else if(serviceFilter && serviceFilter!=='negativa')query.set('servicio',serviceFilter);
  else if(!serviceFilter)query.set('servicio','todos');
  if(archived)query.set('carpeta','archivadas');
  return '/solicitudes-clientes.html'+(query.size?'?'+query:'');
}
const inboxLink=document.getElementById('requests-inbox-link');
const archiveLink=document.getElementById('requests-archive-link');
inboxLink.href=folderLink(false);
archiveLink.href=folderLink(true);
(archiveFolder?archiveLink:inboxLink).setAttribute('aria-current','page');
if(archiveFolder)document.getElementById('inbox-title').textContent='Archivadas';
if(serviceFilter && serviceFilter!=='negativa'){
  document.title=(serviceFilter==='poa'?'Solicitudes de POA y presupuesto':'Solicitudes de Sello Regulatorio')+' | Star Water';
  document.getElementById('requests-title').textContent=serviceFilter==='poa'?'Solicitudes de POA y presupuesto':'Solicitudes de Sello Regulatorio';
  document.querySelector('.requests-new-case').hidden=true;
  const allRequests=document.getElementById('all-requests');
  allRequests.href=folderLink(archiveFolder,true);
}else if(!serviceFilter){
  document.title='Todas las solicitudes | Star Water';
  document.getElementById('requests-title').textContent='Todas las solicitudes';
  document.querySelector('.requests-new-case').hidden=true;
  document.getElementById('all-requests').textContent='Ver negativas de agua';
  document.getElementById('all-requests').href=archiveFolder?'/solicitudes-clientes.html?carpeta=archivadas':'/solicitudes-clientes.html';
}
const search=document.getElementById('request-search');
const detail=document.getElementById('request-detail');
const placeholder=document.getElementById('request-placeholder');
const entries=[];
const emptyNotice=archiveFolder?'No hay solicitudes archivadas.':'No hay solicitudes en la bandeja.';
let offset=0, selected=null;

const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const formatDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4):value||'';
function deletionDate(row){
  if(row.status!=='Cerrado'||!row.details?.closedAt)return null;
  const date=new Date(row.details.closedAt);
  if(!Number.isFinite(date.getTime()))return null;
  const day=date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth()+9);
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(day,last));
  return date;
}
function caseReference(row){
  if(row.kind==='negativa'&&row.details?.caseReference)return row.details.caseReference;
  const phone=String(row.details?.phone||'').replace(/\D/g,'');
  return row.kind==='negativa'&&phone?'SW-'+(phone.length===11&&phone.startsWith('506')?phone.slice(3):phone):'6009-'+row.case_number;
}
function setBadge(badge,state){
  badge.textContent=state;
  badge.dataset.state=state;
}
function select(entry,focus=false){
  if(selected){
    selected.button.removeAttribute('aria-current');
    selected.article.hidden=true;
  }
  selected=entry;
  if(!entry.article) entry.article=render(entry);
  entry.article.hidden=false;
  entry.button.setAttribute('aria-current','true');
  placeholder.hidden=true;
  if(focus) entry.article.querySelector('h2').focus({preventScroll:!matchMedia('(max-width: 740px)').matches});
}
function filter(){
  const query=normalize(search.value);
  for(const entry of entries) entry.item.hidden=!entry.key.includes(query);
  return entries.some(entry=>!entry.item.hidden);
}
function removeEntry(entry){
  const index=entries.indexOf(entry);
  if(index!==-1)entries.splice(index,1);
  entry.item.remove();
  if(selected===entry){
    selected=null;
    detail.replaceChildren(placeholder);
    placeholder.hidden=false;
    const next=entries.find(other=>!other.item.hidden);
    if(next)select(next);
  }
}
function add(row){
  const item=document.createElement('li'), button=document.createElement('button');
  item.className='requests-list-item';
  button.type='button';
  button.className='requests-entry';
  const title=document.createElement('strong'), meta=document.createElement('span'), badge=document.createElement('span');
  title.textContent=row.details?.asadaName||row.details?.name||types[row.kind];
  meta.className='requests-entry-meta';
  meta.textContent=caseReference(row)+' · '+types[row.kind]+' · Actualizado '+new Date(row.updated_at||row.created_at).toLocaleDateString('es-CR',{timeZone:'America/Costa_Rica'});
  badge.className='requests-badge';
  setBadge(badge,row.status);
  button.append(title,meta,badge);
  item.append(button);
  const actions=document.createElement('div');
  actions.className='requests-entry-actions';
  item.append(actions);
  if(!archiveFolder){
    const archiveButton=document.createElement('button');
    archiveButton.type='button';
    archiveButton.className='requests-entry-archive';
    archiveButton.textContent='Archivar';
    archiveButton.setAttribute('aria-label','Archivar expediente '+caseReference(row));
    actions.append(archiveButton);
    archiveButton.addEventListener('click',async()=>{
      archiveButton.disabled=true;
      notice.textContent='Archivando '+caseReference(row)+'…';
      try{
        await api('archive?id='+encodeURIComponent(row.id),{archived:true});
        if(requested){location.assign(folderLink(false));return;}
        removeEntry(entry);
        notice.textContent='Expediente '+caseReference(row)+' archivado. Puede encontrarlo en Archivadas.';
      }catch(error){notice.textContent=error.message||'No se pudo archivar el expediente.';archiveButton.disabled=false;}
    });
  }
  let closeButton;
  function addCloseButton(){
    closeButton=document.createElement('button');
    closeButton.type='button';closeButton.className='requests-entry-close';closeButton.textContent='Cerrar';
    closeButton.setAttribute('aria-label','Cerrar expediente '+caseReference(row));
    actions.append(closeButton);
    closeButton.addEventListener('click',async()=>{
      closeButton.disabled=true;
      notice.textContent='Cerrando '+caseReference(row)+'…';
      try{
        const note=row.kind==='negativa' ? {workflowNote:selected===entry?entry.article.querySelector('[data-followup]').elements.workflowNote.value:row.details?.workflowNote||''} : {};
        const result=await api('update?id='+encodeURIComponent(row.id),{status:'Cerrado',...note});
        row.status='Cerrado';row.details={...row.details,closedAt:result.closedAt};
        if(row.kind==='negativa')row.details.workflowNote=note.workflowNote.trim();
        setBadge(entry.badge,'Cerrado');
        if(entry.article){
          setBadge(entry.article.querySelector('[data-detail-status]'),'Cerrado');
          entry.article.querySelector('[data-followup]').elements.status.value='Cerrado';
        }
        entry.refreshActions();
        entry.refreshDetail?.();
        notice.textContent='Expediente '+caseReference(row)+' cerrado. Podrá eliminarlo desde el '+deletionDate(row).toLocaleDateString('es-CR',{timeZone:'UTC'})+'.';
      }catch(error){notice.textContent=error.message||'No se pudo cerrar el expediente.';closeButton.disabled=false;}
    });
  }
  if(row.status!=='Cerrado')addCloseButton();
  const deleteButton=document.createElement('button');
  deleteButton.type='button';deleteButton.className='requests-entry-delete';deleteButton.textContent='Eliminar';
  actions.append(deleteButton);
  function updateDeleteButton(){
    const eligible=deletionDate(row);
    deleteButton.disabled=!eligible||eligible.getTime()>Date.now();
    deleteButton.title=!eligible?(row.status==='Cerrado'?'Abra el expediente y guarde el cierre para iniciar los nueve meses.':'Cierre el expediente para iniciar los nueve meses.'):deleteButton.disabled?'Disponible desde el '+eligible.toLocaleDateString('es-CR',{timeZone:'UTC'}):'Eliminar definitivamente';
    deleteButton.setAttribute('aria-label','Eliminar expediente '+caseReference(row)+(deleteButton.disabled?' · '+deleteButton.title:''));
  }
  updateDeleteButton();
  deleteButton.addEventListener('click',async()=>{
    if(deleteButton.disabled)return;
    const reference='6009-'+row.case_number;
    if(!window.confirm('¿Eliminar definitivamente '+caseReference(row)+' (registro interno '+reference+')? Se borrarán sus datos y adjuntos. Esta acción no se puede deshacer.'))return;
    deleteButton.disabled=true;
    notice.textContent='Eliminando '+caseReference(row)+'…';
    try{
      const result=await api('delete?id='+encodeURIComponent(row.id),{reference});
      if(requested){location.assign(folderLink(archiveFolder));return;}
      removeEntry(entry);
      notice.textContent='Expediente '+caseReference(row)+' eliminado.'+(result.cleanupWarning?' Revise los archivos privados: algunos no se pudieron borrar.':'');
    }catch(error){notice.textContent=error.message||'No se pudo eliminar el expediente.';updateDeleteButton();}
  });
  list.append(item);
  const entry={row,item,button,badge,key:normalize(title.textContent+' '+meta.textContent+' '+(row.details?.name||'')+' '+(row.details?.location||'')+' 6009-'+row.case_number)};
  entry.refreshActions=()=>{
    if(row.status==='Cerrado')closeButton?.remove();
    else if(!closeButton?.isConnected)addCloseButton();
    updateDeleteButton();
  };
  entries.push(entry);
  button.addEventListener('click',()=>select(entry,true));
}
let searchTimer,loadGeneration=0;
search.addEventListener('input',()=>{
  clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{
    loadGeneration++;entries.length=0;selected=null;offset=0;list.replaceChildren();
    detail.replaceChildren(placeholder);placeholder.hidden=false;
    load();
  },250);
});

async function api(action, input){
  const response=await fetch('/api/client-request-'+action,input ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)} : {});
  const result=await response.json();
  if(!response.ok) throw Error(result.error);
  return result;
}
const negativeFields=['negativeResponse','originalRequest','supportingDocument','additionalDocument1','additionalDocument2','additionalDocument3'];
async function selectedDocuments(form){
  const documents=negativeFields.flatMap((field,index)=>{
    const file=form.elements[field]?.files?.[0];
    return file ? [{slot:index+1,file}] : [];
  });
  if(documents.some(({file})=>file.size>2097152) || documents.reduce((total,{file})=>total+file.size,0)>3145728)
    throw Error('Los archivos deben pesar hasta 2 MB cada uno y 3 MB en total.');
  const readFile=file=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
  return Promise.all(documents.map(async({slot,file})=>({slot,type:file.type,value:await readFile(file)})));
}
const newForm=document.getElementById('requests-new-form');
const newStatus=document.getElementById('requests-new-status');
let newCaseId;
newForm.addEventListener('input',()=>{if(!newForm.querySelector('button[type=submit]').disabled)newCaseId=undefined;});
newForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const save=newForm.querySelector('button[type=submit]');
  if(save.disabled)return;
  save.disabled=true;
  newStatus.textContent='Guardando expediente…';
  try{
    newCaseId ||= crypto.randomUUID();
    const data=new FormData(newForm);
    negativeFields.forEach(field=>data.delete(field));
    const documents=await selectedDocuments(newForm);
    const input={...Object.fromEntries(data),id:newCaseId};
    if(documents.length) input.documents=documents;
    const result=await api('create',input);
    location.assign('/solicitudes-clientes.html?caso='+encodeURIComponent(result.id));
  }catch(error){newStatus.textContent=error.message||'No se pudo guardar el caso.';save.disabled=false;}
});

let poaAssets;

function loadPoaScript(url, ready){
  if(ready())return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=url;
    script.onload=()=>ready()?resolve():reject(Error('El generador del PDF no está disponible.'));
    script.onerror=()=>{script.remove();reject(Error('No se pudo cargar el generador del PDF.'));};
    document.head.append(script);
  });
}

let reportAssets;
async function getReportAssets(){
  reportAssets ||= Promise.all([
    loadPoaScript('/assets/jspdf.umd.min.js',()=>window.jspdf?.jsPDF),
    loadPoaScript('/assets/minutes-fonts.js',()=>window.SWMinutesFonts),
    fetch('/assets/logo.png').then(async response=>{
      if(!response.ok)throw Error('No se pudo cargar el logo.');
      const blob=await response.blob();
      return new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(Error('No se pudo leer el logo.'));
        reader.readAsDataURL(blob);
      });
    })
  ]).catch(error=>{reportAssets=undefined;throw error;});
  const [,,logo]=await reportAssets;
  return {jsPDF:window.jspdf.jsPDF,fonts:window.SWMinutesFonts,logo};
}

function makeNegativeReport(row,mode,{jsPDF,fonts,logo}){
  const doc=new jsPDF({format:'a4',unit:'mm',compress:true,putOnlyUsedFonts:true});
  for(const [style,key] of [['normal','regular'],['bold','semibold']]){
    const file='SW-report-'+style+'.ttf';
    doc.addFileToVFS(file,fonts[key]);
    doc.addFont(file,'SWReport',style);
  }
  const W=210,H=297,M=18,AW=W-2*M;
  const ink=[20,55,70],muted=[75,101,113],teal=[8,110,115];
  const clean=value=>String(value??'').normalize('NFC').replace(/[\x00-\x09\x0B-\x1F\x7F]/g,' ').trim();
  const date=value=>value?new Date(value).toLocaleString('es-CR',{timeZone:'America/Costa_Rica',dateStyle:'medium',timeStyle:'short'}):'';
  let y=46;
  const font=(size=10,bold=false,color=ink)=>{
    doc.setFont('SWReport',bold?'bold':'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const header=()=>{
    doc.setFillColor(14,53,64);
    doc.rect(0,0,W,29,'F');
    doc.addImage(logo,'PNG',M,8,49,49*128/452);
    font(8,true,[113,221,208]);
    doc.text(mode==='full'?'EXPEDIENTE INTERNO':'RESUMEN DEL EXPEDIENTE',W-M,17,{align:'right'});
  };
  const ensure=height=>{if(y+height>H-22){doc.addPage();header();y=43;}};
  const write=(content,{size=10,bold=false,color=ink,gap=3}={})=>{
    font(size,bold,color);
    const lines=doc.splitTextToSize(String(content),AW);
    const step=size*.48;
    for(let index=0;index<lines.length;){
      ensure(step+gap);
      const room=Math.max(1,Math.floor((H-22-y-gap)/step));
      const part=lines.slice(index,index+room);
      font(size,bold,color);
      doc.text(part,M,y,{lineHeightFactor:1.28});
      y+=part.length*step;
      index+=part.length;
      if(index<lines.length){doc.addPage();header();y=43;}
    }
    y+=gap;
  };
  const field=(label,value)=>{
    if(value===undefined||value===null||String(value).trim()==='')return;
    write(label,{size:8.3,bold:true,color:teal,gap:1.2});
    write(clean(value),{size:10,gap:4});
  };
  header();
  write(mode==='full'?'Ficha completa · Negativa de agua':'Negativa de agua · Resumen del caso',{size:17,bold:true,gap:4});
  write('Referencia '+caseReference(row),{size:12,bold:true,color:teal,gap:2});
  write('Registro interno 6009-'+row.case_number+'  ·  Recibido '+date(row.created_at),{size:8.5,color:muted,gap:5});
  field('Estado actual',row.status);
  if(mode==='full'){
    for(const [key,label] of Object.entries(labels)){
      if(key==='legacyIdentification'||key==='intakeSource')continue;
      field(label,row.details?.[key]);
    }
    field('Identificación registrada anteriormente',row.identification);
    field('Origen del caso',row.details?.intakeSource);
    field('Archivado',date(row.archived_at));
    const slots=row.details?.documentSlots||[];
    const names=['Carta o correo de negativa','Solicitud original de disponibilidad','Plano u otro respaldo','Documento adicional 1','Documento adicional 2','Documento adicional 3'];
    const attached=slots.map(slot=>names[slot-1]).filter(Boolean);
    if(!attached.length&&row.attachment_type)attached.push('Documento adjunto');
    field('Documentos registrados',attached.length?attached.join(' · '):'Sin documentos adjuntos');
    write('Los archivos adjuntos se descargan por separado desde el expediente privado.',{size:8.5,color:muted,gap:3});
    const timeline=Array.isArray(row.details?.timeline)?row.details.timeline:[];
    if(timeline.length){write('Historial de gestiones',{size:12,bold:true,color:teal,gap:3});
      for(const step of [...timeline].sort((a,b)=>b.date.localeCompare(a.date))){
        field(step.date+' · '+step.title+(step.visibility==='internal'?' (interno)':''),[step.note,step.dueDate?'Seguimiento: '+step.dueDate:'',step.completedAt?'Atendido':''].filter(Boolean).join(' · '));
      }
    }
  }else{
    field('Nombre de contacto',row.details?.name);
    field('Ubicación de la propiedad',row.details?.location);
    field('Entidad que respondió',row.details?.operator);
    field('Fecha de la respuesta',row.details?.responseDate);
    field('Motivo indicado',row.details?.reason);
    field('Información recibida',row.details?.description);
    const shared=Array.isArray(row.details?.timeline)?row.details.timeline.filter(step=>step.visibility==='client'):[];
    if(shared.length){write('Avances compartidos',{size:12,bold:true,color:teal,gap:3});
      for(const step of [...shared].sort((a,b)=>b.date.localeCompare(a.date)))field(step.date+' · '+step.title,step.note||'Registrado');
    }
    write('Este resumen refleja los datos registrados en el expediente. No constituye una resolución sobre la disponibilidad de agua.',{size:8.5,color:muted,gap:2});
  }
  for(let page=1;page<=doc.getNumberOfPages();page++){
    doc.setPage(page);
    doc.setDrawColor(210,226,229);
    doc.line(M,H-17,W-M,H-17);
    font(8,false,muted);
    doc.text('Star Water · solucionesstarwater.com',M,H-11);
    doc.text(page+' / '+doc.getNumberOfPages(),W-M,H-11,{align:'right'});
  }
  doc.setProperties({title:(mode==='full'?'Ficha completa':'Resumen')+' - '+caseReference(row),author:'Star Water'});
  return doc;
}

function makePaymentReceipt(row,payment,{jsPDF,fonts,logo}){
  const doc=new jsPDF({format:'a4',unit:'mm',compress:true,putOnlyUsedFonts:true});
  for(const [style,key] of [['normal','regular'],['bold','semibold']]){
    const file='SW-payment-'+style+'.ttf';doc.addFileToVFS(file,fonts[key]);doc.addFont(file,'SWPayment',style);
  }
  const text=(value,x,y,size=10,bold=false,color=[20,55,70])=>{doc.setFont('SWPayment',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);doc.text(String(value||''),x,y);};
  const amount=new Intl.NumberFormat('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(payment.amount));
  const date=value=>{const [year,month,day]=String(value||'').split('-');return day&&month&&year?day+'/'+month+'/'+year:'';};
  doc.setFillColor(14,53,64);doc.rect(0,0,210,37,'F');doc.addImage(logo,'PNG',18,10,53,53*128/452);
  text('COMPROBANTE DE PAGO',18,57,17,true);
  text(payment.number,18,66,11,true,[8,110,115]);
  if(payment.voidedAt){doc.setTextColor(150,45,40);doc.setFont('SWPayment','bold');doc.setFontSize(25);doc.text('ANULADO',192,57,{align:'right'});}
  doc.setDrawColor(205,225,228);doc.line(18,75,192,75);
  const field=(label,value,y)=>{text(label,18,y,9,true,[75,101,113]);const lines=doc.splitTextToSize(String(value||'—'),110);text(lines[0],82,y,10);if(lines.length>1){doc.setFont('SWPayment','normal');doc.text(lines.slice(1),82,y+5);}return y+Math.max(13,lines.length*6+7);};
  let y=89;
  y=field('Fecha del pago',date(payment.date),y);
  y=field('Recibido de',payment.payer,y);
  y=field('Monto recibido',(payment.currency==='USD'?'$':'₡')+amount+' '+payment.currency,y);
  y=field('Medio de pago',payment.method,y);
  if(payment.reference)y=field('Referencia',payment.reference,y);
  y=field('Concepto',payment.concept,y);
  y=field('Expediente',caseReference(row),y);
  doc.setDrawColor(205,225,228);doc.line(18,Math.max(y+3,214),192,Math.max(y+3,214));
  text('Registrado por Star Water Ingeniería S.A.',18,Math.max(y+13,224),9);
  text('Conserve este comprobante como respaldo del pago registrado.',18,Math.max(y+20,231),9,false,[75,101,113]);
  doc.setProperties({title:'Comprobante de pago '+payment.number,author:'Star Water'});
  return doc;
}

function setupPayments(section,row){
  section.hidden=false;
  const list=section.querySelector('[data-payment-list]');
  const payments=Array.isArray(row.details?.payments)?row.details.payments:[];
  if(!payments.length)list.textContent='Todavía no hay pagos registrados en este expediente.';
  const addPaymentToList=payment=>{
    const item=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('p'),download=document.createElement('button');
    item.className='requests-payment-item';title.textContent=payment.number+(payment.voidedAt?' · ANULADO':'');
    const amount=new Intl.NumberFormat('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(payment.amount));
    meta.textContent=formatDate(payment.date)+' · '+(payment.currency==='USD'?'$':'₡')+amount+' · '+payment.concept+' · '+payment.payer;
    download.type='button';download.className='button outline';download.textContent='Descargar comprobante PDF ↓';
    download.addEventListener('click',async()=>{
      download.disabled=true;
      try{makePaymentReceipt(row,payment,await getReportAssets()).save('Comprobante_'+payment.number+'.pdf');}
      catch(error){window.alert(error.message||'No se pudo preparar el comprobante.');}
      finally{download.disabled=false;}
    });
    item.append(title,meta,download);
    if(!payment.voidedAt){
      const voidButton=document.createElement('button');voidButton.type='button';voidButton.className='button outline';voidButton.textContent='Anular registro';
      voidButton.addEventListener('click',async()=>{
        const reason=window.prompt('Motivo de anulación del comprobante '+payment.number+':');
        if(!reason?.trim())return;
        voidButton.disabled=true;
        try{await api('payment?id='+encodeURIComponent(row.id),{action:'void',paymentId:payment.id,reason:reason.trim()});location.reload();}
        catch(error){window.alert(error.message);voidButton.disabled=false;}
      });item.append(voidButton);
    }
    list.prepend(item);
    return download;
  };
  for(const payment of payments)addPaymentToList(payment);
  const form=section.querySelector('[data-payment-form]');
  form.elements.date.value=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  form.elements.payer.value=row.details?.name||'';
  form.addEventListener('submit',async event=>{
    event.preventDefault();const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]'),notice=section.querySelector('[data-payment-notice]');
    button.disabled=true;status.textContent='Guardando pago…';
    try{
      const {payment}=await api('payment?id='+encodeURIComponent(row.id),{action:'add',...Object.fromEntries(new FormData(form))});
      if(!Array.isArray(row.details.payments))row.details.payments=[];
      row.details.payments.push(payment);
      if(row.details.payments.length===1)list.textContent='';
      const download=addPaymentToList(payment);
      form.reset();section.querySelector('details').open=false;
      form.elements.date.value=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      form.elements.payer.value=row.details?.name||'';
      notice.textContent='Pago guardado. Descargue el PDF de '+payment.number+' para enviarlo al cliente.';
      status.textContent='';
      download.focus();
      try{makePaymentReceipt(row,payment,await getReportAssets()).save('Comprobante_'+payment.number+'.pdf');notice.textContent='Pago guardado y PDF descargado. Puede enviarlo al cliente por WhatsApp.';}
      catch(error){notice.textContent='Pago guardado. Use «Descargar comprobante PDF» para preparar el archivo.';}
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=false;}
  });
}

function enableNegativeReport(section,row){
  section.hidden=false;
  const status=section.querySelector('[role="status"]');
  for(const [selector,mode,name] of [['[data-report-full]','full','Ficha'],['[data-report-summary]','summary','Resumen']]){
    const button=section.querySelector(selector);
    button.addEventListener('click',async()=>{
      button.disabled=true;
      status.textContent='Preparando PDF…';
      try{
        const assets=await getReportAssets();
        const doc=makeNegativeReport(row,mode,assets);
        doc.save(name+'_'+caseReference(row)+'_'+row.case_number+'.pdf');
        status.textContent='PDF descargado.';
      }catch(error){status.textContent=error.message||'No fue posible crear el PDF.';}
      finally{button.disabled=false;}
    });
  }
}

function enablePoaDownload(section,row){
  section.hidden=false;
  const button=section.querySelector('button'), message=section.querySelector('[role="status"]');
  button.addEventListener('click',async()=>{
    button.disabled=true;
    message.textContent=' Preparando propuesta…';
    try{
      poaAssets ||= Promise.all([
        loadPoaScript('/assets/jspdf.umd.min.js',()=>window.jspdf?.jsPDF),
        loadPoaScript('/assets/minutes-fonts.js',()=>window.SWMinutesFonts),
        loadPoaScript('/assets/diagnostic-fonts.js',()=>window.AsadaDiagnosticFonts),
        fetch('/assets/logo.png').then(async response=>{
          if(!response.ok)throw Error('No se pudo cargar el logo de Star Water.');
          const blob=await response.blob();
          return new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(Error('No se pudo leer el logo de Star Water.'));
            reader.readAsDataURL(blob);
          });
        })
      ]).catch(error=>{poaAssets=undefined;throw error;});
      const [,,,logo]=await poaAssets;
      const doc=makePoaProposal(row,{
        jsPDF:window.jspdf.jsPDF,fonts:window.SWMinutesFonts,
        currencyFont:window.AsadaDiagnosticFonts.bold,logo
      });
      const name=row.details.asadaName.normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,80);
      doc.save('Propuesta_POA_2027_'+(name||'ASADA')+'_6009-'+row.case_number+'.pdf');
      message.textContent=' Propuesta descargada.';
    }catch(error){message.textContent=' '+error.message;}
    finally{button.disabled=false;}
  });
}

function makePoaProposal(row,{jsPDF,fonts,currencyFont,logo}){
  const data=row.details;
  if(!data?.asadaName)throw Error('Esta solicitud no tiene el nombre de la ASADA.');
  const ref='6009-'+row.case_number,doc=new jsPDF({format:'a4',unit:'mm',compress:true,putOnlyUsedFonts:true});
  for(const [style,key] of [['normal','regular'],['bold','semibold']]){
    const file='Poa-'+style+'.ttf';
    doc.addFileToVFS(file,fonts[key]);
    doc.addFont(file,'Poa',style);
  }
  doc.addFileToVFS('PoaCurrency.ttf',currencyFont);
  doc.addFont('PoaCurrency.ttf','PoaCurrency','bold');
  const W=210,H=297,M=16,AW=W-2*M;
  const navy=[14,53,64],ink=[21,54,66],muted=[71,97,106],teal=[8,113,123],mint=[113,221,208],pale=[234,245,244],line=[212,227,230];
  const value=input=>String(input??'').normalize('NFC').replace(/[\s\p{Cc}]+/gu,' ').trim();
  let y=42;
  const font=(size,bold=false,color=ink)=>{
    doc.setFont('Poa',bold?'bold':'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const header=()=>{
    doc.setFillColor(...navy);
    doc.rect(0,0,W,30,'F');
    doc.addImage(logo,'PNG',M,8,49,49*128/452);
    font(8.2,true,mint);
    doc.text('PROPUESTA DE SERVICIOS',W-M,16,{align:'right'});
  };
  const ensure=height=>{
    if(y+height<=H-23)return;
    doc.addPage();
    header();
    y=42;
  };
  const text=(content,{size=9.5,bold=false,color=ink,gap=1.5}={})=>{
    font(size,bold,color);
    const lines=doc.splitTextToSize(content,AW),step=size*.44;
    ensure(lines.length*step+gap);
    font(size,bold,color);
    doc.text(lines,M,y,{lineHeightFactor:step*doc.internal.scaleFactor/size});
    y+=lines.length*step+gap;
  };
  header();
  text('Plan Operativo Anual y presupuesto 2027',{size:20,bold:true,gap:4});
  text('Propuesta para '+value(data.asadaName),{size:13,bold:true,color:teal,gap:2});
  const details=[
    'Solicitud '+ref,
    data.location&&'Ubicación: '+value(data.location),
    data.subscribers&&'Usuarios o abonados: '+value(data.subscribers),
    data.financialStatements&&'Estados financieros actualizados: '+value(data.financialStatements),
    data.name&&'Contacto: '+value(data.name),
    data.email&&'Correo: '+value(data.email),
    data.phone&&'Teléfono o WhatsApp: '+value(data.phone)
  ].filter(Boolean);
  for(const detail of details)text(detail,{size:8.7,color:muted,gap:.45});
  y+=2;
  text('Soy Starlen, de Star Water. Gracias por compartir la información de su ASADA. Me gustaría trabajar con ustedes en el POA y el presupuesto 2027. Podemos partir de lo que ya tienen y ordenar juntos las prioridades del acueducto, para que la Junta Directiva cuente con un plan claro y acorde con sus recursos.',{gap:1});
  ensure(21);
  const top=y-1;
  doc.setFillColor(...pale);
  doc.roundedRect(M,top,AW,19,3,3,'F');
  doc.setDrawColor(...line);
  doc.line(W/2,top+4,W/2,top+15);
  font(8,true,teal);
  doc.text('HONORARIOS DEL SERVICIO',M+5,top+6);
  doc.text('PLAZO MÁXIMO DE ENTREGA',W/2+5,top+6);
  doc.setFont('PoaCurrency','bold');
  doc.setFontSize(15);
  doc.setTextColor(...ink);
  doc.text('₡65.000',M+5,top+14);
  font(15,true);
  doc.text('7 días hábiles',W/2+5,top+14);
  y=top+24;
  text('El plazo se cuenta desde la aceptación del servicio y la recepción de la información necesaria para iniciar.',{size:8.7,color:muted,gap:3});
  text('Alcance y entregables',{size:12.5,bold:true,gap:2});
  const scope=[
    ['Revisión de la información de partida','Revisión de estados financieros o registros disponibles, ejecución presupuestaria, ingresos previstos, gastos recurrentes y necesidades de operación e inversión.'],
    ['Elaboración del Plan Operativo Anual','Preparación del Plan Anual de Trabajo y del Plan de Inversiones, con metas, responsables, plazos y partidas. Se incorporan las prioridades de la ASADA, como aforos, calidad del agua, lavado de tanques, mantenimiento y sustitución de medidores o tuberías.'],
    ['Presupuesto en Excel y consolidado en PDF','Estimación de ingresos, gastos e inversiones, y revisión de su correspondencia con el POA. Incluye el consolidado para firma de Presidencia y Tesorería.'],
    ['Expediente para revisión de la Junta Directiva','Lista de documentos requeridos y borrador de acuerdo de aprobación. La ASADA aprueba, firma y presenta el expediente ante el AyA.']
  ];
  scope.forEach(([title,description],index)=>{
    font(9.1);
    ensure(8+doc.splitTextToSize(description,AW).length*4);
    text((index+1)+'. '+title,{size:9.8,bold:true,gap:.2});
    text(description,{size:9.1,gap:1.6});
  });
  text('Información para iniciar',{size:11,bold:true,gap:1});
  text('La ASADA facilitará los registros financieros disponibles, las estimaciones de ingresos y gastos y las prioridades de trabajo e inversión. Si los estados financieros están en preparación, se identificará qué información requiere confirmación.',{size:9.1,gap:2});
  ensure(26);
  y+=16;
  doc.setDrawColor(...teal);
  doc.line(M,y,M+76,y);
  y+=5;
  text('MBA. Starlen Hidalgo Castro',{size:10,bold:true,gap:0});
  for(let page=1;page<=doc.getNumberOfPages();page++){
    doc.setPage(page);
    doc.setDrawColor(...line);
    doc.line(M,H-18,W-M,H-18);
    font(8,false,muted);
    doc.text('Star Water',M,H-12);
    doc.text('solucionesstarwater.com',W-M,H-12,{align:'right'});
  }
  doc.setProperties({title:'Propuesta POA 2027 - '+value(data.asadaName),author:'Star Water'});
  return doc;
}

function setupCaseSections(article,row){
  const sections=[
    ['resumen','Resumen',['.requests-detail-section','[data-edit-case]','[data-negative-report]']],
    ['gestiones','Gestiones y plazos',['[data-timeline]']],
    ['documentos','Documentos',['.requests-documents','[data-negative-documents]']],
    ['pagos','Pagos',['[data-payments]']],
    ['estado','Estado',['[data-followup]']]
  ];
  const tabs=document.createElement('div');
  tabs.className='requests-case-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Secciones del expediente');
  const panels=document.createElement('div');panels.className='requests-case-panels';
  const controls=sections.map(([key,label,selectors])=>{
    const tab=document.createElement('button');tab.type='button';tab.id='case-tab-'+key;
    tab.className='requests-case-tab';tab.setAttribute('role','tab');tab.textContent=label;
    const panel=document.createElement('div');panel.id='case-panel-'+key;panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);panel.className='requests-case-panel';
    tab.setAttribute('aria-controls',panel.id);
    for(const selector of selectors){const element=article.querySelector(selector);if(element)panel.append(element);}
    tabs.append(tab);panels.append(panel);
    return {key,tab,panel};
  });
  const storageKey='star-water-case-section-'+row.id;
  const select=key=>{
    const active=controls.find(control=>control.key===key)||controls[0];
    for(const control of controls){
      const selected=control===active;
      control.tab.setAttribute('aria-selected',String(selected));control.tab.tabIndex=selected?0:-1;
      control.panel.hidden=!selected;
    }
    try{sessionStorage.setItem(storageKey,active.key);}catch{}
  };
  controls.forEach((control,index)=>{
    control.tab.addEventListener('click',()=>select(control.key));
    control.tab.addEventListener('keydown',event=>{
      let next;
      if(event.key==='ArrowRight')next=(index+1)%controls.length;
      else if(event.key==='ArrowLeft')next=(index-1+controls.length)%controls.length;
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=controls.length-1;
      else return;
      event.preventDefault();select(controls[next].key);controls[next].tab.focus();
    });
  });
  article.querySelector('.requests-detail-heading').after(tabs,panels);
  let initial='resumen';
  try{initial=sessionStorage.getItem(storageKey)||initial;}catch{}
  select(initial);
  return select;
}

function render(entry){
  const {row}=entry;
  const article=document.getElementById('request').content.firstElementChild.cloneNode(true);
  article.querySelector('h2').textContent=types[row.kind];
  article.querySelector('[data-case]').textContent='Expediente '+caseReference(row)+' · '+new Date(row.created_at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'})+(row.archived_at?' · Archivada':'');
  const badge=article.querySelector('[data-detail-status]');
  setBadge(badge,row.status);
  if(row.kind==='poa') enablePoaDownload(article.querySelector('[data-poa-proposal]'),row);
  article.querySelector('.requests-documents').hidden=!row.attachment_type&&!row.source_plan_type;
  const details=article.querySelector('dl');
  const values={...row.details,legacyIdentification:row.identification};
  for (const [key,label] of Object.entries(labels)){
    if(!values[key]) continue;
    const term=document.createElement('dt'), description=document.createElement('dd');
    term.textContent=label;
    description.textContent=values[key];
    details.append(term,description);
  }
  if(row.kind==='negativa'){
    const editor=article.querySelector('[data-edit-case]'),editForm=editor.querySelector('[data-edit-form]');
    editor.hidden=false;
    for(const name of ['name','phone','email','location','ownerName','ownerIdentification','operator','responseDate','reason','description']){
      editForm.elements[name].value=row.details?.[name]||'';
    }
    editForm.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=editForm.querySelector('button[type=submit]'),status=editForm.querySelector('[role=status]');
      button.disabled=true;
      status.textContent='Guardando correcciones…';
      try{
        await api('edit?id='+encodeURIComponent(row.id),Object.fromEntries(new FormData(editForm)));
        location.assign('/solicitudes-clientes.html?caso='+encodeURIComponent(row.id));
      }catch(error){status.textContent=error.message;button.disabled=false;}
    });
  }
  const attachRemove=(slot,link)=>{
    const wrap=document.createElement('div'),button=document.createElement('button');
    wrap.className='requests-document-item';
    button.type='button';
    button.textContent='Quitar';
    button.setAttribute('aria-label','Quitar '+link.textContent);
    link.replaceWith(wrap);
    wrap.append(link,button);
    button.addEventListener('click',async()=>{
      if(!window.confirm('¿Quitar este documento del expediente '+caseReference(row)+'? Esta acción no se puede deshacer.'))return;
      button.disabled=true;
      try{
        await api('document-remove?id='+encodeURIComponent(row.id),{slot});
        location.assign('/solicitudes-clientes.html?caso='+encodeURIComponent(row.id));
      }catch(error){window.alert(error.message);button.disabled=false;}
    });
  };
  if(row.attachment_type==='star-water/negative-documents'){
    const documents=article.querySelector('.requests-documents');
    const labels=['Descargar negativa','Descargar solicitud original','Descargar documento de respaldo','Descargar documento adicional 1','Descargar documento adicional 2','Descargar documento adicional 3'];
    for (const slot of row.details?.documentSlots || []) {
      const link=document.createElement('a');
      link.href='/api/client-request-file?document=negativa-'+slot+'&id='+encodeURIComponent(row.id);
      link.textContent=labels[slot-1];
      documents.append(link);
      attachRemove(slot,link);
    }
  }else if(row.attachment_type){
    const file=article.querySelector('[data-file]');
    file.hidden=false;
    if(row.kind==='fuente') file.textContent='Descargar aforos';
    file.href='/api/client-request-file?id='+encodeURIComponent(row.id);
    if(row.kind==='negativa')attachRemove(1,file);
  }
  if(row.source_plan_type){
    const plan=article.querySelector('[data-plan]');
    plan.hidden=false;
    plan.href='/api/client-request-file?document=plano&id='+encodeURIComponent(row.id);
  }
  if(row.kind==='negativa'){
    const selectSection=setupCaseSections(article,row);
    enableNegativeReport(article.querySelector('[data-negative-report]'),row);
    const paymentSection=article.querySelector('[data-payments]');
    setupPayments(paymentSection,row);
    const paymentShortcut=document.createElement('button');
    paymentShortcut.type='button';paymentShortcut.className='button primary requests-payment-shortcut';paymentShortcut.textContent='Generar comprobante de pago';
    paymentShortcut.addEventListener('click',()=>{selectSection('pagos');paymentSection.querySelector('details').open=true;article.querySelector('#case-tab-pagos').scrollIntoView({behavior:'smooth',block:'nearest'});paymentSection.querySelector('[name=amount]').focus({preventScroll:true});});
    article.querySelector('.requests-detail-heading').append(paymentShortcut);
    setupTimeline(article,row);
    const documentsForm=article.querySelector('[data-negative-documents]');
    documentsForm.hidden=false;
    const sentToggle=documentsForm.elements.sentDocument;
    const submissionFields=documentsForm.querySelector('[data-submission-fields]');
    const sentDate=documentsForm.elements.sentDate;
    sentDate.value=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    sentToggle.addEventListener('change',()=>{
      submissionFields.hidden=!sentToggle.checked;
      for(const name of ['recipient','sentDate','followupDate'])documentsForm.elements[name].required=sentToggle.checked;
    });
    documentsForm.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=documentsForm.querySelector('button[type=submit]');
      const status=documentsForm.querySelector('[role=status]');
      button.disabled=true;
      status.textContent='Guardando documentos…';
      try{
        const documents=await selectedDocuments(documentsForm);
        if(!documents.length)throw Error('Seleccione al menos un documento.');
        const input={documents};
        if(sentToggle.checked)input.submission={recipient:documentsForm.elements.recipient.value,date:sentDate.value,dueDate:documentsForm.elements.followupDate.value,note:documentsForm.elements.submissionNote.value};
        await api('documents?id='+encodeURIComponent(row.id),input);
        location.assign('/solicitudes-clientes.html?caso='+encodeURIComponent(row.id));
      }catch(error){status.textContent=error.message;button.disabled=false;}
    });
  }
  const form=article.querySelector('[data-followup]');
  if(row.kind==='negativa'){
    const statusSelect=form.elements.status;
    const closing=[...statusSelect.options].find(option=>option.value==='Cerrado');
    for(const stage of negativeStages){
      const option=document.createElement('option');option.value=stage;option.textContent=stage;
      closing.before(option);
    }
    form.querySelector('[data-workflow-note]').hidden=false;
    form.elements.workflowNote.value=row.details?.workflowNote||'';
  }
  const archive=form.querySelector('[data-archive]'), remove=form.querySelector('[data-delete]');
  const save=form.querySelector('button[type="submit"]'), message=form.querySelector('[role=status]');
  const updateDetailDelete=()=>{
    const eligible=deletionDate(row);
    remove.hidden=row.status!=='Cerrado';
    remove.disabled=!eligible||eligible.getTime()>Date.now();
    remove.title=!eligible?'Guarde el cierre para iniciar los nueve meses.':remove.disabled?'Disponible desde el '+eligible.toLocaleDateString('es-CR',{timeZone:'UTC'}):'';
  };
  entry.refreshDetail=updateDetailDelete;
  const setBusy=busy=>{save.disabled=archive.disabled=busy;if(busy)remove.disabled=true;else updateDetailDelete();};
  archive.textContent=row.archived_at?'Devolver a la bandeja':'Archivar solicitud';
  archive.addEventListener('click',async()=>{
    setBusy(true);
    message.textContent='Moviendo solicitud…';
    try{
      await api('archive?id='+encodeURIComponent(row.id),{archived:!row.archived_at});
      location.assign(folderLink(requested?Boolean(row.archived_at):archiveFolder));
    }catch(error){
      message.textContent=error.message;
      setBusy(false);
    }
  });
  updateDetailDelete();
  remove.addEventListener('click',async()=>{
      if(remove.disabled)return;
      const reference='6009-'+row.case_number;
      if(!window.confirm('¿Eliminar definitivamente '+caseReference(row)+' (registro interno '+reference+')? Se borrarán sus datos y adjuntos. Esta acción no se puede deshacer.'))return;
      setBusy(true);
      message.textContent='Eliminando solicitud…';
      try{
        const result=await api('delete?id='+encodeURIComponent(row.id),{reference});
        if(result.cleanupWarning)window.alert('Expediente eliminado. Algunos archivos privados no se pudieron borrar; revise el almacenamiento.');
        location.assign(folderLink(archiveFolder));
      }catch(error){
        message.textContent=error.message;
        setBusy(false);
      }
  });
  form.elements.status.value=row.status;
  if(row.kind==='negativa'){
    form.querySelector('[data-appointment]').hidden=true;
    form.elements.appointment.disabled=true;
  }else if(row.appointment) form.elements.appointment.value=new Date(Date.parse(row.appointment)-21600000).toISOString().slice(0,16);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    setBusy(true);
    message.textContent='Guardando…';
    try{
      const data=Object.fromEntries(new FormData(form));
      if(data.appointment) data.appointment+=':00-06:00';
      const result=await api('update?id='+encodeURIComponent(row.id),data);
      row.status=data.status;
      row.details={...row.details,closedAt:result.closedAt};
      if(row.kind!=='negativa')row.appointment=data.appointment||null;
      if(row.kind==='negativa'){
        row.details.workflowNote=data.workflowNote.trim();
        form.elements.workflowNote.value=row.details.workflowNote;
      }
      setBadge(entry.badge,data.status);
      setBadge(badge,data.status);
      entry.refreshActions();
      updateDetailDelete();
      message.textContent='Cambios guardados.';
    }catch(error){message.textContent=error.message;}
    finally{setBusy(false);}
  });
  detail.append(article);
  return article;
}

function suggestedFollowup(date,term){
  if(!date||term==='none'||term==='custom')return '';
  const d=new Date(date+'T12:00:00Z');
  if(Number.isNaN(d.getTime()))return '';
  if(term==='month'){
    const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
    d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
  }else{let remaining=30;while(remaining){d.setUTCDate(d.getUTCDate()+1);if(![0,6].includes(d.getUTCDay()))remaining--;}}
  return d.toISOString().slice(0,10);
}
function setupTimeline(article,row){
  const section=article.querySelector('[data-timeline]');section.hidden=false;
  const form=section.querySelector('[data-timeline-form]'),list=section.querySelector('[data-timeline-list]');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  form.elements.date.value=today;
  const recalculate=()=>{if(form.elements.term.value!=='custom')form.elements.dueDate.value=suggestedFollowup(form.elements.date.value,form.elements.term.value);form.elements.dueDate.required=form.elements.term.value!=='none'||!!form.elements.sentFile.files.length;};
  form.elements.date.addEventListener('change',recalculate);form.elements.term.addEventListener('change',recalculate);
  form.elements.sentFile.addEventListener('change',()=>{
    const selected=!!form.elements.sentFile.files.length;
    form.elements.recipient.required=selected;
    if(selected&&form.elements.term.value==='none')form.elements.term.value='custom';
    recalculate();
  });
  const steps=Array.isArray(row.details?.timeline)?row.details.timeline:[];
  const deadlineList=section.querySelector('[data-deadline-list]');
  const pending=steps.filter(step=>step.dueDate&&!step.completedAt&&!step.voidedAt&&step.dueDate<=today).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  deadlineList.textContent=pending.length?pending.length+' plazo(s) por atender: '+pending.map(step=>step.title+' ('+formatDate(step.dueDate)+')').join('; '):'No hay plazos vencidos ni de hoy en este expediente.';
  deadlineList.className=pending.length?'requests-deadline-alert':'requests-hint';
  for(const step of [...steps].sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt).localeCompare(String(a.createdAt)))){
    const li=document.createElement('li'),heading=document.createElement('strong'),meta=document.createElement('p'),note=document.createElement('p');
    heading.textContent=step.title+(step.voidedAt?' · ANULADA':'');meta.textContent=formatDate(step.date)+(step.dueDate?' · seguimiento: '+formatDate(step.dueDate):'')+(step.completedAt?' · atendido':'')+(step.visibility==='internal'?' · interno':' · visible para el cliente');
    note.textContent=step.note||'';li.append(heading,meta,note);
    if(step.voidedAt){const reason=document.createElement('p');reason.textContent='Anulada: '+(step.voidReason||'Sin motivo registrado');li.append(reason);}
    if(step.documentName){
      const file=document.createElement('p');file.textContent='Remitido a '+step.recipient+' · '+step.documentName;li.append(file);
      if(step.documentPath){const link=document.createElement('a');link.href='/api/client-request-history-file?id='+encodeURIComponent(row.id)+'&step='+encodeURIComponent(step.id);link.textContent='Descargar documento remitido ↗';li.append(link);}
      else if((row.details?.documentSlots||[]).includes(step.documentSlot)){
        const link=document.createElement('a');link.href='/api/client-request-file?document=negativa-'+step.documentSlot+'&id='+encodeURIComponent(row.id);
        link.textContent='Descargar archivo conservado en el expediente ↗';li.append(link);
      }
    }
    for(const file of step.documentFiles||[]){const link=document.createElement('a');link.href='/api/client-request-history-file?id='+encodeURIComponent(row.id)+'&step='+encodeURIComponent(step.id)+'&path='+encodeURIComponent(file.path);link.textContent='Descargar '+file.name+' ↗';li.append(link);}
    if(step.voidedAt){list.append(li);continue;}
    for(const [action,label] of [['complete',step.completedAt?'Reabrir plazo':'Marcar atendido'],['void','Anular gestión']]){
      const button=document.createElement('button');button.type='button';button.className='button outline';button.textContent=label;
      button.addEventListener('click',async()=>{
        const reason=action==='void'?prompt('Motivo de anulación de esta gestión:'):'';
        if(action==='void'&&!reason?.trim())return;
        button.disabled=true;
        try{await api('timeline?id='+encodeURIComponent(row.id),{action,stepId:step.id,reason:reason?.trim()});location.reload();}catch(error){section.querySelector('[data-timeline-form] [role=status]').textContent=error.message;button.disabled=false;}
      });li.append(button);
    }
    list.append(li);
  }
  if(!steps.length)list.textContent='Todavía no hay gestiones registradas.';
  form.addEventListener('submit',async event=>{
    event.preventDefault();const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');button.disabled=true;status.textContent='Guardando gestión…';
    try{
      const input={action:'add',...Object.fromEntries(new FormData(form))};
      delete input.sentFile;
      const file=form.elements.sentFile.files[0];
      if(file){
        if(file.size>2097152||!['application/pdf','image/png','image/jpeg'].includes(file.type))throw Error('Adjunte un PDF, PNG o JPG de hasta 2 MB.');
        const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('No se pudo leer el archivo.'));reader.readAsDataURL(file);});
        input.document={name:file.name,type:file.type,value};
      }
      await api('timeline?id='+encodeURIComponent(row.id),input);location.reload();
    }catch(error){status.textContent=error.message;button.disabled=false;}
  });
  const output=section.querySelector('[data-access-output]'),link=section.querySelector('[data-access-link]'),status=section.querySelector('.requests-access [role=status]');
  section.querySelector('[data-access-generate]').addEventListener('click',async()=>{
    try{const result=await api('access?id='+encodeURIComponent(row.id),{enabled:true});link.value=location.origin+'/seguimiento-caso#'+row.id+'.'+result.token;output.hidden=false;status.textContent='Enlace generado. Cópielo ahora; por seguridad no se vuelve a mostrar.';}catch(error){status.textContent=error.message;}
  });
  section.querySelector('[data-access-revoke]').addEventListener('click',async()=>{
    try{await api('access?id='+encodeURIComponent(row.id),{enabled:false});output.hidden=true;status.textContent='Enlace desactivado.';}catch(error){status.textContent=error.message;}
  });
  section.querySelector('[data-access-copy]').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(link.value);status.textContent='Enlace copiado.';}catch{link.select();status.textContent='Seleccione y copie el enlace.';}});
}

async function load(){
  const generation=loadGeneration;
  more.disabled=true;
  notice.textContent='Cargando solicitudes…';
  try{
    const q=normalize(search.value);
    const query=requested&&!q?'id='+encodeURIComponent(requested):'offset='+offset+(serviceFilter?'&kind='+serviceFilter:'')+(archiveFolder?'&folder=archive':'')+(q?'&q='+encodeURIComponent(q):'');
    const result=await api('list?'+query);
    if(generation!==loadGeneration)return;
    for(const row of result.rows) add(row);
    const found=entries.length>0;
    if(!selected && found) select(entries[0]);
    notice.textContent=found?'':q?'No hay coincidencias en los expedientes.':emptyNotice;
    more.hidden=result.next===null;
    offset=result.next;
  }catch(error){if(generation===loadGeneration)notice.textContent=error.message;}
  finally{if(generation===loadGeneration)more.disabled=false;}
}
more.addEventListener('click',load);
load();
api('deadlines').then(({followups})=>{
  const content=document.getElementById('requests-followup-content');
  const calendar=document.getElementById('requests-followup-date');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+10);
  const tenDays=end.toISOString().slice(0,10);
  const daysUntil=date=>Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000);
  const listFor=(items,limit)=>{
    const list=document.createElement('ul');list.className='requests-followup-list';
    for(const item of items.slice(0,limit)){
      const li=document.createElement('li'),link=document.createElement('a');
      link.href='/solicitudes-clientes.html?caso='+encodeURIComponent(item.id);
      const phone=String(item.phone).replace(/\D/g,'').replace(/^506(?=\d{8}$)/,'');
      const date=document.createElement('time');date.dateTime=item.dueDate;date.textContent=formatDate(item.dueDate);
      const days=daysUntil(item.dueDate),hint=document.createElement('span');
      hint.className='requests-followup-hint';
      hint.textContent=days<0?'Vencido hace '+Math.abs(days)+' día'+(days===-1?'':'s'):days===0?'Hoy':'En '+days+' día'+(days===1?'':'s');
      const title=document.createElement('strong');title.textContent=item.name||item.reference||'SW-'+phone;
      const description=document.createElement('span');description.textContent=(item.reference||'SW-'+phone)+' · '+item.title+(item.recipient?' · '+item.recipient:'');
      link.append(date,hint,title,description);li.append(link);list.append(li);
    }
    if(items.length>limit){const li=document.createElement('li');li.className='requests-followup-more';li.textContent='Se muestran '+limit+' de '+items.length+'. Consulte otra fecha en el calendario.';list.append(li);}
    return list;
  };
  const group=(label,items,{collapsed=false,limit=20}={})=>{
    if(!items.length)return;
    if(collapsed){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=label+' ('+items.length+')';details.append(summary,listFor(items,limit));content.append(details);return;}
    const heading=document.createElement('h3');heading.textContent=label+' ('+items.length+')';content.append(heading,listFor(items,limit));
  };
  const display=()=>{
    content.replaceChildren();
    const selectedDate=calendar.value;
    const matching=(followups||[]).filter(item=>!selectedDate||item.dueDate===selectedDate);
    if(!matching.length){content.textContent=selectedDate?'No hay seguimientos para esa fecha.':'No hay seguimientos pendientes. Registre la fecha en Gestiones y plazos de cada expediente.';return;}
    if(selectedDate){group('Seguimientos del '+formatDate(selectedDate),matching,{limit:100});return;}
    const overdue=matching.filter(item=>item.dueDate<today),dueToday=matching.filter(item=>item.dueDate===today);
    const soon=matching.filter(item=>item.dueDate>today&&item.dueDate<=tenDays);
    const later=matching.filter(item=>item.dueDate>tenDays);
    group('Vencidos',overdue);group('Para hoy',dueToday);group('Próximos 10 días',soon);
    if(!overdue.length&&!dueToday.length&&!soon.length){const empty=document.createElement('p');empty.className='requests-followup-empty';empty.textContent='No hay gestiones que atender en los próximos 10 días.';content.append(empty);}
    group('Más adelante',later,{collapsed:true,limit:50});
  };
  calendar.addEventListener('change',display);
  display();
}).catch(()=>{document.getElementById('requests-followup-content').textContent='No se pudieron cargar los seguimientos. Actualice la página.';});
