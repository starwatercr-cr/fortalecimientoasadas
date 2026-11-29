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
