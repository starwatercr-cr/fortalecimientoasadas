import test from 'node:test';
import assert from 'node:assert/strict';
import {advisoryProposals} from '../netlify/lib/advisory-proposals.mjs';
import {readFileSync} from 'node:fs';
import {normalizeCommercial,totals} from '../private/commercial-quote-model.js';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const uuid=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v),json=(d,status=200)=>Response.json(d,{status});
const proposal={asadaName:'ASADA de prueba',date:'2026-11-29',duration:6,fee:150000};
const pdf=Buffer.from('%PDF-1.7\n'+'a'.repeat(200)+'\n%%EOF').toString('base64');
const pdf2=Buffer.from('%PDF-1.7\n'+'b'.repeat(200)+'\n%%EOF').toString('base64');
const deps=(who,sb)=>({authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid,json,PublicError,sb});
const req=(api,input)=>new Request('https://example.test/api/advisory-proposal-'+api,{method:input===undefined?'GET':'POST',body:input===undefined?undefined:JSON.stringify(input)});
const call=(api,input,d)=>advisoryProposals('advisory-proposal-'+api.split('?')[0],req(api,input),d);
test('advisory proposals remain accessible only to Star Water administrators',async()=>{
 const nope=()=>{throw Error('No database access for these roles');};
 for(const who of [{admin:false,role:'Administración'},{admin:false,role:'Junta Directiva'},{admin:false,role:'Operación'},{admin:true,external:true}]){
  for(const api of ['list','file','save','delete'])await assert.rejects(call(api,api==='save'||api==='delete'?{}:undefined,deps(who,nope)),e=>e.status===403);
 }
 await assert.rejects(call('list',undefined,deps({admin:true,termsPending:true},nope)),e=>e.status===428);
 assert.match(readFileSync('netlify/functions/gateway.mjs','utf8'),/api\.startsWith\('advisory-proposal-'\).*advisoryProposals/);
});
test('save stores exact document, retries do not duplicate, edit and delete are revision guarded',async()=>{
 const stored=[],calls=[];
 const sb=async(route,opts)=>{
  calls.push({route,opts});const target=new URL('https://example.test'+route),q=target.searchParams,which=q.get('id')?.slice(3),revision=q.get('revision')?.slice(3);
  const kind=q.get('payload->>kind');if(opts?.method!=='POST')assert(['eq.platform','is.null'].includes(kind));const found=stored.filter(r=>(!which||r.id===which)&&(!revision||r.revision===Number(revision))&&(kind==='eq.platform'?r.payload.kind==='platform':r.payload.kind==null));
  if(opts?.method==='POST'){const r={...opts.body,created_at:'2026-11-29T12:00:00Z'};stored.push(r);return [r];}
  if(opts?.method==='PATCH'){assert(which&&revision);found.forEach(r=>Object.assign(r,opts.body));return found;}
  if(opts?.method==='DELETE'){assert(which&&revision);found.forEach(r=>stored.splice(stored.indexOf(r),1));return found;}
  return found.map(r=>Object.fromEntries(q.get('select').split(',').map(k=>[k,r[k]])));
 };
 const admin=deps({admin:true,user:{id:other}},sb),save={id,revision:null,proposal,pdf};
 await assert.rejects(call('save',{...save,pdf:'invalid'},admin),e=>e.status===400);
 assert.equal((await call('save',save,admin)).status,201);
 assert.equal((await call('save',save,admin)).status,200);assert.equal(stored.length,1);
 assert.equal(stored[0].revision,1);assert.equal(stored[0].payload.fee,150000);
 const list=await (await call('list',undefined,admin)).json();assert.equal(list.rows.length,1);assert(!('pdf_base64' in list.rows[0]));
 const platformSave={id:other,revision:null,proposal:{...proposal,duration:1,fee:80000},pdf:pdf2};
 assert.equal((await call('save?kind=platform',platformSave,admin)).status,201);
 assert.equal(stored.length,2);
 const platformList=await(await call('list?kind=platform',undefined,admin)).json();
 assert.equal(platformList.rows.length,1);assert.equal(platformList.rows[0].payload.kind,'platform');
 assert.equal((await(await call('list',undefined,admin)).json()).rows.length,1);
 await assert.rejects(call('file?id='+other,undefined,admin),e=>e.status===404);
 await assert.rejects(call('file?id='+id+'&kind=platform',undefined,admin),e=>e.status===404);
 assert.match((await call('file?id='+other+'&kind=platform',undefined,admin)).headers.get('content-disposition'),/Propuesta_alquiler_plataforma/);
 await assert.rejects(call('save',{...platformSave,revision:1},admin),e=>e.status===409||e.status===400);
 await assert.rejects(call('delete',{id:other,revision:1,confirm:true},admin),e=>e.status===409);
 await assert.rejects(call('delete?kind=platform',{id,revision:1,confirm:true},admin),e=>e.status===409);
 assert.equal((await call('delete?kind=platform',{id:other,revision:1,confirm:true},admin)).status,200);
 const file=await call('file?id='+id,undefined,admin);assert.equal(file.headers.get('content-type'),'application/pdf');assert.equal(Buffer.from(await file.arrayBuffer()).toString('base64'),pdf);
 const edit={...save,revision:1,proposal:{...proposal,fee:250000},pdf:pdf2};
 const edited=await(await call('save',edit,admin)).json();assert.equal(edited.row.id,id);assert.equal(edited.row.revision,2);assert.equal(stored.length,1);assert.equal(stored[0].pdf_base64,pdf2);
 await assert.rejects(call('save',edit,admin),e=>e.status===409);
 await assert.rejects(call('delete',{id,revision:2,confirm:false},admin),e=>e.status===400);
 await assert.rejects(call('delete',{id,revision:1,confirm:true},admin),e=>e.status===409);
 assert.equal((await call('delete',{id,revision:2,confirm:true},admin)).status,200);assert.equal(stored.length,0);
 await assert.rejects(call('file?id='+id,undefined,admin),e=>e.status===404);
 assert(calls.every(c=>c.route.startsWith('/rest/v1/advisory_proposals?')));
});

test('platform proposal uses the existing administrator-only route, keeps price editable and preserves advisory defaults',async()=>{
 const {normalizeAdvisory}=await import('../private/advisory-proposal-pdf.js');
 assert.equal(normalizeAdvisory({...proposal,kind:'platform',duration:1}).kind,'platform');
 assert.throws(()=>normalizeAdvisory({...proposal,kind:'platform',fee:0}));
 assert.throws(()=>normalizeAdvisory({...proposal,duration:1}));
 assert(!('kind' in normalizeAdvisory(proposal)));
 const html=readFileSync('private/herramientas.html','utf8');
 assert.match(html,/<div id="sw-admin-home" hidden>[\s\S]*?href="\/propuestas-asesoria\.html\?tipo=plataforma"/);
});

test('el catálogo comercial usa códigos únicos y protege la edición por revisión',async()=>{
 const catalog=new Map();
 const sb=async(route,options)=>{
  const {pathname,searchParams}=new URL('https://example.test'+route);
  assert.equal(pathname,'/rest/v1/commercial_catalog');
  const code=searchParams.get('code')?.slice(3);
  if(options?.method==='POST'){
   assert.equal(searchParams.get('on_conflict'),'code');
   assert.match(options.prefer,/ignore-duplicates/);
   if(catalog.has(options.body.code))return [];
   const item={...options.body,revision:1};catalog.set(item.code,item);return [item];
  }
  const current=catalog.get(code);
  if(options?.method==='PATCH'){
   if(!current||searchParams.get('revision')!=='eq.'+current.revision)return [];
   catalog.set(code,options.body);return [options.body];
  }
  return current?[current]:[];
 };
 const item={code:'med-001',name:'Medidor de ½″ para agua potable',type:'Producto',unit:'unidad',price:20000,tax:13};
 const admin=deps({admin:true},sb);
 const save='catalog?kind=commercial',lookup=save+'&code=med-001';
 const input={item,revision:null};
 for(const who of [{admin:false,role:'Administración'},{admin:true,external:true}]){
  const unauthorized=deps(who,()=>{throw Error('El catálogo es privado.');});
  await assert.rejects(call(lookup,undefined,unauthorized),e=>e.status===403);
  await assert.rejects(call(save,input,unauthorized),e=>e.status===403);
 }
 await assert.rejects(call(lookup,undefined,admin),e=>e.status===404);
 assert.equal((await call(save,input,admin)).status,201);
 await assert.rejects(call(save,input,admin),e=>e.status===409);
 const {item:saved}=await (await call(lookup,undefined,admin)).json();
 assert.equal(saved.code,'MED-001');assert.equal(saved.price,20000);
 assert.equal(saved.revision,1);
 const edit={item:{...item,price:21500,tax:0},revision:1};
 assert.equal((await call(save,edit,admin)).status,200);
 await assert.rejects(call(save,edit,admin),e=>e.status===409);
 const {item:updated}=await (await call(lookup,undefined,admin)).json();
 assert.equal(updated.revision,2);assert.equal(updated.price,21500);assert.equal(updated.tax,0);
});

test('un producto con existencias no se convierte en servicio',async()=>{
 const item={code:'MED-001',name:'Medidor',type:'Servicio',unit:'servicio',price:20000,tax:13};let updated=false;
 const sb=async(route,options)=>{if(route.startsWith('/rest/v1/starwater_inventory?'))return [{stock:3}];if(options?.method==='PATCH')updated=true;return [];};
 await assert.rejects(call('catalog?kind=commercial',{item,revision:1},deps({admin:true},sb)),e=>e.status===409);
 assert.equal(updated,false);
});

test('la cotización conserva el código y aplica el IVA por línea, incluidas las líneas antiguas',()=>{
 const item={name:'Medidor de agua',type:'Producto',unit:'unidad',price:20000,quantity:1,tax:13};
 const quote={name:'Cliente de prueba',date:'2026-12-05',validity:15,items:[item,{...item,code:'med-001',tax:0}]};
 const result=normalizeCommercial(quote,'SW-1000');
 assert.equal(Object.hasOwn(result.items[0],'code'),false);
 assert.equal(result.items[1].code,'MED-001');
 assert.deepEqual(totals(result.items),{subtotal:40000,tax:2600,total:42600});
 assert.deepEqual(normalizeCommercial(result,result.reference),result);
});

test('la lista comercial filtra por código o nombre y pagina dentro del acceso administrador',async()=>{
 const route='catalog?kind=commercial&q='+encodeURIComponent('MED-001, ½″')+'&offset=30';
 const check=async path=>{
  const {pathname,searchParams:q}=new URL('https://example.test'+path);
  assert.equal(pathname,'/rest/v1/commercial_catalog');
  assert.equal(q.get('order'),'code.asc');
  assert.equal(q.get('offset'),'30');
  assert.equal(q.get('limit'),'31');
  assert.equal(q.get('or'),'(code.ilike."%MED-001, ½″%",name.ilike."%MED-001, ½″%")');
  return Array.from({length:31},(_,i)=>({code:'MED-'+String(i).padStart(3,'0')}));
 };
 const admin=deps({admin:true},check);
 const response=await call(route,undefined,admin);
 const result=await response.json();
 assert.equal(result.items.length,30);
 assert.equal(result.hasMore,true);
 await assert.rejects(call(route,undefined,deps({admin:false},()=>assert.fail('El catálogo es privado.'))),e=>e.status===403);
 await assert.rejects(call('catalog?kind=commercial&offset=-1',undefined,admin),e=>e.status===400);
});
