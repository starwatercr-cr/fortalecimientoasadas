const crc=new Intl.NumberFormat('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
const clean=value=>String(value??'').normalize('NFC').trim();
const field=(input,key)=>clean(input[key])||'[Por completar]';
const date=(input,key)=>/^\d{4}-\d{2}-\d{2}$/.test(clean(input[key]))
  ? input[key].split('-').reverse().join('/') : '[Por completar]';
const money=value=>Number(value)>0?'₡'+crc.format(Number(value)):'[Por completar]';
const limits=[
  {name:'Compras ordinarias',event:'ordinaryEvent',month:'ordinaryMonth',rules:[
    'Cotización de al menos dos proveedores'
  ]},
  {name:'Compras urgentes',event:'urgentEvent',month:'urgentMonth',rules:[
    'Se consideran compras urgentes los materiales, repuestos, alquileres de equipo y servicios de reparación indispensables para atender una rotura, restablecer el suministro de agua o evitar un daño inmediato a la infraestructura del acueducto.',
    'Ante una emergencia, Star Water informará a la Junta Directiva, indicando qué ocurrió, qué se necesita y cuánto se estima que costará. Antes de comprometer el gasto, deberá obtener su autorización por un medio que deje constancia y verificar que la compra esté dentro del tope por evento y del tope mensual establecidos en este anexo.',
    'Star Water conservará la autorización, la factura y la evidencia de lo recibido o reparado, e incluirá el gasto en el informe mensual a la Junta. Si el monto supera alguno de los topes, remitirá la solicitud al órgano competente para que decida.'
  ]}
];

export function checkAdministrationContract(input){
  for(const key of ['asada','taxId','representative','representativeId','authority','asadaEmail','minutes','agreement',
    'agreementDate','reference','fee','start','end','payDay','place','signDate','visitDay','visitHours','lunch','monthlyHours',
    'liaison','backup','incidents','providerEmail']){
    if(!clean(input[key]))return {key,message:'Completá este campo para preparar el contrato para firma.'};
  }
  if(input.end<input.start)return {key:'end',message:'El fin debe ser igual o posterior al inicio.'};
  if(input.agreementDate>input.signDate)return {key:'agreementDate',message:'El acuerdo debe ser de fecha igual o anterior a la firma.'};
  for(const {name,event,month} of limits){
    if(![event,month].some(key=>clean(input[key])))continue;
    if(!(Number(input[event])>0))return {key:event,message:name+'. Indicá el tope por operación o evento.'};
    if(!(Number(input[month])>=Number(input[event])))return {key:month,message:name+'. El tope mensual no puede ser menor al tope por operación o evento.'};
  }
  if(input.reviewed!=='on')return {key:'reviewed',message:'Confirmá la revisión y la autorización de la Junta para preparar el contrato para firma.'};
  return null;
}

export function recoverAdministrationContract(text){
 const data={};
 const put=(keys,match,transform=value=>value)=>{
  if(match)keys.forEach((key,i)=>{data[key]=transform(clean(match[i+1]));});
 };
 const iso=value=>value.split('/').reverse().join('-');
 const amount=value=>value.replace(/[^\d,]/g,'').replace(',','.');
 const content=text.replace(/\s+/g,' ').normalize('NFC')
  .replace(/Star Water · .*? Página \d+ de \d+ (?:STAR WATER )?CONTRATO DE SERVICIOS /g,' ');
 put(['taxId','representative','representativeId','authority','minutes','agreement'],
  content.match(/La ASADA\. .*?, cédula jurídica (.*?), representada por (.*?), cédula (.*?), según (.*?)\. Acta n\.º (.*?), acuerdo n\.º (.*?), del \d{2}\/\d{2}\/\d{4}/));
 put(['start','end'],content.match(/La vigencia se extiende del (\d{2}\/\d{2}\/\d{4}) al (\d{2}\/\d{2}\/\d{4})/),iso);
 put(['agreementDate'],content.match(/acuerdo n\.º .*?, del (\d{2}\/\d{2}\/\d{4})/),iso);
 put(['fee'],content.match(/Los honorarios son de ₡([\d ,.]+) por mes/),amount);
 put(['payDay'],content.match(/pagaderos el día (\d{1,2}) de cada mes/));
 const tax=[['exempt','La exoneración se aplicará'],['included','Los honorarios indicados incluyen el IVA'],['applicable','A los honorarios se adicionará el IVA']];
 const treatment=tax.find(([,phrase])=>content.includes(phrase));
 if(treatment)data.tax=treatment[0];
 put(['visitDay','visitHours','lunch'],content.match(/jornada presencial semanal los (.*?) de (.*?), con (.*?) de almuerzo/));
 put(['monthlyHours'],content.match(/se computan las (\d+) horas mensuales/));
 put(['liaison','backup','incidents'],content.match(/Enlace titular (.*?)\. Suplente (.*?)\. Canal de incidencias (.*?)\. (?:Correo ASADA|Star Water ·)/));
 put(['asadaEmail','providerEmail'],content.match(/Correo ASADA (\S+?)\. Correo Star Water (\S+?)\.(?: |$)/));
 put(['reviewReference'],content.match(/Referencia de revisión de la modalidad\. (.*?) Compras ordinarias/));
 put(['ordinaryEvent','ordinaryMonth'],content.match(/Compras ordinarias Tope por operación o evento ₡([\d ,.]+)\. Tope mensual acumulado ₡([\d ,.]+)\./),amount);
 put(['urgentEvent','urgentMonth'],content.match(/Compras urgentes Tope por operación o evento ₡([\d ,.]+)\. Tope mensual acumulado ₡([\d ,.]+)\./),amount);
 put(['authorizedSigner'],content.match(/los contratos corresponderá a (.*?), según las facultades documentadas/));
 if(data.authorizedSigner===data.representative+' ('+data.authority+')')delete data.authorizedSigner;
 put(['place'],content.match(/Lugar y fecha de firma\. (.*?), \d{2}\/\d{2}\/\d{4}/));
 put(['signDate'],content.match(/Lugar y fecha de firma\. .*?, (\d{2}\/\d{2}\/\d{4})/),iso);
 return data;
}

export function buildAdministrationContract(input,{jsPDF,fonts,logo},draft=false){
  const doc=new jsPDF({unit:'mm',format:'letter',compress:true,putOnlyUsedFonts:true});
  for(const [style,key] of [['normal','regular'],['bold','bold']]){
    const name='AdminContract-'+key+'.ttf';
    doc.addFileToVFS(name,fonts[key]);
    doc.addFont(name,'AdminContract',style);
  }
  const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),x=18,width=W-2*x,bottom=H-21;
  const navy=[13,50,61],teal=[8,107,116],ink=[24,49,60],muted=[71,97,106],line=[209,225,227],pale=[234,245,244];
  const v=key=>field(input,key),d=key=>date(input,key),reference=v('reference');
  const headingLabel=draft?'BORRADOR · PARA REVISIÓN':'CONTRATO DE SERVICIOS';
  let y;
  const font=(size,bold=false,color=ink)=>{
    doc.setFont('AdminContract',bold?'bold':'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const header=()=>{
    doc.setFillColor(...navy);
    doc.rect(0,0,W,26,'F');
    if(logo)doc.addImage(logo,'PNG',x,7,39,39*128/452);
    else {font(11,true,[255,255,255]);doc.text('STAR WATER',x,15);}
    font(8.5,true,[173,232,227]);
    doc.text(headingLabel,W-x,15,{align:'right'});
    y=36;
  };
  const page=()=>{doc.addPage();header();};
  const reserve=height=>{if(y+height>bottom)page();};
  function paragraph(content,{size=9.7,bold=false,color=ink,gap=2.5}={}){
    font(size,bold,color);
    const lines=doc.splitTextToSize(String(content),width),step=size*.42;
    for(let at=0;at<lines.length;){
      if(y+step>bottom)page();
      const count=Math.min(lines.length-at,Math.floor((bottom-y)/step));
      font(size,bold,color);
      doc.text(lines.slice(at,at+count),x,y,{lineHeightFactor:step*doc.internal.scaleFactor/size});
      y+=count*step;
      at+=count;
    }
    y+=gap;
  }
  function section(title){
    font(11,true,teal);
    reserve(doc.splitTextToSize(title,width).length*4.7+12);
    y+=2.4;
    paragraph(title,{size:11,bold:true,color:teal,gap:1});
  }
  function rule(label,allowed,reserved){
    reserve(22);
    paragraph(label,{bold:true,gap:1});
    paragraph('Actuaciones permitidas. '+allowed,{gap:1});
    paragraph('Decisión o firma reservada. '+reserved);
  }

  header();
  paragraph('Contrato de servicios profesionales de apoyo a la administración',{size:18,bold:true,gap:3});
  paragraph(v('asada'),{size:12,bold:true,color:teal,gap:3});
  doc.setFillColor(...pale);
  doc.roundedRect(x,y-4,width,11,2,2,'F');
  font(9.5,true,navy);
  doc.text('Honorarios '+money(input.fee)+' por mes',x+4,y+2);
  doc.text('Vigencia '+d('start')+' al '+d('end'),W-x-4,y+2,{align:'right'});
  y+=15;
  paragraph('Contrato n.º '+reference,{size:9,color:muted});

  section('1. Partes y autorización');
  paragraph('La ASADA. '+v('asada')+', cédula jurídica '+v('taxId')+', representada por '+v('representative')+', cédula '+v('representativeId')+', según '+v('authority')+'. Acta n.º '+v('minutes')+', acuerdo n.º '+v('agreement')+', del '+d('agreementDate')+'.');
  paragraph('La prestadora. Star Water, a través de su representante MBA. Starlen Hidalgo Castro.');

  section('2. Objeto y modalidad');
  paragraph('Las partes acuerdan un servicio profesional de apoyo con actividades y entregables definidos. La necesidad que motiva la contratación es la siguiente.');
  paragraph('Administración general de la ASADA');
  paragraph('La Junta Directiva conserva la dirección institucional y la ASADA mantiene sus responsabilidades como operadora del servicio delegado por el AyA. El alcance se ejecutará dentro del convenio de delegación, el estatuto y los procedimientos vigentes. Este instrumento se aplica a servicios externos contratables conforme al artículo 55 del Reglamento de ASADAS. La ASADA verificará la cobertura del puesto de administración o asistencia administrativa que regula el artículo 54, sin trasladarlo por este contrato.');
  paragraph('Las partes coordinarán el acceso, las visitas y los resultados a entregar. La prestadora organizará los medios para cumplir el alcance y aportará su propio equipo de cómputo. Conforme al artículo 18 del Código de Trabajo, la calificación del vínculo depende de cómo se ejecuta en la práctica. Si concurren los elementos de una relación laboral, se aplicará el régimen laboral correspondiente.');

  section('3. Vigencia, honorarios y gastos');
  const taxes={
    applicable:'A los honorarios se adicionará el IVA que legalmente corresponda.',
    included:'Los honorarios indicados incluyen el IVA, en la medida en que resulte aplicable.',
    exempt:'La exoneración se aplicará únicamente cuando corresponda y exista respaldo suficiente para facturar. La ASADA facilitará ese respaldo. Si no procede, se aplicará el IVA que corresponda.'
  };
  paragraph('La vigencia se extiende del '+d('start')+' al '+d('end')+'. Toda prórroga deberá aprobarse y formalizarse por escrito antes del vencimiento.');
  paragraph('Los honorarios son de '+money(input.fee)+' por mes, contra factura electrónica, pagaderos el día '+v('payDay')+' de cada mes o su último día natural si el mes es más corto. '+(taxes[input.tax]||taxes.applicable)+' Los meses parciales de inicio y cierre se liquidarán proporcionalmente a los días de vigencia del servicio en el mes, salvo acuerdo escrito distinto.');
  paragraph('Materiales, repuestos, análisis de laboratorio y servicios de terceros serán cubiertos por la ASADA conforme a su procedimiento de aprobación. El alcance, el precio y la autorización de visitas adicionales o servicios extraordinarios se acordarán por escrito antes de realizarlos.');

  section('4. Alcance, entregables y coordinación');
  paragraph("Atención comercial: revisar expedientes, consultas, reclamos, lecturas, facturación y morosidad; preparar recomendaciones y dar seguimiento a gestiones autorizadas.");
  paragraph("Operación y calidad del agua: organizar prioridades con el enlace de la ASADA, dar seguimiento a mantenimientos e incidencias y coordinar aforos, muestreos y revisión de bitácoras con el equipo competente.");
  paragraph("Presupuesto y finanzas: revisar respaldos, ingresos, gastos y ejecución presupuestaria; preparar proyecciones y solicitudes de pago junto con Tesorería y Contabilidad.");
  paragraph("Compras, inventario y activos: solicitar cotizaciones, preparar expedientes de compra y mantener los registros de materiales, equipos y repuestos.");
  paragraph('Entregables acordados',{bold:true,gap:1});
  paragraph("Primer mes: diagnóstico administrativo, financiero, documental y operativo y propuesta de plan de trabajo con metas, responsables y plazos.");
  paragraph("Por visita: registro de actividades, pendientes y fechas de seguimiento.");
  paragraph("Cada mes: informe a la Junta Directiva sobre acuerdos, operación, cobros, presupuesto, incidencias y decisiones pendientes.");
  paragraph('La Junta comunicará por escrito al personal quién es el enlace y cómo se tramitarán las decisiones. La ASADA facilitará los expedientes, acuerdos y registros necesarios. Star Water registrará dependencias, avances y riesgos de plazo y elevará las decisiones reservadas al órgano competente.');
  paragraph('Las labores de campo corresponden al personal operativo de la ASADA. Los estudios, diagnósticos o criterios que legalmente requieran un profesional habilitado deberán quedar a cargo de quien corresponda. La elaboración y firma de los estados financieros se mantienen a cargo de la persona profesional en contabilidad contratada por la ASADA.');

  section('5. Atribuciones y decisiones reservadas');
  paragraph('Cada autorización específica deberá constar en el Anexo A y en el acuerdo correspondiente. Una autorización solo surtirá efectos si es jurídicamente delegable y se otorga por el órgano competente. Los campos sin completar no otorgan facultades.');
  rule('Personal y operación','Proponer prioridades, coordinar con el enlace y verificar el avance de los trabajos ordinarios autorizados.','La ASADA dirige a su personal. Contrataciones, despidos, sanciones, salarios, horas extra y cambios laborales requieren decisión de la autoridad competente.');
  rule('Abonados y desarrolladores','Revisar expedientes, pedir documentos, dar seguimiento y comunicar el estado de trámites.','Disponibilidades, negativas, nuevos servicios, recursos y convenios se resuelven y firman por quien tenga competencia.');
  rule('Cobro y facturación','Verificar datos y apoyar correcciones y arreglos estándar dentro de los procedimientos expresamente autorizados. Coordinar con el enlace los cortes y reconexiones ya autorizados.','Tarifas, excepciones, controversias, condonaciones y descuentos se tramitan ante el órgano competente y conforme al marco aplicable.');
  rule('Compras e inventario','Solicitar cotizaciones y preparar el expediente. Tramitar compras específicas únicamente cuando exista habilitación expresa y válida, presupuesto disponible y ambos topes aplicables.','Obras, compras sin delegación o fuera de tope, compromisos recurrentes y contratos requieren la aprobación y firma correspondientes.');
  rule('Pagos, fondos y activos','Verificar respaldos, preparar solicitudes de pago y actualizar inventarios.','Los firmantes habilitados autorizan y ejecutan pagos. El servicio no otorga firma bancaria ni faculta para manejar efectivo, endeudar, gravar o disponer de bienes.');
  rule('Comunicaciones y representación','Emitir comunicaciones ordinarias previstas en el Anexo A, como acuses y avisos logísticos.','Los contratos, convenios, actuaciones legales y oficios que comprometan a la ASADA corresponden a la persona con facultad suficiente.');
  paragraph('Antes de tramitar un gasto se verificará la partida, el saldo, el costo total con impuestos y el procedimiento aplicable. Se conservarán cotizaciones, autorizaciones, comprobantes y evidencia de recepción. El fraccionamiento para eludir topes queda prohibido. Las partes verificarán las prohibiciones del artículo 55 e informarán cualquier conflicto de interés para gestionar la abstención que corresponda.');

  section('6. Incidencias y continuidad del servicio');
  paragraph('Ante una avería o posible riesgo sanitario, Star Water avisará de inmediato al enlace y coordinará las actuaciones previstas en el protocolo vigente dentro de su alcance. Dejará constancia de los hechos, las medidas adoptadas y los pendientes. La ASADA asignará la cobertura fuera del horario acordado y coordinará con las personas competentes las medidas y notificaciones obligatorias.');
  paragraph('Toda actuación fuera de las atribuciones asignadas requerirá autorización expresa del órgano competente. El silencio y las instrucciones verbales de integrantes de la Junta no equivalen a un acuerdo. Las compras urgentes se sujetarán al procedimiento y límites del Anexo A.');

  section('7. Confidencialidad, registros y entrega');
  paragraph('Durante la vigencia se incluye el acceso a ASADA 360° Star Water para las tareas acordadas.');
  paragraph('Los expedientes y registros institucionales permanecen bajo control de la ASADA. Star Water utilizará la información para ejecutar este servicio, mantendrá accesos individuales según las funciones asignadas y comunicará a la ASADA cualquier incidente que afecte sus datos. Ambas partes observarán la normativa de protección de datos personales.');
  paragraph('Al cierre, Star Water entregará a la persona designada los expedientes y archivos bajo su control, junto con los asuntos pendientes, vencimientos y accesos institucionales que corresponda transferir. La ASADA verificará la entrega y revocará los accesos que procedan. El deber de confidencialidad continúa después del cierre.');

  section('8. Cambios, terminación y notificaciones');
  paragraph('Los cambios de alcance, honorarios o atribuciones se formalizarán por escrito. El contrato puede concluir por vencimiento, mutuo acuerdo o aviso escrito con treinta días naturales de anticipación, sujeto al régimen aplicable. Ante un incumplimiento subsanable, la parte afectada comunicará los hechos y concederá diez días hábiles para corregirlos. Al cierre se documentarán los trabajos realizados, los pagos devengados y la entrega de información.');

  if(y>100)page();
  section('Anexo A · Atribuciones y condiciones de ejecución');
  paragraph('El Anexo forma parte del contrato. Acta n.º '+v('minutes')+', acuerdo n.º '+v('agreement')+', del '+d('agreementDate')+'.');
  if(clean(input.reviewReference))paragraph('Referencia de revisión de la modalidad. '+clean(input.reviewReference));
  for(const {name,event,month,rules} of limits){
    section(name);
    const enabled=Number(input[event])>0&&Number(input[month])>=Number(input[event]);
    paragraph(enabled?'Tope por operación o evento '+money(input[event])+'. Tope mensual acumulado '+money(input[month])+'. Ambos incluyen los impuestos aplicables.':'Sin autorización específica. Se elevará la compra al órgano competente.');
    for(const rule of rules)paragraph(rule);
  }
  section('Facturación, cobro, comunicaciones y firmas');
  paragraph('Actuaciones aprobadas en facturación y cobro. Star Water podrá revisar lecturas, recibos y saldos pendientes, enviar recordatorios de pago y dar seguimiento a la morosidad. Cuando detecte un posible error de facturación o reciba una solicitud de arreglo de pago, documentará el caso y lo remitirá para aprobación de la persona u órgano competente de la ASADA. Las refacturaciones, descuentos, arreglos de pago, cortes y reconexiones se tramitarán conforme al procedimiento aprobado por la ASADA.');
  const authorizedSigner=clean(input.authorizedSigner)||v('representative')+' ('+v('authority')+')';
  paragraph('Comunicaciones y personas habilitadas. Star Water podrá enviar avisos operativos, confirmar la recepción de solicitudes, pedir documentos faltantes y comunicar el estado de los trámites. Podrá preparar borradores de oficios y respuestas para revisión. La firma de las resoluciones, los oficios que comprometan a la ASADA y los contratos corresponderá a '+authorizedSigner+', según las facultades documentadas en el acuerdo de Junta Directiva.');
  section('Calendario, responsables y canales');
  const visitDay=v('visitDay');
  paragraph('Se prestará una jornada presencial semanal los '+visitDay+' de '+v('visitHours')+', con '+v('lunch')+' de almuerzo, y seguimiento remoto entre visitas en la ventana acordada. Antes del inicio, las partes completarán en el Anexo A cómo se computan las '+v('monthlyHours')+' horas mensuales de referencia, los meses con cinco '+visitDay+' y los feriados. La prestadora utilizará equipo de cómputo propio.');
  paragraph('Enlace titular '+v('liaison')+'. Suplente '+v('backup')+'. Canal de incidencias '+v('incidents')+'.');
  paragraph('Correo ASADA '+v('asadaEmail')+'. Correo Star Water '+v('providerEmail')+'.');
  section('Condiciones adicionales');
  paragraph('El servicio incluye una jornada presencial por semana y seguimiento remoto en los horarios acordados. Star Water utilizará su propio equipo de cómputo y entregará a la Junta Directiva un informe mensual con las gestiones realizadas, los asuntos pendientes y las decisiones que requieran aprobación. Los gastos de operación estarán a cargo de la ASADA. Las visitas adicionales y la atención fuera del horario acordado se coordinarán y cotizarán por separado.');
  section('Texto de referencia para el acuerdo de Junta');
  paragraph('Una vez verificados la modalidad aplicable, las prohibiciones, el respaldo presupuestario y las facultades delegables, la Junta Directiva acuerda aprobar este contrato y su Anexo A. Autoriza su firma a la persona con representación suficiente y dispone que se comuniquen al personal las atribuciones aprobadas. Secretaría incorporará el acuerdo y el anexo al expediente.');
  section('Referencias normativas');
  paragraph('Reglamento de ASADAS, Decreto Ejecutivo n.º 42582-S-MINAE, arts. 53 a 55, 57 y 62. Código de Trabajo, art. 18. Ley del Impuesto al Valor Agregado, art. 9, inciso 34, cuando corresponda. Ley n.º 8968, Protección de la Persona frente al Tratamiento de sus Datos Personales.',{size:9,gap:3});

  font(9.5,true);
  const half=(width-12)/2;
  const signerLines=doc.splitTextToSize(v('representative'),half);
  font(8.7,false,muted);
  const asadaLines=doc.splitTextToSize(v('asada'),half);
  reserve(51+signerLines.length*4+asadaLines.length*4);
  section('Firmas');
  paragraph('Lugar y fecha de firma. '+v('place')+', '+d('signDate')+'.');
  y+=18;
  doc.setDrawColor(...line);
  doc.line(x,y,x+half,y);
  doc.line(W-x-half,y,W-x,y);
  y+=5;
  font(9.5,true);
  doc.text(signerLines,x,y,{lineHeightFactor:1.18});
  doc.text('MBA. Starlen Hidalgo Castro',W-x-half,y);
  font(8.7,false,muted);
  doc.text(asadaLines,x,y+signerLines.length*4,{lineHeightFactor:1.18});
  doc.text('Por Star Water',W-x-half,y+4);
  for(let n=1;n<=doc.getNumberOfPages();n++){
    doc.setPage(n);
    doc.setDrawColor(...line);
    doc.line(x,H-16,W-x,H-16);
    font(8,false,muted);
    doc.text(draft?'Star Water · Borrador para revisión':'Star Water · '+reference,x,H-10);
    doc.text('Página '+n+' de '+doc.getNumberOfPages(),W-x,H-10,{align:'right'});
  }
  doc.setProperties({title:'Contrato de servicios · '+v('asada'),author:'Star Water'});
  return doc;
}

const form=typeof document==='undefined'?null:document.querySelector('#administration-contract');
if(form){
 const $=id=>document.getElementById(id);
 const message=$('contract-status'),draftButton=$('contract-draft'),saveButton=$('contract-save');
 const buttons=[...form.querySelectorAll('.contract-actions button')];
 const archive=$('contract-archive'),query=$('contract-query'),list=$('contract-list');
 const archiveStatus=$('contract-archive-status'),moreButton=$('contract-archive-more');
 const editPanel=$('contract-edit-panel'),editNote=$('contract-edit-note'),originalLink=$('contract-original');
 const formatDate=new Intl.DateTimeFormat('es-CR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Costa_Rica'});
 const token=value=>clean(value).normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9-]+/gi,'-').replace(/^-|-$/g,'').slice(0,70);
 let snapshot,working=false,loaded=false,requestNumber=0,offset=0,activeQuery='';
 let editing=null,opening=false;
 const formData=()=>Object.fromEntries(new FormData(form));
 let baseline=JSON.stringify(formData());

 async function api(route,input){
  const options={credentials:'same-origin',cache:'no-store'};
  if(input)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  const response=await fetch('/api/administration-contract-'+route,options);
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'No se pudo completar la operación.');
  return result;
 }
 const fileUrl=id=>'/api/administration-contract-file?id='+encodeURIComponent(id);
 async function readOriginal(id){
  const pdfjs=await import('/vendor/abonados/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc='/vendor/abonados/pdf.worker.min.mjs';
  const task=pdfjs.getDocument({url:fileUrl(id),isEvalSupported:false});
  try{
   const pdf=await task.promise,pages=[];
   for(let i=1;i<=pdf.numPages;i++){
    const page=await pdf.getPage(i);
    const {items}=await page.getTextContent();
    pages.push(items.map(item=>item.str).join(' '));
   }
   return recoverAdministrationContract(pages.join(' '));
  }finally{await task.destroy();}
 }
 function showEditor(row,fields,note){
  form.reset();
  for(const element of form.elements){
   if(!element.name)continue;
   const value=fields[element.name];
   if(element.type==='checkbox')element.checked=false;
   else element.value=value??'';
  }
  editing=row;
  snapshot=undefined;
  saveButton.textContent='Guardar versión corregida';
  originalLink.href=fileUrl(row.id)+'&view=1';
  editNote.textContent='Editando '+row.reference+' · '+row.asada+'. '+note;
  editPanel.hidden=false;
  baseline=JSON.stringify(formData());
  message.textContent='';
  form.elements.asada.focus();
  editPanel.scrollIntoView({block:'start'});
 }
 async function openEditor(id){
  if(working||opening)return;
  const before=JSON.stringify(formData());
  if(before!==baseline&&!window.confirm('¿Querés abrir el contrato y descartar los cambios del formulario actual?'))return;
  opening=true;
  archiveStatus.textContent='Abriendo contrato…';
  try{
   const {row,formData:saved}=await api('edit?'+new URLSearchParams({id}));
   let fields=saved,note='Verificá la información antes de guardar.';
   if(!saved){
    try{
     fields=await readOriginal(row.id);
     note=Object.keys(fields).length
      ?'Se recuperaron datos del PDF. Comparalos con el original y completá los campos que falten.'
      :'Completá los datos tomando el PDF original como referencia.';
    }catch{
     fields={};
     note='Completá los datos tomando el PDF original como referencia.';
    }
   }
   if(working||JSON.stringify(formData())!==before){
    archiveStatus.textContent='El formulario cambió mientras se abría el contrato. Volvé a seleccionar Editar.';
    return;
   }
   showEditor(row,{...fields,asada:row.asada,reference:row.reference},note);
   archiveStatus.textContent='';
  }catch(error){archiveStatus.textContent=error.message;}
  finally{opening=false;}
 }
 $('contract-edit-cancel').addEventListener('click',()=>{
  if(working||opening)return;
  if(JSON.stringify(formData())!==baseline&&!window.confirm('¿Querés salir y descartar los cambios de esta edición?'))return;
  form.reset();
  editing=null;
  snapshot=undefined;
  editPanel.hidden=true;
  saveButton.textContent='Guardar contrato';
  baseline=JSON.stringify(formData());
  message.textContent='';
  form.elements.asada.focus();
 });
 function record(row){
  const wrapper=document.createElement('article');
  wrapper.className='contract-record';
  const info=document.createElement('div'),name=document.createElement('strong'),meta=document.createElement('small');
  name.textContent=row.asada;
  meta.textContent=row.reference+' · '+formatDate.format(new Date(row.created_at))+(row.previous_id?' · Versión corregida':'');
  info.append(name,meta);
  const actions=document.createElement('div');
  actions.className='contract-actions';
  const editButton=document.createElement('button');
  editButton.type='button';
  editButton.className='button outline';
  editButton.textContent='Editar';
  editButton.addEventListener('click',()=>openEditor(row.id));
  actions.append(editButton);
  const url=fileUrl(row.id);
  for(const [label,open] of [['Descargar PDF',false],['Abrir para imprimir',true]]){
   const link=document.createElement('a');
   link.className='button outline';
   link.href=url+(open?'&view=1':'');
   link.textContent=label;
   if(open){link.target='_blank';link.rel='noopener';}
   actions.append(link);
  }
  wrapper.append(info,actions);
  return wrapper;
 }
 async function refresh(search=activeQuery,more=false){
  const request=++requestNumber;
  activeQuery=search;
  if(!more){offset=0;loaded=false;list.replaceChildren();moreButton.hidden=true;}
  moreButton.disabled=true;
  archiveStatus.textContent='Cargando contratos…';
  try{
   const data=await api('list?'+new URLSearchParams({q:search,offset:String(offset)}));
   if(request!==requestNumber)return;
   list.append(...data.rows.map(record));
   offset+=data.rows.length;
   loaded=true;
   moreButton.hidden=!data.hasMore;
   archiveStatus.textContent=offset?'':search?'No hay contratos con esa búsqueda.':'Todavía no hay contratos guardados.';
  }catch(error){if(request===requestNumber)archiveStatus.textContent=error.message;}
  finally{if(request===requestNumber)moreButton.disabled=false;}
 }
 archive.addEventListener('toggle',()=>{if(archive.open&&!loaded&&!moreButton.disabled)refresh();});
 $('contract-search').addEventListener('submit',event=>{event.preventDefault();refresh(query.value.trim());});
 moreButton.addEventListener('click',()=>refresh(activeQuery,true));
 function logoImage(){
  return new Promise(resolve=>{
   const logo=new Image();
   logo.onload=()=>resolve(logo);
   logo.onerror=()=>resolve(null);
   logo.src='/assets/logo.png';
  });
 }
 function pdfData(doc){
  return new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(String(reader.result).split(',')[1]);
   reader.onerror=()=>reject(Error('No se pudo leer el PDF generado.'));
   reader.readAsDataURL(doc.output('blob'));
  });
 }
 async function generate(action){
  if(working||opening)return;
  const input=formData(),draft=action==='draft',save=action==='save';
  if(!draft){
   const error=checkAdministrationContract(input);
   if(error){message.textContent=error.message;form.elements[error.key].focus();return;}
  }
  if(!window.jspdf?.jsPDF||!window.AsadaDiagnosticFonts){message.textContent='No se pudo cargar el generador del PDF. Actualizá la página e intentá de nuevo.';return;}
  working=true;
  buttons.forEach(button=>button.disabled=true);
  message.textContent=save?'Guardando contrato…':'Preparando el PDF…';
  try{
   const signature=JSON.stringify(input);
   if(save){
    if(snapshot?.signature!==signature){
     const doc=buildAdministrationContract(input,{jsPDF:window.jspdf.jsPDF,fonts:window.AsadaDiagnosticFonts,logo:await logoImage()});
     snapshot={signature,id:crypto.randomUUID(),pdf:await pdfData(doc)};
    }
    const previousId=editing?.id??null;
    await api('save',{id:snapshot.id,asada:input.asada,reference:input.reference,pdf:snapshot.pdf,formData:input,previousId});
    message.textContent=previousId?'Versión corregida guardada.':'Contrato guardado.';
    baseline=signature;
    query.value='';
    archive.open=true;
    await refresh('');
   }else{
    const doc=buildAdministrationContract(input,{jsPDF:window.jspdf.jsPDF,fonts:window.AsadaDiagnosticFonts,logo:await logoImage()},draft);
    doc.save((draft?'Borrador_':'')+'Contrato_'+(token(input.reference)||'administracion')+'_'+(token(input.asada)||'ASADA')+'.pdf');
    message.textContent='PDF descargado.';
   }
  }catch(error){message.textContent=save?error.message:'No se pudo preparar el PDF. Revisá los campos e intentá de nuevo.';}
  finally{buttons.forEach(button=>button.disabled=false);working=false;}
 }
 form.addEventListener('submit',event=>{event.preventDefault();generate(event.submitter===saveButton?'save':'download');});
 draftButton.addEventListener('click',()=>generate('draft'));
}
