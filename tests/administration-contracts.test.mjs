import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverAdministrationContract} from '../private/contrato-administracion.js';
import {administrationContracts} from '../netlify/lib/administration-contracts.mjs';

class PublicError extends Error{
 constructor(status,message){super(message);this.status=status;}
}
const id='3f9a587a-11a6-42a6-aa20-14929a225222';
const revisionId='ecf877a4-26b7-4e50-9564-0ef927cce477';
const user={id:'bb79776d-7137-4777-9a24-690caa71a227'};
const bytes=Buffer.from('%PDF-1.7\n'+'a'.repeat(180)+'\n%%EOF');
const input={id,asada:'ASADA de prueba',reference:'ADM-2026-001',pdf:bytes.toString('base64')};
function call(route,who,sb,input){
 const name='administration-contract-'+route.split('?')[0];
 const request=new Request('https://example.test/api/administration-contract-'+route,{
  method:input===undefined?'GET':'POST',body:input===undefined?undefined:JSON.stringify(input),
 });
 return administrationContracts(name,request,{
  sb,authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid:v=>v===id||v===revisionId,
  json:(data,status=200)=>Response.json(data,{status}),PublicError,
 });
}

test('el archivo de contratos se limita a la administración interna',async()=>{
 const forbidden=()=>assert.fail('No se debe entrar a la base sin autorización');
 for(const who of [{admin:false},{admin:true,external:true}]){
  await assert.rejects(call('list',who,forbidden),{status:403});
  await assert.rejects(call('file?id='+id,who,forbidden),{status:403});
  await assert.rejects(call('edit?id='+id,who,forbidden),{status:403});
  await assert.rejects(call('save',who,forbidden,input),{status:403});
 }
});

test('guardar es idempotente y el archivo conserva el PDF original para descargar o imprimir',async()=>{
 const admin={admin:true,user};
 let stored;
 const sb=async(path,opts)=>{
  const q=new URL('https://example.test'+path).searchParams;
  function select(row){return Object.fromEntries(q.get('select').split(',').map(k=>[k,row[k]]));}
  if(opts?.method==='POST'){
   assert.match(opts.prefer,/ignore-duplicates/);
   if(stored)return [];
   stored={...opts.body,created_at:'2026-12-06T01:00:00Z'};
   return [select(stored)];
  }
  if(q.has('or'))assert.equal(q.get('or'),'(asada.ilike."%prueba%",reference.ilike."%prueba%")');
  return stored?[select(stored)]:[];
 };
 await assert.rejects(call('save',admin,sb,{...input,pdf:'not pdf'}),{status:400});
 assert.equal((await call('save',admin,sb,input)).status,201);
 assert.equal((await call('save',admin,sb,input)).status,200);
 await assert.rejects(call('save',admin,sb,{...input,reference:'otro'}),{status:409});
 const editable=await (await call('edit?id='+id,admin,sb)).json();
 assert.equal(editable.formData,null);
 assert.equal(editable.row.id,id);
 const listing=await (await call('list?q=prueba',admin,sb)).json();
 assert.deepEqual(Object.keys(listing.rows[0]),['id','asada','reference','created_at','previous_id']);
 for(const [view,disposition] of [['','attachment'],['&view=1','inline']]){
  const r=await call('file?id='+id+view,admin,sb);
  assert.match(r.headers.get('content-disposition'),new RegExp('^'+disposition));
  assert.equal(r.headers.get('cache-control'),'no-store, private');
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
 }
});

test('la revisión conserva el original y permite volver a editar sus campos únicamente desde el detalle',async()=>{
 const admin={admin:true,user};
 const rows=new Map();
 const sb=async(path,opts)=>{
  const query=new URL('https://example.test'+path).searchParams;
  const select=row=>Object.fromEntries(query.get('select').split(',').map(key=>[key,row[key]]));
  if(opts?.method==='POST'){
   if(rows.has(opts.body.id))return [];
   const row={...opts.body,created_at:'2026-12-07T19:30:00Z'};
   rows.set(row.id,row);
   return [select(row)];
  }
  const requested=query.get('id')?.slice(3);
  return [...rows.values()].filter(row=>!requested||row.id===requested).map(select);
 };
 await call('save',admin,sb,input);
 const formData={asada:input.asada,reference:input.reference,fee:'250000',authority:'Personería vigente'};
 const revision={...input,id:revisionId,previousId:id,formData:{
  ...formData,authority:' Personería\tvigente ',browserExtra:'Excluir del contrato',
 }};
 assert.equal((await call('save',admin,sb,revision)).status,201);
 assert.equal((await call('save',admin,sb,revision)).status,200);
 await assert.rejects(call('save',admin,sb,{...revision,formData:{...formData,fee:'260000'}}),{status:409});
 await assert.rejects(call('save',admin,sb,{...revision,formData:{...formData,authority:'a'.repeat(241)}}),{status:400});
 const result=await (await call('edit?id='+revisionId,admin,sb)).json();
 assert.deepEqual(result.formData,formData);
 assert.equal(result.row.previous_id,id);
 assert.equal((await (await call('edit?id='+id,admin,sb)).json()).formData,null);
 const listing=await (await call('list',admin,sb)).json();
 assert.equal(listing.rows.length,2);
 assert.ok(listing.rows.every(row=>!('form_data' in row)&&!('pdf_base64' in row)));
});

test('recupera campos de un PDF anterior aunque una cláusula continúe en otra página',()=>{
 const text='La ASADA. ASADA de prueba, cédula jurídica 3-002-123456, representada por Ana María, cédula 1-2345-6789, según personería. Acta n.º 123, acuerdo n.º 4, del 03/12/2026. '+
  'Los honorarios son de ₡260 000,50 por mes, contra factura electrónica, pagaderos el día 15 de cada mes. La exoneración se aplicará. '+
  'Referencia de revisión de la modalidad. Consulta previa Star Water · ADM-01 Página 2 de 3 STAR WATER CONTRATO DE SERVICIOS Compras ordinarias Sin autorización específica. '+
  'Lugar y fecha de firma. Ciudad Quesada, 07/12/2026.';
 const fields=recoverAdministrationContract(text);
 assert.equal(fields.representative,'Ana María');
 assert.equal(fields.agreementDate,'2026-12-03');
 assert.equal(fields.reviewReference,'Consulta previa');
 assert.equal(fields.fee,'260000.50');
 assert.equal(fields.tax,'exempt');
 assert.equal(fields.signDate,'2026-12-07');
 assert.equal(fields.reviewed,undefined);
});
