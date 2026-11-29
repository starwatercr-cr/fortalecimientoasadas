export function computeWater(d){
 const valid=n=>Number.isFinite(n)&&n>=0;
 const supply=d.flows.length&&d.flows.every(valid)?d.flows.reduce((a,b)=>a+b,0)*86.4*d.days:null;
 const occupancy=valid(d.occupancy)&&d.occupancy>0?d.occupancy:null;
 const population=valid(d.connections)&&d.connections>0&&occupancy!==null?d.connections*occupancy:null;
 const projectedConnections=valid(d.connections)&&d.connections>0&&valid(d.added)?d.connections+d.added:null;
 const projectedPopulation=projectedConnections!==null&&occupancy!==null?projectedConnections*occupancy:null;
 const average=d.demandBasis==='population'?(occupancy!==null&&valid(d.perCapita)&&d.perCapita>0?occupancy*d.perCapita*30/1000:null):d.average;
 const demand=valid(d.connections)&&d.connections>0&&valid(average)&&average>0&&valid(d.loss)&&d.loss<=95?d.connections*average*d.days/30/(1-d.loss/100):null;
 const climate=valid(d.climate)&&d.climate<=10?d.climate:0;
 const scenarioSupply=supply===null?null:supply*(1-d.reduction/100)*(1-climate/100);
 const scenarioLoss=Math.max(0,d.loss-d.improvement);
 const scenarioDemand=demand===null||projectedConnections===null?null:projectedConnections*average*d.days/30/(1-scenarioLoss/100);
 const difference=valid(d.input)&&valid(d.recorded)?d.input-d.recorded:null;
 const margin=supply===null||demand===null?null:supply-demand,scenarioMargin=scenarioSupply===null||scenarioDemand===null?null:scenarioSupply-scenarioDemand;
 const days=valid(d.days)&&d.days>0?d.days:null;
 const daily=demand!==null&&days?demand/days:null,projectedDaily=scenarioDemand!==null&&days?scenarioDemand/days:null;
 const hours=valid(d.reserveHours)&&d.reserveHours>0?d.reserveHours:null,peak=d.peakFactor===undefined?1:valid(d.peakFactor)&&d.peakFactor>=1?d.peakFactor:null;
 const capacity=valid(d.tankCapacity)?d.tankCapacity:null,stored=capacity!==null&&valid(d.tankStored)&&d.tankStored<=capacity?d.tankStored:null;
 const reserve=daily!==null&&hours!==null&&peak!==null?daily*peak*hours/24:null,projectedReserve=projectedDaily!==null&&hours!==null&&peak!==null?projectedDaily*peak*hours/24:null;
 const tankGap=projectedReserve!==null&&capacity!==null?Math.max(0,projectedReserve-capacity):null;
 const coverage=capacity!==null&&projectedDaily>0&&peak!==null?capacity/(projectedDaily*peak)*24:null;
 const actualCoverage=stored!==null&&projectedDaily>0&&peak!==null?stored/(projectedDaily*peak)*24:null;
 const tankPercent=stored!==null&&capacity>0?stored/capacity*100:null;
 const requiredFlow=projectedDaily===null?null:projectedDaily/86.4;
 const measuredFlow=supply===null||!days?null:supply/(86.4*days),projectedFlow=scenarioSupply===null||!days?null:scenarioSupply/(86.4*days);
 const perConnection=valid(average)&&average>0&&days&&valid(d.loss)&&d.loss<=95?average*days/30/(1-scenarioLoss/100):null;
 const theoreticalAdditional=scenarioMargin!==null&&perConnection>0?Math.max(0,Math.floor((scenarioMargin+1e-8)/perConnection)):null;
 return {supply,demand,scenarioSupply,scenarioDemand,margin,scenarioMargin,difference,percent:difference===null||d.input===0?null:difference/d.input*100,
  population,projectedPopulation,projectedConnections,average:valid(average)?average:null,perCapita:occupancy&&valid(average)?average*1000/30/occupancy:null,daily,projectedDaily,reserve,projectedReserve,tankGap,coverage,actualCoverage,tankPercent,requiredFlow,measuredFlow,projectedFlow,theoreticalAdditional};
}
// Interpret calculations without granting service or treating a simulated value as an observation.
export function waterAnalysisComments(d,r){
 const f=n=>Number(n).toLocaleString('es-CR',{maximumFractionDigits:2});
 const notes=[];
 if(r.measuredFlow===null)notes.push('Faltan aforos de una o más fuentes para estimar la oferta de la época seleccionada; no se puede concluir si el agua alcanza.');
 else{
  notes.push('Los aforos suman '+f(r.measuredFlow)+' L/s. Con los ajustes indicados, la oferta teórica queda en '+f(r.projectedFlow)+' L/s; confirme que esos caudales son utilizables y sostenibles en la época crítica.');
  if(r.requiredFlow!==null){const delta=r.projectedFlow-r.requiredFlow;if(delta<-.000001)notes.push('La demanda proyectada requiere '+f(r.requiredFlow)+' L/s y supera la oferta ajustada en '+f(-delta)+' L/s. Priorice revisar pérdidas, demanda y nuevas alternativas de abastecimiento. Un tanque adicional no genera caudal ni resuelve un déficit permanente.');
   else if(delta<=.000001)notes.push('La oferta ajustada apenas cubre la demanda media proyectada. No queda margen volumétrico para crecimiento adicional bajo estos supuestos.');
   else notes.push('Existe un margen medio teórico de '+f(delta)+' L/s, equivalente a '+f(r.theoreticalAdditional)+' conexiones adicionales del mismo consumo, después de las ya proyectadas. Antes de recomendar nuevas previstas o desarrollos, verifique balance en verano, capacidad de conducción y distribución, presiones, continuidad, almacenamiento, calidad y autorizaciones aplicables.');}
 }
 if(r.projectedReserve===null)notes.push('Complete la demanda, la meta de autonomía y el factor de demanda alta para estimar el almacenamiento.');
 else if(r.tankGap===null)notes.push('La reserva orientativa proyectada es de '+f(r.projectedReserve)+' m³. Ingrese el volumen útil instalado para determinar la brecha.');
 else if(r.tankGap>0.00001)notes.push('La capacidad útil instalada es '+f(d.tankCapacity)+' m³. Para la autonomía seleccionada se estima una brecha de '+f(r.tankGap)+' m³. Valore ampliar almacenamiento o revisar la estrategia de operación con un profesional.');
 else notes.push('El volumen útil declarado alcanza la meta de reserva seleccionada en este escenario. Esto no demuestra que el tanque esté lleno ni que cumpla el diseño integral del acueducto.');
 return notes;
}

// Decision support based solely on the entered scenario; never a service authorization.
export function buildWaterDecision(d,r,{sources=[],season='summer',days=d.days}={}){
 const f=n=>n.toLocaleString('es-CR',{maximumFractionDigits:2}),finite=Number.isFinite,actions=[];
 const add=(rank,title,evidence,decision,owner,deliverable)=>actions.push({rank,title,evidence,decision,owner,deliverable});
 const margin=finite(r.scenarioMargin)&&finite(r.projectedFlow)&&finite(r.requiredFlow)&&days>0?r.projectedFlow-r.requiredFlow:null;
 const initial=finite(r.margin)&&days>0?r.margin/days:null;
 const deficit=margin!==null&&margin<-.000001,zero=margin!==null&&Math.abs(margin)<=.000001,storageGap=finite(r.tankGap)&&r.tankGap>.00001;
 const incompleteDates=!sources.length||sources.some(s=>!s[season+'Date']);
 const incompleteSummer=season!=='summer'&&(!sources.length||sources.some(s=>!finite(s.summer)||!s.summerDate));
 const missing=margin===null||incompleteDates||incompleteSummer;
 let title,summary,tone;
 if(deficit){tone='critical';title=initial!==null&&initial<0?'Déficit hídrico en la situación actual y proyectada':'Déficit hídrico en el escenario proyectado';summary='La oferta ajustada no cubre la demanda media prevista. Brecha de '+f(-margin)+' L/s ('+f(-r.scenarioMargin/days)+' m³/día). No se recomienda respaldar nuevas conexiones con este resultado; primero debe demostrarse una capacidad suficiente mediante evaluación técnica.';}
 else if(zero){tone='critical';title='Sin margen medio para crecimiento adicional';summary='La oferta ajustada apenas cubre la demanda proyectada. No existe holgura volumétrica demostrada para adicionales bajo estos supuestos. Verifique capacidad y contingencias.';}
 else if(missing){tone='pending';title='Información insuficiente para sustentar una decisión de expansión';summary=margin===null?'Faltan datos necesarios para estimar la oferta o demanda proyectada.':'Existe margen medio calculado, pero la representatividad de los aforos o la época crítica aún debe verificarse.';}
 else if(storageGap){tone='warning';title='Margen de caudal con brecha de almacenamiento';summary='La oferta ajustada supera la demanda media en '+f(margin)+' L/s, pero el volumen útil instalado no alcanza la autonomía proyectada. Priorice la evaluación del almacenamiento y la capacidad hidráulica antes de respaldar nuevas previstas.';}
 else if(r.tankGap===null){tone='pending';title='Margen medio preliminar; capacidad de reserva por determinar';summary='Existe margen volumétrico medio, pero faltan datos de almacenamiento o demanda de diseño para evaluar la reserva.';}
 else{tone='conditional';title='Margen medio favorable bajo los supuestos ingresados';summary='Existe un excedente teórico de '+f(margin)+' L/s y el volumen útil declarado alcanza la meta orientativa de autonomía. Procede valorar la factibilidad hidráulica y operativa; el resultado no constituye una autorización de disponibilidad.';}
 if(deficit||zero)add(1,'Determinar alternativas para cerrar la brecha de abastecimiento',deficit?'Oferta ajustada: '+f(r.projectedFlow)+' L/s · Demanda requerida: '+f(r.requiredFlow)+' L/s · Déficit: '+f(-margin)+' L/s.':'Sin excedente medio luego de incorporar las conexiones proyectadas.','Solicitar evaluación técnica de la demanda, pérdidas, fuentes disponibles y alternativas. No utilizar el almacenamiento como sustituto de caudal permanente.','Administración y profesional técnico','Balance validado en época crítica y plan de alternativas, costos y plazos.');
 if(missing)add(1,'Validar los datos de oferta y demanda',margin===null?'No se dispone de un balance medio completo.':incompleteDates?'Uno o más aforos de la época seleccionada no tienen fecha.':'Falta verificar la información de verano.','Completar las mediciones y confirmar que correspondan a la época crítica; contrastar consumos, conexiones y supuestos utilizados.','Operación y administración','Campaña de aforos y demanda documentada, con fecha y fuente de información.');
 if(storageGap)add(deficit?2:1,'Evaluar ampliación u optimización de almacenamiento','Reserva proyectada: '+f(r.projectedReserve)+' m³ · Capacidad útil instalada: '+f(d.tankCapacity)+' m³ · Brecha: '+f(r.tankGap)+' m³.','Solicitar revisión del volumen útil, autonomía, regulación horaria y reservas de diseño. Comparar opciones de inversión y operación; la brecha calculada no es el tamaño final de un tanque.','Administración y profesional técnico','Alternativas de almacenamiento con estimación de costos, alcance y justificación.');
 else if(r.tankGap===null)add(2,'Cuantificar la reserva disponible','No se ha determinado la brecha de almacenamiento con los datos ingresados.','Completar capacidad útil, demanda, meta de autonomía y factor de demanda alta. Verificar el volumen realmente utilizable.','Operación y administración','Inventario actualizado de tanques y cálculo de autonomía.');
 else add(3,'Verificar autonomía y funcionamiento de los tanques','La capacidad útil alcanza la meta de '+f(d.reserveHours)+' horas bajo el supuesto de demanda seleccionado.','Confirmar niveles, operación y reservas de diseño con el equipo técnico antes de considerar suficiente la infraestructura.','Operación','Registro de niveles y revisión de la capacidad útil.');
 if(finite(r.difference)&&r.difference!==0)add(2,'Conciliar volúmenes ingresados y registrados','Diferencia medida: '+f(r.difference)+' m³'+(finite(r.percent)?' ('+f(r.percent)+' % del ingreso)':'')+' en el período.','Verificar alcance y fechas de medición, variación de almacenamiento, usos autorizados y calidad de lecturas. Si se confirma una diferencia no explicada, preparar diagnóstico de pérdidas.','Operación y administración','Conciliación documentada y plan de medición o reducción de pérdidas.');
 else if(r.difference===null)add(2,'Medir y conciliar los volúmenes','Falta el ingreso medido o el consumo registrado del mismo período.','Establecer registros comparables de macromedición y consumo para sustituir supuestos con observaciones.','Operación','Balance medido del mismo período.');
 if(r.tankPercent===null)add(2,'Registrar el nivel real de almacenamiento','No hay una medición válida del nivel de los tanques.','Registrar volumen almacenado y fecha de medición para estimar la autonomía real, sin inferir el nivel a partir del excedente del balance.','Operación','Registro de volumen y autonomía observada.');
 add(deficit||zero?2:1,'Sustentar decisiones sobre nuevas previstas y desarrollos',margin===null?'Capacidad media indeterminada.':deficit||zero?'No se demuestra margen medio adicional.':'Margen teórico: '+f(margin)+' L/s; '+f(r.theoreticalAdditional)+' conexiones equivalentes después de las proyectadas.','Solicitar evaluación de capacidad hidráulica, continuidad y calidad del servicio, restricciones de las fuentes y autorizaciones aplicables. Considerar el crecimiento por sector y no emitir una aprobación basada únicamente en este balance.','Junta Directiva con administración y profesional técnico','Criterio técnico documentado para cada decisión de disponibilidad.');
 actions.sort((a,b)=>a.rank-b.rank);
 return {tone,title,summary,actions,disclaimer:'Orden de prioridades sugerido, no plazos normativos ni certificación técnica. La Junta debe acordar responsables, fechas y presupuesto tras revisar la evidencia.'};
}
