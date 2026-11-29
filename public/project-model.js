/* Shared project planning calculations. No stored ASADA data is included here. */
(()=>{
'use strict';
const categories=['Preinversión','Inversión','Operación anual'];
const criteria=[['risk','Riesgo y continuidad',35],['impact','Impacto comunitario',25],['readiness','Preparación',20],['sustainability','Sostenibilidad',20]];
const methodSections=[
 {id:'identify',title:'Identificación',hint:'Necesidad, evidencia y responsables',fields:[
  ['code','Código interno del proyecto',80,'text'],['evidence','Evidencia del problema: fuente, fecha y limitaciones',1600],['beneficiaries','Conexiones y personas beneficiarias; método de estimación',800]]},
 {id:'formulate',title:'Formulación y alternativas',hint:'Objetivos medibles, opciones y alcance',fields:[
  ['objective','Objetivo del proyecto (cambio esperado en el servicio)',1000],['indicator','Indicador de resultado',300,'text'],['baseline','Dato de partida',300,'text'],['goal','Meta medible',300,'text'],['verification','Fuente y método de verificación',700],['without','Escenario sin proyecto',900],['alternative1','Alternativa 1: efecto, costo, plazo y riesgos',1200],['alternative2','Alternativa 2: efecto, costo, plazo y riesgos',1200],['recommendation','Alternativa recomendada y justificación',1200],['exclusions','Qué queda fuera del alcance',700]]},
 {id:'prioritize',title:'Priorización y decisión de Junta',hint:'Matriz de prioridad, acuerdo y condiciones',fields:[
  ['decision','Decisión solicitada: qué se aprueba ahora y qué queda condicionado',1000],['poa','Vinculación con el plan de trabajo / POA y presupuesto',500],['reviewDate','Fecha prevista de revisión de Junta',10,'date']]},
 {id:'budget',title:'Presupuesto y financiamiento',hint:'Partidas, IVA, imprevistos y recursos',fields:[
  ['fundingTerms','Recursos solicitados, contrapartida, desembolsos y fechas de pago',1000],['operatingPlan','Cómo se financiará y atenderá la operación y mantenimiento anual',1000]]},
 {id:'prepare',title:'Preparación y permisos',hint:'Estudios, requisitos, riesgos y contratación',fields:[
  ['requirements','Control de requisitos: requisito, estado, respaldo, responsable y fecha',1600],['risks','Riesgos, medidas, responsables y fechas',1200],['procurement','Términos de referencia, comparación de ofertas y contratación',1200],['timeline','Cronograma de actividades, responsables y entregables',1200]]},
 {id:'execute',title:'Ejecución y cierre',hint:'Corte de avance, control financiero y recepción',fields:[
  ['cut','Fecha de corte de seguimiento',10,'date'],['approved','Monto autorizado (₡)',0,'money'],['committed','Monto comprometido (₡)',0,'money'],['paid','Monto pagado (₡)',0,'money'],['physicalEvidence','Avance físico: productos esperados, recibidos y evidencia',1200],['changes','Cambios de alcance, costo o plazo y decisiones necesarias',1200],['reception','Recepción, pruebas, garantías, planos, inventario y correcciones',1200],['resultReview','Entrega a operación y verificación posterior del resultado',1200],['nextAction','Próxima acción y responsable',600],['nextDate','Fecha de próxima acción',10,'date']]},
 {id:'documents',title:'Expediente documental',hint:'Estudios, presupuestos, acuerdos y respaldos',fields:[]}
];
const failDefault=m=>{throw Error(m);};
const round=(n,places=2)=>Math.round((n+Number.EPSILON)*10**places)/10**places;
const asNumber=(n,max,fail,label,min=0,places=2)=>{
 if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)fail('Revise '+label+'.');
 const v=round(n,places);if(v<min||v>max)fail('Revise '+label+'.');return v;
};
const asText=(v,max,fail,label,required=false)=>{
 if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Revise '+label+'.');return v.trim();
};
function normalizeMethod(value,fail=failDefault){
 if(value===undefined||value===null)return null;
 if(typeof value!=='object'||Array.isArray(value))fail('Revise la metodología del proyecto.');
 const out={};
 for(const section of methodSections)for(const [key,label,max,type] of section.fields){
  const raw=value[key];
  if(type==='money'){out[key]=raw===undefined||raw===null||raw===''?null:asNumber(raw,1e12,fail,label);continue;}
  const s=asText(raw??'',max,fail,label);
  if(type==='date'&&s){const d=new Date(s+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==s)fail('Revise '+label+'.');}
  out[key]=s;
 }
 const ratings=value.ratings??{};
 if(!ratings||typeof ratings!=='object'||Array.isArray(ratings))fail('Revise la matriz de priorización.');
 out.ratings=Object.fromEntries(criteria.map(([k,label])=>{const v=ratings[k]??null;if(v!==null&&(!Number.isInteger(v)||v<1||v>5))fail('Revise la calificación de '+label+'.');return [k,v];}));
 return out;
}
function score(method){
 const ratings=method?.ratings||{};
 if(criteria.some(([key])=>!Number.isInteger(ratings[key])||ratings[key]<1||ratings[key]>5))return null;
 return round(criteria.reduce((s,[key,,weight])=>s+ratings[key]/5*weight,0),1);
}
function normalizePlan(value,fail=failDefault){
 if(value===undefined||value===null)return null;
 if(typeof value!=='object'||Array.isArray(value)||!Array.isArray(value.lines)||value.lines.length>40)fail('El presupuesto admite hasta 40 partidas.');
 const estimate=asNumber(value.estimate,1e12,fail,'la estimación global'),contingency=asNumber(value.contingency,100,fail,'el porcentaje de imprevistos');
 const lines=value.lines.map((l,i)=>{
  if(!l||typeof l!=='object'||Array.isArray(l)||!categories.includes(l.category))fail('Revise la categoría de la partida '+(i+1)+'.');
  const description=asText(l.description,200,fail,'el concepto de la partida '+(i+1),true);
  const unit=asText(l.unit??'',30,fail,'la unidad');
  const qty=asNumber(l.qty,1e9,fail,'la cantidad de la partida '+(i+1),.001,3);
  const cost=asNumber(l.cost,1e12,fail,'el precio unitario de la partida '+(i+1));
  const vat=asNumber(l.vat,100,fail,'el IVA de la partida '+(i+1));
  const source=asText(l.source??'',240,fail,'la fuente del estimado');
  if(qty*cost>1e12)fail('El importe de una partida supera el límite permitido.');
  return {category:l.category,description,unit,qty,cost,vat,source};
 });
 const plan={estimate,contingency,lines};
 if(totals(plan).total>1e12||totals(plan).annual>1e12)fail('El presupuesto supera el límite permitido.');
 return plan;
}
function lineAmounts(line){
 const net=Math.round((Number(line.qty)||0)*(Number(line.cost)||0)*100);
 const tax=Math.round(net*(Number(line.vat)||0)/100);
 return {net:net/100,tax:tax/100,gross:(net+tax)/100};
}
function totals(plan,legacy=0){
 const p=plan||{estimate:legacy,contingency:0,lines:[]};
 const lines=Array.isArray(p.lines)?p.lines:[];
 const aggregate=category=>{let net=0,tax=0;for(const l of lines.filter(x=>x.category===category)){const a=lineAmounts(l);net+=Math.round(a.net*100);tax+=Math.round(a.tax*100);}return {net,tax,gross:net+tax};};
 const pre=aggregate(categories[0]),inv=aggregate(categories[1]),op=aggregate(categories[2]);
 const detailed=lines.some(l=>l.category!==categories[2]);
 const net=pre.net+inv.net,tax=pre.tax+inv.tax,gross=net+tax,reserve=detailed?Math.round(gross*(Number(p.contingency)||0)/100):0;
 return {detailed,net:net/100,tax:tax/100,gross:gross/100,pre:pre.gross/100,investment:inv.gross/100,reserve:reserve/100,total:detailed?(gross+reserve)/100:Number(p.estimate??legacy)||0,annual:op.gross/100};
}
globalThis.SWProjectModel={categories,criteria,methodSections,normalizeMethod,normalizePlan,score,lineAmounts,totals};
})();
