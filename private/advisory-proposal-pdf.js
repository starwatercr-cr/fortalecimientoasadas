const scripts=new Map();
function loadScript(url,ready){if(ready())return Promise.resolve();if(!scripts.has(url))scripts.set(url,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>ready()?resolve():reject(Error('No se pudo iniciar el generador PDF.'));s.onerror=()=>reject(Error('No se pudo cargar el generador PDF.'));document.head.append(s);}).catch(e=>{scripts.delete(url);throw e;}));return scripts.get(url);}
export const formatFee=n=>'₡'+n.toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
export function normalizeAdvisory(value){
 const asadaName=typeof value?.asadaName==='string'?value.asadaName.trim():'',date=typeof value?.date==='string'?value.date:'',duration=Number(value?.duration),fee=Number(value?.fee),platform=value?.kind==='platform',dt=new Date(date+'T12:00:00Z');
 if(!asadaName||asadaName.length>160||/[\u0000-\u001f]/.test(asadaName))throw Error('Indique el nombre completo de la ASADA.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==date)throw Error('Revise la fecha de emisión.');
 if(!(platform?[1,3,6,12]:[3,6,12]).includes(duration))throw Error(platform?'Seleccione 1, 3, 6 o 12 meses.':'Seleccione 3, 6 o 12 meses.');
 if(!Number.isFinite(fee)||fee<=0||fee>1000000000||Math.abs(fee*100-Math.round(fee*100))>0.001)throw Error('Revise el honorario mensual.');
 return {asadaName,date,duration,fee:Math.round(fee*100)/100,...(platform?{kind:'platform'}:{})};
}
const axes=[
 'Estructura y funcionamiento','Identidad y rumbo de la ASADA','Gestión y desarrollo del personal','Rol y responsabilidades de Junta Directiva','Reglamentos y políticas de gestión','Recurso hídrico y planificación técnica','Administración y seguimiento de gestión','Gestión financiera','Protección del recurso hídrico y ambiente','Cumplimiento y mejora de la gestión','Imagen, comunicación y comunidad','Compras, contratación y control de bienes','Control operativo y calidad del agua','Financiamiento y recursos para proyectos','Atención de usuarios, solicitudes y reclamos','Operación y mantenimiento del acueducto','Herramientas digitales para la ASADA'
];
export async function makeAdvisoryPDF(input){
 const p=normalizeAdvisory(input),platform=p.kind==='platform';
 await Promise.all([loadScript('/assets/jspdf.umd.min.js',()=>globalThis.jspdf?.jsPDF),loadScript('/assets/diagnostic-fonts.js',()=>globalThis.AsadaDiagnosticFonts),loadScript('/assets/minutes-fonts.js',()=>globalThis.SWMinutesFonts)]);
 const doc=new globalThis.jspdf.jsPDF({format:'letter',unit:'mm',compress:true});
 for(const [style,key] of [['normal','regular'],['bold','semibold']]){const f='AdvisorySans-'+style+'.ttf';doc.addFileToVFS(f,globalThis.SWMinutesFonts[key]);doc.addFont(f,'AdvisorySans',style);}
 doc.addFileToVFS('AdvisorySerif.ttf',globalThis.SWMinutesFonts.title);doc.addFont('AdvisorySerif.ttf','AdvisorySerif','normal');
 doc.addFileToVFS('AdvisoryCurrency.ttf',globalThis.AsadaDiagnosticFonts.bold);doc.addFont('AdvisoryCurrency.ttf','AdvisoryCurrency','bold');
 const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=19,AW=W-2*M,bottom=H-22;
 const navy=[16,55,70],teal=[7,110,125],ink=[25,51,63],muted=[70,99,110],pale=[235,246,246],line=[209,224,227],white=[255,255,255];
 let y=31,logo=null;
 try{const r=await fetch('/assets/logo.png');if(r.ok){const b=await r.blob();logo=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(b);});}}catch{}
 const font=(size,bold=false,color=ink,family='sans')=>{doc.setFont(family==='serif'?'AdvisorySerif':family==='currency'?'AdvisoryCurrency':'AdvisorySans',family==='serif'?'normal':bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(...color);};
 const leading=(size,family)=>size*(family==='serif'?.46:.43);
 const lines=(text,size,bold=false,w=AW,family='sans')=>{font(size,bold,ink,family);return doc.splitTextToSize(String(text),w);};
 const h=(t,size,bold=false,w=AW,family='sans')=>lines(t,size,bold,w,family).length*leading(size,family);
 function header(){doc.setFillColor(...navy);doc.rect(0,0,W,20,'F');if(logo){try{const prop=doc.getImageProperties(logo),ht=11.5;doc.addImage(logo,'PNG',M,4,ht*prop.width/prop.height,ht);}catch{logo=null;}}if(!logo){font(15,true,white);doc.text('Star Water',M,13);}font(8.1,true,white);doc.text('MBA. Starlen Hidalgo Castro',W-M,9,{align:'right'});font(7.8,false,[218,239,239]);doc.text(platform?'Plataforma de gestión para ASADAS':'Asesoría estratégica para ASADAS',W-M,14,{align:'right'});doc.setFillColor(...teal);doc.rect(0,20,W,1.1,'F');y=31;}
 function page(){doc.addPage();header();}
 function ensure(n){if(y+n>bottom)page();}
 function text(t,{size=10,bold=false,color=ink,space=2,indent=0,width=AW-indent,family='sans',justify=false}={}){
  const wrapped=lines(t,size,bold,width,family),lh=leading(size,family);
  if(justify){
   ensure(wrapped.length*lh+1);font(size,bold,color,family);
   doc.text(wrapped,M+indent,y,{align:'justify',maxWidth:width,lineHeightFactor:lh*doc.internal.scaleFactor/size});
   y+=wrapped.length*lh;
  }else for(const l of wrapped){ensure(lh+1);font(size,bold,color,family);doc.text(l,M+indent,y);y+=lh;}
  y+=space;
 }
 function heading(n,title){ensure(h(title,17,true)+24);font(9,true,teal);doc.text(n,M,y);y+=6;text(title,{size:17,bold:true,space:2,color:navy});doc.setDrawColor(...line);doc.line(M,y-1,W-M,y-1);y+=4;}
 function block(title,body){ensure(h(title,11,true)+h(body,10.3,false,AW,'serif')+5);text(title,{size:11,bold:true,color:navy,space:1.5});text(body,{size:10.3,family:'serif',justify:true,space:3});}
 function recipient(){const w=AW-10,label='PARA CONSIDERACIÓN DE LA JUNTA DIRECTIVA',meta='Fecha de emisión: '+p.date.split('-').reverse().join('/')+'  ·  '+(platform?'Plazo propuesto: ':'Modalidad recomendada: ')+p.duration+(p.duration===1?' mes':' meses');
  const hh=h(label,8.5,true,w)+h(p.asadaName,17,true,w)+h(meta,9.5,false,w)+13;ensure(hh+5);
  const top=y-4;doc.setFillColor(...pale);doc.rect(M,top,AW,hh,'F');doc.setFillColor(...teal);doc.rect(M,top,1.1,hh,'F');
  y+=1;text(label,{size:8.5,bold:true,color:teal,indent:5,width:w,space:2});text(p.asadaName,{size:17,bold:true,color:navy,indent:5,width:w,space:2.3});text(meta,{size:9.5,color:muted,indent:5,width:w,space:0});
  y=top+hh+7;
 }
 function strip(label,value,detail){const w=AW-12,ht=h(label,8.7,true,w)+h(value,17,true,w,'currency')+h(detail,9.5,false,w)+12;ensure(ht+5);const top=y-4;doc.setFillColor(...pale);doc.roundedRect(M,top,AW,ht,2,2,'F');text(label,{size:8.7,bold:true,color:teal,indent:6,width:w,space:2});text(value,{size:17,bold:true,color:navy,indent:6,width:w,space:2,family:'currency'});text(detail,{size:9.5,color:muted,indent:6,width:w,space:0});y=top+ht+6;}
 header();
 if(platform){
  text('PROPUESTA COMERCIAL · ACCESO A LA PLATAFORMA',{size:9,bold:true,color:teal,space:5});
  text('Una ASADA organizada, una gestión que trasciende',{size:23,bold:true,color:navy,space:3});
  text('Alquiler de la plataforma de gestión integral Star Water',{size:12.5,color:muted,space:5});
  recipient();
  block('El propósito de esta propuesta','Una ASADA no solo distribuye agua: administra recursos de la comunidad, atiende abonados, mantiene infraestructura y ejecuta acuerdos. Cuando la información está dispersa en hojas de cálculo, cuadernos, correos y carpetas individuales, resulta difícil conocer qué está pendiente, cuánto dinero queda disponible o por qué se tomó una decisión. Star Water propone un espacio de trabajo que permita ordenar esa gestión y conservar la memoria institucional.');
  block('Una sola plataforma, una gestión compartida','La Junta Directiva, la Administración y el personal autorizado pueden trabajar con información organizada según sus funciones. Cada responsable registra lo que le corresponde; la Administración da seguimiento y la Junta dispone de reportes y respaldos para decidir. El objetivo es reducir la dependencia de una sola persona y facilitar la continuidad cuando cambian las juntas o el personal.');
  block('No se trata de digitalizar por digitalizar','La plataforma aporta valor cuando la ASADA establece hábitos de registro, revisión y seguimiento. Permite convertir una necesidad en una tarea, un acuerdo en una acción y un gasto en información para decidir. No sustituye el criterio profesional ni las responsabilidades de quienes administran el acueducto.');
  page();heading('01','Herramientas al servicio de la ASADA');
  block('Finanzas que se pueden comprender','Organice el presupuesto anual, lo ejecutado y lo disponible. Registre caja chica, activos y flujo de efectivo; consulte estados financieros y contabilidad regulatoria según los accesos habilitados. Compare datos antes de adquirir un activo o comprometer recursos. El contador conserva la responsabilidad profesional de validar la información.');
  block('Agua y labores operativas','Registre aforos, balance hídrico, resultados de calidad, bitácoras, órdenes de trabajo e interrupciones. Identifique labores pendientes, sectores afectados y materiales utilizados. Esto permite documentar la operación y servir de apoyo a la planificación del mantenimiento.');
  block('Proveeduría y control de bienes','Mantenga registros de materiales, existencias, proveedores y activos. Prepare términos de referencia y respaldos de compra para ordenar lo que se necesita, lo que se autoriza y lo que se recibe.');
  block('Abonados y atención a la comunidad','Organice solicitudes, reclamos, disponibilidades de agua, gestiones de morosidad y acuerdos de pago, conservando antecedentes y seguimiento. No se incluye facturación automática de agua en esta propuesta.');
  block('Junta Directiva, proyectos y transparencia','Dé seguimiento a acuerdos y planes de trabajo. Convierta recomendaciones del estudio técnico en perfiles de proyectos con costos, etapas y respaldos. Prepare informes mensuales y para asamblea a partir de la información registrada, de modo que las decisiones queden documentadas.');
  block('Organización y recurso humano','Centralice los datos de la ASADA, expedientes, perfiles de puestos, contratos, evaluaciones, minutas y referencias normativas conforme a los permisos de cada persona. El diagnóstico inicial ayuda a identificar prioridades de mejora desde Administración o Junta Directiva.');
  page();heading('02','De la información a las decisiones');
  block('01 · Conocer el punto de partida','Inicie con el diagnóstico de la ASADA. Identifique qué controles están funcionando, qué información está incompleta y cuáles son las prioridades del equipo. No es necesario empezar utilizando todas las herramientas a la vez.');
  block('02 · Ordenar y asignar responsabilidades','Registre la información disponible, acuerde quién alimenta cada módulo y defina una frecuencia de actualización. Los accesos se asignan según los roles y funciones correspondientes; cada ASADA trabaja en su propio espacio.');
  block('03 · Revisar y tomar decisiones','En las reuniones de Administración y Junta Directiva, consulte los registros, informes y prioridades. Por ejemplo, antes de comprar una bomba, revise el presupuesto disponible, el inventario, el proyecto asociado y el acuerdo que corresponde. Después registre el avance y verifique el resultado.');
  block('04 · Mantener una memoria institucional','Conserve respaldos y registros actualizados. Los datos ingresados, los documentos y las tareas permiten consultar antecedentes cuando cambian las personas responsables; los informes que las herramientas permiten generar pueden descargarse para revisión y archivo.');
  block('Puesta en marcha y alcance','La habilitación del espacio y la asignación de accesos se coordinarán con Star Water. La ASADA designará a la persona responsable, aportará información y mantendrá los registros al día. Las condiciones de orientación inicial, atención técnica, usuarios, almacenamiento y continuidad se acordarán por escrito antes de habilitar el servicio.');
  page();heading('03','Inversión y condiciones de uso');
  strip('ALQUILER MENSUAL DE LA PLATAFORMA',formatFee(p.fee),'Plazo propuesto: '+p.duration+(p.duration===1?' mes':' meses')+' · Acceso a las herramientas de gestión habilitadas para la ASADA.');
  text('Monto sujeto a la exoneración vigente y aplicable de la ASADA, para lo cual debe presentar el respaldo correspondiente. Si no aplica la exoneración, se adicionará el 13 % de IVA.',{size:9.5,family:'serif',justify:true,color:muted,space:4});
  block('Qué comprende el alquiler','El uso de la plataforma web Star Water durante el período acordado, con las herramientas habilitadas y los accesos definidos para la organización. No implica adquirir la propiedad del software. Se requiere conexión a internet y dispositivos compatibles.');
  block('Servicios no incluidos','La mensualidad no comprende la administración directa de la ASADA, asesoría presencial o virtual permanente, estudios técnicos, auditorías, contabilidad profesional, migración masiva de datos ni trabajos de campo. Estos servicios se acuerdan y cotizan por separado si se requieren.');
  block('Formalización de la propuesta','Esta cotización se presenta para consideración de la Junta Directiva. Si es aprobada, Star Water y la ASADA definirán mediante un acuerdo de prestación de servicios las condiciones de acceso, vigencia, pagos, uso de datos, asistencia, renovación y finalización. La ASADA conserva la responsabilidad de sus decisiones y de la veracidad de los registros.');
  ensure(55);y+=3;text('Atentamente,',{size:10,space:0});y+=36;doc.setDrawColor(...navy);doc.line(M,y,M+120,y);y+=5;text('MBA. Starlen Hidalgo Castro',{size:11,bold:true,color:navy,space:0});text('Representante legal · Star Water',{size:10,color:muted,space:0});
 }else{
 text('PROPUESTA DE ACOMPAÑAMIENTO PROFESIONAL',{size:9,bold:true,color:teal,space:5});
 text('Asesoría estratégica para su ASADA',{size:23,bold:true,color:navy,space:3});
 text('Una visita presencial mensual y seguimiento virtual diario',{size:13,color:muted,space:5});
 recipient();
 block('Una gestión que se anticipa a las necesidades de la comunidad','Una ASADA sostiene un servicio público esencial. Cuando toca reparar una tubería, ampliar un tanque o prepararse para el verano, conviene conocer los riesgos, comparar alternativas y reservar recursos antes de que una emergencia obligue a actuar. Les propongo trabajar con su administrador(a) para tomar decisiones con información y dar seguimiento al resultado.');
 block('Quién estará al frente del acompañamiento','Soy Starlen Hidalgo Castro, MBA en Administración de Negocios de INCAE y MBA en Tecnologías de Aguas. Fui administrador de una ASADA de 5.800 usuarios entre 2016 y 2024. Hoy, desde Star Water, estaré personalmente al frente del acompañamiento, los análisis, las sesiones, las recomendaciones y el seguimiento, respetando la experiencia y las funciones de su equipo.');
 block('Una visita presencial al mes','Antes de cada visita acordaremos con la administración qué problema o decisión trabajar, quién participa y qué datos ocupamos. Durante la jornada analizaremos opciones por costo, plazo y efecto sobre el servicio; después dejaremos los próximos pasos, responsables y fechas de revisión.');
 block('Seguimiento virtual diario y respuesta S.O.S.','Entre visitas estaré disponible para acompañar al equipo de forma virtual en el horario acordado. Si surge un asunto urgente, podrán contactarme directamente al 7300-6172 para revisar la situación, las acciones iniciales y quién debe intervenir. Ante un riesgo para la salud o el servicio, la ASADA activa su protocolo sin esperar mi respuesta.');
 block('Sesiones virtuales 1:1 con Starlen','La Administración o Junta podrá reservar sesiones de 60 minutos según los espacios disponibles en la agenda de Star Water. Las aprovecharemos para revisar una proyección, una compra, un proyecto, un acuerdo o una situación en el acueducto y dejar un siguiente paso claro.');
 page();heading('01','Áreas de acompañamiento');
 block('Junta Directiva y cumplimiento','Prepararé con la administración las decisiones que requieren criterio: antecedentes, normativa aplicable, alternativas, costos, riesgos y recomendaciones. Cuando se acuerde mi participación en sesión, presentaré las opciones. La Junta conserva sus decisiones y la Administración ejecuta y da seguimiento.');
 block('Desarrolladores, disponibilidades y servidumbres','Ordenaremos las solicitudes, planos, estudios y antecedentes faltantes para identificar qué debe validar el profesional competente y cuándo hay elementos suficientes para responder. El acompañamiento no incluye aprobar solicitudes, firmar estudios ni garantizar disponibilidad de agua.');
 block('Contabilidad, presupuesto y proyecciones financieras','Con el contador y la administración revisaremos los estados financieros, cuentas por cobrar y pagar, activos, obligaciones y ejecución presupuestaria. Compararemos escenarios de caja antes de comprar o invertir: cuánto puede asumir la ASADA, qué compromisos vencen primero y qué pasa si cambian los ingresos o los costos. Es una revisión gerencial, no una auditoría ni un reemplazo del contador.');
 block('Compras y términos de referencia','Ayudaré a definir qué se necesita, alcance, plazo, condiciones, entregables y criterios para comparar ofertas de forma ordenada. La administración dirige las compras y la Junta resuelve lo que le corresponde. Así podremos verificar qué se recibió y qué queda pendiente.');
 block('Proyectos y financiamiento','Convertiremos necesidades del estudio técnico disponible y de la operación en perfiles: problema, beneficiarios, respaldo, costo estimado, prioridad, fuentes de financiamiento y requisitos pendientes. El portafolio permitirá comparar proyectos y programar inversiones; apoyaré la gestión de recursos sin garantizar su aprobación.');
 block('Operación, fuentes y calidad del agua','Revisaremos aforos, consumos, análisis de laboratorio, cloro residual, reportes operacionales y bitácoras junto con el equipo. Buscaremos patrones en averías, interrupciones y pérdidas para recomendar mediciones, mantenimiento o inversiones. La ASADA mantiene su responsabilidad operativa y activa sus protocolos cuando corresponda.');
 block('Mantenimiento, inventarios y activos','Ordenaremos las labores, las órdenes de trabajo, los materiales utilizados, los repuestos mínimos y el registro de tanques, válvulas y equipos. Si se repiten las reparaciones, compararemos su costo y la posibilidad de intervenir por etapas. Los estudios especializados, análisis de laboratorio y nuevas mediciones de campo se acuerdan por separado.');
 page();heading('02','Fortalecimiento de la gestión');
 block('La plataforma como memoria de la ASADA','La ASADA tendrá acceso a la plataforma Star Water, con más de 30 herramientas para documentos, expedientes, acuerdos, presupuesto, inventarios, proyectos y operación. Definiremos con el equipo cuáles herramientas usar primero. Los responsables, plazos y avances quedan organizados para que el conocimiento permanezca en la organización, aunque cambien las personas.');
 text('17 ejes de desarrollo',{size:12,bold:true,color:navy,space:1});text('Partiremos del diagnóstico y priorizaremos los ejes que más valor aporten según las necesidades de su ASADA.',{size:9.6,color:muted,space:3});
 const col=(AW-7)/2,ew=col-8;
 for(let i=0;i<9;i++){
  const indices=[i,i+9].filter(j=>j<axes.length),rowH=Math.max(...indices.map(j=>h(axes[j],9.2,false,ew)))+3;ensure(rowH+1);
  for(const j of indices){const x=M+(j>=9?col+7:0);font(9.1,true,teal);doc.text(String(j+1).padStart(2,'0'),x,y);font(9.2,false,ink);doc.text(lines(axes[j],9.2,false,ew),x+8,y,{lineHeightFactor:1.2});}y+=rowH;
 }
 y+=3;
 block('Capacitación práctica para Junta Directiva','En la visita mensual podemos reservar aproximadamente tres horas para trabajar casos reales: una compra urgente no presupuestada, una solicitud de un desarrollador o una servidumbre por aclarar. Separaremos hechos de datos faltantes, identificaremos quién decide y cómo dejar documentado el acuerdo. La sesión puede dejar un procedimiento, una lista de verificación o un modelo de acuerdo reutilizable.');
 block('Informe mensual de avances','Cada mes entregaré a la Junta un informe del plan de trabajo, lo que avanzó, los pendientes y las decisiones por tomar. Cuando sea necesario, incluiré datos, supuestos, proyecciones, alternativas, riesgos y mi recomendación. Acordaremos el siguiente paso, responsable y fecha para verificar los resultados.');
 block('Ejemplo de acompañamiento: planificar antes de una emergencia','En una ASADA cuya inversión se definía por las averías del día, trabajé con el equipo para evaluar lo que fallaba y reorganizar prioridades. El propósito fue responder a lo urgente sin dejar de preparar las soluciones de fondo.');
 page();heading('03','Experiencia, duración y honorarios');
 text('Experiencias de acompañamiento',{size:12,bold:true,color:navy,space:1});
 block('Gestionar recursos para un tanque','Elaboré el perfil, la justificación y los argumentos de una solicitud de recursos para almacenamiento. La ASADA logró obtener recursos para el tanque. Cada nueva gestión se prepara según los requisitos de la entidad, que conserva la decisión de financiar.');
 block('Fortalecer la información financiera','Tras una negativa de crédito, acompañé a una ASADA en el ordenamiento de su contabilidad y estrategia financiera para entender mejor su situación y respaldar decisiones futuras junto con el contador.');
 text('Duración del acompañamiento',{size:12,bold:true,color:navy,space:1});
 for(const [n,t] of [[3,'Ordenar información, evaluar necesidades y poner en marcha las primeras acciones.'],[6,'Implementar mejoras, revisar resultados y ajustar con el equipo. Permite varios cortes de seguimiento.'],[12,'Acompañar el ciclo anual, presupuesto, proyectos y decisiones de inversión.']]){text(n+' meses'+(n===p.duration?' · modalidad recomendada':'')+': '+t,{size:9.7,bold:n===p.duration,color:n===p.duration?teal:ink,space:1});}
 y+=2;
 strip('HONORARIO MENSUAL PROPUESTO',formatFee(p.fee),'Incluye visita mensual, seguimiento virtual diario, canal S.O.S., sesiones 1:1 según agenda, plataforma e informe mensual.');
 text('Monto exonerado sujeto a que la ASADA cuente con el respaldo de exoneración vigente y aplicable. Si no aplica, se adicionará el 13 % de IVA.',{size:9.4,family:'serif',justify:true,color:muted,space:2});
 block('Alcance y formalización','La Administración mantiene los cobros, pagos, compras, trámites y coordinación del personal; la Junta conserva sus decisiones. Starlen acompaña, analiza y recomienda. Los servicios especializados se cotizan por separado. Si la Junta aprueba la propuesta, acordaremos las condiciones, horario y alcance por escrito antes de iniciar.');
 ensure(43);y+=2;font(10,false,ink);doc.text('Atentamente,',M,y);y+=28;doc.setDrawColor(...navy);doc.line(M,y,M+110,y);y+=5;text('MBA. Starlen Hidalgo Castro',{size:11,bold:true,color:navy,space:0});text('Star Water',{size:10,color:muted,space:0});
 }
 doc.setProperties({title:platform?'Propuesta de alquiler de plataforma - '+p.asadaName:'Propuesta de asesoría - '+p.asadaName,author:'Star Water'});
 for(let i=1,n=doc.getNumberOfPages();i<=n;i++){doc.setPage(i);doc.setDrawColor(...line);doc.line(M,H-14,W-M,H-14);font(8,false,muted);doc.text('Star Water · info@starwater.cr · Tel. 7300-6172',M,H-9);font(8,true,teal);doc.text(String(i).padStart(2,'0')+' / '+String(n).padStart(2,'0'),W-M,H-9,{align:'right'});}
 return doc.output('blob');
}
