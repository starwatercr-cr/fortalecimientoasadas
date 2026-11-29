import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {diagnosticsAPI,validateDiagnostic,validateSignatures} from '../netlify/lib/diagnostics.mjs';
const M=globalThis.AsadaDiagnostic,A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',U='cccccccc-cccc-4ccc-8ccc-cccccccccccc',E='dddddddd-dddd-4ddd-8ddd-dddddddddddd',F='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',P='ffffffff-ffff-4fff-8fff-ffffffffffff';
const asadas=[{id:A,name:'ASADA A'},{id:B,name:'ASADA B'}],png='data:image/png;base64,'+readFileSync('tests/fixtures/letterhead.png').toString('base64');
const payload=(role='Junta Directiva',value='1',date='2026-11-29')=>({modelVersion:M.version,meta:{asada:'ASADA A',date,role,evaluator:'Persona evaluadora',evaluatorRole:'Asesoría',interviewee:'Persona entrevistada',intervieweeRole:'Presidencia'},answers:Object.fromEntries(M.forRole(role).questions.map(q=>[q.id,{value}])),notes:{0:'Observación registrada.'}});
const fail=m=>{throw Error(m);};
class PublicError extends Error{constructor(status,msg){super(msg);this.status=status;}}
function harness(){
 let who={admin:false,external:false,role:'Administración',asada:asadas[0],user:{id:U}},rows=[],prospects=[],files=[],calls=[];
 const response=r=>({...r,signature_count:Object.keys(r.signatures||{}).length,attachment_count:(r.attachments||[]).length});
 const deps={PublicError,uuid:s=>typeof s==='string'&&/^[0-9a-f-]{36}$/.test(s),json:(v,status=200)=>Response.json(v,{status}),authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),storage:async(method,path,bytes,type)=>{files.push({method,path,bytes,type});if(method==='SIGN_DOWNLOAD')return {url:'https://storage.example/signed'};},sb:async(route,opt={})=>{
  const u=new URL('https://db'+route),q=u.searchParams;calls.push([route,opt.method]);
  const db=u.pathname.endsWith('/asadas')?asadas:u.pathname.endsWith('/diagnostic_prospects')?prospects:rows;
  if(opt.method==='POST'){let r={...opt.body};if(db===rows)r=response({...r,version:1,attachments:[],created_at:'2026-11-29T12:00:00Z'});db.push(r);return [r];}
  let filtered=db.filter(r=>['id','asada_id','prospect_id','version'].every(k=>!q.has(k)||q.get(k)==='eq.'+String(r[k])));
  if(opt.method==='PATCH'){filtered.forEach(r=>Object.assign(r,response({...r,...opt.body})));return filtered;}
  if(q.get('select')&&q.get('select')!=='*')filtered=filtered.map(r=>Object.fromEntries(q.get('select').split(',').map(k=>[k,r[k]])));
  return filtered;
 }};
 const call=(route,input,options={})=>diagnosticsAPI(route.split('?')[0],new Request('https://site/api/'+route,input===undefined?{}:{method:'POST',headers:options.headers||{'content-type':'application/json'},body:options.raw?input:JSON.stringify(input)}),deps);
 return {call,rows,prospects,files,calls,who:v=>who={...who,...v}};
}
test('Servidor valida las 40 respuestas, calcula línea base y conserva el instrumento completo sin aceptar calificaciones del cliente',()=>{
 const p=payload();const d=validateDiagnostic({...p,score:100,result:{score:100}},{name:'ASADA A',asadaId:A},fail);assert.equal(d.score,33);assert.equal(d.coverage,100);assert.equal(d.payload.result.rows.length,40);assert.equal(d.payload.meta.asadaId,A);
 const missing={...p,answers:{...p.answers}};delete missing.answers[M.forRole('Junta Directiva').questions[0].id];assert.throws(()=>validateDiagnostic(missing,{name:'ASADA A',asadaId:A},fail));
 const q=M.forRole('Junta Directiva').questions.find(q=>q.allowNA);assert.throws(()=>validateDiagnostic({...p,answers:{...p.answers,[q.id]:{value:'na',reason:''}}},{name:'ASADA A',asadaId:A},fail));
 assert.throws(()=>validateDiagnostic({...p,modelVersion:2},{name:'ASADA A',asadaId:A},fail));assert.throws(()=>validateSignatures({evaluator:'data:image/png;base64,YQ=='},fail));
});
test('Guarda una evaluación por ID; lista resumida, detalle completo, dos firmas inmutables y adjunto firmado privado',async()=>{
 const h=harness(),input={id:E,asada:A,payload:payload(),signatures:{evaluator:png}};
 const saved=await (await h.call('diagnostic-save',input)).json();assert.equal(saved.record.score,33);assert.equal(saved.record.signature_count,1);
 await h.call('diagnostic-save',input);assert.equal(h.rows.length,1);
 await assert.rejects(h.call('diagnostic-save',{...input,payload:payload('Junta Directiva','3')}),e=>e.status===409);
 const list=await (await h.call('diagnostic-list?asada='+A)).json();assert.equal(list.rows.length,1);assert.equal(list.rows[0].payload,undefined);assert.equal(list.rows[0].signature_count,1);
 const detail=await (await h.call('diagnostic-detail?asada='+A+'&id='+E)).json();assert.equal(detail.record.payload.result.rows.length,40);
 const signed=await (await h.call('diagnostic-signatures',{asada:A,id:E,version:1,signatures:{interviewee:png}})).json();assert.equal(signed.record.signature_count,2);assert.equal(signed.record.version,2);
 await assert.rejects(h.call('diagnostic-signatures',{asada:A,id:E,version:2,signatures:{evaluator:png.replace(/=+$/,'')}}),e=>e.status===409||e.status===400);
 const pdf=new Uint8Array(Buffer.from('%PDF-1.4\nfixture'));
 const attached=await (await h.call('diagnostic-upload?asada='+A+'&id='+E+'&version=2',pdf,{raw:true,headers:{'content-type':'application/pdf'}})).json();assert.equal(attached.record.attachment_count,1);assert.equal(attached.record.version,3);assert.equal(attached.record.payload.result.score,33);assert.equal(attached.record.signature_count,2);
 const file=attached.record.attachments[0];assert(file.path.startsWith('asada/'+A+'/'+E+'/'));const download=await h.call('diagnostic-file?asada='+A+'&id='+E+'&file='+file.id);assert.equal(download.status,302);assert.equal(h.files.at(-1).method,'SIGN_DOWNLOAD');
 await assert.rejects(h.call('diagnostic-upload?asada='+A+'&id='+E+'&version=1',pdf,{raw:true,headers:{'content-type':'application/pdf'}}),e=>e.status===409);
 await assert.rejects(h.call('diagnostic-upload?asada='+A+'&id='+E+'&version=3',new Uint8Array([0,1,2]),{raw:true,headers:{'content-type':'application/pdf'}}),e=>e.status===400);
});
test('No permite leer, firmar ni descargar información de otra ASADA ni prospectos a roles no autorizados',async()=>{
 const h=harness();await h.call('diagnostic-save',{id:E,asada:A,payload:payload()});h.who({asada:asadas[1]});
 for(const [route,input] of [['diagnostic-list?asada='+A,undefined],['diagnostic-detail?asada='+A+'&id='+E,undefined],['diagnostic-signatures',{asada:A,id:E,version:1,signatures:{evaluator:png}}],['diagnostic-file?asada='+A+'&id='+E+'&file='+F,undefined]])await assert.rejects(h.call(route,input),e=>e.status===403);
 await assert.rejects(h.call('diagnostic-detail?asada='+B+'&id='+E),e=>e.status===404);
 h.who({asada:asadas[0],external:true});await assert.rejects(h.call('diagnostic-list?asada='+A),e=>e.status===403);h.who({external:false,role:'Operación'});await assert.rejects(h.call('diagnostic-list?asada='+A),e=>e.status===403);
});
test('Star Water puede conservar evaluaciones de prospectos aislados y compararlas por perspectiva y versión',async()=>{
 const h=harness();h.who({admin:true,asada:null,role:'Star Water'});const p=payload();p.meta.asada='ASADA Prospecto';
 const x=await (await h.call('diagnostic-save',{id:E,prospect:P,newProspect:true,payload:p})).json();assert.equal(x.record.asada_id,null);assert.equal(x.record.prospect_id,P);assert.equal(h.prospects.length,1);
 const p2=payload('Junta Directiva','3','2026-11-30');p2.meta.asada='ASADA Prospecto';const y=await (await h.call('diagnostic-save',{id:F,prospect:P,payload:p2})).json();assert.equal(h.prospects.length,1);
 const c=M.compareAssessments(x.record,y.record);assert.equal(c.delta,67);assert.equal(c.areas.length,10);assert.equal(M.compareAssessments(x.record,{...y.record,perspective:'Administración'}),null);assert.equal(M.compareAssessments(x.record,{...y.record,model_version:4}),null);
 assert.equal(M.compareAssessments(y.record,x.record).base.id,E);
 h.who({admin:false,role:'Administración',asada:asadas[0]});await assert.rejects(h.call('diagnostic-list?prospect='+P),e=>e.status===403);
});
