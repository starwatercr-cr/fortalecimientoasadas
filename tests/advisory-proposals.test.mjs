import test from 'node:test';
import assert from 'node:assert/strict';
import {advisoryProposals} from '../netlify/lib/advisory-proposals.mjs';
import {readFileSync} from 'node:fs';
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
  const found=stored.filter(r=>(!which||r.id===which)&&(!revision||r.revision===Number(revision)));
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
