// Modelo 2: cada criterio tiene el mismo peso dentro de su área.
export const ratingLabels=['No se pudo valorar','Necesita apoyo considerable','Requiere acompañamiento frecuente','Cumple parcialmente','Cumple lo esperado','Supera lo esperado'];
const specific={
 'Administración':['Prepara informes claros y oportunos para la Junta Directiva','Da seguimiento a los acuerdos y coordina las tareas del equipo','Ejecuta y controla el presupuesto y los procesos aprobados'],
 'Asistencia administrativa':['Mantiene actualizados los registros y respaldos asignados','Realiza los trámites con exactitud y comunica los pendientes','Apoya la preparación de información y el seguimiento administrativo'],
 'Atención al usuario':['Explica los procedimientos y las respuestas con claridad','Registra solicitudes y reclamos con información completa','Da seguimiento a las gestiones y comunica sus avances'],
 'Fontanería y operación':['Realiza el mantenimiento programado y atiende averías según las prioridades acordadas','Registra trabajos, lecturas y mediciones y comunica las anomalías','Aplica los procedimientos operativos e instrucciones para cuidar la continuidad del servicio'],
 'Otro puesto':['Cumple las funciones y prioridades acordadas para su puesto','Entrega los resultados con la calidad y los plazos acordados','Registra su trabajo y comunica las necesidades de apoyo']
};
export function evaluationAreas(type){return [
 {id:'responsibility',name:'Responsabilidad y cumplimiento',weight:20,criteria:['Cumple las tareas y los plazos acordados','Respeta el horario y comunica oportunamente ausencias o cambios','Sigue las instrucciones y comunica pendientes y dificultades']},
 {id:'quality',name:'Calidad del trabajo',weight:25,criteria:['Realiza el trabajo con exactitud y revisa posibles errores','Mantiene ordenados y completos los registros de su labor','Corrige los errores identificados y cuida los detalles del servicio']},
 {id:'service',name:'Servicio y trabajo en equipo',weight:20,criteria:['Trata con respeto a usuarios, compañeros y miembros de la Junta','Comparte la información necesaria para coordinar el trabajo','Colabora con el equipo dentro de las funciones y prioridades acordadas']},
 {id:'position',name:'Desempeño propio del puesto',weight:25,criteria:specific[type]||[]},
 {id:'care',name:'Cuidado de recursos y mejora',weight:10,criteria:['Cuida las herramientas, materiales, documentos y recursos de la ASADA','Aplica las prácticas de seguridad y utiliza la protección requerida para su labor','Participa en la capacitación y aplica aprendizajes o propone mejoras']}
 ];}
export function evaluationResult(p){
 const schema=evaluationAreas(p.type);let offset=0,total=0,weight=0,count=0;
 const areas=schema.map(a=>{const rows=p.ratings.slice(offset,offset+a.criteria.length);offset+=a.criteria.length;const valued=rows.filter(v=>v.score>0);const covered=a.weight*valued.length/a.criteria.length;const average=valued.length?valued.reduce((n,v)=>n+v.score,0)/valued.length:null;const points=average===null?null:average/5*covered;if(points!==null)total+=points;weight+=covered;count+=valued.length;return {...a,average,points,count:valued.length,covered};});
 const score=weight?total/weight*100:null,complete=count===15;
 const label=score===null?'Pendiente de valoración':score<60?'Necesita apoyo prioritario':score<80?'En desarrollo':score<90?'Cumple lo esperado':'Supera lo esperado';
 const comment=score===null?'Todavía no hay criterios valorados. Reúna ejemplos y converse con la persona antes de emitir un resultado.':score<60?'Conviene acompañar a la persona de cerca. Revise las dificultades y las condiciones de trabajo, defina apoyos concretos y programe un seguimiento próximo.':score<80?'La persona muestra avances y tiene aspectos por fortalecer. Reconozca lo que hace bien y acuerden acciones concretas, con herramientas, orientación o capacitación.':score<90?'El resultado refleja cumplimiento de lo esperado según los criterios registrados. Reconozca los logros y revisen las áreas donde todavía se puede mejorar.':'El resultado refleja un desempeño que supera lo esperado según los ejemplos registrados. Reconozca sus aportes y acuerden cómo sostenerlos y compartir buenas prácticas.';
 return {score,complete,count,coverage:weight,label,comment,areas};
}

// Modelo 3: competencias comunes, criterios del puesto y valoración con evidencia.
// El modelo 2 se mantiene intacto para consultar evaluaciones históricas.
export const technicalRole='Técnico / gestión del acueducto';
export const evaluationRoles=['Administración','Asistencia administrativa','Atención al usuario','Fontanería y operación',technicalRole,'Otro puesto'];
export const humanRatings=[[-1,'No aplica a las funciones acordadas'],[0,'Sin evidencia suficiente / pendiente de valorar'],[1,'Necesita apoyo considerable'],[2,'Requiere acompañamiento frecuente'],[3,'Cumple parcialmente'],[4,'Cumple lo esperado'],[5,'Supera lo esperado']];
export const humanRatingLabel=score=>humanRatings.find(r=>r[0]===score)?.[1]||'Por valorar';
const commonV3=[
 {id:'responsibility',name:'Responsabilidad, organización y cumplimiento',weight:15,help:'Valore los compromisos acordados y las posibilidades reales de cumplirlos.',criteria:[
  'Organiza las prioridades y cumple los compromisos asignados en los plazos acordados.',
  'Cumple la jornada y las tareas acordadas; comunica oportunamente situaciones que afecten el trabajo.',
  'Da seguimiento a pendientes y avisa cuando necesita orientación, recursos o un ajuste de plazo.'
 ]},
 {id:'quality',name:'Calidad, resultados y confiabilidad',weight:15,help:'Considere la calidad del resultado y la evidencia disponible, no impresiones personales.',criteria:[
  'Entrega trabajos completos, útiles y de acuerdo con las instrucciones o procedimientos aplicables.',
  'Verifica sus datos, registra el trabajo y comunica los errores o inconsistencias que encuentra.',
  'Participa en la corrección de problemas y verifica que se haya atendido el resultado esperado.'
 ]},
 {id:'service',name:'Servicio, comunicación y colaboración',weight:15,help:'Evalúe comportamientos observables frente a usuarios, compañeros, administración y Junta.',criteria:[
  'Escucha y trata con respeto a las personas usuarias y al equipo, aun ante situaciones difíciles.',
  'Comunica información clara y oportuna y coordina las tareas con quienes corresponden.',
  'Actúa con integridad, protege la información y respeta los canales y límites de autorización acordados.'
 ]},
 {id:'care',name:'Seguridad, ambiente y uso de recursos',weight:15,help:'Reconozca la prevención de riesgos y el cuidado de los recursos, sin exigir acciones sin respaldo o protección.',criteria:[
  'Aplica las prácticas de seguridad correspondientes y comunica riesgos o condiciones inseguras.',
  'Utiliza de manera responsable equipos, materiales, herramientas, documentos y otros recursos.',
  'Cuida el ambiente y las instalaciones, y reporta situaciones que puedan afectar el servicio o el recurso hídrico.'
 ]},
 {id:'development',name:'Aprendizaje, iniciativa y mejora continua',weight:10,help:'La iniciativa se valora dentro del ámbito de responsabilidad y con el apoyo que brinda la ASADA.',criteria:[
  'Participa en las oportunidades de capacitación que se le facilitan y aplica aprendizajes pertinentes.',
  'Reconoce los límites de sus conocimientos y solicita ayuda cuando una tarea excede su experiencia o autoridad.',
  'Propone mejoras razonables, aprende de los errores y cumple los compromisos de desarrollo acordados.'
 ]}
];
const specificV3={
 'Administración':[
  'Organiza el plan de trabajo, informa prioridades y da seguimiento a los acuerdos de Junta.',
  'Prepara informes claros, oportunos y respaldados para facilitar decisiones de la Junta.',
  'Mantiene ordenada la documentación, expedientes, oficios y trámites institucionales.',
  'Da seguimiento a ingresos, egresos, flujo de efectivo y ejecución del presupuesto asignado.',
  'Verifica el respaldo de compras, pagos y contrataciones y respeta las autorizaciones correspondientes.',
  'Organiza el seguimiento de morosidad, solicitudes y reclamos de las personas usuarias.',
  'Coordina las tareas del equipo operativo, capacitación y necesidades de recursos.',
  'Da seguimiento a los plazos y reportes ante entidades y a los compromisos institucionales asignados.',
  'Planifica necesidades de inversión y da seguimiento a proyectos, recursos y decisiones pendientes.'
 ],
 'Asistencia administrativa':[
  'Actualiza el archivo documental y mantiene localizables los expedientes y respaldos.',
  'Registra trámites, oficios y gestiones con datos completos y verificables.',
  'Apoya los registros de ingresos y gastos y la preparación de los respaldos asignados.',
  'Organiza el seguimiento de acuerdos, plazos y solicitudes pendientes.',
  'Apoya las compras y el control de materiales o activos de acuerdo con sus funciones.',
  'Prepara la información asignada para informes y reuniones en los plazos acordados.',
  'Registra y canaliza adecuadamente consultas, reclamos y solicitudes de abonados.',
  'Utiliza de forma cuidadosa las herramientas digitales y protege los registros asignados.',
  'Comunica a la Administración los datos faltantes, inconsistencias y necesidades de seguimiento.'
 ],
 'Atención al usuario':[
  'Escucha, comprende y registra adecuadamente las consultas o solicitudes de agua.',
  'Explica los procedimientos, requisitos y canales con información comprensible y confirmada.',
  'Da seguimiento a las solicitudes y reclamos según los plazos y responsabilidades asignadas.',
  'Canaliza las consultas que requieren una decisión administrativa, técnica o de Junta.',
  'Mantiene actualizados los registros de abonados y los respaldos de atención asignados.',
  'Apoya la atención de cobros, consultas de recibos y morosidad cuando corresponda a su puesto.',
  'Comunica oportunamente avisos de servicio e interrupciones según los canales acordados.',
  'Maneja reclamos y conversaciones difíciles de forma respetuosa, sin prometer decisiones no autorizadas.',
  'Identifica consultas repetidas y propone mejoras de comunicación y atención.'
 ],
 'Fontanería y operación':[
  'Realiza las inspecciones y el mantenimiento programado de la infraestructura asignada.',
  'Atiende averías y órdenes de trabajo según prioridades, instrucciones y recursos disponibles.',
  'Registra labores, materiales, evidencias y estado de las órdenes con datos verificables.',
  'Realiza y registra aforos, lecturas u otras mediciones de campo cuando forman parte de sus funciones.',
  'Realiza y registra los controles operativos de calidad que le corresponden, conforme a procedimientos autorizados.',
  'Identifica fugas, anomalías o daños visibles y los reporta para su atención, sin ocultar incidentes.',
  'Coordina la atención de interrupciones y comunica el restablecimiento o los pendientes.',
  'Cuida las instalaciones, equipos y materiales; informa faltantes y necesidades de mantenimiento.',
  'Participa en el trabajo preventivo y las labores de recuperación dentro de su capacitación y autorización.'
 ],
 [technicalRole]:[
  'Organiza y verifica la información técnica sobre fuentes, infraestructura, redes y usuarios.',
  'Registra, revisa e interpreta aforos y otras mediciones dentro de su competencia.',
  'Revisa la consistencia de registros operativos y de calidad del agua y documenta hallazgos para seguimiento.',
  'Identifica necesidades de mantenimiento, estudios e inversión con evidencia técnica disponible.',
  'Prepara perfiles, alternativas y alcances de proyectos con supuestos y limitaciones claros.',
  'Revisa presupuestos, recursos y avances técnicos de proyectos que se le asignen.',
  'Elabora informes, planos o registros técnicos verificables, identificando incertidumbres y datos pendientes.',
  'Apoya la planificación de gestión de riesgos, continuidad del servicio y requerimientos técnicos asignados.',
  'Coordina con Administración, Operación y responsables profesionales, respetando su ámbito de competencia.'
 ],
 'Otro puesto':[
  'Comprende y aplica las funciones específicas acordadas para su puesto.',
  'Organiza las tareas asignadas y entrega los resultados esperados.',
  'Registra las actividades y evidencias que corresponden a su labor.',
  'Utiliza apropiadamente los recursos y herramientas asignados.',
  'Comunica oportunamente incidencias, pendientes y necesidades de apoyo.',
  'Aplica los procedimientos correspondientes a su función.',
  'Coordina la entrega de información o resultados con quienes corresponde.',
  'Da seguimiento a los compromisos de su puesto y verifica su ejecución.',
  'Identifica oportunidades de mejora relacionadas con su trabajo.'
 ]
};
export function evaluationAreasV3(type){if(!Object.hasOwn(specificV3,type))return [];return [...commonV3,{id:'position',name:'Desempeño específico del puesto · '+type,weight:30,help:'Valore únicamente las funciones realmente acordadas para esta persona. Use «No aplica» para tareas ajenas a su puesto.',criteria:specificV3[type]}];}
export function evaluationResultV3(p){
 const schema=evaluationAreasV3(p.type),ratings=Array.isArray(p.ratings)?p.ratings:[];let offset=0,total=0,covered=0,applicableWeight=0,count=0,excluded=0,pending=0;
 const areas=schema.map(a=>{
  const rows=a.criteria.map((_,i)=>ratings[offset+i]||{score:0});offset+=a.criteria.length;
  const applicable=rows.filter(v=>v.score!==-1),valued=applicable.filter(v=>Number.isInteger(v.score)&&v.score>=1&&v.score<=5);
  const unit=a.weight/a.criteria.length,weight=valued.length*unit,possible=applicable.length*unit,average=valued.length?valued.reduce((n,v)=>n+v.score,0)/valued.length:null,points=average===null?null:average/5*weight;
  if(points!==null)total+=points;covered+=weight;applicableWeight+=possible;count+=valued.length;excluded+=rows.length-applicable.length;pending+=applicable.length-valued.length;
  return {...a,average,points,count:valued.length,covered:weight,applicable:applicable.length,excluded:rows.length-applicable.length,pending:applicable.length-valued.length};
 });
 const score=covered?Math.min(100,Math.round(total/covered*10000)/100):null,complete=pending===0&&count>0;
 const label=score===null?'Pendiente de valoración':score<40?'Requiere apoyo prioritario':score<60?'Necesita acompañamiento':score<80?'En desarrollo':score<90?'Cumple lo esperado':'Supera lo esperado';
 const comment=score===null?'Reúna ejemplos y converse con la persona. No se emite una nota sin criterios valorados.':!complete?'Resultado orientativo de los criterios con evidencia. Complete las valoraciones pendientes y revise las condiciones de trabajo antes de concluir.':score<60?'Reconozca los esfuerzos y acuerde apoyos concretos, herramientas, capacitación y un seguimiento cercano.':score<80?'Reconozca lo que funciona, aclare las expectativas y acuerde acciones alcanzables de mejora.':score<90?'Reconozca el cumplimiento y converse sobre oportunidades de desarrollo y apoyo.':'Reconozca los aportes excepcionales respaldados por evidencia y acuerde cómo mantenerlos.';
 return {score,complete,count,total:offset,excluded,pending,coverage:applicableWeight?Math.min(100,Math.round(covered/applicableWeight*10000)/100):0,coveredWeight:covered,applicableWeight,label,comment,areas};
}
