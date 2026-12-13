import {test,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import handler,{protectedFiles} from '../netlify/functions/gateway.mjs';
import {billingOwnerId} from '../netlify/lib/billing.mjs';
const originalFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=originalFetch;});
process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_ANON_KEY='sb_publishable_test';process.env.SUPABASE_SERVICE_ROLE_KEY='sb_secret_test';
const memberID='11111111-1111-4111-8111-111111111111';
const cookie='__Host-asada-session=test-token';
const req=(route,body,cookieValue=cookie)=>new Request('https://example.netlify.app/.netlify/functions/gateway?'+route,{method:body===undefined?'GET':'POST',headers:{cookie:cookieValue,origin:'https://example.netlify.app','content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
function mock({admin=false,active=true,foreign=false,role='Administración',userId=memberID}={}){globalThis.fetch=async(url,options)=>{
 const u=new URL(url);assert.equal(u.origin,'https://example.supabase.co');
 if(u.pathname.startsWith('/rest/')){assert.equal(options.headers.apikey,'sb_secret_test');assert.equal(options.headers.Authorization,undefined);}
 if(u.pathname==='/auth/v1/user'){assert.equal(options.headers.apikey,'sb_publishable_test');assert.equal(options.headers.Authorization,'Bearer test-token');}
 if(u.pathname==='/auth/v1/token'){assert.equal(options.headers.apikey,'sb_publishable_test');assert.equal(options.headers.Authorization,undefined);}
 if(u.pathname==='/auth/v1/user')return Response.json({id:userId,email:'user@example.test'});
 if(u.pathname==='/auth/v1/token')return Response.json({access_token:'test-token',expires_in:3600});
 if(u.pathname==='/rest/v1/platform_admins')return Response.json(admin?[{user_id:userId}]:[]);
 if(u.pathname==='/rest/v1/asadas'&&admin)return Response.json([]);
 if(u.pathname==='/rest/v1/memberships'){assert(u.searchParams.get('user_id')==='eq.'+userId);return Response.json(foreign?[]:[{user_id:userId,role,asada_id:'asada-a',asadas:{id:'asada-a',name:'ASADA A',active}}]);}
 throw new Error('Unexpected endpoint '+u.pathname);
};}
test('la página privada redirige sin sesión; scripts y PDF no se entregan',async()=>{for(const file of ['atencion-abonados.html','atencion-abonados.js','minutas.html','minutas.js','diagnostic.js','diagnostic-model.js','diagnostic-pdf.js','assets/jspdf.umd.min.js','assets/diagnostic-fonts.js','nuestra-asada.html','nuestra-asada.js','asada-profile-model.js','bodega.html','bodega.js','warehouse-model.js','warehouse-excel.js','assets/warehouse-template.xlsx','operacion.html','operacion.js','operation-excel.js','assets/operation-template.xlsx','equipo.html','equipo.js','herramientas.html','panel-gestion.html','panel-gestion.js','finanzas.js','assets/normativa/asadas.pdf']){const r=await handler(req('file='+file,undefined,''));assert.equal(r.status,file.endsWith('.html')?303:401);assert.equal(r.headers.get('cache-control'),'no-store, private');}});
test('una ASADA suspendida no puede abrir herramientas ni archivos',async()=>{mock({active:false});for(const file of ['herramientas.html','finanzas.js'])assert.equal((await handler(req('file='+file))).status,403);});
test('una persona ajena no hereda la membresía de otra ASADA',async()=>{mock({foreign:true});assert.equal((await handler(req('api=me'))).status,403);});
test('un miembro accede solo a su identidad y ASADA',async()=>{mock();const r=await handler(req('api=me'));assert.equal(r.status,200);const d=await r.json();assert.equal(d.asada.name,'ASADA A');assert.equal(d.admin,false);});
test('la comprobación de administración y membresía corre en paralelo sin bloquear al administrador',async()=>{
 mock({admin:true});const upstream=globalThis.fetch;let release,adminFinished=false;
 const waiting=new Promise(resolve=>{release=resolve;});
 globalThis.fetch=async(url,options)=>{
  const path=new URL(url).pathname;
  if(path==='/rest/v1/platform_admins'){await waiting;adminFinished=true;}
  if(path==='/rest/v1/memberships'){
   release();return new Response('Unavailable',{status:503});
  }
  return upstream(url,options);
 };
 const response=await handler(req('api=me'));
 assert.equal(response.status,200);
 assert.equal((await response.json()).admin,true);
 assert.equal(adminFinished,true);
});
test('cada operación verifica la sesión una vez aunque varias capas pidan permisos',async()=>{
 mock();const upstream=globalThis.fetch;let checks=0;
 globalThis.fetch=async(url,options)=>{if(new URL(url).pathname==='/auth/v1/user')checks++;return upstream(url,options);};
 for(let operation=1;operation<=2;operation++){
  assert.equal((await handler(req('api=panel-asadas'))).status,200);
  assert.equal(checks,operation,'la autorización se repite en una operación nueva');
 }
});
test('miembros no pueden listar ni modificar permisos administrativos',async()=>{mock();assert.equal((await handler(req('api=admin-list'))).status,403);assert.equal((await handler(req('api=admin-toggle',{kind:'asada',id:memberID,active:false}))).status,403);});
test('sesión autorizada sirve las herramientas desde el directorio privado',async()=>{mock();const r=await handler(req('file=herramientas.html'));assert.equal(r.status,200);assert((await r.text()).includes('Mi espacio de trabajo'));});
test('el espacio de trabajo lleva el módulo y la identidad tras una sola comprobación',async()=>{
 mock();const upstream=globalThis.fetch;let checks=0;
 globalThis.fetch=async(url,options)=>{if(new URL(url).pathname==='/auth/v1/user')checks++;return upstream(url,options);};
 const response=await handler(req('file=herramientas.html'));
 const html=await response.text();
 assert.equal(checks,1);
 assert.match(html,/<script type="application\/json" id="sw-identity">/);
 assert.match(html,/<script type="module">import \{filterTools/);
 assert.doesNotMatch(html,/<script type="module" src="tools-page\.js/);
 assert.match(html,/"email":"user@example\.test"/);
 assert.equal(response.headers.get('cache-control'),'no-store, private');
});
test('solo la cuenta de Star Water puede descargar la propuesta de POA',async()=>{
 const file='assets/propuesta-poa-presupuesto-2027.pdf';
 assert(protectedFiles.has(file));
 assert.equal((await handler(req('file='+file,undefined,''))).status,401);
 mock();
 assert.equal((await handler(req('file='+file))).status,403);
 mock({admin:true});
 const response=await handler(req('file='+file));
 assert.equal(response.status,200);
 assert.equal(response.headers.get('content-type'),'application/pdf');
 assert.match(response.headers.get('content-disposition'),/^attachment;/);
 assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0,4).toString(),'%PDF');
});
test('la presentación queda reservada a la cuenta principal de Star Water',async()=>{
 assert(protectedFiles.has('presentacion-plataforma.html'));
 assert(!fs.existsSync('build/presentacion-plataforma.html'));
 assert.equal((await handler(req('file=presentacion-plataforma.html',undefined,''))).status,303);
 for(const role of ['Administración','Junta Directiva','Operación']){
  mock({role});assert.equal((await handler(req('file=presentacion-plataforma.html'))).status,403);
 }
 mock({admin:true});const r=await handler(req('file=presentacion-plataforma.html'));
 assert.equal(r.status,200);const html=await r.text();
 assert.equal((html.match(/class="slide /g)||[]).length,12);
 assert.match(html,/<span id="counter" aria-live="polite">1 \/ 12<\/span>/);
 assert.match(html,/Una plataforma para administrar toda la ASADA/);
 assert.match(html,/Oficios y correspondencia/);
 assert.match(html,/Ver cómo se comporta el agua con el tiempo/);
 for(const route of ['decision-center.html','aforos.html','oficios.html'])assert(html.includes('href="'+route+'"'));
});
test('todos los documentos de la biblioteca se entregan con sesión y permanecen privados',async()=>{
 mock({admin:true});
 const source=fs.readFileSync('private/normativa-data.js','utf8');
 const data=JSON.parse(source.slice('const NORMATIVA_DATA = '.length,-2));
 for(const document of data.documents){
  const url=new URL(document.url,'https://example.netlify.app/');
  const file=url.searchParams.get('file')||url.pathname.slice(1);
  assert.match(file,/^assets\/normativa\/[a-z0-9-]+\.pdf$/);
  assert(fs.existsSync('private/'+file),document.id);
  const response=await handler(req('file='+file));
  assert.equal(response.status,200,document.id);
  assert.equal(response.headers.get('content-type'),'application/pdf',document.id);
  assert.equal((await response.arrayBuffer()).byteLength,fs.statSync('private/'+file).size,document.id);
  assert.equal((await handler(req('file='+file,undefined,''))).status,401,document.id);
 }
});
test('inicio usa cookie HttpOnly y no expone tokens al navegador',async()=>{mock();const r=await handler(req('api=login',{email:'user@example.test',password:'a long test password'}));assert.equal(r.status,200);const set=r.headers.get('set-cookie');assert(set.includes('HttpOnly')&&set.includes('Secure')&&set.includes('SameSite=Lax'));assert.equal((await r.json()).access_token,undefined);});
test('un rechazo de contraseña ofrece una explicación sin revelar si el correo existe',async()=>{
 globalThis.fetch=async(url)=>{const u=new URL(url);if(u.pathname==='/auth/v1/token')return Response.json({error_code:'invalid_credentials'},{status:400});throw Error('Unexpected endpoint');};
 const response=await handler(req('api=login',{email:'persona@example.test',password:'incorrecta'},''));
 assert.equal(response.status,401);
 assert.match((await response.json()).error,/Correo o contraseña incorrectos/);
});
test('solicitud desde otro sitio no inicia ni cambia sesión',async()=>{const request=new Request('https://example.netlify.app/.netlify/functions/gateway?api=login',{method:'POST',headers:{origin:'https://attacker.test'},body:'{}'});assert.equal((await handler(request)).status,403);});
test('rutas arbitrarias y recorridos de directorio no entregan archivos',async()=>{for(const f of ['../public/index.html','../../etc/passwd','assets/../../.env'])assert.equal((await handler(req('file='+encodeURIComponent(f)))).status,404);});
test('sin configuración falla cerrado; nunca entrega herramientas',async()=>{const previous=process.env.SUPABASE_URL;delete process.env.SUPABASE_URL;try{assert.equal((await handler(req('file=herramientas.html'))).status,503);}finally{process.env.SUPABASE_URL=previous;}});
test('build no publica archivos protegidos ni secretos',()=>{assert(!fs.existsSync('build/herramientas.html'));assert(!fs.existsSync('build/equipo.html'));assert(!fs.existsSync('build/equipo.js'));assert(!fs.existsSync('build/evaluation-model.js'));assert(!fs.existsSync('build/operacion.html'));assert(!fs.existsSync('build/operacion.js'));assert(!fs.existsSync('build/assets/operation-template.xlsx'));assert(!fs.existsSync('build/assets/normativa'));assert(!fs.existsSync('build/netlify/functions'));assert(fs.existsSync('build/acceso.html'));});

test('Netlify conserva la ruta original al reescribir: API y archivos privados',async()=>{
 mock();
 const request=(pathname,body)=>new Request('https://example.netlify.app'+pathname,{method:body===undefined?'GET':'POST',headers:{cookie,origin:'https://example.netlify.app','content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 assert.equal((await handler(request('/api/me'))).status,200);
 assert.equal((await handler(request('/api/login',{email:'user@example.test',password:'a long test password'}))).status,200);
 assert.equal((await handler(request('/herramientas.html'))).status,200);
 assert.equal((await handler(new Request('https://example.netlify.app/finanzas.js'))).status,401);
 assert.equal((await handler(new Request('https://example.netlify.app/herramientas.html'))).status,303);
});

test('solo administración y propietario reciben el módulo laboral privado',async()=>{for(const role of ['Junta Directiva','Operación']){mock({role});for(const file of ['equipo.html','equipo.js','evaluation-model.js'])assert.equal((await handler(req('file='+file))).status,403);}for(const options of [{role:'Administración'},{admin:true}]){mock(options);for(const file of ['equipo.html','equipo.js','evaluation-model.js'])assert.equal((await handler(req('file='+file))).status,200);}});

test('adjuntos preparan y verifican el archivo privado antes de subir, incluso si ya fue creado',async()=>{
 const asada='22222222-2222-4222-8222-222222222222',worker='33333333-3333-4333-8333-333333333333';
 for(const publicBucket of [false,true]){
 let checks=0,uploaded=false;
 globalThis.fetch=async(url,o)=>{const u=new URL(url);
 if(u.pathname==='/auth/v1/user')return Response.json({id:memberID});
 if(u.pathname==='/rest/v1/platform_admins')return Response.json([{user_id:memberID}]);
 if(u.pathname==='/rest/v1/asadas')return Response.json([{id:asada,name:'Prueba'}]);
 if(u.pathname==='/rest/v1/team_records')return Response.json(o.method==='POST'?[{id:worker}]:[{id:worker,kind:'employee'}]);
 assert.equal(o.headers.apikey,'sb_secret_test');assert.equal(o.headers.Authorization,undefined);
 if(u.pathname==='/storage/v1/bucket/asada-team-private'){checks++;return checks===1?Response.json({error:'Not found'},{status:400}):Response.json({public:publicBucket});}
 if(u.pathname==='/storage/v1/bucket'){assert.equal(JSON.parse(o.body).public,false);return Response.json({error:'Already exists'},{status:409});}
 if(u.pathname.startsWith('/storage/v1/object/')){uploaded=true;return Response.json({ok:true});}
 throw Error('Unexpected endpoint');
 };
 const request=new Request('https://example.netlify.app/api/team-upload?'+new URLSearchParams({asada,worker,name:'Contrato',category:'Contrato',date:'2026-10-03'}),{method:'POST',headers:{cookie,origin:'https://example.netlify.app','content-type':'application/pdf'},body:'%PDF-test'});
 assert.equal((await handler(request)).status,publicBucket?503:201);assert.equal(uploaded,!publicBucket);assert.equal(checks,2);
 }
});

test('los tres roles acceden a la bitácora privada y la plantilla Excel requiere sesión',async()=>{for(const role of ['Administración','Operación','Junta Directiva']){mock({role});for(const file of ['operacion.html','operacion.js','operation-excel.js','assets/operation-template.xlsx'])assert.equal((await handler(req('file='+file))).status,200);}assert.equal((await handler(req('file=assets/operation-template.xlsx',undefined,''))).status,401);});

test('ASADA Ejemplo se entrega a todas las pruebas activas aceptadas y a Star Water',async()=>{
 const files=['asada-ejemplo.html','asada-ejemplo.js'];
 const modules=['aforos.html','bodega.html','morosidad.html','nuestras-finanzas.html'];
 const page=async(file,query='')=>(await handler(req('file='+file+query))).text();
 assert.equal((await handler(req('file='+files[0],undefined,''))).status,303);
 mock({admin:true});
 assert.equal((await handler(req('file='+files[0]))).headers.get('location'),'/herramientas.html');
 assert.equal((await handler(req('file='+files[1]))).status,200);
 for(const file of files)assert(!fs.existsSync('build/'+file));
 for(const file of modules)assert.match(await page(file),/Explorar un ejemplo/);
 for(const query of ['', '&ejemplo=1']){
  const library=await page('biblioteca.html',query);
  assert.doesNotMatch(library,/ASADA Ejemplo|Documentos ficticios|example-return|Explorar un ejemplo/);
  assert.match(library,/id="library-search-panel"/);
 }
 mock();
 for(const file of files)assert.equal((await handler(req('file='+file))).status,403);
 for(const file of modules)assert.doesNotMatch(await page(file,'&ejemplo=1'),/example-return|Explorar un ejemplo/);

 let external=false,accepted=true,trialId='asada-a',expired=false;
 globalThis.fetch=async(url,options)=>{
  const {pathname}=new URL(url);
  assert.equal(options.method,'GET');
  if(pathname==='/auth/v1/user')return Response.json({id:memberID,email:'demo@example.test'});
  if(pathname==='/rest/v1/platform_admins')return Response.json([]);
  if(pathname==='/rest/v1/memberships')return Response.json([{role:'Administración',external,asadas:{
   id:trialId,active:true,access_kind:'trial',trial_ends_at:new Date(Date.now()+(expired?-1:1)*86400000).toISOString()
  }}]);
  if(pathname==='/rest/v1/trial_terms_acceptances')return Response.json(accepted?[{user_id:memberID}]:[]);
  throw Error('Consulta inesperada: '+pathname);
 };
 for(const id of ['asada-a','asada-b']){
  trialId=id;
  for(const file of modules){
   const normal=await page(file),example=await page(file,'&ejemplo=1');
   assert.match(normal,/href="[^"]+\?ejemplo=1">Explorar un ejemplo/);
   assert.doesNotMatch(normal,/id="example-return"/);
   assert.match(example,/id="example-return"/);
   assert.match(example,/Datos ficticios para explorar esta herramienta/);
  }
  for(const file of [files[1],'aforos-model.js','morosidad-model.js','warehouse-model.js','financial-home-model.js','assets/jspdf.umd.min.js']){
   assert.equal((await handler(req('file='+file))).status,200,file);
  }
 }
 external=true;
 assert.equal((await handler(req('file='+files[1]))).status,403);
 external=false;
 accepted=false;
 assert.equal((await handler(req('file='+files[0]))).headers.get('location'),'/condiciones-prueba.html');
 expired=true;
 assert.equal((await handler(req('file='+files[1]))).status,402);
});

test('solo la cuenta administradora propietaria puede abrir Facturación y sus operaciones',async()=>{
 const files=['facturacion.html','facturacion.js','facturacion-model.js','billing-registry.js','billing-registry-model.js'];
 for(const file of files){
  assert(protectedFiles.has(file));
  assert(!fs.existsSync('build/'+file));
  assert.equal((await handler(req('file='+file,undefined,''))).status,file.endsWith('.html')?303:401);
 }
 for(const account of [{role:'Administración'},{role:'Operación'},{admin:true},{userId:billingOwnerId}]){
  mock(account);
  assert.equal((await (await handler(req('api=me'))).json()).billingAccess,false);
  for(const file of files){
   const response=await handler(req('file='+file));
   assert.equal(response.status,403);
   assert.match(await response.text(),/en construcción/i);
  }
  for(const api of ['billing-asadas','billing-tariffs','billing-load','billing-history','billing-registry','billing-reading-plan']){
   assert.equal((await handler(req('api='+api))).status,403);
  }
  for(const api of ['billing-save','billing-approve','billing-payment','billing-tariff-save','billing-registry-save','billing-registry-import']){
   assert.equal((await handler(req('api='+api,{}))).status,403);
  }
  for(const file of ['abonados.html','morosidad.html','panel-gestion.html']){
   assert.doesNotMatch(await (await handler(req('file='+file))).text(),/id="billing-access"/);
  }
 }
 mock({admin:true,userId:billingOwnerId});
 assert.equal((await (await handler(req('api=me'))).json()).billingAccess,true);
 assert.deepEqual(await (await handler(req('api=billing-asadas'))).json(),{asadas:[]});
 for(const file of files)assert.equal((await handler(req('file='+file))).status,200);
 for(const file of ['abonados.html','morosidad.html','panel-gestion.html']){
  assert.match(await (await handler(req('file='+file))).text(),/id="billing-access"/);
 }
});

test('cotizador de asesoría mensual se reserva a administración de Star Water',async()=>{
 const files=['propuestas-asesoria.html','propuestas-asesoria.js','advisory-proposal-pdf.js'];
 const config=fs.readFileSync('netlify.toml','utf8');
 for(const f of files){
  assert(protectedFiles.has(f));assert(!fs.existsSync('build/'+f));
  assert(config.includes('from = "/'+f+'"\n  to = "/.netlify/functions/gateway?file='+f+'"\n  status = 200\n  force = true'));
  assert.equal((await handler(req('file='+f,undefined,''))).status,f.endsWith('.html')?303:401);
  for(const role of ['Administración','Junta Directiva','Operación']){mock({role});assert.equal((await handler(req('file='+f))).status,403);}
  mock({admin:true});assert.equal((await handler(req('file='+f))).status,200);
 }
 const {normalizeAdvisory,formatFee}=await import('../private/advisory-proposal-pdf.js');
 const d=normalizeAdvisory({asadaName:' ASADA prueba ',date:'2026-11-29',duration:6,fee:250000});
 assert.equal(d.asadaName,'ASADA prueba');assert.equal(d.fee,250000);assert.match(formatFee(d.fee),/250/);
 for(const change of [{asadaName:''},{asadaName:'x'.repeat(161)},{date:'2026-02-30'},{duration:4},{fee:-1},{fee:1.001}])assert.throws(()=>normalizeAdvisory({...d,...change}));
 const workspace=fs.readFileSync('private/herramientas.html','utf8');
 assert.match(workspace,/<div id="sw-admin-home" hidden>[\s\S]*?id="sw-admin-advisory" href="\/propuestas-asesoria\.html"/);
});
