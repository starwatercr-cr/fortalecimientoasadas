import test from 'node:test';
import assert from 'node:assert/strict';
import {administrationContracts} from '../netlify/lib/administration-contracts.mjs';

class PublicError extends Error{
 constructor(status,message){super(message);this.status=status;}
}
const id='3f9a587a-11a6-42a6-aa20-14929a225222';
const user={id:'bb79776d-7137-4777-9a24-690caa71a227'};
const bytes=Buffer.from('%PDF-1.7\n'+'a'.repeat(180)+'\n%%EOF');
const input={id,asada:'ASADA de prueba',reference:'ADM-2026-001',pdf:bytes.toString('base64')};
function call(route,who,sb,input){
 const name='administration-contract-'+route.split('?')[0];
 const request=new Request('https://example.test/api/administration-contract-'+route,{
  method:input===undefined?'GET':'POST',body:input===undefined?undefined:JSON.stringify(input),
 });
 return administrationContracts(name,request,{
  sb,authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid:v=>v===id,
  json:(data,status=200)=>Response.json(data,{status}),PublicError,
 });
}

test('el archivo de contratos se limita a la administración interna',async()=>{
 const forbidden=()=>assert.fail('No se debe entrar a la base sin autorización');
 for(const who of [{admin:false},{admin:true,external:true}]){
  await assert.rejects(call('list',who,forbidden),{status:403});
  await assert.rejects(call('file?id='+id,who,forbidden),{status:403});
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
 const listing=await (await call('list?q=prueba',admin,sb)).json();
 assert.deepEqual(Object.keys(listing.rows[0]),['id','asada','reference','created_at']);
 for(const [view,disposition] of [['','attachment'],['&view=1','inline']]){
  const r=await call('file?id='+id+view,admin,sb);
  assert.match(r.headers.get('content-disposition'),new RegExp('^'+disposition));
  assert.equal(r.headers.get('cache-control'),'no-store, private');
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
 }
});
