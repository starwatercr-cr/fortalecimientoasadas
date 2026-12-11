const root='/rest/v1/';
const allowed={kind:['venta','asesoria','estudio','plataforma','otro'],status:['cotizado','pendiente','finalizado','cancelado'],currency:['CRC','USD'],category:['venta','asesoria','estudio','plataforma','operacion','administracion','personal','inversion','otro']};
const plain=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const cents=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000000000;
export async function starwaterBusiness(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError}){
 const who=await authorized(sessionToken(request));
 if(who.admin!==true||who.external===true)throw new PublicError(403,'Mi negocio es privado de Star Water.');
 const fail=(message,status=400)=>{throw new PublicError(status,message);};
 const method=request.method;
 if(api==='business-overview'&&method==='GET'){
  const [engagements,cash,inventory,notes,products]=await Promise.all([
   sb(root+'starwater_engagements?select=*&order=created_at.desc&limit=1000'),
   sb(root+'starwater_cash?select=*&order=transaction_date.desc,created_at.desc&limit=2000'),
   sb(root+'starwater_inventory?select=*&order=name.asc&limit=1000'),
   sb(root+'starwater_notes?select=*&order=created_at.desc&limit=500'),
   sb(root+'commercial_catalog?select=code,name,type&type=eq.Producto&order=name.asc&limit=1000')
  ]);
  const byCode=new Map(inventory.map(item=>[item.sku,item]));
  return json({engagements,cash,inventory:products.map(product=>({...(byCode.get(product.code)||{id:null,stock:0,min_stock:0}),sku:product.code,name:product.name})),notes});
 }
 if(api==='business-proposals'&&method==='GET'){
  const proposals=await sb(root+'technical_study_proposals?select=id,payload,previous_id,created_at&order=created_at.desc&limit=300');
  return json({proposals:proposals.map(p=>({id:p.id,previous_id:p.previous_id,created_at:p.created_at,client:p.payload?.asadaName||'',reference:p.payload?.reference||'',amount_cents:p.payload?.priceCents+(p.payload?.taxMode==='added'?Math.round(p.payload.priceCents*p.payload.taxRateBps/10000):0)}))});
 }
 if(api==='business-procurement-data'&&method==='GET'){
  const [suppliers,moves]=await Promise.all([
   sb(root+'starwater_suppliers?select=*&order=name.asc&limit=500'),
   sb(root+'starwater_stock_moves?select=*&order=movement_date.desc,created_at.desc&limit=1000')
  ]);
  return json({suppliers,moves});
 }
 if(method!=='POST')fail('Operación no disponible.',404);
 const input=await body(request,5000);
 if(api==='business-engagement-save'){
  const kind=input?.kind,client=plain(input?.client,160),description=plain(input?.description,500),reference=plain(input?.reference,100),status=input?.status,currency=input?.currency,amount=input?.amount_cents,due=input?.due_date||null;
  if(!allowed.kind.includes(kind)||!client||!allowed.status.includes(status)||!allowed.currency.includes(currency)||!cents(amount)||due&&!isDate(due))fail('Revisá los datos del trabajo y el monto.');
  let source=null;
  if(input.source_proposal_id){
   if(kind!=='estudio'||!uuid(input.source_proposal_id))fail('Seleccione una propuesta válida.');
   source=input.source_proposal_id;
   const [proposal]=await sb(root+'technical_study_proposals?id=eq.'+source+'&select=payload');
   if(!proposal||proposal.payload.asadaName!==client||proposal.payload.priceCents+(proposal.payload.taxMode==='added'?Math.round(proposal.payload.priceCents*proposal.payload.taxRateBps/10000):0)!==amount||currency!=='CRC')fail('La propuesta cambió. Volvé a seleccionarla.',409);
  }
  const rows=await sb(root+'starwater_engagements?select=*',{method:'POST',body:{kind,client,description,reference,status,currency,amount_cents:amount,due_date:due,source_proposal_id:source,created_by:who.user.id},prefer:'return=representation'});
  return json({record:rows[0]},201);
 }
 if(api==='business-engagement-status'){
  if(!uuid(input?.id)||!allowed.status.includes(input.status))fail('Revisá el trabajo.');
  const rows=await sb(root+'starwater_engagements?id=eq.'+input.id+'&select=*',{method:'PATCH',body:{status:input.status,updated_at:new Date().toISOString()},prefer:'return=representation'});
  if(!rows.length)fail('Trabajo no disponible.',404);return json({record:rows[0]});
 }
 if(api==='business-cash-save'){
  const kind=input?.kind,category=input?.category,description=plain(input?.description,500),date=input?.transaction_date,amount=input?.amount_cents,currency=input?.currency,id=input?.engagement_id||null;
  if(!['ingreso','gasto'].includes(kind)||!allowed.category.includes(category)||!description||!isDate(date)||!cents(amount)||amount===0||!allowed.currency.includes(currency)||id&&(!uuid(id)||kind!=='ingreso'))fail('Revisá el movimiento de caja.');
  if(id){
   const [job]=await sb(root+'starwater_engagements?id=eq.'+id+'&select=id,amount_cents,currency,status');if(!job||job.currency!==currency||['cotizado','cancelado'].includes(job.status))fail('El trabajo debe estar activo y en la misma moneda.',409);
   const paid=await sb(root+'starwater_cash?engagement_id=eq.'+id+'&voided_at=is.null&select=amount_cents');
   if(paid.reduce((sum,p)=>sum+p.amount_cents,0)+amount>job.amount_cents)fail('El pago supera el monto pendiente.',409);
  }
  const rows=await sb(root+'starwater_cash?select=*',{method:'POST',body:{kind,category,description,transaction_date:date,amount_cents:amount,currency,engagement_id:id,created_by:who.user.id},prefer:'return=representation'});
  return json({record:rows[0]},201);
 }
 if(api==='business-cash-void'){
  if(!uuid(input?.id))fail('Movimiento inválido.');
  const rows=await sb(root+'starwater_cash?id=eq.'+input.id+'&voided_at=is.null&select=id',{method:'PATCH',body:{voided_at:new Date().toISOString()},prefer:'return=representation'});
  if(!rows.length)fail('Movimiento no disponible.',404);return json({ok:true});
 }
 if(api==='business-inventory-minimum'){
  const min=input?.min_stock;if(!uuid(input?.id)||!Number.isSafeInteger(min)||min<0||min>1000000)fail('Revisá el mínimo del producto.');
  const rows=await sb(root+'starwater_inventory?id=eq.'+input.id+'&select=id,sku,min_stock',{method:'PATCH',body:{min_stock:min},prefer:'return=representation'});
  if(!rows.length)fail('Producto no disponible.',404);return json({record:rows[0]});
 }
 if(api==='business-inventory-settings'){
  const min=input?.min_stock,target=input?.target_stock,supplier=input?.supplier_id||null;
  if(!uuid(input?.id)||!Number.isSafeInteger(min)||!Number.isSafeInteger(target)||min<0||target<min||target>1000000||supplier&&!uuid(supplier))fail('Revisá el mínimo, la cantidad deseada y el proveedor.');
  if(supplier){const rows=await sb(root+'starwater_suppliers?id=eq.'+supplier+'&active=eq.true&select=id');if(!rows.length)fail('Seleccione un proveedor activo.',409);}
  const rows=await sb(root+'starwater_inventory?id=eq.'+input.id+'&select=id,sku,min_stock,target_stock,supplier_id',{method:'PATCH',body:{min_stock:min,target_stock:target,supplier_id:supplier},prefer:'return=representation'});
  if(!rows.length)fail('Producto no disponible.',404);return json({record:rows[0]});
 }
 if(api==='business-supplier-save'){
  const fields={name:160,contact:160,phone:50,email:254,terms:500,lead_time:160,notes:1000},record={};
  for(const [key,max] of Object.entries(fields)){if(typeof input?.[key]!=='string'||input[key].length>max)fail('Revisá los datos del proveedor.');record[key]=input[key].trim();}
  if(!record.name||record.email&&!/^\S+@\S+\.\S+$/.test(record.email)||input.id&&!uuid(input.id)||input.active!==undefined&&typeof input.active!=='boolean')fail('Revisá el nombre y el correo del proveedor.');
  record.updated_at=new Date().toISOString();
  if(input.id){
   if(input.active===false){const linked=await sb(root+'starwater_inventory?supplier_id=eq.'+input.id+'&select=id&limit=1');if(linked.length)fail('Asigná otro proveedor a los productos antes de desactivarlo.',409);}
   const rows=await sb(root+'starwater_suppliers?id=eq.'+input.id+'&select=*',{method:'PATCH',body:{...record,active:input.active!==false},prefer:'return=representation'});
   if(!rows.length)fail('Proveedor no disponible.',404);return json({record:rows[0]});
  }
  const rows=await sb(root+'starwater_suppliers?select=*',{method:'POST',body:{...record,created_by:who.user.id},prefer:'return=representation'});
  return json({record:rows[0]},201);
 }
 if(api==='business-stock-move'){
  const date=input?.movement_date,actor=input?.responsible,reference=input?.reference||'',supplier=input?.supplier_id||null;
  const currentDay=new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
  if(!uuid(input?.item_id)||!uuid(input?.request_id)||!['entrada','salida'].includes(input?.direction)||!Number.isSafeInteger(input?.quantity)||input.quantity<1||input.quantity>1000000||!isDate(date)||date>currentDay||typeof input?.note!=='string'||!input.note.trim()||input.note.length>300||typeof actor!=='string'||!actor.trim()||actor.length>160||typeof reference!=='string'||reference.length>160||supplier&&(!uuid(supplier)||input.direction!=='entrada'))fail('Revisá la fecha, cantidad, responsable y motivo del movimiento.');
  const [item]=await sb(root+'starwater_inventory?id=eq.'+input.item_id+'&select=sku,stock');
  if(!item)fail('Producto no disponible.',404);
  const [product]=await sb(root+'commercial_catalog?code=eq.'+encodeURIComponent(item.sku)+'&type=eq.Producto&select=code');
  if(!product)fail('Este artículo ya no figura como producto en el cotizador.',409);
  if(input.direction==='salida'&&input.quantity>item.stock)fail('La salida supera las existencias disponibles.',409);
  if(supplier){const rows=await sb(root+'starwater_suppliers?id=eq.'+supplier+'&active=eq.true&select=id');if(!rows.length)fail('Seleccione un proveedor activo para la entrada.',409);}
  const result=await sb(root+'rpc/starwater_procurement_move',{method:'POST',body:{p_item:input.item_id,p_direction:input.direction,p_quantity:input.quantity,p_note:input.note.trim(),p_actor:who.user.id,p_date:date,p_responsible:actor.trim(),p_reference:reference.trim(),p_supplier:supplier,p_request:input.request_id}});
  return json(result);
 }
 if(api==='business-note-save'){
  const title=plain(input?.title,500),due=input?.due_date||null;
  if(!title||due&&!isDate(due))fail('Escribí la nota y revisá la fecha.');
  const rows=await sb(root+'starwater_notes?select=*',{method:'POST',body:{title,due_date:due,created_by:who.user.id},prefer:'return=representation'});return json({record:rows[0]},201);
 }
 if(api==='business-note-toggle'){
  if(!uuid(input?.id)||typeof input.done!=='boolean')fail('Nota inválida.');
  const rows=await sb(root+'starwater_notes?id=eq.'+input.id+'&select=*',{method:'PATCH',body:{done:input.done,updated_at:new Date().toISOString()},prefer:'return=representation'});
  if(!rows.length)fail('Nota no disponible.',404);return json({record:rows[0]});
 }
 fail('Operación no disponible.',404);
}
