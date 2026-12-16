const types={disponibilidad:'Disponibilidad de agua',negativa:'Negativa de agua',proyecto:'Proyecto de agua',fuente:'Inscripción de fuente o concesión',poa:'POA y presupuesto para ASADAS',sello:'Sello Regulatorio de Calidad'};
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
function add(row){
  const item=document.createElement('li'), button=document.createElement('button');
  button.type='button';
  button.className='requests-entry';
  const title=document.createElement('strong'), meta=document.createElement('span'), badge=document.createElement('span');
  title.textContent=row.details?.asadaName||row.details?.name||types[row.kind];
  meta.className='requests-entry-meta';
  meta.textContent='6009-'+row.case_number+' · '+types[row.kind];
  badge.className='requests-badge';
  setBadge(badge,row.status);
  button.append(title,meta,badge);
  item.append(button);
  list.append(item);
  const entry={row,item,button,badge,key:normalize(title.textContent+' '+meta.textContent+' '+(row.details?.name||'')+' '+(row.details?.location||''))};
  entries.push(entry);
  button.addEventListener('click',()=>select(entry,true));
}
search.addEventListener('input',()=>{
  const found=filter();
  notice.textContent=found?'':entries.length?'No hay coincidencias en la lista.':emptyNotice;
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

function render(entry){
  const {row}=entry;
  const article=document.getElementById('request').content.firstElementChild.cloneNode(true);
  article.querySelector('h2').textContent=types[row.kind];
  article.querySelector('[data-case]').textContent='Caso 6009-'+row.case_number+' · '+new Date(row.created_at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'})+(row.archived_at?' · Archivada':'');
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
  if(row.attachment_type==='star-water/negative-documents'){
    const documents=article.querySelector('.requests-documents');
    const labels=['Descargar negativa','Descargar solicitud original','Descargar documento de respaldo','Descargar documento adicional 1','Descargar documento adicional 2','Descargar documento adicional 3'];
    for (const slot of row.details?.documentSlots || []) {
      const link=document.createElement('a');
      link.href='/api/client-request-file?document=negativa-'+slot+'&id='+encodeURIComponent(row.id);
      link.textContent=labels[slot-1];
      documents.append(link);
    }
  }else if(row.attachment_type){
    const file=article.querySelector('[data-file]');
    file.hidden=false;
    if(row.kind==='fuente') file.textContent='Descargar aforos';
    file.href='/api/client-request-file?id='+encodeURIComponent(row.id);
  }
  if(row.source_plan_type){
    const plan=article.querySelector('[data-plan]');
    plan.hidden=false;
    plan.href='/api/client-request-file?document=plano&id='+encodeURIComponent(row.id);
  }
  if(row.kind==='negativa'){
    const documentsForm=article.querySelector('[data-negative-documents]');
    documentsForm.hidden=false;
    documentsForm.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=documentsForm.querySelector('button[type=submit]');
      const status=documentsForm.querySelector('[role=status]');
      button.disabled=true;
      status.textContent='Guardando documentos…';
      try{
        const documents=await selectedDocuments(documentsForm);
        if(!documents.length)throw Error('Seleccione al menos un documento.');
        await api('documents?id='+encodeURIComponent(row.id),{documents});
        location.assign('/solicitudes-clientes.html?caso='+encodeURIComponent(row.id));
      }catch(error){status.textContent=error.message;button.disabled=false;}
    });
  }
  const form=article.querySelector('[data-followup]');
  const archive=form.querySelector('[data-archive]'), remove=form.querySelector('[data-delete]');
  const save=form.querySelector('button[type="submit"]'), message=form.querySelector('[role=status]');
  const setBusy=busy=>{save.disabled=archive.disabled=remove.disabled=busy;};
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
  if(row.archived_at){
    remove.hidden=false;
    remove.addEventListener('click',async()=>{
      const reference='6009-'+row.case_number;
      if(!window.confirm('¿Eliminar definitivamente la solicitud '+reference+'? Se borrarán sus datos y adjuntos. Esta acción no se puede deshacer.'))return;
      setBusy(true);
      message.textContent='Eliminando solicitud…';
      try{
        await api('delete?id='+encodeURIComponent(row.id),{reference});
        location.assign(folderLink(true));
      }catch(error){
        message.textContent=error.message;
        setBusy(false);
      }
    });
  }
  form.elements.status.value=row.status;
  if(row.appointment) form.elements.appointment.value=new Date(Date.parse(row.appointment)-21600000).toISOString().slice(0,16);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    setBusy(true);
    message.textContent='Guardando…';
    try{
      const data=Object.fromEntries(new FormData(form));
      if(data.appointment) data.appointment+=':00-06:00';
      await api('update?id='+encodeURIComponent(row.id),data);
      setBadge(entry.badge,data.status);
      setBadge(badge,data.status);
      message.textContent='Cambios guardados.';
    }catch(error){message.textContent=error.message;}
    finally{setBusy(false);}
  });
  detail.append(article);
  return article;
}

async function load(){
  more.disabled=true;
  notice.textContent='Cargando solicitudes…';
  try{
    const query=requested?'id='+encodeURIComponent(requested):'offset='+offset+(serviceFilter?'&kind='+serviceFilter:'')+(archiveFolder?'&folder=archive':'');
    const result=await api('list?'+query);
    for(const row of result.rows) add(row);
    const found=filter();
    if(!selected && found) select(entries.find(entry=>!entry.item.hidden));
    notice.textContent=found?'':entries.length?'No hay coincidencias en la lista.':emptyNotice;
    more.hidden=result.next===null;
    offset=result.next;
  }catch(error){notice.textContent=error.message;}
  finally{more.disabled=false;}
}
more.addEventListener('click',load);
load();
