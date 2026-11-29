import test from 'node:test';
import assert from 'node:assert/strict';
import {minutesAPI,validateMinute} from '../netlify/lib/minutes.mjs';
import {allowedTools} from '../public/tools-catalog.js';
const A='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',ID='dddddddd-dddd-4ddd-addd-dddddddddddd';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const auth=(role='Administración')=>({user:{id:A},admin:false,role,asada:{id:A,name:'ASADA Ejemplo'}});
const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
const base={date:'2026-11-28',time:'10:00',type:'AyA',visitor:'Representante',subject:'Visita de prueba',place:'Oficina',notes:'Notas de reunión',participants:[],agreements:[]};
const req=(api,body)=>new Request('https://example.test/api/'+api,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)});
const deps=(who,sb,storage=async()=>{throw Error('unexpected storage');})=>({sb,storage,authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid:v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v),json,PublicError});
const fail=m=>{throw Error(m);};
test('minutes are in internal tools only; notes alone are valid',()=>{
 for(const role of ['Administración','Junta Directiva','Operación'])assert(allowedTools(auth(role)).some(t=>t.id==='minutas'&&t.areas.includes('consulta')));
 assert(!allowedTools({...auth(),external:true,modules:['agua']}).some(t=>t.id==='minutas'));
 assert.deepEqual(validateMinute(base,fail),base);
 for(const changes of [{date:'2026-02-30'},{type:'invalid'},{subject:''},{participants:[{name:''}]},{agreements:[{action:'',status:'Pendiente'}]}])assert.throws(()=>validateMinute({...base,...changes},fail));
});
test('internal users cannot read another ASADA and restricted roles cannot write',async()=>{
 const noDB=()=>{throw Error('unexpected DB');};
 await assert.rejects(minutesAPI('minutes-list',req('minutes-list?asada='+B),deps(auth(),noDB)),e=>e.status===403);
 await assert.rejects(minutesAPI('minutes-save',req('minutes-save',{payload:base}),deps(auth('Operación'),noDB)),e=>e.status===403);
 await assert.rejects(minutesAPI('minutes-asadas',req('minutes-asadas'),deps({...auth(),external:true},noDB)),e=>e.status===403);
});
test('saved notes, agreements and signed file stay scoped and versioned',async()=>{
 let row;const storageCalls=[];
 const sb=async(route,opts)=>{
  if(opts?.method==='POST'){assert.equal(opts.body.asada_id,A);row={...opts.body,id:ID,version:1,revision:1,attachments:[]};return [row];}
  assert(route.includes('asada_id=eq.'+A));
  if(opts?.method==='PATCH'){assert(route.includes('version=eq.'+row.version));row={...row,...opts.body};}
  return row?[row]:[];
 };
 const storage=async(method,path,bytes,type)=>{storageCalls.push({method,path,type});assert(path.startsWith(A+'/'+ID+'/'));return {url:'https://example.test/signed'};};
 const d=deps(auth(),sb,storage),run=(api,data)=>minutesAPI(api,req(api,data),d);
 assert.equal((await run('minutes-save',{payload:base})).status,201);
 const p={...base,participants:[{name:'Persona',role:'AyA'}],agreements:[{action:'Entregar informe',responsible:'Persona',due:'2026-12-10',status:'Pendiente'}]};
 await run('minutes-save',{id:ID,version:1,payload:p});assert.equal(row.revision,2);assert.equal(row.version,2);assert.deepEqual(row.payload,p);
 await assert.rejects(run('minutes-save',{id:ID,version:1,payload:p}),e=>e.status===409);
 const upload=body=>minutesAPI('minutes-upload',new Request('https://example.test/api/minutes-upload?id='+ID+'&version=2',{method:'POST',headers:{'Content-Type':'application/pdf'},body}),d);
 await assert.rejects(upload('invalid'),e=>e.status===400);assert.equal(storageCalls.length,0);
 await upload('%PDF-example');assert.equal(row.version,3);assert.equal(row.revision,2);assert.equal(row.attachments[0].revision,2);
 const r=await minutesAPI('minutes-file',req('minutes-file?id='+ID+'&file='+row.attachments[0].id),deps(auth('Operación'),sb,storage));
 assert.equal(r.status,302);assert.match(r.headers.get('location'),/download=Minuta-firmada/);
 assert.equal(storageCalls[1].method,'SIGN_DOWNLOAD');
 await run('minutes-save',{id:ID,version:3,payload:{...p,notes:'Updated'}});assert.equal(row.revision,3);assert.equal(row.attachments[0].revision,2);
});
test('download generates a real multipage PDF with a section for signatures',async()=>{
 const vm=await import('node:vm'),fs=await import('node:fs');
 const c={console,TextEncoder,TextDecoder,atob,btoa,navigator:{userAgent:'node'},Blob,setTimeout,clearTimeout,Uint8Array,ArrayBuffer,Intl,Date};c.window=c;c.self=c;vm.createContext(c);
 vm.runInContext(fs.readFileSync('private/assets/jspdf.umd.min.js','utf8'),c);
 let generated,filename,pages;
 const C=c.jspdf.jsPDF;c.jspdf.jsPDF=function(opts){const doc=new C({...opts,compress:false});doc.save=name=>{generated=Buffer.from(doc.output('arraybuffer'));filename=name;pages=doc.getNumberOfPages();};return doc;};
 c.asada=A;c.asadaName='ASADA Ejemplo';c.r={id:ID,revision:2,payload:{...base,notes:'Anotaciones y observaciones. '.repeat(200),participants:[{name:'Persona de prueba',role:'AyA'},{name:'Representante ASADA',role:'Administración'}]}};
 const src=fs.readFileSync('private/minutas.js','utf8');
 vm.runInContext(src.slice(src.indexOf('const dateLabel='),src.indexOf('let asada=')) + src.slice(src.indexOf('async function pdf('),src.indexOf("$('new-minute').addEventListener")),c);
 await vm.runInContext('pdf(r)',c);assert.equal(generated.subarray(0,4).toString(),'%PDF');assert.match(filename,/Minuta_2026-11-28/);assert(pages>1);const raw=generated.toString('latin1');assert.match(raw,/Firmas de las personas participantes/);assert.match(raw,/Persona de prueba/);assert.match(raw,/Representante ASADA/);
});
