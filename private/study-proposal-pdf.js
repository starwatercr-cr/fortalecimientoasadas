import {STAGES,proposalTotals,money,percent,proposalReference,displayDate} from '/study-proposal-model.js?v=1';
const scripts=new Map();
function loadScript(url,ready){if(ready())return Promise.resolve();if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>ready()?resolve():reject(Error('No se pudo iniciar el generador PDF.'));s.onerror=()=>reject(Error('No se pudo cargar el generador PDF.'));document.head.append(s);}).catch(e=>{scripts.delete(url);throw e;}));return scripts.get(url);}
const scopes=[
 ['Diagnóstico del acueducto','Inventario y evaluación de fuentes, captaciones, pozos, conducción, tanques, redes, ramales e infraestructura existente.'],
 ['Levantamiento topográfico','Recorrido de la infraestructura relevante; coordenadas de elementos críticos, válvulas, hidrantes, cámaras, ventosas y estaciones de bombeo cuando existan. Perfil topográfico para modelación.'],
 ['Oferta y demanda','Evaluación con información y aforos disponibles; demanda actual, crecimiento poblacional y proyección a 20 años. Escenarios y déficits potenciales.'],
 ['Análisis hidráulico y pérdidas','Presiones, limitaciones, eficiencia, estimación de pérdidas con los datos disponibles y sectores que requieren atención.'],
 ['Priorización de mejoras','Recomendaciones inmediatas, de corto, mediano y largo plazo; sustituciones, sectorización y control, con justificación técnica.'],
 ['Criterios técnicos del AyA','Revisión de criterios de diseño, operación, seguridad e información requerida conforme a lineamientos aplicables al estudio.'],
 ['Presupuesto estimado de mejoras','Estimaciones de tuberías, almacenamiento, conducción, distribución, accesorios y obras complementarias; no equivalen a cotizaciones definitivas.'],
 ['Modelación hidráulica','Comportamiento del sistema existente y escenarios de crecimiento; evaluación de capacidad, fallas y golpe de ariete cuando resulte técnicamente necesario.'],
 ['Planos del acueducto','Trazado de redes y conducción, elementos identificados, notas, simbología y representación de propuestas de mejora.'],
 ['Memoria descriptiva','Antecedentes, infraestructura, condiciones operativas, características del entorno y desafíos identificados.'],
 ['Memoria de cálculo','Cálculos de caudales, presiones, pérdidas y escenarios, con supuestos documentados.'],
 ['Conceptualización de mejoras','Diseños preliminares y criterios de sostenibilidad. No incluye diseños constructivos especializados ni ejecución de obras.']
];
const duties=[
 ['Información y respaldos','Facilitar planos, estudios previos, consumos, registros de usuarios, caudales, análisis de agua, proyectos e infraestructura. La calidad del estudio depende de la información disponible.'],
 ['Coordinación de campo','Designar un contacto y personal de apoyo para visitas, recorridos y acceso seguro a los componentes del acueducto.'],
 ['Validación y seguimiento','Participar en reuniones, confirmar información y revisar entregables u observaciones oportunamente.'],
 ['Gestión institucional','La ASADA realiza las presentaciones formales y trámites que le correspondan; STAR WATER prepara la documentación y acompaña técnicamente la revisión del estudio.']
];
const exclusions=[
 'Perforación, pruebas de bombeo, estudios hidrogeológicos, aforos nuevos y análisis de laboratorio, salvo inclusión expresa.',
 'Diseños geotécnicos, estructurales, eléctricos, arquitectónicos y planos constructivos especializados.',
 'Visados, permisos, licencias, costos institucionales, pagos al CFIA o terceros y gestiones formales en representación de la ASADA.',
 'Reparaciones, detección o atención de fugas, excavaciones, obras civiles, suministro o instalación de materiales.',
 'Ampliaciones del alcance, visitas adicionales no previstas, seguros especiales y estudios ambientales no incluidos.'
];
export async function makeProposalPDF(p,id){
 await Promise.all([loadScript('/assets/jspdf.umd.min.js',()=>globalThis.jspdf?.jsPDF),loadScript('/assets/diagnostic-fonts.js',()=>globalThis.AsadaDiagnosticFonts)]);
 const doc=new globalThis.jspdf.jsPDF({format:'letter',unit:'mm',compress:true});
 for(const [style,key] of [['normal','regular'],['bold','bold']]){const f='Proposal-'+style+'.ttf';doc.addFileToVFS(f,globalThis.AsadaDiagnosticFonts[key]);doc.addFont(f,'Proposal',style);}
 const ref=proposalReference(id,p.date),W=216,H=279,M=17,AW=W-2*M,navy=[16,55,70],teal=[8,112,127],muted=[73,103,115];let logo=null;
 try{const r=await fetch('/assets/logo.png');if(r.ok){const blob=await r.blob();logo=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob);});}}catch{}
 let y=0;const font=(size,bold=false,color=navy)=>{doc.setFont('Proposal',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 function head(){doc.setFillColor(...navy);doc.rect(0,0,W,25,'F');if(logo){try{const props=doc.getImageProperties(logo),h=13,w=h*props.width/props.height;doc.addImage(logo,'PNG',M,6,w,h);}catch{logo=null;}}if(!logo){font(16,true,[255,255,255]);doc.text('STAR WATER',M,14);}font(8,false,[217,239,240]);doc.text('STAR WATER Ingeniería S.A.  |  '+ref,W-M,15,{align:'right'});y=35;}
 function page(){doc.addPage();head();}
 function ensure(h){if(y+h>258)page();}
 function text(t,{size=10,bold=false,color=navy,space=3,indent=0}={}){font(size,bold,color);const lines=doc.splitTextToSize(String(t),AW-indent);const lh=size*.46;for(const l of lines){ensure(lh+2);font(size,bold,color);doc.text(l,M+indent,y);y+=lh;}y+=space;}
 function heading(n,t){ensure(19);font(9,true,teal);doc.text(n,M,y);y+=5;text(t,{size:16,bold:true,space:2});}
 function item(title,body,compact=false){font(compact?9.7:10.5,true);const titles=doc.splitTextToSize(title,AW);font(9.4,false,muted);const lines=doc.splitTextToSize(body,AW);ensure(titles.length*(compact?4.5:4.9)+lines.length*4.4+(compact?5:8));text(title,{size:compact?9.7:10.5,bold:true,space:compact?.5:1});text(body,{size:9.4,color:muted,space:compact?1.8:4});}
 function band(label,value,sub){ensure(23);doc.setFillColor(235,247,247);doc.roundedRect(M,y-4,AW,23,2,2,'F');font(9,true,teal);doc.text(label,M+5,y+2);font(19,true);doc.text(value,M+5,y+11);if(sub){font(8,false,muted);doc.text(sub,M+5,y+16);}y+=27;}
 head();font(9,true,teal);doc.text('PROPUESTA TÉCNICA Y ECONÓMICA',M,y);y+=8;text('Estudio técnico integral del acueducto',{size:24,bold:true,space:5});
 text(p.asadaName,{size:17,bold:true,space:2});text('Fecha: '+displayDate(p.date)+'  |  Vigencia: '+p.validDays+' días calendario',{size:9,color:muted});
 if(p.taxId)text('Cédula jurídica: '+p.taxId,{size:9,color:muted,space:1});if(p.location)text('Ubicación: '+p.location,{size:9,color:muted,space:1});if(p.contact)text('Atención: '+p.contact,{size:9,color:muted,space:1});y+=6;
 heading('01','Una inversión para decidir con criterio');text('Detrás de cada acueducto hay una comunidad que confía en su ASADA. Nuestra propuesta busca que la Junta Directiva y la Administración conozcan el sistema, anticipen necesidades y prioricen inversiones respaldadas por información técnica.');
 item('Objetivo general','Elaborar un estudio integral que evalúe la situación técnica, hidráulica, operativa y administrativa del sistema para orientar la continuidad, eficiencia y sostenibilidad del servicio.');
 item('Propósito particular',p.purpose);
 const facts=[['Usuarios / pajas',p.users],['Conducción (km)',p.conductionKm],['Distribución (km)',p.distributionKm],['Tanques',p.tanks],['Fuentes',p.sources]].filter(([,v])=>v!=='');
 if(facts.length){text('Información de partida aportada por la ASADA',{size:10,bold:true,space:1});text(facts.map(([k,v])=>k+': '+v).join('  |  '),{size:9,color:muted});}
 const t=proposalTotals(p);band('INVERSIÓN PROPUESTA',money(t.total),p.taxMode==='excluded'?'Monto sin IVA · el impuesto que corresponda no está incluido':'Monto total con IVA calculado según tasa indicada');
 text('Plazo máximo previsto para la entrega del informe final: '+p.deliveryMonths+' meses, sujeto a las condiciones de ejecución descritas en esta propuesta.',{size:9,color:muted});
 page();heading('02','Alcances del servicio');text('El estudio comprende los siguientes componentes, conforme al acceso y los datos técnicos disponibles.',{size:9.5,color:muted});
 scopes.forEach(([title,body],i)=>item(String(i+1).padStart(2,'0')+'  '+title,body,true));
 if(p.scopeNotes){text('Condiciones particulares del alcance',{size:12,bold:true});text(p.scopeNotes);}
 if(y>110)page();else y+=10;heading('03','Entregables y cronograma');
 item('Primer entregable','Diagnóstico preliminar, información levantada, antecedentes y principales observaciones para revisión y coordinación con la ASADA.',true);
 item('Entrega a la Junta Directiva','Informe del estudio, memorias, resultados de modelación, planos, estimaciones de mejoras y recomendaciones. Presentación de resultados a la Junta Directiva.',true);
 item('Revisión ante AyA','Preparación del expediente técnico y acompañamiento para aclaraciones u observaciones relacionadas con el alcance contratado, hasta la resolución de la revisión. La aprobación depende del AyA y no se garantiza un plazo institucional.',true);
 text('Plazo de entrega: '+p.deliveryMonths+' meses contados desde la firma, '+(p.payments.some(x=>x.stage==='initial')?'pago inicial y ':'')+'disponibilidad de la información y accesos necesarios, según las condiciones acordadas. Eventos extraordinarios, clima, restricciones de acceso o demoras de información podrán requerir un ajuste coordinado. El tiempo que tome la revisión del AyA es adicional.',{size:9.5,color:muted,space:1});
 heading('04','Responsabilidades de la ASADA');duties.forEach(d=>item(...d,true));
 heading('05','Exclusiones');exclusions.forEach(x=>{font(9.2,false,muted);ensure(doc.splitTextToSize('• '+x,AW).length*4.3+2);text('• '+x,{size:9.2,color:muted,space:1});});
 if(y>100)page();else y+=12;heading('06','Propuesta económica');
 text('Estudio Técnico Integral · precio por el alcance indicado',{size:10,bold:true});
 item('Precio base',money(t.base));if(p.taxMode==='added')item('IVA ('+percent(p.taxRateBps)+')',money(t.tax));else text('El IVA que corresponda no está incluido en el monto indicado. Los pagos siguientes se calculan sobre el precio sin IVA.',{size:9,color:muted});
 band(p.taxMode==='added'?'TOTAL COTIZADO CON IVA':'TOTAL COTIZADO SIN IVA',money(t.total));
 text('Forma de pago · hasta cuatro hitos',{size:12,bold:true});
 t.payments.forEach((x,i)=>{const stage=STAGES.find(s=>s.id===x.stage);ensure(24);doc.setFillColor(240,247,248);doc.roundedRect(M,y-3,AW,11,2,2,'F');font(10,true);doc.text(String(i+1)+'. '+stage.label,M+4,y+3);doc.text(percent(x.percentBps)+'  ·  '+money(x.cents),W-M-4,y+3,{align:'right'});y+=13;text(stage.description,{size:9,color:muted,space:4});});
 if(p.bankDetails){text('Datos bancarios',{size:10,bold:true});text(p.bankDetails,{size:9,color:muted});}
 ensure(43);text('Aceptación y firma',{size:13,bold:true});text('Esta propuesta tiene vigencia de '+p.validDays+' días calendario desde la fecha de emisión. Las condiciones finales se formalizarán mediante el acuerdo o contrato que corresponda.',{size:9,color:muted});y+=17;doc.setDrawColor(...navy);doc.line(M,y,M+78,y);doc.line(M+96,y,W-M,y);y+=4;font(8,true);doc.text(doc.splitTextToSize(p.signer,78),M,y);doc.text('Representante autorizado de la ASADA',M+96,y,{maxWidth:84});y+=7;font(8,false,muted);doc.text(doc.splitTextToSize(p.signerRole,78),M,y);doc.text('Nombre, firma y fecha',M+96,y);
 const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setDrawColor(195,216,222);doc.line(M,H-14,W-M,H-14);font(8,false,muted);doc.text('STAR WATER Ingeniería S.A. · Cédula jurídica 3 101 797664 · info@starwater.cr · 7300-6172',M,H-9);doc.text(i+' / '+pages,W-M,H-9,{align:'right'});}
 return doc.output('blob');
}
