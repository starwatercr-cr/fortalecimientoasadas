export const VAT_RATE=13;
export const templates=[
 ['Detección de fugas de agua','Servicio','servicio'],
 ['Dosificador de cloro','Producto','unidad'],
 ['Tubería de polietileno (PEAD)','Producto','metro'],
 ['Equipo de filtración y purificación','Producto','unidad'],
 ['Instalación o mantenimiento','Servicio','servicio'],
 ['Otro producto o servicio','Producto','unidad']
];
export const units=['unidad','metro','servicio','jornada','kit','lote','hora','otro'];
const clean=(v,max,label,required=false)=>{if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)||required&&!v.trim())throw Error('Revise '+label+'.');return v.trim();};
const num=(v,min,max,precision,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||Math.abs(v*precision-Math.round(v*precision))>1e-5)throw Error('Revise '+label+'.');return Math.round(v*precision)/precision;};
export function productCode(value){
 const code=clean(value,40,'el código',true).toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9._/-]{0,39}$/.test(code))throw Error('Use letras sin tildes, números, puntos, guiones o barras en el código.');
 return code;
}
function normalizeItem(item,label){
 if(!item||!['Producto','Servicio'].includes(item.type)||!units.includes(item.unit)||![0,13].includes(item.tax))throw Error('Revise '+label+'.');
 return {
  type:item.type,name:clean(item.name,130,'el nombre de '+label,true),
  description:clean(item.description??'',250,'el detalle de '+label),unit:item.unit,
  price:num(item.price,0.01,1000000000,100,'el precio de '+label),tax:item.tax,
 };
}
export function normalizeCatalogItem(item){
 return {...normalizeItem(item,'la ficha del catálogo'),code:productCode(item.code)};
}
export const dateValid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
export const validReference=v=>typeof v==='string'&&/^SW-[0-9]{4,5}$/.test(v);
export const money=n=>'₡'+n.toLocaleString('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
export const quantity=n=>n.toLocaleString('es-CR',{maximumFractionDigits:3});
export function lineAmounts(r){const subtotal=(BigInt(Math.round(r.price*100))*BigInt(Math.round(r.quantity*1000))+500n)/1000n,tax=(subtotal*BigInt(r.tax)+50n)/100n;return{subtotal:Number(subtotal)/100,tax:Number(tax)/100,total:Number(subtotal+tax)/100};}
export function totals(items){const c=items.reduce((a,r)=>{const v=lineAmounts(r);return [a[0]+Math.round(v.subtotal*100),a[1]+Math.round(v.tax*100)];},[0,0]);return {subtotal:c[0]/100,tax:c[1]/100,total:(c[0]+c[1])/100};}
export function normalizeCommercial(v,reference=''){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Revise la cotización.');
 if(!dateValid(v.date))throw Error('Revise la fecha de emisión.');
 if(!Number.isInteger(v.validity)||v.validity<1||v.validity>365)throw Error('Indique la vigencia entre 1 y 365 días.');
 const name=clean(v.name,160,'el nombre del cliente',true),taxId=clean(v.taxId??'',40,'la identificación'),contact=clean(v.contact??'',120,'el contacto'),location=clean(v.location??'',180,'la ubicación'),email=clean(v.email??'',150,'el correo'),phone=clean(v.phone??'',40,'el teléfono');
 if(email&&!/^\S+@\S+\.\S+$/.test(email))throw Error('Revise el correo.');
 if(!Array.isArray(v.items)||v.items.length<1||v.items.length>25)throw Error('Incluya entre 1 y 25 productos o servicios.');
 const items=v.items.map((r,i)=>{
  const label='la línea '+(i+1),item=normalizeItem(r,label);
  const code=r.code==null||r.code===''?'':productCode(r.code);
  return {...item,quantity:num(r.quantity,0.001,100000,1000,'la cantidad de '+label),...(code?{code}:{})};
 });
 const terms=clean(v.terms??'',800,'las condiciones'),delivery=clean(v.delivery??'',180,'la entrega'),payment=clean(v.payment??'',180,'la forma de pago');
 const result={kind:'commercial',reference:validReference(reference)?reference:'',name,taxId,contact,location,email,phone,date:v.date,validity:v.validity,items,terms,delivery,payment};
 if(new TextEncoder().encode(JSON.stringify(result)).length>8800)throw Error('La cotización contiene demasiados caracteres; reduzca los detalles.');
 if(totals(items).total>1e12)throw Error('Revise el total cotizado.');
 return result;
}
export const commercialFilename=p=>'Cotizacion_'+p.reference+'_'+p.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'_').slice(0,70)+'.pdf';
