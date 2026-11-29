/* Diagnóstico inicial ASADAS v3: dos instrumentos independientes de 40 preguntas. */
(()=>{
'use strict';
const q=(text,options,action,allowNA=false)=>({text,options,action,allowNA});
const a=(name,short,questions)=>({name,short,questions});
const junta=[
a('Gobernanza y dirección estratégica','Gobernanza',[
 q('¿La Junta Directiva tiene claro qué decisiones le corresponde adoptar y cuáles debe ejecutar la administración?',[
 'No hay una delimitación clara','Se resuelve caso por caso, mediante instrucciones informales','Las funciones están definidas, pero existen decisiones o tareas sin responsable claro','Las funciones, delegaciones y canales están documentados y se respetan en la práctica'],
 'Revisar las funciones, delegaciones y canales de coordinación entre Junta, administración y operación.'),
 q('¿La Junta conoce y revisa las prioridades de la ASADA mediante un plan de trabajo anual?',[
 'No cuenta con un plan acordado','Hay una lista de intenciones sin recursos ni plazos','Tiene un plan, pero el seguimiento es irregular o incompleto','Revisa prioridades, responsables, fechas, recursos y resultados y ajusta el plan cuando corresponde'],
 'Acordar un plan anual con metas, responsables, recursos y revisiones periódicas.'),
 q('¿Cómo toma la Junta decisiones sobre asuntos importantes del acueducto?',[
 'Decide con la información que se comenta durante la reunión','Recibe algunos antecedentes, sin comparar riesgos o alternativas','Recibe informes para varios asuntos, aunque faltan análisis o respaldos','Recibe antecedentes, opciones, criterio técnico y financiero e identifica qué se debe aprobar'],
 'Definir un formato de presentación de asuntos a Junta con antecedentes, alternativas, riesgos y recomendación.'),
 q('¿Se da seguimiento a los acuerdos y compromisos de Junta hasta verificar su cumplimiento?',[
 'No existe control de acuerdos pendientes','Se pregunta verbalmente por algunos acuerdos','Existe un registro, sin revisión sistemática de plazos o evidencias','Se revisan acuerdos, responsables, fechas, avances y evidencia de cierre'],
 'Establecer una matriz de acuerdos y revisar pendientes en cada reunión.')
]),
a('Contabilidad regulatoria y control financiero','Contabilidad',[
 q('¿La Junta recibe estados financieros actualizados y explicados por la persona responsable de contabilidad?',[
 'No recibe estados financieros recientes','Recibe cifras aisladas o reportes sin explicación','Recibe estados, pero no siempre entiende variaciones o pendientes','Revisa estados, resultados, saldos y variaciones con explicaciones y acuerdos de seguimiento'],
 'Acordar un calendario de entrega y presentación de estados financieros con el contador.'),
 q('¿Conoce la Junta si la contabilidad se organiza conforme al catálogo y requerimientos regulatorios aplicables?',[
 'No ha revisado cómo se contabilizan las operaciones','El tema se delega sin confirmar informes o clasificación','Tiene información parcial sobre el catálogo y las inconsistencias','Cuenta con evidencia de la clasificación aplicable, revisión contable y seguimiento de ajustes'],
 'Solicitar al contador una revisión documentada del catálogo, clasificación y registros regulatorios.'),
 q('¿La Junta verifica que los saldos de bancos, fondos específicos y cuentas contables estén conciliados?',[
 'Solo conoce el saldo que muestra el banco','Consulta saldos cuando se necesita pagar','Revisa algunas conciliaciones, sin seguimiento de diferencias','Recibe conciliaciones y saldos por fondo, y exige explicación y corrección de diferencias'],
 'Establecer la revisión de conciliaciones bancarias y fondos específicos, incluyendo sus restricciones de uso.'),
 q('¿Cómo controla la Junta los pagos y las autorizaciones para evitar gastos sin respaldo?',[
 'No existen criterios de autorización y revisión definidos','Se autorizan pagos de manera verbal o por urgencia','Hay autorizaciones y comprobantes, pero faltan revisiones periódicas','Verifica autorizaciones, comprobantes, segregación de funciones y seguimiento de excepciones'],
 'Acordar controles de autorización y revisión documentada de pagos y excepciones.')
]),
a('Presupuesto, finanzas sanas y sostenibilidad','Presupuesto y sostenibilidad',[
 q('¿El presupuesto anual aprobado se construye a partir de necesidades reales, ingresos y prioridades?',[
 'No tiene un presupuesto actualizado para tomar decisiones','Se repiten montos de años anteriores sin revisar necesidades','Se estiman ingresos y gastos, pero falta vincularlos con el plan','Se integran ingresos, gastos, inversiones y recursos disponibles con prioridades y criterios documentados'],
 'Revisar el presupuesto anual con administración y contabilidad y vincularlo al plan de trabajo.'),
 q('¿Revisa la Junta la ejecución presupuestaria y las desviaciones durante el año?',[
 'No compara lo ejecutado con lo aprobado','Solo revisa montos cuando un gasto preocupa','Recibe comparaciones, pero no explica todas las diferencias','Revisa mensualmente partidas, compromisos y desviaciones y acuerda medidas y ajustes'],
 'Solicitar una ejecución presupuestaria periódica y registro de decisiones sobre desviaciones.'),
 q('¿Evalúa la Junta si los ingresos y la liquidez permiten cubrir obligaciones, mantenimiento y reposiciones?',[
 'No conoce si los ingresos cubren las necesidades','Observa el efectivo disponible sin analizar próximos gastos','Revisa costos e ingresos, pero no proyecta escenarios o reposiciones','Evalúa resultados, liquidez, costos, obligaciones y reservas con proyecciones y acciones'],
 'Preparar un análisis de sostenibilidad con ingresos, costos, liquidez, obligaciones y necesidades de inversión.'),
 q('¿Cómo decide la Junta acciones frente a morosidad, insuficiencia de recursos o necesidades tarifarias?',[
 'No analiza estas situaciones de manera organizada','Reacciona cuando falta dinero o aumenta la deuda','Conoce algunos indicadores, pero no define acciones o responsables','Revisa indicadores y escenarios, acuerda medidas de cobro y valora las gestiones regulatorias que correspondan'],
 'Revisar morosidad, flujo proyectado y costos; acordar medidas y gestiones con respaldo contable y regulatorio.')
]),
a('Sello Regulatorio y cumplimiento institucional','Sello y cumplimiento',[
 q('¿La Junta conoce la situación de la ASADA respecto al Sello Regulatorio y sus evidencias?',[
 'Desconoce su situación y los aspectos evaluados','Ha recibido información general, sin revisión de evidencias','Conoce el diagnóstico o requisitos, pero quedan brechas sin seguimiento','Revisa criterios aplicables, evidencias, brechas y responsables con fechas de seguimiento'],
 'Organizar una revisión del Sello Regulatorio y acordar un plan para atender brechas documentadas.'),
 q('¿Conoce la Junta las obligaciones y gestiones pendientes ante AyA, ARESEP y otras entidades relacionadas?',[
 'No cuenta con un panorama de obligaciones','Se conoce lo que llega por correo o requerimiento','Existe una lista parcial de gestiones o vencimientos','Revisa un calendario de obligaciones, responsables, evidencia y asuntos vencidos o pendientes de verificar'],
 'Consolidar los compromisos y requerimientos aplicables y revisar su estado con las personas responsables.'),
 q('¿La Junta revisa la vigencia de los permisos, documentos institucionales y requisitos vinculados al servicio?',[
 'No dispone de una revisión de vigencias','Consulta documentos solo cuando se solicitan','Hay registros de algunos documentos con fechas pendientes','Cuenta con un control de vigencias, gestiones, respaldos y responsables'],
 'Revisar las vigencias y requisitos aplicables con apoyo administrativo, técnico y jurídico.'),
 q('¿Se revisan hallazgos, requerimientos y recomendaciones de autoridades o revisiones externas?',[
 'No se lleva control de estas observaciones','Se atienden casos urgentes sin registro de cierre','Existe un seguimiento parcial de las acciones','Cada observación se analiza, asigna, atiende y verifica documentalmente sin perder sus plazos'],
 'Construir un registro de hallazgos, acciones correctivas, fechas y evidencias de atención.')
]),
a('Estudio técnico, capacidad y proyectos','Planificación técnica',[
 q('¿La Junta cuenta con un estudio técnico del acueducto actualizado o un diagnóstico técnico que identifique sus necesidades?',[
 'No cuenta con estudio o diagnóstico disponible','Tiene un documento antiguo o parcial sin revisión','Dispone de un estudio, pero falta revisar recomendaciones y vigencia','Conoce el estudio o diagnóstico, sus limitaciones y las recomendaciones que requieren atención'],
 'Localizar y revisar el estudio técnico; definir con apoyo profesional qué información debe actualizarse.'),
 q('¿La Junta conoce la capacidad de las fuentes, almacenamiento y red para valorar el crecimiento de la demanda?',[
 'No cuenta con datos suficientes','Conoce estimaciones aisladas sin relacionarlas con demanda','Dispone de información de capacidad, pero faltan escenarios o validación','Revisa aforos, balance hídrico, demanda, almacenamiento y capacidad de red con criterio técnico'],
 'Solicitar un balance hídrico y valoración técnica de capacidad y crecimiento antes de comprometer nuevas obras.'),
 q('¿Existe un portafolio de proyectos priorizado con criterios técnicos, financieros y comunitarios?',[
 'Los proyectos surgen como ideas o emergencias','Existe una lista de obras deseadas sin perfiles completos','Hay perfiles de algunos proyectos, pero falta presupuesto o priorización','Los proyectos cuentan con necesidad comprobada, alternativas, costos, prioridad y responsable'],
 'Formular y priorizar un banco de proyectos con perfiles vinculados al estudio técnico.'),
 q('¿La Junta verifica financiamiento, permisos y capacidad de operación antes de autorizar un proyecto?',[
 'Se decide iniciar sin un expediente completo','Se consideran algunos costos y permisos por separado','Se revisan varios requisitos, pero faltan condiciones de aprobación o seguimiento','Se revisan viabilidad, recursos confirmados, requisitos aplicables y operación futura; se documenta qué se autoriza'],
 'Establecer condiciones de decisión por etapa y seguimiento de cambios, avance y recepción de proyectos.')
]),
a('Recurso Humano y contratos laborales','Personal y contratos',[
 q('¿La Junta conoce si la estructura del personal responde a las necesidades administrativas y operativas?',[
 'No analiza las funciones ni la carga de trabajo','Resuelve necesidades de personal conforme aparecen','Revisa algunos puestos y costos, pero faltan criterios de organización','Dispone de perfiles, responsabilidades, análisis de necesidades y presupuesto de personal'],
 'Revisar la estructura del equipo y los perfiles de puestos según las necesidades y recursos.'),
 q('¿La Junta verifica que los contratos laborales y las condiciones pactadas estén documentados y revisados?',[
 'No sabe si existen contratos actualizados','Conoce que hay algunos contratos, sin revisión de condiciones','Se han revisado varios expedientes, pero quedan pendientes','Confirma que los expedientes y contratos aplicables tienen respaldo y revisión por las personas competentes'],
 'Solicitar una revisión reservada de los contratos, expedientes y condiciones laborales, sin divulgar datos personales.',true),
 q('¿La Junta recibe información suficiente para valorar costos laborales, capacitación y condiciones de seguridad?',[
 'No cuenta con información organizada','Conoce costos o capacitaciones de forma aislada','Recibe algunos reportes, sin seguimiento de necesidades o riesgos','Revisa costos, capacitación, seguridad y acciones de mejora con información agregada y respaldos'],
 'Incluir costos laborales, capacitación, salud ocupacional y pendientes en la planificación anual.'),
 q('¿Se evalúa el funcionamiento del equipo sin confundir la dirección estratégica con las instrucciones operativas diarias?',[
 'Se interviene de forma informal ante cada problema','Se dan instrucciones o comentarios sin objetivos definidos','Existen responsabilidades y algunas evaluaciones, con seguimiento incompleto','Se acuerdan resultados, evaluación, capacitación y coordinación formal con la administración'],
 'Definir objetivos y mecanismos de evaluación y apoyo al equipo respetando responsabilidades y privacidad.')
]),
a('Proveeduría, contratación y activos','Compras y bienes',[
 q('¿La Junta cuenta con criterios claros para autorizar compras y contrataciones?',[
 'No hay criterios definidos de autorización','Se decide por urgencia, costumbre o proveedor habitual','Hay reglas parciales, pero falta documentar las comparaciones','Cuenta con criterios de autorización, respaldo, comparación y manejo de excepciones'],
 'Revisar las reglas de compra y contratación, autorizaciones, respaldos y manejo de conflictos de interés.'),
 q('¿Se exige un alcance comparable y un presupuesto antes de contratar obras, estudios o servicios?',[
 'Se contrata sin definir el alcance con claridad','Se solicita precio sin especificaciones comparables','Se revisan algunas ofertas o términos, pero faltan criterios explícitos','Se revisan términos de referencia, ofertas comparables, disponibilidad de recursos y condiciones de recepción'],
 'Usar términos de referencia y comparativos documentados antes de aprobar contrataciones.'),
 q('¿La Junta recibe información sobre el inventario, bodega y estado de los activos relevantes?',[
 'No conoce los bienes disponibles o faltantes','Se consulta cuando hay que reponer materiales','Existe información parcial de activos y existencias','Revisa inventarios, reposiciones, condición de activos y responsables para decidir inversiones'],
 'Solicitar reportes de inventario, mínimos de bodega, activos y necesidades de reposición.'),
 q('¿La Junta mantiene controles para verificar que las compras se reciban conforme al acuerdo y al pago?',[
 'No se verifica sistemáticamente lo recibido','Se revisa de forma informal al entregar la compra','Existen respaldos de recepción en algunos casos','Se exige evidencia de recepción, verificación de condiciones y seguimiento de garantías o diferencias'],
 'Establecer control de recepción conforme, garantías, diferencias y comprobantes de pago.')
]),
a('Operación, continuidad y calidad del agua','Operación y calidad',[
 q('¿La Junta conoce las labores preventivas y correctivas del equipo operativo?',[
 'Solo conoce las averías que requieren atención','Recibe comentarios informales sobre los trabajos','Recibe algunos reportes sin indicadores o pendientes','Revisa plan operativo, órdenes de trabajo, labores realizadas, recursos y pendientes'],
 'Solicitar un informe operativo periódico con trabajos, mantenimiento, materiales y pendientes.'),
 q('¿Se revisan las interrupciones, fugas y pérdidas de agua para decidir acciones de mejora?',[
 'No dispone de información sobre esos eventos','Se atienden quejas y averías de forma aislada','Tiene algunos registros, sin análisis de recurrencia o seguimiento','Revisa registros de continuidad, pérdidas, indicadores y prioridades de reparación o inversión'],
 'Establecer indicadores de continuidad y pérdidas y revisar causas y acciones con operación.'),
 q('¿La Junta conoce el estado de los análisis de calidad del agua y las acciones ante resultados que requieren atención?',[
 'No recibe información de análisis ni situaciones pendientes','Recibe resultados ocasionalmente sin interpretación','Recibe informes, pero no siempre se da seguimiento a hallazgos','Revisa programación, resultados, interpretación competente, acciones y verificación de cierre'],
 'Revisar informes de calidad y asegurar que las anomalías tengan gestión técnica y evidencia de atención.'),
 q('¿La Junta prevé recursos y medidas para emergencias y continuidad del servicio?',[
 'No se ha revisado la respuesta ante emergencias','Se coordinan soluciones cuando ocurre una emergencia','Hay medidas o materiales, con responsabilidades incompletas','Revisa protocolos, recursos, responsables, comunicación y necesidades de mejora'],
 'Revisar con operación los protocolos de respuesta, recursos y mecanismos de comunicación.')
]),
a('Gestión ambiental y protección del recurso hídrico','Gestión ambiental',[
 q('¿La Junta conoce los riesgos ambientales que afectan las fuentes y zonas de recarga?',[
 'No identifica los riesgos de sus fuentes','Conoce algunos riesgos por observaciones aisladas','Dispone de información parcial, sin seguimiento planificado','Revisa riesgos, áreas de interés y acciones de protección con evidencia y criterio técnico'],
 'Identificar y revisar los riesgos ambientales de las fuentes y las medidas de protección.'),
 q('¿Se planifican y presupuestan acciones de protección del recurso hídrico?',[
 'No hay acciones ni recursos definidos','Se hacen actividades ambientales aisladas','Existe un plan parcial sin asignación clara o seguimiento','Hay prioridades, recursos, responsables y verificación de resultados de protección'],
 'Acordar un plan ambiental vinculado al presupuesto y a las necesidades de protección del recurso.'),
 q('¿La Junta controla el uso de los recursos destinados a protección hídrica según su finalidad?',[
 'No conoce los recursos o su uso','Conoce algunos montos, sin seguimiento específico','Recibe información parcial sobre ingresos, gastos o saldo','Revisa disponibilidad, destino, respaldos y resultados de los recursos que correspondan'],
 'Solicitar conciliación y control de los recursos destinados a protección hídrica y sus respaldos.'),
 q('¿Se evalúa la vulnerabilidad del acueducto ante época seca, lluvias intensas y otros riesgos ambientales?',[
 'No se analiza la vulnerabilidad','Se reacciona ante los eventos cuando ocurren','Existen algunos escenarios o acciones sin actualizar','Se revisan escenarios, medidas de adaptación, prioridades y recursos con apoyo técnico'],
 'Incorporar riesgos climáticos y ambientales en la planificación técnica, operativa y presupuestaria.')
]),
a('Transparencia, rendición de cuentas y comunidad','Transparencia',[
 q('¿La Junta realiza una rendición de cuentas comprensible sobre gestión, finanzas y proyectos ante la Asamblea y la comunidad?',[
 'No existe una rendición organizada de resultados','Se comparten datos generales sin respaldos suficientes','Se presentan informes, pero quedan temas sin explicar o seguir','Se presentan resultados, fuentes, decisiones y pendientes en forma comprensible y con respaldos'],
 'Preparar un informe de rendición de cuentas con finanzas, proyectos, servicio y compromisos.'),
 q('¿Se mantienen actas, expedientes y respaldos accesibles para quienes tienen autorización?',[
 'Los documentos dependen de personas o archivos dispersos','Existen carpetas, sin un criterio común de acceso o entrega','Hay archivo organizado con pendientes de actualización o respaldo','El archivo institucional tiene acceso controlado, resguardo y procedimientos de entrega de información'],
 'Organizar el archivo institucional y el relevo de información sin depender de una sola persona.'),
 q('¿La Junta conoce los reclamos, solicitudes de agua y asuntos de usuarios que requieren decisión?',[
 'No hay un resumen de asuntos pendientes','Se conocen casos cuando una persona los comunica','Hay reportes parciales, con seguimiento irregular','Revisa casos relevantes, plazos, criterios técnicos, respuestas documentadas y pendientes'],
 'Solicitar un control de solicitudes, reclamos y disponibilidades con trazabilidad y decisiones pendientes.'),
 q('¿Se documentan y gestionan los conflictos de interés y las solicitudes de información de manera transparente?',[
 'No existen mecanismos definidos','Se tratan los casos informalmente','Hay lineamientos o registros parciales','Se aplican criterios, se documentan actuaciones y se protege la información reservada'],
 'Acordar criterios para conflictos de interés, transparencia, acceso autorizado y protección de datos.')
])
];
const administracion=[
a('Organización administrativa y seguimiento diario','Gestión administrativa',[
 q('¿La administración mantiene un plan de trabajo con actividades, responsables y fechas?',[
 'No tiene un registro común de tareas','Utiliza recordatorios y agendas personales','Tiene un plan, pero no actualiza avances y fechas de manera regular','Mantiene el plan actualizado con áreas, responsables, fechas, avances y evidencias'],
 'Organizar el plan de trabajo administrativo y operativo y revisar semanalmente los pendientes.'),
 q('¿Cómo controla los acuerdos de Junta que le corresponde ejecutar?',[
 'No mantiene un listado de acuerdos por ejecutar','Consulta actas o mensajes cuando surge un asunto','Registra acuerdos, pero faltan responsables, fechas o cierre','Mantiene una matriz de acuerdos, responsables, plazos, estado y respaldos de cumplimiento'],
 'Registrar los acuerdos vigentes y presentar su seguimiento con evidencia y asuntos por decidir.'),
 q('¿La administración presenta informes de gestión periódicos a la Junta?',[
 'No prepara un informe de gestión organizado','Informa verbalmente los asuntos del momento','Entrega informes parciales sin indicadores o pendientes claros','Presenta informes periódicos con avances, cifras, riesgos y asuntos que requieren decisión'],
 'Preparar un informe mensual con finanzas, operación, proyectos, cumplimiento y decisiones pendientes.'),
 q('¿Existen procedimientos y archivos que permitan continuar el trabajo cuando una persona se ausenta o cambia?',[
 'La información y las gestiones dependen de una persona','Hay documentos y accesos dispersos','Existen procedimientos y archivos, pero faltan actualización o respaldo','Mantiene procedimientos, archivo institucional, accesos autorizados y entrega documentada de pendientes'],
 'Documentar los procedimientos prioritarios, respaldos y mecanismos de relevo de información.')
]),
a('Contabilidad regulatoria y respaldo de operaciones','Contabilidad',[
 q('¿La documentación contable se entrega completa y a tiempo para los cierres?',[
 'Los comprobantes y registros se entregan sin orden o con atrasos','Se entregan algunos respaldos y se completan al solicitarlos','Hay un control de documentos y fechas, con pendientes de conciliación','Se prepara el cierre con comprobantes, registros, revisión y seguimiento de faltantes'],
 'Establecer un calendario de cierre y lista de comprobantes y registros a entregar al contador.'),
 q('¿Se revisa con contabilidad el registro de ingresos, gastos, inversiones y clasificación regulatoria?',[
 'No hay coordinación sobre la clasificación','Se asignan conceptos de manera general, sin revisión','Se revisan varias partidas, pero quedan inconsistencias o ajustes','Se revisan registros y catálogo aplicable, se documentan aclaraciones y ajustes con contabilidad'],
 'Coordinar la revisión de clasificación contable y regulatoria y registrar los ajustes pendientes.'),
 q('¿Se realizan conciliaciones bancarias y se controlan los saldos de efectivo y fondos específicos?',[
 'No cuenta con conciliaciones o saldos comprobados','Se consulta el banco de forma ocasional','Se preparan conciliaciones con diferencias o fechas pendientes','Las conciliaciones están al día y se revisan diferencias y saldos de fondos con respaldo'],
 'Conciliar efectivo y bancos con los registros y separar el control de los fondos específicos aplicables.'),
 q('¿Cada pago tiene comprobante, autorización, registro y verificación de su respaldo?',[
 'No se organiza el expediente de pagos','Se conservan comprobantes, pero faltan autorizaciones o registros','Los pagos cuentan con respaldos parciales y revisiones irregulares','Cada pago se documenta, autoriza, registra y verifica según el procedimiento acordado'],
 'Organizar los expedientes de pagos y un control de autorizaciones, comprobantes y registros.')
]),
a('Presupuestos, liquidez y sostenibilidad financiera','Finanzas y presupuesto',[
 q('¿La administración prepara el presupuesto con datos de ingresos, gastos, compras y proyectos?',[
 'No cuenta con una base actualizada','Parte del presupuesto anterior sin revisar todas las necesidades','Prepara estimaciones con algunos respaldos y planes','Documenta datos, proyecciones, costos, necesidades de operación e inversiones y su vínculo con el plan'],
 'Preparar el presupuesto con estimaciones respaldadas, plan anual y proyectos priorizados.'),
 q('¿Se registra y revisa la ejecución presupuestaria por partida durante el año?',[
 'No hay un control de lo ejecutado por partida','Se anotan gastos sin compararlos con el presupuesto','Se compara periódicamente, pero faltan compromisos o explicación de diferencias','Se controla mensualmente lo aprobado, ejecutado, comprometido y disponible y se explican desviaciones'],
 'Actualizar la ejecución por partida y reportar diferencias y compromisos antes de autorizar gastos.'),
 q('¿Se mantiene una proyección de flujo de efectivo y obligaciones próximas?',[
 'Se decide pagar según el saldo del día','Se conocen los principales pagos sin una proyección','Hay una proyección, pero no se actualiza con cobros y obligaciones','Se proyectan entradas, pagos y saldos, considerando fondos y escenarios, y se reportan faltantes'],
 'Preparar una proyección de efectivo con cobros, obligaciones, fondos y fechas próximas.'),
 q('¿Se analiza la relación entre ingresos, costos del servicio, morosidad y necesidades de reposición?',[
 'No se preparan indicadores ni análisis','Se revisan algunos cobros o gastos cuando hay dificultades','Hay cifras de costos e ingresos, pero no una lectura de sostenibilidad','Se revisan resultados, costos, liquidez, morosidad y reposiciones y se presentan acciones a Junta'],
 'Elaborar indicadores de sostenibilidad y una revisión periódica de costos, cobros y reposición de activos.')
]),
a('Sello Regulatorio y obligaciones de cumplimiento','Sello y cumplimiento',[
 q('¿La administración mantiene un expediente del Sello Regulatorio con evidencias organizadas?',[
 'No hay expediente ni control de evidencias','Existen algunos documentos sin orden por criterio','El expediente está parcialmente completo y faltan verificaciones','Tiene criterios aplicables, evidencia vigente, brechas, responsables y revisión de avances'],
 'Organizar los respaldos del Sello Regulatorio por criterio y registrar lo que falta verificar o completar.'),
 q('¿Cuenta con un calendario de informes, declaraciones, trámites y otros vencimientos aplicables?',[
 'No tiene un control de vencimientos','Depende de avisos por correo o recordatorios individuales','Existe un calendario parcial con fechas o responsables faltantes','Centraliza fechas, responsables, estado y respaldo de entrega y revisa pendientes regularmente'],
 'Consolidar el calendario de obligaciones y verificar con las personas competentes cuáles aplican.'),
 q('¿Se controla la vigencia de los documentos institucionales, permisos, registros y gestiones del acueducto?',[
 'No existe un inventario de documentos y vigencias','Se busca la documentación cuando se solicita','Hay un archivo con vigencias y gestiones incompletas','Dispone de un registro con fechas, estado, respaldo, responsable y próxima gestión'],
 'Construir un control de documentos institucionales, permisos, gestiones y fechas de revisión.'),
 q('¿Se registran y atienden los oficios y requerimientos de AyA, ARESEP y demás instituciones?',[
 'No hay trazabilidad de entradas y respuestas','Se atienden algunos correos y oficios sin control común','Se registran varios requerimientos, pero no todos tienen seguimiento','Se registra ingreso, plazo, responsable, respuesta, evidencia de envío y seguimiento de cierre'],
 'Establecer un registro de correspondencia y requerimientos institucionales con plazos y evidencias.')
]),
a('Estudio técnico, balance hídrico y proyectos','Planificación técnica',[
 q('¿Está disponible el estudio técnico del acueducto o diagnóstico técnico y se controlan sus recomendaciones?',[
 'No tiene un documento técnico accesible','Dispone de un documento aislado sin lista de recomendaciones','Existe un estudio o diagnóstico, con recomendaciones parcialmente registradas','Mantiene el documento, registra fecha, limitaciones, recomendaciones, responsables y proyectos asociados'],
 'Adjuntar y revisar el estudio técnico y vincular recomendaciones con el portafolio de proyectos.'),
 q('¿Se mantienen datos actualizados para apoyar el balance hídrico y las proyecciones de demanda?',[
 'No registra los datos de oferta y demanda necesarios','Tiene aforos o consumos aislados sin series organizadas','Dispone de varios datos, pero faltan fechas, cobertura o revisión','Consolida aforos, consumo, usuarios, almacenamiento, demanda y datos pendientes para revisión técnica'],
 'Organizar con operación los datos de oferta, demanda y capacidad para actualizar el balance hídrico.'),
 q('¿Los proyectos tienen expedientes formulados con problema, objetivos, alternativas, costos y siguiente paso?',[
 'Solo existe una lista de ideas o necesidades','Hay fichas básicas sin presupuesto o fuentes','Varios proyectos tienen perfiles, pero faltan alternativas, permisos o responsables','Mantiene perfiles con evidencia, alternativas, presupuesto, financiamiento, riesgos y próximos pasos'],
 'Completar los perfiles del portafolio de proyectos y actualizar sus condiciones pendientes.'),
 q('¿Se controla la ejecución técnica y financiera de los proyectos y sus respaldos?',[
 'No existe un control por proyecto','Se anotan pagos o avances de manera separada','Hay reportes de algunos proyectos sin control de cambios o recepción','Registra acuerdos, compromisos, pagos, avance, cambios, recepción y evidencias de cada proyecto'],
 'Mantener cortes de avance y control financiero, cambios y recepción en cada expediente.',true)
]),
a('Recurso Humano, contratos y desarrollo','Personal y contratos',[
 q('¿Cada persona contratada cuenta con un expediente privado y contrato laboral actualizado para revisión?',[
 'Los expedientes o contratos no están organizados','Se conservan documentos sueltos o contratos antiguos','Existen expedientes, pero hay documentos o condiciones por revisar','Se mantienen contratos, expedientes y condiciones revisadas, con acceso restringido y pendientes documentados'],
 'Ordenar los expedientes laborales y revisar contratos y condiciones con apoyo competente.',true),
 q('¿Se han definido y comunicado los perfiles, funciones y responsabilidades de los puestos?',[
 'No hay perfiles ni distribución documentada','Se explican las tareas verbalmente','Existen perfiles de algunos puestos, pendientes de actualización','Los perfiles están documentados y se revisan con cada persona según funciones y supervisión'],
 'Actualizar los perfiles de puestos y acordar responsabilidades, coordinación y límites.'),
 q('¿Se controlan jornada, registros de pago, permisos y obligaciones laborales con respaldo?',[
 'No mantiene registros organizados de estas condiciones','Se llevan registros parciales o se resuelven casos al momento','Hay expedientes de jornada y pagos, con pendientes de revisión','Mantiene registros, comprobantes y revisión de obligaciones aplicables con las personas responsables'],
 'Revisar registros de jornada, pagos, permisos y obligaciones laborales y mantener sus respaldos.',true),
 q('¿Existen actividades de capacitación, evaluación y salud ocupacional con seguimiento?',[
 'No se planifican actividades de este tipo','Se capacita o revisa cuando surge una necesidad','Hay algunas evaluaciones o medidas, sin plan de seguimiento completo','Identifica necesidades, planifica capacitaciones, revisa desempeño y controla medidas de seguridad'],
 'Preparar un programa de capacitación, evaluación y medidas de seguridad según las funciones.')
]),
a('Proveeduría, contratación y control de bienes','Compras y bienes',[
 q('¿Las compras se planifican considerando presupuesto, existencias y necesidades del equipo?',[
 'Se compra cuando falta el material','Se anticipan algunas necesidades sin revisar partidas','Existe una planificación parcial y control de autorizaciones','Se vinculan las necesidades con inventario, presupuesto disponible, autorización y fechas de compra'],
 'Programar compras y reposiciones con información de inventario, presupuesto y plan operativo.'),
 q('¿Se preparan términos de referencia y comparaciones de ofertas con respaldos de aprobación?',[
 'No se documenta el alcance de la compra o servicio','Se solicitan cotizaciones sin especificaciones comparables','Hay comparaciones o términos en algunas compras','Se documenta alcance, ofertas comparables, evaluación, autorización y condiciones de entrega'],
 'Estandarizar términos de referencia, cotizaciones, comparativos y autorizaciones.'),
 q('¿Se lleva un inventario de bodega con entradas, salidas, existencias y mínimos?',[
 'No conoce las cantidades disponibles','Hace revisiones visuales o registros informales','Registra existencias, pero faltan movimientos o niveles mínimos','Mantiene entradas, salidas, conteos, mínimos y alertas de reposición verificadas'],
 'Actualizar el inventario de bodega y definir mínimos, responsables y registros de movimiento.'),
 q('¿Se mantienen registros de proveedores, activos, recepción conforme y garantías?',[
 'No existe control organizado de estos respaldos','Se conservan contactos o comprobantes de manera dispersa','Existen registros parciales de proveedores o bienes','Mantiene proveedores, control de bienes, recepción, ubicación, responsables y garantías con respaldos'],
 'Actualizar proveedores, activos, recepciones y garantías y revisar diferencias con los responsables.')
]),
a('Labores operativas, continuidad y calidad del agua','Operación y calidad',[
 q('¿Se mantiene un plan operativo de mantenimiento preventivo del acueducto?',[
 'Las labores se asignan principalmente por averías','Se hacen labores preventivas sin registro programado','Hay un plan parcial con fechas o recursos pendientes','Se programan labores, responsables, recursos, registros de ejecución y verificación de pendientes'],
 'Organizar las labores preventivas y su seguimiento con el personal operativo.'),
 q('¿Se registran las órdenes de trabajo, averías, materiales utilizados e interrupciones?',[
 'No existe un registro común','Se anotan algunos trabajos en mensajes o cuadernos','Existen registros, pero faltan evidencias, materiales o cierre','Las órdenes y bitácoras identifican ubicación, trabajo, materiales, responsable, evidencia y estado de cierre'],
 'Centralizar órdenes de trabajo, interrupciones y registros de labores y revisar averías recurrentes.'),
 q('¿Se programan y registran aforos, mediciones operativas y controles de calidad del agua?',[
 'No dispone de registros actualizados','Se conservan algunas mediciones o resultados aislados','Existe programación parcial, pero faltan mediciones, puntos o evidencias','Mantiene programación, datos con fecha y ubicación, resultados y seguimiento de información faltante'],
 'Revisar el calendario de mediciones y análisis con operación y conservar registros y evidencias.'),
 q('¿Se registra la atención de resultados de calidad o incidencias que requieren una acción técnica?',[
 'No hay un seguimiento documentado','Se comunica la situación, sin constancia de lo realizado','Se registran acciones, pero no siempre su verificación posterior','Documenta la revisión competente, acción, responsable, comunicación y verificación de cierre'],
 'Definir el registro de incidencias y la comprobación posterior de las acciones con personal competente.')
]),
a('Gestión ambiental y recursos de protección','Gestión ambiental',[
 q('¿Se mantienen identificadas las fuentes, zonas de protección y riesgos ambientales relevantes?',[
 'No dispone de registros organizados','Conserva información de algunas fuentes o terrenos','Tiene registros parciales, sin riesgos o fechas de revisión completas','Mantiene información documentada de fuentes, zonas de interés, riesgos y responsables de revisión'],
 'Organizar el registro de fuentes, terrenos de interés y riesgos ambientales con apoyo técnico.'),
 q('¿Se programan y documentan las actividades de gestión ambiental y protección hídrica?',[
 'No hay un plan o registro de actividades','Se realizan actividades cuando surge una oportunidad','Hay un plan parcial y algunos respaldos de ejecución','Mantiene actividades, presupuesto, responsables, fechas, evidencias y seguimiento de resultados'],
 'Planificar actividades ambientales y conservar registros de ejecución y resultados.'),
 q('¿Se lleva un control de ingresos, gastos, saldos y respaldos de recursos de protección del recurso hídrico?',[
 'Los registros no permiten identificar estos recursos','Hay algunos comprobantes o saldos sin conciliación','Existe un control parcial, con pendientes de clasificación o respaldo','Se controlan los recursos que correspondan por separado y se concilian saldos, gastos y respaldos'],
 'Conciliar y documentar los recursos de protección hídrica con contabilidad y reportar su destino.'),
 q('¿Se registran riesgos por época seca, eventos climáticos y otras afectaciones ambientales para planificar medidas?',[
 'No mantiene información o seguimiento de eventos','Se documentan algunos incidentes cuando ocurren','Hay registros y medidas parciales sin responsables definidos','Registra eventos, indicadores, medidas y necesidades de apoyo técnico y presupuesto'],
 'Incorporar riesgos climáticos y ambientales a los registros y planes de mantenimiento y proyectos.')
]),
a('Transparencia, archivo y atención de usuarios','Transparencia y usuarios',[
 q('¿Se organizan los datos y respaldos necesarios para la rendición de cuentas ante Junta y Asamblea?',[
 'No se preparan de forma organizada','Se reúnen documentos cuando se solicita un informe','Existen informes parciales de gestión y finanzas','Se mantiene información verificable y preparada para explicar cifras, obras, acuerdos y resultados'],
 'Preparar respaldos y un informe institucional comprensible para las instancias autorizadas.'),
 q('¿Se mantiene un expediente institucional de actas, minutas, oficios, contratos y documentos importantes?',[
 'Los documentos están dispersos o dependen de archivos personales','Se conservan algunas carpetas y documentos sin identificación común','Existe un archivo con pendientes de actualización, acceso o respaldos','El archivo institucional tiene expedientes ordenados, control de acceso, respaldo y recuperación'],
 'Centralizar los expedientes institucionales y verificar sus copias y accesos autorizados.'),
 q('¿Se registran solicitudes de disponibilidad de agua, reclamos y consultas con respuesta y seguimiento?',[
 'No existe un expediente por solicitud','Se atienden casos por mensajes sin registro de respuesta','Hay un control parcial de solicitudes y oficios','Se registra fecha, datos necesarios, criterio técnico, respuesta, respaldo, responsable y plazo de seguimiento'],
 'Organizar los expedientes de solicitudes de disponibilidad, reclamos y atención a abonados.'),
 q('¿Se controla la atención de morosidad y los acuerdos de pago con criterios documentados y protección de datos?',[
 'No existe un control organizado de gestiones de cobro','Se anotan algunos contactos sin seguimiento común','Existe un registro parcial de saldos y acuerdos','Mantiene gestiones, saldos, compromisos, acuerdos, fechas y respaldo con acceso autorizado'],
 'Mantener un registro de morosidad y acuerdos de pago, con responsables y próxima revisión.')
])
];
const profiles=[
 {role:'Junta Directiva',prefix:'jd',title:'Diagnóstico de Junta Directiva',description:'Gobernanza, decisiones, supervisión financiera, control y rendición de cuentas.',areas:junta},
 {role:'Administración',prefix:'ad',title:'Diagnóstico de Administración',description:'Registros, procedimientos, ejecución del trabajo y seguimiento de obligaciones.',areas:administracion}
];
const label=s=>s===null?'Pendiente de valorar':s<50?'Atención prioritaria':s<80?'En desarrollo':'Buena base de gestión';
function make(profile){
 let n=0;
 const areas=profile.areas.map(a=>({...a,questions:a.questions.map(q=>({...q,id:profile.prefix+String(++n).padStart(2,'0')}))}));
 const questions=areas.flatMap((a,areaIndex)=>a.questions.map(q=>({...q,areaIndex})));
 function result(answers={}){
  const rows=questions.map(q=>{const a=answers[q.id]||{},value=String(a.value??''),known=['0','1','2','3'].includes(value),na=value==='na'&&q.allowNA&&String(a.reason||'').trim().length>0;return {...q,value,known,na,unknown:!known&&!na,score:known?Number(value):null,answer:known?q.options[Number(value)]:na?'No aplica: '+a.reason:value==='unknown'?'No tengo información':'Pendiente de responder',reason:String(a.reason||'')};});
  const score=a=>{const k=a.filter(q=>q.known);return k.length?Math.round(k.reduce((s,q)=>s+q.score,0)/(k.length*3)*100):null;};
  const summaries=areas.map((a,i)=>{const r=rows.filter(q=>q.areaIndex===i),known=r.filter(q=>q.known).length,na=r.filter(q=>q.na).length,unknown=r.length-known-na;return {...a,index:i,score:score(r),known,na,unknown,coverage:r.length-na?Math.round(known/(r.length-na)*100):0,status:label(score(r))};});
  const known=rows.filter(q=>q.known).length,na=rows.filter(q=>q.na).length,unknown=rows.length-known-na,coverage=rows.length-na?Math.round(known/(rows.length-na)*100):0,overall=score(rows);
  const ranked=rows.filter(q=>q.known&&q.score<3).sort((a,b)=>a.score-b.score||a.areaIndex-b.areaIndex),seen=new Set();
  const diverse=ranked.filter(q=>{if(seen.has(q.areaIndex))return false;seen.add(q.areaIndex);return true;});
  const priorities=[...diverse,...ranked.filter(q=>!diverse.includes(q))].slice(0,10).sort((a,b)=>a.score-b.score||a.areaIndex-b.areaIndex);
  const strengths=summaries.filter(a=>a.score!==null&&a.score>=80&&a.coverage>=80),verify=rows.filter(q=>q.unknown);
  const lens=profile.role==='Junta Directiva'?'la capacidad reportada de la Junta para orientar, decidir y dar seguimiento':'la capacidad reportada de la administración para organizar, ejecutar y documentar su gestión';
  const narrative=overall===null?'Todavía no hay respuestas suficientes para establecer una línea base. Reúna información con el equipo antes de interpretar un resultado.':'El diagnóstico valora '+lens+'. '+(overall<50?'Las respuestas identifican brechas que requieren atención prioritaria. Conviene ordenar los asuntos de menor desarrollo y acordar acciones, responsables y fechas.':overall<80?'Hay prácticas en marcha y brechas concretas que requieren seguimiento. Utilice el resultado para priorizar un plan de trabajo medible.':'Se reporta una buena base de gestión. Confirme sus evidencias, sostenga las prácticas y atienda las oportunidades de mejora.')+(unknown?' El resultado es provisional: '+(unknown===1?'1 pregunta necesita':unknown+' preguntas necesitan')+' información o verificación. Una nota alta con cobertura limitada debe revisarse antes de sacar conclusiones.':' Todas las preguntas aplicables cuentan con una valoración reportada.')+(strengths.length?' Entre las fortalezas reportadas destacan '+strengths.slice(0,3).map(a=>a.short.toLowerCase()).join(', ')+'.':'')+(na?' '+(na===1?'Se excluyó 1 pregunta no aplicable con explicación.':'Se excluyeron '+na+' preguntas no aplicables con explicación.'):'');
  return {role:profile.role,rows,areas:summaries,score:overall,status:label(overall),known,na,unknown,coverage,provisional:unknown>0,priorities,strengths,verify,narrative};
 }
 return {role:profile.role,title:profile.title,description:profile.description,areas,questions,result,label};
}
const instruments=Object.fromEntries(profiles.map(p=>[p.role,make(p)]));
function compareAssessments(first,second){
 if(!first||!second||first.id===second.id||first.perspective!==second.perspective||first.model_version!==second.model_version)return null;
 const order=(a,b)=>String(a.evaluation_date).localeCompare(String(b.evaluation_date))||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id));
 const [base,follow]=[first,second].sort(order),a=base.summary?.areas||[],b=follow.summary?.areas||[];
 const diff=(x,y)=>typeof x==='number'&&typeof y==='number'?y-x:null;
 if(!a.length||a.length!==b.length||a.some((v,i)=>v.index!==b[i].index||v.name!==b[i].name))return null;
 return {base,follow,delta:diff(base.score,follow.score),coverageDelta:diff(base.coverage,follow.coverage),provisional:base.summary?.provisional===true||follow.summary?.provisional===true||base.coverage!==100||follow.coverage!==100,areas:a.map((v,i)=>({name:v.name,short:v.short,base:v.score,follow:b[i].score,baseCoverage:v.coverage,followCoverage:b[i].coverage,delta:diff(v.score,b[i].score)}))};
}
(typeof window!=='undefined'?window:globalThis).AsadaDiagnostic={version:3,roles:profiles.map(({role,title,description})=>({role,title,description})),forRole:role=>instruments[role]||null,label,compareAssessments};
})();
