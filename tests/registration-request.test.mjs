import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/gateway.mjs';

const originalFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=originalFetch;});
process.env.SUPABASE_URL='https://test.supabase.co';
process.env.SUPABASE_ANON_KEY='sb_publishable_test';
process.env.SUPABASE_SERVICE_ROLE_KEY='sb_secret_test';
const ADMIN='11111111-1111-4111-8111-111111111111';
const REQUEST='22222222-2222-4222-8222-222222222222';
const ASADA='33333333-3333-4333-8333-333333333333';
const USER='44444444-4444-4444-8444-444444444444';
const payload={name:'ASADA de prueba',legal:'3-002-123456',contact:'Persona Responsable',phone:'8888-8888',role:'Administración',email:'persona@example.test',accept:true};
const req=(route,data,admin=false)=>new Request('https://site.example/api/'+route,{method:data?'POST':'GET',headers:{origin:'https://site.example',...(admin?{cookie:'__Host-asada-session=token'}:{}),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});

test('registro público queda pendiente y sólo una persona administradora puede aprobar',async()=>{
 let status='pending',userCreated=false,asadaActive=false;
 const calls=[];
 globalThis.fetch=async(url,options)=>{
  const u=new URL(url),path=u.pathname,method=options.method,body=options.body?JSON.parse(options.body):null;
  calls.push({path,method,body});
  if(path==='/auth/v1/user')return Response.json({id:ADMIN,email:'admin@example.test'});
  if(path==='/rest/v1/platform_admins')return Response.json([{user_id:ADMIN}]);
  if(path==='/rest/v1/platform_registration_requests'){
   if(method==='POST')return Response.json(null,{status:201});
   if(method==='PATCH'){
    if(u.searchParams.get('status')!==`eq.${status}`)return Response.json([]);
    status=body.status;
    return Response.json([{id:REQUEST,...payload,...body}]);
   }
   if(u.searchParams.has('created_at'))return new Response('[]',{headers:{'Content-Range':'0-0/0'}});
   if(u.searchParams.get('status')==='eq.pending'&&u.searchParams.has('id'))return Response.json(status==='pending'?[{id:REQUEST,asada_name:payload.name,contact_name:payload.contact,legal_id:'3002123456',phone:payload.phone,role:payload.role,email:payload.email}]:[]);
   return Response.json([]);
  }
  if(path==='/rest/v1/memberships')return Response.json(method==='POST'?null:[]);
  if(path==='/rest/v1/asadas'){
   if(method==='POST')return Response.json([{id:ASADA}]);
   if(method==='PATCH'){asadaActive=body.active;return Response.json(null);}
  }
  if(path==='/auth/v1/invite'){userCreated=true;return Response.json({id:USER});}
  throw Error(path);
 };
 assert.equal((await handler(req('registration-request',payload))).status,201);
 assert.equal(status,'pending');assert.equal(userCreated,false);
 assert.equal((await handler(req('admin-registration-decide',{id:REQUEST,action:'approve'}))).status,401);
 assert.equal(status,'pending');
 assert.equal((await handler(req('admin-registration-decide',{id:REQUEST,action:'approve'},true))).status,201);
 assert.equal(status,'approved');assert.equal(userCreated,true);assert.equal(asadaActive,true);
 assert(calls.some(c=>c.path==='/rest/v1/memberships'&&c.method==='POST'&&c.body.asada_id===ASADA));
});

test('registro identifica el dato incorrecto antes de guardar una solicitud',async()=>{
 let requests=0;globalThis.fetch=async()=>{requests++;throw Error('No debería consultar la base');};
 const legal=await handler(req('registration-request',{...payload,legal:'3-002-12345'}));
 assert.equal(legal.status,400);assert.match((await legal.json()).error,/cédula jurídica.*10 dígitos/i);
 const phone=await handler(req('registration-request',{...payload,phone:'12345'}));
 assert.equal(phone.status,400);assert.match((await phone.json()).error,/teléfono.*8 dígitos/i);
 assert.equal(requests,0);
});
