import {contractTemplate} from './contract-template.js';
import {requireCompleteContract,findContractPlan,contractPrice,contractTax,contractVersion,formatContractPrice} from './contract-model.js';
export function contractParagraphs(input){
 const c=requireCompleteContract(input),plan=findContractPlan(c.plan),date=s=>s.split('-').reverse().join('/'),identifier=c.contractNumber;
 
 const result=[];
 for(const item of contractTemplate){let t=item.text;
 if(t.startsWith('Este contrato regula'))t='Este contrato regula el acceso a la plataforma y el acompañamiento cuando se contrate, conforme a la modalidad seleccionada y a las condiciones que ambas partes revisarán y aceptarán antes de firmar.';
 if(t.startsWith('Comparecen '))t='Comparecen STAR WATER, cédula jurídica 3-101-797664, con domicilio en '+c.providerAddress+', representada legalmente por Starlen Hidalgo Castro, cédula de identidad 702210136; y '+c.legalName+', cédula jurídica '+c.tax+', con domicilio en '+c.address+', representada por '+c.representative+', cédula '+c.representativeId+', en calidad de '+c.position+', con fundamento de representación en '+c.representation+', en adelante LA ASADA.';
 else if(t.startsWith('Las personas firmantes'))t='Las personas firmantes acreditarán facultades suficientes mediante la documentación de representación correspondiente. LA ASADA hace constar la autorización de su Junta Directiva mediante acuerdo '+c.agreement+', sesión '+c.session+', del '+date(c.agreementDate)+'.';
 else if(t.startsWith('Módulos y funciones habilitados:'))t='Módulos habilitados según la configuración vigente: Nuestra ASADA, diagnóstico, Panel de gestión, estados financieros, acuerdos y seguimiento, informes para la Asamblea, recurso humano, proveedores y bodega, morosidad, operación y calidad del agua, herramientas del recurso hídrico, consulta documental y Prioridades de la Administración. La descripción y el alcance efectivo se revisarán antes de firmar.';
 else if(t.startsWith('La vigencia inicial'))t=t.replace('[FECHA DE ACTIVACIÓN]',date(c.start)).replace('[FECHA DE FINALIZACIÓN]',date(c.end));
 else if(t.startsWith('Correo de STAR WATER'))t=t.replace('[CORREO]',c.email);
 else if(t.startsWith('Las partes declaran'))t=t.replace('[LUGAR]',c.place).replace('[FECHA]',date(c.signDate));
 else if(t.startsWith('Documento o versión:'))t='Contrato N.º '+identifier+' · Versión '+c.templateVersion+'. Anexos: no se incorporan anexos adicionales mediante este formulario. Cualquier anexo deberá identificarse y ser aceptado por ambas partes antes de la firma.';
 else if(t.startsWith('POR LA ASADA')){t='POR LA ASADA · '+c.legalName;}
 else if(t.startsWith('Nombre de la persona representante:'))t='Nombre de la persona representante: '+c.representative;
 else if(t.startsWith('Identificación:'))t='Cédula de identidad: '+c.representativeId;
 else if(t.startsWith('Cargo y fundamento de representación:'))t='Cargo: '+c.position+'. Fundamento: '+c.representation;
 else if(t.startsWith('Fundamento de representación:'))t='Fundamento de representación: '+c.providerRepresentation;
 else if(t.startsWith('Autorización de la Junta'))t='Autorización de la Junta Directiva: acuerdo '+c.agreement+', sesión '+c.session+', del '+date(c.agreementDate)+'.';
 if(t.startsWith('El alcance del acompañamiento'))t='El alcance del acompañamiento y los servicios adicionales se regirán por la cotización aceptada y la ficha de contratación. Las visitas, capacitaciones y sesiones virtuales se incluyen únicamente cuando se acuerden en la cotización. El soporte de uso de la plataforma está incluido en todas las modalidades.';
 if(t.startsWith('LA ASADA pagará la mensualidad'))t='LA ASADA pagará '+formatContractPrice(contractPrice(c))+' mensuales, '+contractTax(plan)+', por la modalidad '+plan.name+'. En la modalidad con acompañamiento, la mensualidad cotizada incluye el acceso a la plataforma. Durante los veinticuatro meses, STAR WATER no modificará unilateralmente el precio. Cualquier variación de alcance o precio requerirá acuerdo escrito, sin perjuicio de los ajustes tributarios obligatorios que se identifiquen y comuniquen conforme a la ley.';
 if(t.startsWith('El pago podrá hacerse en dólares'))t='El pago se realizará en colones costarricenses, conforme al monto acordado y a la factura correspondiente. El comprobante permitirá identificar la ASADA, la factura y el período cancelado. Los medios de pago autorizados son los siguientes:';
 if(/\[[^\]]+\]/.test(t))throw Error('El contrato contiene datos pendientes de completar.');
 t=t.replaceAll('Centro de decisiones','Prioridades de la Administración');
 result.push({...item,text:t,signature:t.startsWith('Firma ___'),pageBreak:t==='Aceptación y firmas'});
 if(item.text==='Primera Objeto y finalidad')continue;
 if(t.startsWith('La plataforma es una herramienta de apoyo.')){
 result.push({heading:true,text:'Modalidad y condiciones acordadas'},{text:'Modalidad: '+plan.name+'. Mensualidad: '+formatContractPrice(contractPrice(c))+', '+contractTax(plan)+'. Abonados registrados: '+c.users+'. Tres cuentas individuales autorizadas. Vigencia inicial: '+date(c.start)+' al '+date(c.end)+'. Referencia de cotización: '+c.providerQuoteReferenceCRC+'.'});
 if(plan.legacy&&plan.accompaniment)result.push({heading:true,text:'Acompañamiento incluido'},{text:'Dos visitas presenciales mensuales, previstas para la primera y cuarta semana, y una sesión virtual mensual de seguimiento. La segunda visita incluye capacitación de tres horas a la Junta Directiva, con participación del equipo según el tema. Las fechas concretas se acordarán con LA ASADA y las reprogramaciones quedarán documentadas.'},{text:'La primera visita se orienta al trabajo práctico, revisión de procesos y compromisos. El diagnóstico inicial y el Plan de Fortalecimiento definirán prioridades, responsables, plazos y productos. Se revisarán resultados en los meses 6 y 12; para los meses 13 a 24 se actualizará el plan, manteniendo la frecuencia contratada. STAR WATER acompaña la aplicación; la Junta dirige y aprueba, la administración ejecuta y el personal operativo aporta información.'});
 if(plan.accompaniment)result.push({heading:true,text:'Acompañamiento según cotización'},{text:'Referencia de la cotización: '+c.providerQuoteReferenceCRC+'. Alcance y modalidad acordados: '+c.providerQuoteScopeCRC+'. La mensualidad indicada incluye el acceso a la plataforma. Las visitas, capacitaciones, seguimiento y productos serán únicamente los definidos en esta cotización.'});
 result.push({text:'Estudios técnicos especializados, análisis de laboratorio, obras, trámites profesionales específicos y equipos requieren presupuesto y aceptación adicionales. Si se contrata solo la plataforma, las visitas y capacitaciones no están incluidas.'});
 }
 }
 return {c,plan,identifier,paragraphs:result};
}
export async function buildContractPDF(input){
 const data=contractParagraphs(input);
 if(!window.jspdf?.jsPDF||!window.AsadaDiagnosticFonts)throw Error('No se cargó el generador PDF. Actualice la página.');
 const doc=new window.jspdf.jsPDF({unit:'mm',format:'letter',compress:true,putOnlyUsedFonts:true});
 for(const [style,key]of [['normal','regular'],['bold','bold']]){const name='Contract-'+style+'.ttf';doc.addFileToVFS(name,window.AsadaDiagnosticFonts[key]);doc.addFont(name,'Contract',style);}
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),x=17,width=W-x*2,bottom=H-17,navy=[16,54,65],teal=[9,112,125],ink=[27,44,53],muted=[77,103,114],white=[255,255,255];let y=22,logo=null;
 try{const r=await fetch('/assets/logo.png');if(r.ok){const b=await r.blob();logo=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(b);});}}catch{}
 doc.setProperties({title:'Contrato '+data.identifier+' - '+data.c.legalName,author:'Star Water',subject:data.c.templateVersion});
 const font=(size=9.5,bold=false,color=ink)=>{doc.setFont('Contract',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 function header(){doc.setFillColor(...navy);doc.rect(0,0,W,15,'F');if(logo){try{const prop=doc.getImageProperties(logo),ht=8.8;doc.addImage(logo,'PNG',x,3,ht*prop.width/prop.height,ht);}catch{logo=null;}}if(!logo){font(12,true,white);doc.text('STAR WATER',x,10);}font(8,true,white);doc.text('CONTRATO N.º '+data.identifier,W-x,7,{align:'right'});font(7,false,[207,231,231]);doc.text('Servicio para ASADAS',W-x,11,{align:'right'});y=22;}
 function page(){doc.addPage();header();}
 function need(h){if(y+h>bottom)page();}
 function linesFor(t,size,bold=false){font(size,bold);return doc.splitTextToSize(t,width);}
 function paragraph(t,{size=9.3,bold=false,color=ink,space=1.7,justify=true}={}){
  const lines=linesFor(t,size,bold),lh=size*.40;
  let at=0;while(at<lines.length){let room=Math.floor((bottom-y)/lh);if(room<2&&lines.length-at>1||room<1){page();room=Math.floor((bottom-y)/lh);}const n=Math.min(room,lines.length-at);font(size,bold,color);
   doc.text(lines.slice(at,at+n),x,y,{align:justify&&!bold?'justify':'left',maxWidth:width,lineHeightFactor:lh*doc.internal.scaleFactor/size});y+=n*lh;
   at+=n;if(at<lines.length)page();
  }y+=space;
 }
 function section(t){const lines=linesFor(t,10.7,true);need(lines.length*4.5+11);y+=2.1;paragraph(t,{size:10.7,bold:true,color:teal,space:1.4,justify:false});}
 header();
 paragraph('Contrato de prestación de servicios',{size:15.2,bold:true,color:navy,space:1.5,justify:false});
 paragraph(data.plan.name,{size:10.1,bold:true,color:teal,space:3,justify:false});
 // Compact conditions summary; legal clauses remain in the document below.
 font(10.2,true);const nameLines=doc.splitTextToSize(data.c.legalName,width-8),boxHeight=22+nameLines.length*4.3;
 need(boxHeight+4);doc.setFillColor(237,246,246);doc.roundedRect(x,y-2.2,width,boxHeight,2,2,'F');
 font(7.7,true,teal);doc.text('ENTIDAD CONTRATANTE',x+4,y+2);y+=7;
 font(10.2,true,navy);doc.text(nameLines,x+4,y,{lineHeightFactor:1.15,maxWidth:width-8});y+=nameLines.length*4.3;
 font(8.9,false,ink);doc.text('Mensualidad base: '+formatContractPrice(contractPrice(data.c)),x+4,y);y+=5;
 font(8.1,false,muted);doc.text('Inicio: '+data.c.start.split('-').reverse().join('/')+'  ·  Vencimiento: '+data.c.end.split('-').reverse().join('/'),x+4,y);y+=11;
 for(const [i,row] of data.paragraphs.entries()){
  if(i===0)continue;
  if(row.pageBreak){need(22);section(row.text);continue;}
  if(row.signature){need(27);y+=16;paragraph(row.text,{size:9.1,space:2,justify:false});continue;}
  if(row.heading){if(/^POR (STAR WATER|LA ASADA)/.test(row.text))need(48);section(row.text);continue;}
  paragraph(row.text,{size:9.3,space:1.7,justify:true});
 }
 const total=doc.getNumberOfPages();for(let n=1;n<=total;n++){doc.setPage(n);doc.setDrawColor(205,224,226);doc.setLineWidth(.25);doc.line(x,H-13,W-x,H-13);font(7.3,false,muted);doc.text(data.identifier+' · Documento para revisión y firma',x,H-8);doc.text(n+' / '+total,W-x,H-8,{align:'right'});}
 return doc;
}
