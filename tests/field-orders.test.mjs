import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldOrdersAPI,validateFieldReport,preserveFieldReport} from '../netlify/lib/field-orders.mjs';
import {readFileSync} from 'node:fs';
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',ID='cccccccc-cccc-4ccc-8ccc-cccccccccccc',U='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const who={user:{id:U},asada:{id:A,name:'ASADA Ejemplo'},role:'Administración'};
const p={date:'2026-11-28',title:'Reparar fuga',sector:'Sector de prueba',responsible:'Fontanero',due:'2026-12-01',priority:'Urgente',description:'Reparar tubería',resolution:'',state:'Pendiente'};
const report={reportedBy:'Persona de prueba',resolution:'Reparación terminada',materials:[{name:'Tubería PVC',quantity:2.5,unit:'m'}],photo:{type:'image/jpeg',data:Buffer.from([255,216,255,217]).toString('base64')}};
const request=(api,input)=>new Request('https://test/api/'+api,{method:input===undefined?'GET':'POST',headers:input===undefined?{}:{'Content-Type':'application/json'},body:input===undefined?undefined:JSON.stringify(input)});
function fixture(initialPayload=p){
 let row={id:ID,asada_id:A,version:1,payload:{...initialPayload},updated_by:U};const calls=[],photos=[];
 const sb=async(route,opts)=>{calls.push(route);const q=new URL('https://test'+route).searchParams;
 if(route.startsWith('/rest/v1/asadas'))return [{id:A,name:'ASADA Ejemplo'}];
 if(q.has('asada_id')&&q.get('asada_id')!=='eq.'+A)return [];
 if(q.has('payload->>fieldTokenHash')&&q.get('payload->>fieldTokenHash')!=='eq.'+row.payload.fieldTokenHash)return [];
 if(q.has('version')&&q.get('version')!=='eq.'+row.version)return [];
 if(opts?.method==='PATCH'){row={...row,...opts.body};return [row];}return [row];};
 const storage=async(method,path,bytes,type)=>{photos.push({method,path,type});assert(path.startsWith(A+'/'+ID+'/'));return {url:'https://storage.example/signed'};};
 const deps={authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid:v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v),json:(d,status=200)=>Response.json(d,{status}),PublicError,sb,storage};
 const call=(api,input,auth=who)=>fieldOrdersAPI(api.split('?')[0],request(api,input),{...deps,authorized:async()=>{if(auth===null)throw Error('public route should not require session');return auth;}});
 return {call,row:()=>row,calls,photos};
}
test('shared link is hashed, public view contains only order, progress and report close link',async()=>{
 const f=fixture(),share=await (await f.call('field-order-share',{asada:A,id:ID,version:1})).json(),token=new URL(share.url).hash.slice(1);
 assert.equal(token.length,43);assert.notEqual(f.row().payload.fieldTokenHash,token);assert.equal(f.row().payload.fieldTokenHash.length,64);
 const check=await (await f.call('field-order-check',{token},null)).json();assert.equal(check.title,p.title);assert(!('id' in check));assert(!('fieldTokenHash' in check));assert(!('asada_id' in check));assert.equal(check.received,false);
 const received=await (await f.call('field-order-progress',{token,version:check.version,step:'received'},null)).json();assert(received.received);
 const started=await (await f.call('field-order-progress',{token,version:received.version,step:'started'},null)).json();assert(started.started);assert.equal(started.state,'En proceso');
 await assert.rejects(f.call('field-order-finish',{token,version:received.version,...report},null),e=>e.status===409);
 assert.equal((await f.call('field-order-finish',{token,version:started.version,...report},null)).status,200);assert.equal(f.row().payload.state,'Terminada');assert.deepEqual(f.row().payload.fieldMaterials,report.materials);assert.equal(f.row().payload.resolution,report.resolution);assert.equal(f.row().payload.fieldTokenHash,'');
 await assert.rejects(f.call('field-order-check',{token},null),e=>e.status===410);
 assert.equal((await f.call('field-order-photo?asada='+A+'&id='+ID)).status,302);
 await f.call('field-order-review',{asada:A,id:ID,version:f.row().version});assert(f.row().payload.fieldReviewedAt);
});
test('revocation, scope and permission checks preserve private staff workflow',async()=>{
 const f=fixture();await assert.rejects(f.call('field-order-share',{asada:B,id:ID,version:1}),e=>e.status===403);
 await assert.rejects(f.call('field-order-share',{asada:A,id:ID,version:1},{...who,role:'Operación'}),e=>e.status===403);
 const d=await (await f.call('field-order-share',{asada:A,id:ID,version:1})).json(),token=new URL(d.url).hash.slice(1);
 await f.call('field-order-revoke',{asada:A,id:ID,version:2});
 await assert.rejects(f.call('field-order-check',{token},null),e=>e.status===410);
});
test('an unassigned availability visit cannot be shared with a plumber',async()=>{
 const f=fixture({...p,needsScheduling:true,responsible:'Pendiente de asignar'});
 await assert.rejects(f.call('field-order-share',{asada:A,id:ID,version:1}),e=>e.status===409);
});
test('description required, materials and photo optional, malformed inputs rejected',()=>{
 const fail=m=>{throw Error(m);};assert.equal(validateFieldReport({...report,photo:null,materials:[]},fail).photo,null);
 for(const c of [{resolution:''},{materials:[{name:'PVC',quantity:0,unit:'m'}]},{photo:{type:'image/jpeg',data:'YWJj'}}])assert.throws(()=>validateFieldReport({...report,...c},fail));
 const old={...p,fieldMaterials:report.materials,fieldPhoto:{path:'x'},fieldTokenHash:'hashed',fieldExpiresAt:'date'};const updated=preserveFieldReport({...p},old);assert.deepEqual(updated.fieldMaterials,report.materials);assert.equal(updated.fieldTokenHash,'');
});
test('mobile form has optional image and materials and no platform sign-in',()=>{
 const html=readFileSync('public/orden-de-trabajo.html','utf8');assert.match(html,/type="file" name="photo"/);assert.match(html,/Materiales utilizados \(opcional\)/);assert.match(html,/noindex,nofollow/);assert(!html.includes('acceso.html'));
 const page=readFileSync('private/panel-gestion.js','utf8');assert.match(page,/Compartir orden por WhatsApp/);assert.match(page,/data-field-review/);assert.match(page,/Descargar fotografía/);
});
