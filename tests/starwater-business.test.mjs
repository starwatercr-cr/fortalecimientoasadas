import test from 'node:test';
import assert from 'node:assert/strict';
import {starwaterBusiness} from '../netlify/lib/starwater-business.mjs';

class PublicError extends Error { constructor(status,message){super(message);this.status=status;} }
const id='44a81049-9e44-4c43-b72b-4d0c82f1463a';
const request=new Request('https://solucionesstarwater.com/api/business-cash-save',{method:'POST'});
const owner={admin:true,external:false,user:{id}};
const context=(sb,who=owner,input={})=>({sb,authorized:async()=>who,sessionToken:()=>'',body:async()=>input,uuid:value=>/^[0-9a-f-]{36}$/.test(value),json:value=>value,PublicError});

test('Mi negocio denies ASADA members before touching company records',async()=>{
 let touched=false;
 await assert.rejects(starwaterBusiness('business-overview',new Request('https://solucionesstarwater.com/api/business-overview'),context(async()=>{touched=true;}, {admin:false})),{status:403});
 assert.equal(touched,false);
});

test('linked study income cannot exceed the amount owed',async()=>{
 const input={kind:'ingreso',category:'estudio',description:'Segundo pago',transaction_date:'2026-12-11',amount_cents:8000,currency:'CRC',engagement_id:id};
 let wrote=false;
 const sb=async url=>{
  if(url.startsWith('/rest/v1/starwater_engagements'))return [{id,amount_cents:10000,currency:'CRC',status:'pendiente'}];
  if(url.startsWith('/rest/v1/starwater_cash?'))return [{amount_cents:3000}];
  wrote=true;return [];
 };
 await assert.rejects(starwaterBusiness('business-cash-save',request,context(sb,owner,input)),{status:409});
 assert.equal(wrote,false);
});

test('cash expenses cannot masquerade as payment of a study',async()=>{
 const input={kind:'gasto',category:'operacion',description:'Transporte',transaction_date:'2026-12-11',amount_cents:1000,currency:'CRC',engagement_id:id};
 await assert.rejects(starwaterBusiness('business-cash-save',request,context(async()=>{throw Error('unexpected access');},owner,input)),{status:400});
});

test('opening Mi negocio does not fetch heavy technical proposals until requested',async()=>{
 const endpoints=[];const sb=async url=>{endpoints.push(url);return [];};
 const overview=await starwaterBusiness('business-overview',new Request('https://solucionesstarwater.com/api/business-overview'),context(sb));
 assert.equal(endpoints.length,5);assert.ok(endpoints.every(url=>!url.includes('technical_study_proposals')));
 assert.deepEqual(overview,{engagements:[],cash:[],inventory:[],notes:[]});
 const proposals=await starwaterBusiness('business-proposals',new Request('https://solucionesstarwater.com/api/business-proposals'),context(sb));
 assert.deepEqual(proposals,{proposals:[]});assert.ok(endpoints.at(-1).includes('technical_study_proposals'));
});

test('inventory uses the quote catalog name and excludes services',async()=>{
 const sb=async url=>{
  if(url.includes('commercial_catalog'))return [{code:'MED-01',name:'Medidor actualizado',type:'Producto'}];
  if(url.includes('starwater_inventory'))return [{id,sku:'MED-01',name:'Nombre anterior',stock:3,min_stock:2}];
  return [];
 };
 const result=await starwaterBusiness('business-overview',new Request('https://solucionesstarwater.com/api/business-overview'),context(sb));
 assert.deepEqual(result.inventory,[{id,sku:'MED-01',name:'Medidor actualizado',stock:3,min_stock:2}]);
});

test('stock movements reject products no longer listed as products in the quote catalog',async()=>{
 const input={item_id:id,direction:'salida',quantity:1,note:'Entrega',movement_date:'2026-12-10',responsible:'Administración',reference:'',request_id:'44a81049-9e44-4c43-b72b-4d0c82f1463b'};let moved=false;
 const sb=async url=>{if(url.includes('starwater_inventory'))return [{sku:'MED-01',stock:2}];if(url.includes('commercial_catalog'))return [];moved=true;return [];};
 await assert.rejects(starwaterBusiness('business-stock-move',new Request('https://solucionesstarwater.com/api/business-stock-move',{method:'POST'}),context(sb,owner,input)),{status:409});
 assert.equal(moved,false);
});

test('procurement settings require the desired quantity to cover the minimum',async()=>{
 let touched=false;const input={id,min_stock:5,target_stock:3,supplier_id:null};
 await assert.rejects(starwaterBusiness('business-inventory-settings',request,context(async()=>{touched=true;return [];},owner,input)),{status:400});
 assert.equal(touched,false);
});

test('stock movements require a responsible person, date, and reason before writing',async()=>{
 let touched=false;const input={item_id:id,direction:'entrada',quantity:2,movement_date:'2026-12-10',note:'Compra',responsible:'',reference:'',request_id:'44a81049-9e44-4c43-b72b-4d0c82f1463b'};
 await assert.rejects(starwaterBusiness('business-stock-move',request,context(async()=>{touched=true;return [];},owner,input)),{status:400});
 assert.equal(touched,false);
});

test('stock movements reject a sale that exceeds verified stock',async()=>{
 const input={item_id:id,direction:'salida',quantity:3,movement_date:'2026-12-10',note:'Entrega',responsible:'Administración',reference:'',request_id:'44a81049-9e44-4c43-b72b-4d0c82f1463b'};let moved=false;
 const sb=async url=>{if(url.includes('starwater_inventory'))return [{sku:'MED-01',stock:2}];if(url.includes('commercial_catalog'))return [{code:'MED-01'}];moved=true;return [];};
 await assert.rejects(starwaterBusiness('business-stock-move',request,context(sb,owner,input)),{status:409});
 assert.equal(moved,false);
});

test('procurement movement passes its responsible person and receipt to the atomic stock operation',async()=>{
 const input={item_id:id,direction:'entrada',quantity:4,movement_date:'2026-12-10',note:'Compra de medidores',responsible:'Starlen',reference:'FAC-17',supplier_id:null,request_id:'44a81049-9e44-4c43-b72b-4d0c82f1463b'};
 let rpc;
 const sb=async(url,options)=>{if(url.includes('starwater_inventory'))return [{sku:'MED-01',stock:2}];if(url.includes('commercial_catalog'))return [{code:'MED-01'}];if(url.includes('rpc/starwater_procurement_move')){rpc=options.body;return {stock:6,move_id:id};}throw Error('unexpected query');};
 const result=await starwaterBusiness('business-stock-move',request,context(sb,owner,input));
 assert.equal(result.stock,6);assert.equal(rpc.p_responsible,'Starlen');assert.equal(rpc.p_reference,'FAC-17');assert.equal(rpc.p_request,input.request_id);
});

test('a supplier linked to a product cannot be deactivated',async()=>{
 const input={id,name:'Proveedor',contact:'',phone:'',email:'',terms:'',lead_time:'',notes:'',active:false};let patched=false;
 const sb=async(url,options)=>{if(url.includes('starwater_inventory'))return [{id}];patched=true;return [];};
 await assert.rejects(starwaterBusiness('business-supplier-save',request,context(sb,owner,input)),{status:409});
 assert.equal(patched,false);
});
