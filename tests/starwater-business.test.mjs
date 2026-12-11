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
