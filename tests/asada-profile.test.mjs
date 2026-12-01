import test from 'node:test';import assert from 'node:assert/strict';import {profileAPI,validateProfile} from '../netlify/lib/asada-profile.mjs';import {identityDraft,profileReport} from '../private/asada-profile-model.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',U='33333333-3333-4333-8333-333333333333',D='44444444-4444-4444-8444-444444444444';class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const data={name:'ASADA Brasilito',users:0,population:null,pipeKm:12.25,who:'las familias de la comunidad',service:'brindar agua potable',commitment:'cuidar las fuentes',future:'mejorar la continuidad del servicio',principles:'Transparencia: informar sobre el uso de los recursos.'};
function fixture(role='Administración'){let row=null,race=false,stored=null,docs=[],signedSize=0,signedType='application/pdf';const sb=async(path,o={})=>{const u=new URL('https://test'+path);assert.equal(u.searchParams.get('asada_id')||('eq.'+o.body?.asada_id),'eq.'+A);if(path.startsWith('/rest/v1/asada_profiles')){if(o.method==='POST'){row={...o.body,version:1};return [row];}if(o.method==='PATCH'){if(race)return [];row={...row,...o.body};return [row];}return row?[row]:[];}if(path.startsWith('/rest/v1/asada_documents')){if(o.method==='POST'){docs.push({...o.body,id:D});return [docs.at(-1)];}return docs.filter(x=>!u.searchParams.get('id')||u.searchParams.get('id')==='eq.'+x.id);}if(path.startsWith('/rest/v1/asada_profile_changes'))return [];throw Error(path);};const deps={sb,authorized:async()=>({role,asada:{id:A,name:'ASADA'},user:{id:U},admin:false}),sessionToken:()=>'',body:r=>r.json(),uuid:s=>/^[\da-f-]{36}$/.test(s||''),json:x=>x,PublicError,uploadSecret:'test-secret',profileStorage:async(method,path,bytes)=>{assert.ok(path.startsWith(A+'/'));stored={method,path,bytes};if(method==='SIGN_UPLOAD')return {url:'https://storage.example/upload'};if(method==='INFO')return {metadata:{size:signedSize,mimetype:signedType}};if(method==='SIGN_DOWNLOAD')return {url:'https://storage.example/download'};return Buffer.from('%PDF-test');}};
 const call=(api,p={},method='POST')=>profileAPI(api,new Request('https://test/api/'+api+(method==='GET'?'?'+new URLSearchParams(p):''),{method,...(method==='POST'?{body:JSON.stringify(p)}:{})}),deps);
 return {call,deps,row:()=>row,race:()=>race=true,stored:()=>stored,uploaded:(size,type='application/pdf')=>{signedSize=size;signedType=type;}};}
test('Nuestra ASADA conserva desconocido, distingue cero y valida aprobación',()=>{const p=validateProfile(data,m=>{throw Error(m);});assert.equal(p.users,0);assert.equal(p.population,null);assert.equal(p.identityStatus,'Borrador');assert.throws(()=>validateProfile({...data,users:1.5},m=>{throw Error(m);}));assert.throws(()=>validateProfile({...data,identityStatus:'Aprobado'},m=>{throw Error(m);}));const draft=identityDraft(data);assert.equal(draft.identityStatus,'Borrador');assert.ok(draft.mission.includes('familias'));assert.equal(draft.values,data.principles);assert.throws(()=>identityDraft({...data,who:''}));assert.ok(profileReport(p).sections[0][1].some(([l,v])=>l==='Servicios o abonados activos'&&v==='0'));});
test('Nuestra ASADA guarda por entidad y rechaza conflictos de versión',async()=>{const f=fixture();await f.call('profile-save',{asada:A,version:0,payload:data});assert.equal(f.row().asada_id,A);assert.equal(f.row().updated_by,U);await assert.rejects(f.call('profile-save',{asada:A,version:0,payload:data}),e=>e.status===409);await f.call('profile-save',{asada:A,version:1,payload:{...data,president:'Nueva presidencia'}});assert.equal(f.row().version,2);f.race();await assert.rejects(f.call('profile-save',{asada:A,version:2,payload:data}),e=>e.status===409);await assert.rejects(f.call('profile-data',{asada:B},'GET'),e=>e.status===403);});
test('Operación consulta ficha pero no modifica ni descarga contratos',async()=>{const f=fixture('Operación');assert.equal((await f.call('profile-data',{asada:A},'GET')).canEdit,false);await assert.rejects(f.call('profile-save',{asada:A,version:0,payload:data}),e=>e.status===403);await assert.rejects(f.call('profile-file',{asada:A,id:D},'GET'),e=>e.status===403);await assert.rejects(f.call('profile-history',{asada:A},'GET'),e=>e.status===403);});
test('Documentos privados validan contenido y vigencia y se descargan por ASADA',async()=>{const f=fixture('Junta Directiva'),q=new URLSearchParams({asada:A,name:'Contrato',category:'Contrato con Star Water',start:'2026-01-01',end:'2026-12-31'});const request=bytes=>new Request('https://test/api/profile-upload?'+q,{method:'POST',headers:{'Content-Type':'application/pdf'},body:bytes});await assert.rejects(profileAPI('profile-upload',request('archivo falso'),f.deps));await profileAPI('profile-upload',request('%PDF-1.7\narchivo'),f.deps);assert.ok(f.stored().path.startsWith(A+'/'));const r=await f.call('profile-file',{asada:A,id:D},'GET');assert.equal(r.headers.get('cache-control'),'no-store, private');assert.ok(r.headers.get('content-disposition').includes('attachment'));await assert.rejects(f.call('profile-file',{asada:B,id:D},'GET'),e=>e.status===403);q.set('end','2025-01-01');await assert.rejects(profileAPI('profile-upload',request('%PDF-1.7'),f.deps));});

test('Estudios grandes usan carga privada firmada y solo se registran tras verificar el archivo',async()=>{
 const f=fixture('Junta Directiva'),size=12*1024*1024;
 const init=await f.call('profile-upload-init',{asada:A,name:'Estudio 2026',category:'Estudio técnico',size,type:'application/pdf'});
 assert.equal(init.url,'https://storage.example/upload');assert.equal(f.stored().method,'SIGN_UPLOAD');
 await assert.rejects(f.call('profile-upload-complete',{asada:A,receipt:init.receipt}),e=>e.status===400);
 f.uploaded(size);
 const completed=await f.call('profile-upload-complete',{asada:A,receipt:init.receipt});
 assert.equal(completed.document.category,'Estudio técnico');assert.equal(completed.document.size,size);
 const download=await f.call('profile-file',{asada:A,id:D},'GET');
 assert.equal(download.status,302);assert.ok(download.headers.get('location').startsWith('https://storage.example/download?download='));
 await assert.rejects(f.call('profile-upload-complete',{asada:B,receipt:init.receipt}),e=>e.status===403);
 await assert.rejects(f.call('profile-upload-init',{asada:A,name:'Grande',category:'Estudio técnico',size:41*1024*1024,type:'application/pdf'}),e=>e.status===400);
});
test('PDF contable puede archivarse independientemente de cifras y con fecha de corte válida',async()=>{
 const f=fixture('Junta Directiva'),size=1024*1024,data={asada:A,name:'Estado financiero 2026',category:'Estado financiero',start:'2026-12-31',size,type:'application/pdf'};
 await assert.rejects(f.call('profile-upload-init',{...data,start:null}),e=>e.status===400);
 await assert.rejects(f.call('profile-upload-init',{...data,type:'image/png'}),e=>e.status===400);
 const init=await f.call('profile-upload-init',data);f.uploaded(size);
 const completed=await f.call('profile-upload-complete',{asada:A,receipt:init.receipt});assert.equal(completed.document.category,'Estado financiero');assert.equal(completed.document.start_date,'2026-12-31');
});

test('archivo institucional pagina por fecha e ID y mantiene el alcance de ASADA',async()=>{
 const f=fixture(),seen=[];
 const created_at='2026-11-24T12:00:00.000123+00:00';
 const rows=Array.from({length:101},(_,i)=>({created_at,id:'11111111-1111-4111-8111-'+String(101-i).padStart(12,'0')}));
 f.deps.sb=async path=>{
  const url=new URL(path,'https://test');
  assert.equal(url.searchParams.get('asada_id'),'eq.'+A);
  if(url.pathname.endsWith('asada_profiles'))return [];
  assert.ok(url.pathname.endsWith('asada_documents'));
  assert.equal(url.searchParams.get('order'),'created_at.desc,id.desc');
  assert.equal(url.searchParams.get('limit'),'101');
  seen.push(url);
  return seen.length===1?rows:rows.slice(100);
 };
 const first=await f.call('profile-data',{asada:A},'GET');
 assert.equal(first.documents.length,100);
 const next=await f.call('profile-documents',{asada:A,cursor:first.documentsNext},'GET');
 assert.deepEqual(next,{documents:rows.slice(100),documentsNext:null});
 assert.equal(seen[1].searchParams.get('or'),'(created_at.lt.'+created_at+',and(created_at.eq.'+created_at+',id.lt.'+rows[99].id+'))');
 await assert.rejects(f.call('profile-documents',{asada:A,cursor:'otro cursor'},'GET'),e=>e.status===400);
 await assert.rejects(f.call('profile-documents',{asada:B,cursor:first.documentsNext},'GET'),e=>e.status===403);
 await assert.rejects(fixture('Operación').call('profile-documents',{asada:A,cursor:first.documentsNext},'GET'),e=>e.status===403);
});
