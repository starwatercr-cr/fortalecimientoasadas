export const TEMPLATE_VERSION=2;
export const SIGNER="MBA. Starlen Hidalgo Castro";
export const SIGNER_ROLE="Representante legal · STAR WATER Ingeniería S.A.";
export const STAGES=[
 {id:'initial',label:'Pago inicial',description:'Dentro de los cinco días hábiles posteriores a la firma del contrato y antes de iniciar el trabajo.'},
 {id:'first',label:'Contra primer entregable',description:'Al entregar el diagnóstico preliminar y el levantamiento de información disponible.'},
 {id:'board',label:'Contra entrega a Junta Directiva',description:'Al presentar el estudio técnico final a la Junta Directiva de la ASADA.'},
 {id:'aya',label:'Contra aprobación del AyA',description:'Una vez obtenida la aprobación del estudio por parte del AyA.'}
];
const defaults=[3000,3000,3000,1000];
export const defaultProposal=(date)=>({
 templateVersion:TEMPLATE_VERSION,asadaName:'',taxId:'',contact:'',location:'',purpose:'Evaluar el sistema de abastecimiento y definir prioridades de inversión para mejorar la continuidad y sostenibilidad del servicio.',users:'',conductionKm:'',distributionKm:'',tanks:'',sources:'',date,validDays:30,deliveryMonths:6,priceCents:0,taxMode:'excluded',taxRateBps:0,payments:STAGES.map((s,i)=>({stage:s.id,percentBps:defaults[i]})),scopeNotes:'',bankDetails:'',signer:SIGNER,signerRole:SIGNER_ROLE
});
export const proposalReference=(id,date,sourceInvitationId=null)=>sourceInvitationId?String(sourceInvitationId).slice(0,8).toUpperCase():'ET-'+date.slice(0,4)+'-'+String(id).replace(/-/g,'').slice(0,12).toUpperCase();
const roundBps=(c,b)=>Number((BigInt(c)*BigInt(b)+5000n)/10000n);
export function proposalTotals(p){
 const base=p.priceCents,tax=p.taxMode==='added'?roundBps(base,p.taxRateBps):0,total=base+tax;
 let used=0;const payments=p.payments.map((x,i)=>{const cents=i===p.payments.length-1?total-used:roundBps(total,x.percentBps);used+=cents;return {...x,cents};});
 return {base,tax,total,payments};
}
export function normalizeProposal(input,fail=m=>{throw Error(m);}){
 if(!input||typeof input!=='object'||input.templateVersion!==TEMPLATE_VERSION)fail('Actualice el cotizador y revise los datos.');
 const labels={asadaName:'el nombre de la ASADA',taxId:'la cédula jurídica',contact:'el contacto',location:'la ubicación',purpose:'el propósito',date:'la fecha',validDays:'la vigencia de la oferta',deliveryMonths:'el plazo de entrega',priceCents:'el precio base',taxRateBps:'la tasa de IVA',scopeNotes:'las condiciones particulares',bankDetails:'los datos bancarios',signer:'el nombre de quien firma',signerRole:'el cargo'};
 const text=(k,max,required=false)=>{const v=input[k];if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail('Complete o revise '+(labels[k]||k)+'.');return v.trim();};
 const int=(k,min,max)=>{const v=input[k];if(!Number.isSafeInteger(v)||v<min||v>max)fail('Revise '+(labels[k]||k)+'.');return v;};
 const date=text('date',10,true),dt=new Date(date+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(dt.getTime())||dt.toISOString().slice(0,10)!==date)fail('Seleccione una fecha válida.');
 const d={templateVersion:TEMPLATE_VERSION,asadaName:text('asadaName',160,true),taxId:text('taxId',40),contact:text('contact',160),location:text('location',250),purpose:text('purpose',1000,true),date,validDays:int('validDays',1,365),deliveryMonths:int('deliveryMonths',1,36),priceCents:int('priceCents',1,100000000000),taxMode:input.taxMode,taxRateBps:int('taxRateBps',0,10000),scopeNotes:text('scopeNotes',1800),bankDetails:text('bankDetails',500),signer:SIGNER,signerRole:SIGNER_ROLE};
 if(!['excluded','added'].includes(d.taxMode))fail('Indique el tratamiento del IVA.');
 if(d.taxMode==='excluded')d.taxRateBps=0;
 for(const k of ['users','conductionKm','distributionKm','tanks','sources'])d[k]=text(k,40);
 const a=input.payments;if(!Array.isArray(a)||a.length<1||a.length>4)fail('Seleccione entre uno y cuatro pagos.');
 const seen=new Set();d.payments=a.map(x=>{if(!x||!STAGES.some(s=>s.id===x.stage)||seen.has(x.stage)||!Number.isInteger(x.percentBps)||x.percentBps<=0||x.percentBps>10000)fail('Revise los porcentajes y etapas de pago.');seen.add(x.stage);return {stage:x.stage,percentBps:x.percentBps};}).sort((a,b)=>STAGES.findIndex(x=>x.id===a.stage)-STAGES.findIndex(x=>x.id===b.stage));
 if(d.payments.reduce((n,x)=>n+x.percentBps,0)!==10000)fail('Los porcentajes de pago deben sumar exactamente 100 %.');if(proposalTotals(d).payments.some(x=>x.cents<=0))fail('Cada pago debe tener un importe positivo.');
 return d;
}
export const money=c=>'₡'+(c/100).toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
export const percent=b=>(b/100).toLocaleString('es-CR',{maximumFractionDigits:2})+' %';
export const displayDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s.split('-').reverse().join('/'):s;
