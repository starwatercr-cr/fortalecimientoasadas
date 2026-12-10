// Read-only management report. Every query is scoped to the already-authorized ASADA.
const iso=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:0;
const money=v=>new Intl.NumberFormat('es-CR',{style:'currency',currency:'CRC',maximumFractionDigits:2}).format(v);
const text=v=>String(v??'').trim();
const closed=s=>['Cumplido','Cumplida','Cancelado','Terminada','Resuelto','Cerrado','Finalizado','Restablecido','Pagado'].includes(s);
const field=(r,k)=>r.payload?.[k];
const total=(rows,key='amount')=>Math.round(rows.reduce((a,r)=>a+Math.round(num(field(r,key))*100),0))/100;
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
const titleByPlan={residues:'Gestión de residuos',water:'Seguridad del agua',risk:'Gestión de riesgos',emergency:'Respuesta ante emergencias'};
export function reportDates(year,search,fail){
 const month=Number(search.get('month'));if(!Number.isInteger(month)||month<1||month>12)fail('Seleccione un mes válido.');
 const start=search.get('start'),end=search.get('end'),first=year+'-'+String(month).padStart(2,'0')+'-01',last=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
 if(start!==null||end!==null){if(!iso(start)||!iso(end)||start>end||start.slice(0,4)!==String(year)||end.slice(0,4)!==String(year)||Date.parse(end)-Date.parse(start)>30*86400000)fail('Seleccione un intervalo válido de hasta 31 días dentro del año.');return {start,end};}
 return {start:first,end:last};
}
export async function buildBoardReport({sb,asada,year,start,end,uuid,session='integral'}){
 const operational=session!=='second',financial=session!=='first';
 const generated=new Date().toISOString(),cut=today(),inPeriod=d=>iso(d)&&d>=start&&d<=end,byCut=d=>iso(d)&&d<=end;
 const range=col=>'&'+col+'=gte.'+start+'&'+col+'=lte.'+end;
 const account='asada_id=eq.'+encodeURIComponent(asada.id);
 const sources=[];
 async function query(label,table,filter,select='id,kind,payload',scope=account){
  try{const data=[];for(let offset=0;offset<10000;offset+=1000){const rows=await sb('/rest/v1/'+table+'?'+scope+filter+'&select='+select+'&order=id.asc&limit=1000&offset='+offset);if(!Array.isArray(rows))throw Error();data.push(...rows);if(rows.length<1000){sources.push({label,status:'consultado',count:data.length});return data;}}sources.push({label,status:'incompleto (límite de consulta)',count:data.length});return null;}
  catch{sources.push({label,status:'no disponible',count:null});return null;}
 }
 const [panel,tracking,operation,fieldQuality,flows,anc,plans,minutes,cases,arrears,warehouse,imports,availability,paymentRecords]=await Promise.all([
  query(operational&&financial?'Registros financieros y de calidad del año':financial?'Registros financieros del año':'Análisis de calidad del panel','panel_records','&year=eq.'+year+'&deleted=eq.false&kind=in.('+ (financial?(operational?'movement,petty,budget,statement,quality_analysis':'movement,petty,budget,statement'):'quality_analysis')+')','id,kind,payload,year'),
  query('Acuerdos, actividades, órdenes, interrupciones y portafolio','panel_records','&year=lte.'+year+'&deleted=eq.false&kind=in.(agreement,workplan,deadline,service_order,service_outage,project)','id,kind,payload,year,created_at,updated_at'),
  operational?query('Bitácora operativa','operation_records','&deleted=eq.false'+range('date'),'id,kind,date,payload,reviewed_at'):null,
  operational?query('Control operativo y laboratorio N1','water_quality_semester_records','&archived=eq.false&kind=in.(field,lab)'+range('date'),'id,kind,date,payload'):null,
  operational?query('Aforos','water_flow_records','&deleted=eq.false&kind=eq.measurement'+range('date'),'id,kind,date,payload'):null,
  operational?query('Agua no contabilizada (mensual)','water_anc_periods','&period=gte.'+start.slice(0,7)+'&period=lte.'+end.slice(0,7),'id,period,payload'):null,
  financial?query('Planes institucionales','asada_plans','','id,type,payload,updated_at'):null,
  operational?query('Minutas','meeting_minutes',range('visit_date'),'id,visit_date,payload'):null,
  operational?query('Atención de abonados','subscriber_cases','&received_date=lte.'+end,'id,received_date,payload'):null,
  financial?query('Seguimiento de morosidad','arrears_records','','id,kind,payload'):null,
  operational?query('Movimientos de bodega','warehouse_moves',range('date'),'id,date,type,quantity'):null,
  operational?query('Importaciones de abonados','subscriber_imports','&created_at=gte.'+start+'T00:00:00-06:00'+'&created_at=lt.'+new Date(Date.parse(end+'T12:00:00Z')+86400000).toISOString().slice(0,10)+'T00:00:00-06:00','id,row_count'):null,
  query('Disponibilidades de agua','water_availability_records','&kind=eq.letter','id,payload'),
  query('Pagos para aprobación (incluye años anteriores)','panel_records','&year=lte.'+year+'&deleted=eq.false&kind=eq.payment','id,kind,payload,year')
 ]);
 const projects=(tracking||[]).filter(r=>r.kind==='project'),execution=[];
 let execOK=tracking!==null;
 if(financial&&tracking!==null){
  for(let i=0;i<projects.length;i+=50){const ids=projects.slice(i,i+50).map(r=>r.id).filter(uuid);if(!ids.length)continue;const found=await query('Ejecución de proyectos · bloque '+(Math.floor(i/50)+1),'project_execution_records','&archived=eq.false'+range('date'),'id,project_id,kind,date,payload','project_id=in.('+ids.join(',')+')');if(found===null)execOK=false;else execution.push(...found);}
  if(!projects.length)sources.push({label:'Ejecución de proyectos',status:'sin proyectos registrados',count:0});
 }
 const items=(rows,k)=>rows===null?null:rows.filter(r=>r.kind===k);
 const n=a=>a===null?'No disponible':String(a.length);
 const metric=(label,value)=>({label,value:String(value)});
 const section=(title,lead)=>({title,lead,metrics:[],groups:[],notes:[]});
 const group=(s,title,rows,headers,mapper,limit=40)=>{if(rows===null){s.notes.push(title+': consulta no disponible.');return;}const ordered=rows.slice().sort((a,b)=>String(field(a,'due')||field(a,'date')||field(a,'requestDate')||a.date||'').localeCompare(String(field(b,'due')||field(b,'date')||field(b,'requestDate')||b.date||'')));s.groups.push({title,headers,rows:ordered.slice(0,limit).map(mapper).map(r=>r.map(v=>text(v)||'—')),count:ordered.length});};
 const pick=(rows,fn)=>rows===null?null:rows.filter(fn);
 const agreements=items(tracking,'agreement'),work=pick(items(tracking,'workplan'),r=>field(r,'scheduled')!==false),deadlines=items(tracking,'deadline');
 const activeAt=(rows,date='date')=>pick(rows,r=>byCut(field(r,date))&&!closed(field(r,'state')));
 const pendingAg=activeAt(agreements),pendingWork=activeAt(work),pendingDates=activeAt(deadlines);
 const late=rows=>pick(rows,r=>iso(field(r,'due')||field(r,'date'))&&(field(r,'due')||field(r,'date'))<end);
 const currentAg=pick(agreements,r=>inPeriod(field(r,'date'))),currentWork=pick(work,r=>byCut(field(r,'date'))&&iso(field(r,'due'))&&field(r,'due')>=start);
 const admin=section('Gestión administrativa','Acuerdos, planificación, atención de usuarios y gestiones institucionales.');
 admin.metrics=[metric('Acuerdos registrados en el período',n(currentAg)),metric('Acuerdos abiertos con fecha hasta el corte',n(pendingAg)),metric('Actividades del plan que coinciden con el período',n(currentWork)),metric('Minutas de visitas',n(minutes)),metric('Solicitudes recibidas',n(pick(cases,r=>inPeriod(r.received_date)))),metric('Solicitudes abiertas con fecha hasta el corte',n(pick(cases,r=>!closed(field(r,'state'))))),metric('Importaciones de abonados',n(imports)),metric('Gestiones de disponibilidad con fecha del período',n(pick(availability,r=>inPeriod(field(r,'requestDate')))))];
 group(admin,'Acuerdos del período y pendientes',pick(agreements,r=>inPeriod(field(r,'date'))||byCut(field(r,'date'))&&!closed(field(r,'state'))),['Acuerdo / asunto','Fecha / plazo','Estado actual','Seguimiento'],r=>[field(r,'code')+' · '+field(r,'title'),[field(r,'date'),field(r,'due')].filter(Boolean).join(' / '),field(r,'state'),field(r,'note')||field(r,'responsible')]);
 group(admin,'Actividades del plan de trabajo',currentWork,['Actividad','Área / responsable','Plazo','Situación actual'],r=>[field(r,'title'),[field(r,'area'),field(r,'responsible')].filter(Boolean).join(' · '),field(r,'due'),field(r,'state')+' · '+num(field(r,'progress'))+' %']);
 group(admin,'Minutas del período',minutes,['Fecha','Tipo de visita','Asunto','Compromisos registrados'],r=>[r.visit_date,field(r,'type'),field(r,'subject'),String((field(r,'agreements')||[]).length)]);
 admin.notes.push('Las solicitudes y expedientes de cobro se presentan de forma agregada, sin nombres ni datos de abonados.');
 const finance=section('Gestión financiera','Efectivo del intervalo, presupuesto anual registrado y último estado financiero disponible al corte.');
 const movements=items(panel,'movement'),petty=items(panel,'petty'),periodMov=pick(movements,r=>inPeriod(field(r,'date'))),periodPetty=pick(petty,r=>inPeriod(field(r,'date')));
 const exact=periodMov!==null&&periodPetty!==null,ins=exact?total(periodMov.filter(r=>field(r,'type')==='in')):null,outs=exact?total(periodMov.filter(r=>field(r,'type')==='out'))+total(periodPetty):null,hasCash=exact&&(periodMov.length+periodPetty.length)>0;
 finance.metrics=[metric('Entradas registradas',hasCash?money(ins):exact?'Sin datos del período':'No disponible'),metric('Salidas registradas (incluye caja chica)',hasCash?money(outs):exact?'Sin datos del período':'No disponible'),metric('Diferencia de movimientos',hasCash?money(ins-outs):exact?'Sin datos del período':'No disponible'),metric('Comprobantes de caja chica',n(periodPetty))];
 const budgets=items(panel,'budget');if(budgets?.length){const spending=budgets.filter(r=>field(r,'budgetType')!=='income');const approved=spending.reduce((sum,r)=>{const p=r.payload;return sum+(typeof p.originalAmount==='number'?p.originalAmount+(p.adjustments||[]).filter(a=>byCut(a.date)).reduce((s,a)=>s+num(a.delta),0):num(p.amount));},0);const paid=total(pick(movements,r=>byCut(field(r,'date'))&&field(r,'type')==='out'))+total(pick(petty,r=>byCut(field(r,'date'))));finance.metrics.push(metric('Presupuesto anual de gastos e inversión registrado',money(approved)),metric('Pagos registrados desde enero hasta el corte',money(paid)),metric('Relación pagos / presupuesto registrado',approved>0?(paid/approved*100).toFixed(1)+' %':'No calculable'));}else finance.metrics.push(metric('Presupuesto anual',budgets===null?'No disponible':'Sin partidas registradas'));
 const statements=pick(items(panel,'statement'),r=>byCut(field(r,'date')));const statement=statements?.sort((a,b)=>field(b,'date').localeCompare(field(a,'date')))[0];
 if(statement){const p=statement.payload;finance.metrics.push(metric('Estado financiero al '+p.date,'Corte contable registrado'),metric('Efectivo y equivalentes',money(num(p.cash))),metric('Cuentas por cobrar',money(num(p.receivables))),metric('Cuentas por pagar',money(num(p.payables))),metric('Resultado contable del estado',money(num(p.income)-num(p.expenses))));}else finance.notes.push('No hay estado financiero registrado con fecha hasta el corte, o la fuente no está disponible.');
 const payments=paymentRecords,awaiting=pick(payments,r=>byCut(field(r,'date'))&&['Pendiente de aprobación','Devuelto para revisión'].includes(field(r,'state'))),approved=pick(payments,r=>byCut(field(r,'date'))&&field(r,'state')==='Aprobado');
 finance.metrics.push(metric('Gestiones de cobro del período',n(pick(arrears,r=>r.kind==='collection'&&inPeriod(field(r,'date'))))),metric('Expedientes de morosidad abiertos al corte (estado actual)',n(pick(arrears,r=>r.kind==='subscriber'&&byCut(field(r,'date'))&&!closed(field(r,'state'))))));
 if(hasCash){const groups=new Map();for(const r of [...periodMov,...periodPetty]){const p=r.payload,k=(r.kind==='petty'||p.type==='out'?'Salidas':'Entradas')+' · '+(p.part||'Sin clasificar');groups.set(k,(groups.get(k)||0)+num(p.amount));}const rows=[...groups].sort((a,b)=>b[1]-a[1]);finance.groups.push({title:'Movimientos por partida',headers:['Concepto / partida','Importe registrado'],rows:rows.slice(0,40).map(([k,v])=>[k,money(v)]),count:rows.length});}
 finance.notes.push('El flujo de efectivo incluye caja chica como en el panel financiero; los acuerdos de pago, estados contables y movimientos de proyectos no se suman nuevamente. La relación presupuestaria es orientativa, no una liquidación contable.');
 const oper=section('Gestión operativa','Servicio, bitácoras, control de calidad y mediciones registradas.');
 const orders=items(tracking,'service_order'),outages=items(tracking,'service_outage'),newOrders=pick(orders,r=>inPeriod(field(r,'date'))),pendingOrders=activeAt(orders),newOutages=pick(outages,r=>inPeriod(field(r,'date'))),restored=pick(outages,r=>inPeriod(field(r,'endDate'))),logs=items(operation,'log'),chlorine=items(operation,'chlorine');
 oper.metrics=[metric('Órdenes iniciadas',n(newOrders)),metric('Órdenes abiertas hasta el corte (estado actual)',n(pendingOrders)),metric('Interrupciones iniciadas',n(newOutages)),metric('Restablecimientos registrados en el período',n(restored)),metric('Abonados afectados (suma, no únicos)',newOutages===null?'No disponible':String(total(newOutages,'affected'))),metric('Registros de bitácora',n(logs)),metric('Mediciones de cloro en bitácora',n(chlorine)),metric('Controles de campo',n(items(fieldQuality,'field'))),metric('Registros de laboratorio N1',n(items(fieldQuality,'lab'))),metric('Análisis de calidad adjuntos con fecha de muestra en el período',n(pick(items(panel,'quality_analysis'),r=>inPeriod(r.payload?.context?.date)))),metric('Aforos registrados',n(flows)),metric('Movimientos de bodega',n(warehouse)),metric('Balances ANC del mes de referencia',n(anc))];
 group(oper,'Órdenes nuevas o todavía abiertas',pick(orders,r=>inPeriod(field(r,'date'))||byCut(field(r,'date'))&&!closed(field(r,'state'))),['Trabajo','Sector','Estado / plazo','Resultado'],r=>[field(r,'title'),field(r,'sector'),field(r,'state')+' · '+field(r,'due'),field(r,'resolution')||field(r,'description')]);
 group(oper,'Interrupciones y restablecimientos del período',pick(outages,r=>inPeriod(field(r,'date'))||inPeriod(field(r,'endDate'))),['Fecha / sector','Causa','Afectados','Estado actual / restablecimiento'],r=>[field(r,'date')+' · '+field(r,'sector'),field(r,'cause'),field(r,'affected'),field(r,'state')+' · '+(field(r,'endDate')||'Sin fecha')]);
 group(oper,'Aforos del período',flows,['Fecha','Fuente registrada','Caudal (L/s)','Método'],r=>[r.date||field(r,'date'),field(r,'sourceName')||'Fuente vinculada',field(r,'flow'),field(r,'method')]);
 group(oper,'Controles de campo registrados',items(fieldQuality,'field'),['Fecha','Punto','Cloro residual libre / turbiedad','Observaciones'],r=>[r.date,field(r,'location'),[r.payload?.values?.chlorine&&'Cloro: '+r.payload.values.chlorine,r.payload?.values?.turbidity&&'Turbiedad: '+r.payload.values.turbidity].filter(Boolean).join(' · '),field(r,'note')]);
 group(oper,'Análisis de laboratorio N1',items(fieldQuality,'lab'),['Fecha de muestra','Punto','Laboratorio / informe','Revisión registrada'],r=>[r.date,field(r,'location'),[field(r,'lab'),field(r,'report')].filter(Boolean).join(' · '),field(r,'verified')?'Revisado':'Por revisar']);
 group(oper,'Balances ANC de meses de referencia',anc,['Mes','Fuente de micromedición','Responsable','Nota'],r=>[r.period,field(r,'sourceLabel'),field(r,'responsible'),field(r,'note')]);
 group(oper,'Labores de bitácora',logs,['Fecha','Actividad','Ubicación','Estado actual'],r=>[r.date,field(r,'activity'),field(r,'location'),field(r,'state')]);
 oper.notes.push('Los registros de campo, bitácora y laboratorio se muestran por fuente y pueden corresponder a una misma visita. No se suman como mediciones únicas ni acreditan potabilidad. ANC corresponde al mes completo, no a una fracción quincenal.');
 const follow=section('Seguimiento de temas y proyectos','Pendientes, portafolio institucional y ejecución registrada durante el intervalo.');
 follow.metrics=[metric('Acuerdos con plazo vencido al corte (estado actual)',n(late(pendingAg))),metric('Actividades con plazo vencido al corte (estado actual)',n(late(pendingWork))),metric('Obligaciones abiertas hasta el corte',n(pendingDates)),metric('Órdenes con plazo vencido al corte (estado actual)',n(late(pendingOrders))),metric('Proyectos registrados en años hasta el corte',tracking===null?'No disponible':String(projects.length)),metric('Registros de ejecución del período',execOK?String(execution.length):'Consulta incompleta'),metric('Planes institucionales registrados (estado actual)',n(plans))];
 group(follow,'Compromisos y fechas pendientes',pendingDates,['Tema','Fecha','Responsable','Estado actual'],r=>[field(r,'title'),field(r,'date'),field(r,'responsible'),field(r,'state')]);
 group(follow,'Portafolio de proyectos (estado actual)',tracking===null?null:projects,['Proyecto','Estado / avance','Presupuesto estimado','Por financiar'],r=>[field(r,'title'),field(r,'state')+' · '+num(field(r,'progress'))+' %',money(num(field(r,'budget'))),money(Math.max(0,num(field(r,'budget'))-num(field(r,'secured'))))]);
 const names=new Map(projects.map(r=>[r.id,field(r,'title')]));
 group(follow,'Ejecución de proyectos durante el período',execOK?execution:null,['Proyecto / fecha','Tipo de registro','Detalle','Importe / avance'],r=>[names.get(r.project_id)+' · '+r.date,({commitment:'Compromiso',payment:'Pago',adjustment:'Ajuste',funding:'Financiamiento recibido',pledge:'Compromiso de financiamiento',milestone:'Hito',progress:'Avance',vendor:'Proveedor',baseline:'Corte inicial'})[r.kind]||r.kind,field(r,'concept')||field(r,'source')||field(r,'reference')||field(r,'status'),typeof field(r,'amount')==='number'?money(field(r,'amount')):typeof field(r,'progress')==='number'?field(r,'progress')+' %':'—']);
 group(follow,'Planes institucionales (estado actual)',plans,['Plan','Período','Estado documental','Próxima revisión'],r=>[titleByPlan[r.type]||r.type,r.payload?.meta?.period,r.payload?.meta?.approval,r.payload?.meta?.reviewDate]);
 const agendaPay=section('Pagos para aprobación de la Junta Directiva','Solicitudes de pago pendientes y devueltas para revisión, de cualquier año, hasta el corte seleccionado.');
 const toApprove=pick(payments,r=>byCut(field(r,'date'))&&field(r,'state')==='Pendiente de aprobación');
 const returned=pick(payments,r=>byCut(field(r,'date'))&&field(r,'state')==='Devuelto para revisión');
 agendaPay.metrics=[metric('Pagos pendientes de aprobación',n(toApprove)),metric('Monto por aprobar',toApprove===null?'No disponible':money(total(toApprove))),metric('Devueltos para revisión',n(returned)),metric('Monto en revisión',returned===null?'No disponible':money(total(returned))),metric('Aprobados pendientes de pago',approved===null?'No disponible':approved.length+' · '+money(total(approved)))];
 const paymentRow=r=>[[field(r,'date'),field(r,'invoice')].filter(Boolean).join(' · '),field(r,'supplier'),field(r,'concept'),typeof field(r,'amount')==='number'?money(field(r,'amount')):'Sin monto',field(r,'state')];
 group(agendaPay,'Pagos pendientes de aprobación',toApprove,['Fecha / factura','Proveedor','Concepto','Monto','Estado'],paymentRow,200);
 group(agendaPay,'Pagos devueltos para revisión',returned,['Fecha / factura','Proveedor','Concepto','Monto','Estado'],paymentRow,200);
 agendaPay.notes.push('Los pagos ya aprobados o pagados no se incluyen como pendientes de aprobación. Este informe no registra el acuerdo ni ejecuta el pago; la Junta debe revisar los respaldos y formalizar su decisión en el módulo de pagos.');
 const agendaWater=section('Disponibilidades de agua para aprobación','Expedientes de disponibilidad que requieren revisión o decisión de la Junta Directiva.');
 const availAt=pick(availability,r=>!field(r,'requestDate')||byCut(field(r,'requestDate')));
 const pendingAvail=pick(availAt,r=>field(r,'state')==='Borrador'||!text(field(r,'decisionRef')));
 const prepared=pick(availAt,r=>field(r,'state')==='Preparado para firma'&&text(field(r,'decisionRef'))&&(inPeriod(field(r,'requestDate'))||inPeriod(field(r,'issueDate'))));
 agendaWater.metrics=[metric('Expedientes para revisar / decidir',n(pendingAvail)),metric('Sin referencia de revisión o acuerdo',n(pick(pendingAvail,r=>!text(field(r,'decisionRef'))))),metric('Preparados para firma del período (con referencia)',n(prepared))];
 const availabilityRow=r=>[[field(r,'office')||'Sin oficio',field(r,'requestDate')||'Sin fecha'].join(' · '),field(r,'applicant'),[field(r,'use'),field(r,'services')==null?'Cantidad por definir':field(r,'services')+' servicio(s)'].filter(Boolean).join(' · '),'Hídrica: '+(field(r,'hydric')||'Por determinar')+' / hidráulica: '+(field(r,'hydraulic')||'Por determinar'),(field(r,'state')||'Sin estado')+' · '+(field(r,'decisionRef')||'Sin referencia de revisión o acuerdo')];
 group(agendaWater,'Borradores o solicitudes sin referencia de revisión/acuerdo',pendingAvail,['Oficio / fecha','Solicitante','Uso / servicios','Capacidades registradas','Estado / referencia'],availabilityRow,200);
 group(agendaWater,'Preparados para firma con referencia del período',prepared,['Oficio / fecha','Solicitante','Uso / servicios','Capacidades registradas','Estado / referencia'],availabilityRow,200);
 agendaWater.notes.push('El módulo distingue borrador y preparado para firma; no registra un estado independiente de aprobación formal. Por ello los borradores y expedientes sin referencia se presentan para revisión, y los preparados con referencia por separado. Revise el acuerdo y respaldo antes de decidir; una referencia o un documento preparado no acredita aprobación. Los expedientes sin fecha se incluyen para revisión.');
 if(session==='second')follow.metrics=follow.metrics.filter(m=>!m.label.startsWith('Órdenes'));
 const administrativeFollow=section('Seguimiento administrativo y compromisos','Seguimiento de acuerdos, actividades, fechas y obligaciones pendientes.');
 administrativeFollow.metrics=follow.metrics.slice(0,3);
 administrativeFollow.groups=follow.groups.filter(g=>g.title==='Compromisos y fechas pendientes');
 administrativeFollow.notes=follow.notes.filter(n=>n.startsWith('Compromisos'));
 const rec=section('Recomendaciones y decisiones de Junta Directiva','Sugerencias derivadas de los datos disponibles; deben ser revisadas por la Administración.');
 const recommendations=[];
 if(late(pendingAg)?.length||late(pendingWork)?.length||operational&&late(pendingOrders)?.length)recommendations.push('Revisar los compromisos vencidos, confirmar sus responsables y aprobar nuevas fechas cuando proceda.');
 if(awaiting?.length||approved?.length)recommendations.push('Dar seguimiento a las solicitudes de aprobación y a los pagos aprobados que siguen pendientes; verificar el respaldo antes de ordenar pagos.');
 if(financial&&!statement)recommendations.push('Incorporar o verificar el último estado financiero disponible para separar el resultado contable de los movimientos de efectivo.');
 if(financial&&!hasCash)recommendations.push('Verificar que los movimientos de efectivo del período se hayan registrado antes de interpretar el resultado.');
 if(operational&&(newOutages?.length||pendingOrders?.length))recommendations.push('Revisar las interrupciones y órdenes abiertas; acordar prioridades operativas y evidencias de cierre.');
 if(operational&&items(fieldQuality,'field')?.length===0&&chlorine?.length===0)recommendations.push('Verificar si existen controles de campo pendientes de registrar; la ausencia de registros no confirma ausencia de controles.');
 if(financial&&projects.length)recommendations.push('Revisar el avance y financiamiento de los proyectos, contrastar cifras contra los respaldos y acordar próximos hitos.');
 if(pendingAvail?.length)recommendations.push('Revisar los expedientes de disponibilidad, sus condiciones técnicas y la referencia del acuerdo correspondiente antes de emitir el oficio.');
 if(sources.some(s=>s.status.startsWith('no disponible')||s.status.startsWith('incompleto')))recommendations.push('Completar o verificar las fuentes no disponibles antes de presentar el informe definitivo.');
 if(!recommendations.length)recommendations.push('Revisar la integridad de los registros y acordar prioridades para el siguiente período.');
 rec.notes=recommendations;
 const summaryParts=[];
 if(operational)summaryParts.push(`Gestión administrativa: acuerdos registrados durante el intervalo: ${n(currentAg)}; solicitudes recibidas: ${n(pick(cases,r=>inPeriod(r.received_date)))}.`,`Gestión operativa: órdenes iniciadas: ${n(newOrders)}; interrupciones iniciadas: ${n(newOutages)}; labores registradas en bitácora: ${n(logs)}. Aforos: ${n(flows)}; controles de campo: ${n(items(fieldQuality,'field'))}.`,`Seguimiento administrativo: acuerdos con plazo vencido (estado actual): ${n(late(pendingAg))}; actividades con plazo vencido: ${n(late(pendingWork))}.`);
 if(financial)summaryParts.push(hasCash?`Gestión financiera: entradas registradas por ${money(ins)} y salidas por ${money(outs)}, con una diferencia de movimientos de ${money(ins-outs)}. Estas cifras no corresponden al resultado contable.`:'Gestión financiera: no se dispone de movimientos suficientes para describir el resultado de efectivo del período.',`Seguimiento de proyectos: registros de ejecución del período: ${execOK?execution.length:'consulta incompleta'}. Planes institucionales registrados: ${n(plans)}.`);
 summaryParts.push(`Asuntos para decisión: pagos pendientes de aprobación: ${n(toApprove)}${toApprove===null?'':', por '+money(total(toApprove))}; expedientes de disponibilidad para revisión: ${n(pendingAvail)}.`);
 const summary=summaryParts.join('\n\n');
 const sections=session==='first'?[admin,oper,administrativeFollow,agendaPay,agendaWater,rec]:session==='second'?[finance,follow,agendaPay,agendaWater,rec]:[admin,finance,oper,follow,agendaPay,agendaWater,rec];
 return {asada:{id:asada.id,name:asada.name},session,start,end,generated,cut,summary,sections,sources,disclaimer:'Informe elaborado a partir de registros vigentes consultados en la fecha de generación. Las fechas delimitan los eventos, pero los estados, avances y saldos por expediente son los actualmente registrados; no reconstruyen un cierre histórico. Un conteo cero indica que la consulta no encontró registros, no que la actividad no haya ocurrido.'};
}
