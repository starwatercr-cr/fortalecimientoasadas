import {STAGES,proposalTotals,money,percent,proposalReference,displayDate,SIGNER,SIGNER_ROLE} from '/study-proposal-model.js?v=2';
const scripts=new Map();
function loadScript(url,ready){if(ready())return Promise.resolve();if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>ready()?resolve():reject(Error('No se pudo iniciar el generador PDF.'));s.onerror=()=>reject(Error('No se pudo cargar el generador PDF.'));document.head.append(s);}).catch(e=>{scripts.delete(url);throw e;}));return scripts.get(url);}
const scopes=[
 ['Diagnóstico del acueducto','Revisaremos cómo funciona el acueducto desde las nacientes o pozos hasta las viviendas. Identificaremos el estado de las captaciones, tuberías, tanques y redes, para que la ASADA conozca cuáles componentes funcionan bien y cuáles requieren atención.'],
 ['Levantamiento topográfico','Recorreremos el sistema para ubicar sus obras, tuberías, válvulas, hidrantes, medidores y estaciones de bombeo, cuando existan. Registraremos las elevaciones y coordenadas necesarias para conocer el recorrido del agua y preparar los planos y el modelo del acueducto.'],
 ['Oferta y demanda de agua','Compararemos el caudal disponible, según los aforos existentes, con el consumo actual de los abonados y la demanda proyectada a 20 años. Esto permitirá identificar posibles faltantes de agua y orientar las decisiones sobre nuevas conexiones, almacenamiento e inversiones.'],
 ['Análisis hidráulico y pérdidas','Analizaremos cómo llega el agua a los distintos sectores: presiones, capacidad de las tuberías y lugares donde el servicio puede ser limitado. Revisaremos las posibles pérdidas con los datos disponibles, para orientar acciones de mejora sin sustituir una campaña de detección de fugas.'],
 ['Priorización de mejoras','Ordenaremos las necesidades del acueducto según su importancia y urgencia. La Junta Directiva podrá distinguir qué atender primero, qué incorporar al presupuesto y qué proyectos programar a mediano y largo plazo, como cambios de tuberías, tanques o sectorización.'],
 ['Criterios técnicos del AyA','Revisaremos los lineamientos técnicos del AyA aplicables al estudio y documentaremos cómo se utilizan en cada análisis. De esta manera, la ASADA contará con un expediente organizado para facilitar la revisión institucional, sin que ello garantice su aprobación.'],
 ['Presupuesto de mejoras','Estimaremos de forma preliminar cuánto podrían costar las obras recomendadas, como tuberías, tanques, accesorios y otras intervenciones. Estas cifras servirán para planificar el presupuesto, buscar financiamiento y priorizar proyectos; no son una cotización definitiva de construcción.'],
 ['Modelación hidráulica','Representaremos el acueducto mediante un modelo computacional basado en la información disponible. Simularemos cómo se mueve el agua, las presiones y el comportamiento del sistema ante distintas demandas; se revisará el golpe de ariete cuando sea técnicamente necesario.'],
 ['Planos técnicos','Prepararemos planos para que la ASADA pueda visualizar el recorrido de las tuberías, la ubicación de sus componentes y las mejoras recomendadas. Serán un respaldo para la administración, el fontanero y la Junta Directiva al planificar intervenciones.'],
 ['Memoria descriptiva','Organizaremos en un documento los antecedentes del acueducto, las características de su infraestructura, la forma en que opera y los hallazgos del estudio. Así, la ASADA conservará información útil para futuras administraciones y no dependerá únicamente del conocimiento de una persona.'],
 ['Memoria de cálculo','Dejaremos documentados los cálculos que respaldan las conclusiones: caudales, presiones, pérdidas, demanda y resultados del modelo. Se explicarán las fuentes de información, los supuestos y las limitaciones para que las recomendaciones tengan un fundamento verificable.'],
 ['Conceptualización de mejoras','Plantearemos alternativas preliminares para resolver las necesidades identificadas, como ampliar la capacidad de almacenamiento o mejorar la conducción y distribución. Esto permitirá definir futuros proyectos y gestionar recursos; no comprende los diseños especializados para construir las obras.']
];
const duties=[
 ['Información','Facilitar planos, estudios, consumos, registros de usuarios, aforos, análisis y antecedentes disponibles.'],
 ['Coordinación','Designar un contacto y personal de apoyo para visitas, accesos seguros y recorridos de campo.'],
 ['Seguimiento','Revisar entregables, atender consultas y participar en reuniones oportunamente.'],
 ['Gestión ante AyA','La ASADA realiza los trámites formales; STAR WATER prepara el expediente y brinda acompañamiento técnico.']
];
const exclusions=[
 'Perforación, pruebas de bombeo, hidrogeología, aforos nuevos y análisis de laboratorio, salvo inclusión expresa.',
 'Diseños estructurales, geotécnicos, eléctricos, arquitectónicos y planos constructivos especializados.',
 'Visados, licencias, permisos, tasas, pagos institucionales o trámites formales en representación de la ASADA.',
 'Reparaciones, detección de fugas, excavaciones, materiales y ejecución de obras.',
 'Ampliaciones de alcance, visitas adicionales, seguros especiales y estudios ambientales no previstos.'
];
export async function makeProposalPDF(p,id,sourceInvitationId=null){
 await Promise.all([loadScript('/assets/jspdf.umd.min.js',()=>globalThis.jspdf?.jsPDF),loadScript('/assets/diagnostic-fonts.js',()=>globalThis.AsadaDiagnosticFonts)]);
 const doc=new globalThis.jspdf.jsPDF({format:'letter',unit:'mm',compress:true});
 for(const [style,key] of [['normal','regular'],['bold','bold']]){const f='Proposal-'+style+'.ttf';doc.addFileToVFS(f,globalThis.AsadaDiagnosticFonts[key]);doc.addFont(f,'Proposal',style);}
 const ref=proposalReference(id,p.date,sourceInvitationId),W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=19,AW=W-2*M,navy=[16,55,70],teal=[8,112,127],muted=[72,100,111],ink=[27,53,65],line=[209,224,227],pale=[239,247,247],white=[255,255,255],bottom=H-24;let logo=null,y=0;
 try{const r=await fetch('/assets/logo.png');if(r.ok){const blob=await r.blob();logo=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob);});}}catch{}
 const font=(size,bold=false,color=ink)=>{doc.setFont('Proposal',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 function head(){doc.setFillColor(...navy);doc.rect(0,0,W,20,'F');if(logo){try{const props=doc.getImageProperties(logo),h=11.5,w=h*props.width/props.height;doc.addImage(logo,'PNG',M,4.1,w,h);}catch{logo=null;}}if(!logo){font(13,true,white);doc.text('STAR WATER',M,12);}font(7.7,false,[218,239,239]);doc.text(sourceInvitationId?'REFERENCIA DE SOLICITUD':'REFERENCIA DE PROPUESTA',W-M,8.2,{align:'right'});font(10,true,white);doc.text(ref,W-M,13.9,{align:'right'});doc.setFillColor(...teal);doc.rect(0,20,W,1.1,'F');y=32;}
 function page(){doc.addPage();head();}
 function ensure(h){if(y+h>bottom)page();}
 function measured(t,size,bold,width=AW){font(size,bold);return doc.splitTextToSize(String(t),width);}
 function text(t,{size=10.25,bold=false,color=ink,space=3,indent=0,width=AW-indent}={}){const lines=measured(t,size,bold,width),lh=size*.43;for(const l of lines){ensure(lh+1);font(size,bold,color);doc.text(l,M+indent,y);y+=lh;}y+=space;}
 // A flowing layout: keep each short entry intact, reserve room for the first
 // entry beneath a heading, and never start a new sheet solely for a subsection.
 function height(t,size,bold=false,width=AW){return measured(t,size,bold,width).length*size*.43;}
 function section(num,title,reserve=18){const h=height(title,15.5,true);ensure(h+reserve+12);y+=3;font(8,true,teal);doc.text(num,M,y);y+=5.5;text(title,{size:15.5,bold:true,space:1,color:navy});doc.setDrawColor(...line);doc.line(M,y-1,W-M,y-1);y+=4;}
 function block(title,body,{compact=false}={}){const h=height(title,10.1,true)+height(body,9.8)+(compact?3:4);ensure(h>78?25:h+1);text(title,{size:10.1,bold:true,color:navy,space:1});text(body,{size:9.8,color:ink,space:compact?1:2});}
 function compactSection(num,title,reserve=18){const h=height(title,14.5,true,AW-11);ensure(h+reserve+7);y+=3;font(8.4,true,teal);doc.text(num,M,y);text(title,{size:14.5,bold:true,space:1,color:navy,indent:11,width:AW-11});doc.setDrawColor(...line);doc.line(M,y-1,W-M,y-1);y+=3;}
 function scopeRow(n,title,body){const width=AW-12,ht=height(title,10.15,true,width)+height(body,9.7,false,width)+5;ensure(ht+1);doc.setFillColor(...pale);doc.roundedRect(M,y-3.4,8.8,8.4,1.6,1.6,'F');font(8.6,true,teal);doc.text(String(n).padStart(2,'0'),M+4.4,y+2,{align:'center'});text(title,{size:10.15,bold:true,color:navy,indent:12,width,space:.7});text(body,{size:9.7,color:ink,indent:12,width,space:2.1});}
 function summaryCard(label,value,sub=''){const counts=measured(value,19,true,AW-12),subLines=sub?measured(sub,9,false,AW-12):[];const ht=9+counts.length*8.8+(sub?subLines.length*4.3+3:0)+6;ensure(ht+5);doc.setFillColor(...pale);doc.roundedRect(M,y-4,AW,ht,2,2,'F');font(8.5,true,teal);doc.text(label,M+6,y+2);font(19,true,navy);doc.text(counts,M+6,y+11,{lineHeightFactor:1.25});if(sub){font(9,false,muted);doc.text(subLines,M+6,y+11+counts.length*8.8,{lineHeightFactor:1.2});}y+=ht+2;}
 head();font(8.8,true,teal);doc.text('PROPUESTA TÉCNICA Y ECONÓMICA  /  SERVICIOS DE INGENIERÍA',M,y);y+=10;
 text('Estudio técnico integral',{size:25,bold:true,color:navy,space:0});text('del sistema de abastecimiento de agua potable',{size:15.5,color:muted,space:7});
 // Recipient and case details, formatted as a separate editorial card.
 const recipient=[['DESTINATARIA',p.asadaName],['Cédula jurídica',p.taxId],['Ubicación',p.location],['Atención',p.contact],['Fecha de emisión',displayDate(p.date)],['Vigencia',p.validDays+' días calendario']].filter(([,v])=>v);
 const first=measured(recipient[0][1],15,true,AW-12);let cardH=7+first.length*15*.43+1+5;
 for(const [k,v] of recipient.slice(1))cardH+=Math.max(1,measured(k+': '+v,9,false,AW-12).length)*9*.43+1;
 ensure(cardH+8);doc.setFillColor(...pale);doc.roundedRect(M,y-5,AW,cardH+5,2,2,'F');font(8,true,teal);doc.text('DESTINATARIA',M+6,y);y+=7;text(p.asadaName,{size:15,bold:true,color:navy,indent:6,width:AW-12,space:1});
 for(const [k,v] of recipient.slice(1))text(k+': '+v,{size:9,color:muted,indent:6,width:AW-12,space:1});y+=11;
 text('Objetivo de la propuesta',{size:11,bold:true,color:navy,space:1});
 text('Conocer la capacidad del acueducto, identificar limitaciones y priorizar inversiones para mejorar la continuidad y sostenibilidad del servicio de agua potable.',{size:10,space:3});
 block('Necesidad particular de la ASADA',p.purpose);
 const facts=[['Usuarios / pajas',p.users],['Conducción (km)',p.conductionKm],['Distribución (km)',p.distributionKm],['Tanques',p.tanks],['Fuentes',p.sources]].filter(([,v])=>v!=='');
 if(facts.length){text('Información inicial aportada (por verificar)',{size:9.5,bold:true,color:teal,space:1});text(facts.map(([k,v])=>k+': '+v).join('  ·  '),{size:9.4,color:muted,space:2});}
 const t=proposalTotals(p);

 section('01','Alcance técnico del estudio',30);
 scopes.forEach(([a,b],i)=>scopeRow(i+1,a,b));
 if(p.scopeNotes)block('Condiciones particulares del servicio',p.scopeNotes);
 section('02','Metodología y entregables',27);
 scopeRow(1,'Inicio y coordinación','Reunión de arranque, recopilación de documentos, planificación de visitas y revisión de accesos.');
 scopeRow(2,'Primer entregable','Diagnóstico preliminar, información de campo y hallazgos iniciales para revisión de la ASADA.');
 scopeRow(3,'Entrega a Junta Directiva','Informe final con memorias, modelación, planos, presupuestos de mejora y recomendaciones. Presentación de los resultados.');
 scopeRow(4,'Revisión ante el AyA','Preparación del expediente y atención de observaciones dentro del alcance contratado. La aprobación y los plazos de revisión dependen del AyA.');
 block('Plazo de entrega',p.deliveryMonths+' meses desde la firma del contrato, '+(p.payments.some(x=>x.stage==='initial')?'el pago inicial y ':'')+'la disponibilidad de información y accesos. Clima, restricciones de acceso o demoras de información podrán requerir ajustes coordinados. El plazo de revisión del AyA es adicional.');
 compactSection('03','Responsabilidades de la ASADA',24);
 duties.forEach(([a,b])=>block(a,b,{compact:true}));
 // Keep the exclusions together so that two final bullet points cannot be
 // stranded on an otherwise empty page before the commercial section.
 const exclusionsH=exclusions.reduce((sum,x)=>sum+height('• '+x,9.4,false,AW-4)+1.5,0);
 compactSection('04','Servicios no incluidos',exclusionsH+2);
 exclusions.forEach(x=>{ensure(height(x,9.4,false,AW-4)+3);text('• '+x,{size:9.4,color:muted,indent:2,width:AW-4,space:1.5});});
 // Keep the price and first payment together. Let the rest flow instead of
 // forcing a new page regardless of remaining content.
 // Reserve the complete commercial section whenever it fits on one page.
 // This prevents a signature-only continuation after the last instalment.
 const paymentHeight=t.payments.reduce((n,x)=>n+11+height(STAGES.find(s=>s.id===x.stage).description,9.35,false,AW-6),0);
 const bankHeight=p.bankDetails?height(p.bankDetails,9.8)+height('Datos bancarios para pago',10.1,true)+4:0;
 const exempt=p.taxMode==='excluded';
 const standard=proposalTotals({...p,taxMode:'added',taxRateBps:1300});
 const exemptionText='El monto se cotiza exonerado del IVA, sujeto a que la ASADA entregue el formulario y la autorización de exoneración vigente del Ministerio de Hacienda, aplicable a este servicio antes de la facturación. Si no presenta el respaldo necesario, se adicionará el 13 % de IVA correspondiente.';
 const paymentBasis='Los pagos se calculan sobre el monto exonerado; si no aplica la exoneración, se recalcularán con IVA.';
 const contractTitle='Contrato de cumplimiento del estudio técnico';
 const contractText='Una vez aprobada la propuesta por la Junta Directiva, STAR WATER elaborará un contrato de prestación de servicios para revisión y firma de ambas partes antes de iniciar los trabajos. El contrato establecerá el alcance acordado, los entregables, el cronograma, la forma de pago, las responsabilidades y el procedimiento para coordinar ajustes y atender observaciones. Así, la ASADA tendrá respaldo escrito para dar seguimiento a los compromisos y verificar el cumplimiento del estudio.';
 const validityText='Vigencia de la cotización: '+p.validDays+' días calendario desde la emisión. Esta propuesta no constituye un contrato.';
 const contractHeight=height(contractTitle,10.5,true)+height(contractText,9.35)+height(validityText,9.35)+5;
 const economicReserve=(exempt?8:18)+(exempt?height(exemptionText,9.5)+height(paymentBasis,9.3)+21:10)+27+9+paymentHeight+bankHeight+contractHeight+28;
 section('05','Propuesta económica',Math.min(economicReserve+6,bottom-32-22));
 const economicRows=exempt?[]:[['Precio del estudio técnico integral',money(t.base)],['IVA ('+percent(p.taxRateBps)+')',money(t.tax)]];
 for(const [k,v] of economicRows){ensure(9);font(10,false,ink);doc.text(k,M,y);font(10,true,navy);doc.text(v,W-M,y,{align:'right'});doc.setDrawColor(...line);doc.line(M,y+3,W-M,y+3);y+=10;}
 if(exempt){
  text(exemptionText,{size:9.5,color:muted,space:3});
  summaryCard('MONTO EXONERADO DEL IVA (CONDICIONAL)',money(t.total));
  const alternative='Sin exoneración: IVA (13 %) '+money(standard.tax)+' · Total '+money(standard.total);
  text(alternative,{size:9.5,bold:true,color:navy,space:2});
  text(paymentBasis,{size:9.3,color:muted,space:3});
 }else summaryCard('TOTAL COTIZADO CON IVA',money(t.total));
 ensure(32);text('Forma de pago',{size:12,bold:true,color:navy,space:2});
 for(const [i,x] of t.payments.entries()){const stage=STAGES.find(s=>s.id===x.stage),lh=measured(stage.description,9.35,false,AW-8).length*4.33;ensure(13+lh);doc.setFillColor(...pale);doc.roundedRect(M,y-4,AW,9,1.6,1.6,'F');font(9.7,true,navy);doc.text(String(i+1)+'. '+stage.label,M+3,y+2);font(9.5,true,teal);doc.text(percent(x.percentBps)+'  ·  '+money(x.cents),W-M-3,y+2,{align:'right'});y+=9;text(stage.description,{size:9.35,color:muted,indent:3,width:AW-6,space:2});}
 if(p.bankDetails){block('Datos bancarios para pago',p.bankDetails,{compact:true});}
 ensure(contractHeight+28);text(contractTitle,{size:10.5,bold:true,color:navy,space:1});text(contractText,{size:9.35,space:2,color:ink});text(validityText,{size:9.35,space:1,color:muted});
 ensure(27);y+=3;font(10,false,ink);doc.text('Atentamente,',M,y);y+=12;doc.setDrawColor(...navy);doc.setLineWidth(.45);doc.line(M,y,M+100,y);y+=6;font(11,true,navy);doc.text(SIGNER,M,y);y+=5;font(9.6,false,muted);doc.text(SIGNER_ROLE,M,y);
 const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setDrawColor(...line);doc.setLineWidth(.3);doc.line(M,H-15,W-M,H-15);font(7.8,false,muted);doc.text('STAR WATER Ingeniería S.A. · Cédula jurídica 3 101 797664 · info@starwater.cr · Tel. 7300-6172',M,H-10);font(8,true,teal);doc.text(String(i).padStart(2,'0')+' / '+String(pages).padStart(2,'0'),W-M,H-10,{align:'right'});}
 return doc.output('blob');
}
