import test from 'node:test';
import assert from 'node:assert/strict';
import {technicalStudies,validateQuote} from '../netlify/lib/technical-studies.mjs';
import {allowedTools} from '../public/tools-catalog.js';
const A='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',D='dddddddd-dddd-4ddd-addd-dddddddddddd',P='eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const uuid=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
const auth=role=>({user:{id:A},admin:role==='Star Water',role,asada:{id:A,name:'ASADA de prueba'}});
const request=(api,data)=>new Request('https://solucionesstarwater.com/api/'+api,{method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data)});
const base={asadaName:'ASADA Ejemplo',contact:'Contacto de prueba',email:'ejemplo@example.test',location:'Costa Rica',purpose:'Planificación de inversiones',accept:true,users:100,conductionKm:2.5,distributionKm:4,tanks:2,sources:1,hydrants:0,microPercent:100,macroCount:1,aforos:'Sí',analysis:'No',micro:'Sí',macro:'Sí',attachment:Buffer.from('%PDF-ejemplo').toString('base64'),attachmentType:'application/pdf'};
const fail=m=>{throw Error(m);};
const deps=(who,sb)=>({sb,authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid,json,PublicError,profileStorage:async()=>({url:'https://example.test/archivo'})});
test('study tool is present in all internal ASADA profiles but not external restricted profiles',()=>{
 for(const role of ['Administración','Junta Directiva','Operación'])assert(allowedTools(auth(role)).some(t=>t.id==='study'));
 assert(!allowedTools({...auth('Operación'),external:true,modules:['agua']}).some(t=>t.id==='study'));
});
test('quotation validates all required fields and rejects malformed attachments and counts',()=>{
 const d=validateQuote(base,fail);assert.equal(d.details.conductionKm,2.5);assert.equal(d.details.hydrants,0);assert.equal(d.attachment_name,'Datos-ASADA.pdf');
 for(const change of [{attachment:''},{attachment:Buffer.from('wrong').toString('base64')},{users:-1},{microPercent:110},{accept:false},{purpose:''},{website:'spam'}])assert.throws(()=>validateQuote({...base,...change},fail));
});
test('ASADA users cannot create or list invitations and cannot view another ASADA',async()=>{
 const noDB=()=>{throw Error('must not use DB');},d=deps(auth('Administración'),noDB);
 await assert.rejects(technicalStudies('study-quote-new',request('study-quote-new',{label:'Test'}),d),e=>e.status===403);
 await assert.rejects(technicalStudies('study-data',request('study-data?asada='+B),d),e=>e.status===403);
});
test('link uses the same document ID and same-tenant project with optimistic locking',async()=>{
 const calls=[];const sb=async(route,opts)=>{calls.push({route,opts});if(route.startsWith('/rest/v1/asada_documents'))return [{id:D,filename:'Estudio.pdf',type:'application/pdf'}];if(opts?.method==='PATCH')return [{id:P}];return [{id:P,payload:{title:'Tanque',documents:[]},version:4}];};
 const r=await technicalStudies('study-link',request('study-link',{asada:A,document:D,project:P,link:true}),deps(auth('Junta Directiva'),sb));assert.equal(r.status,200);
 assert(calls.every(x=>x.route.includes('asada_id=eq.'+A)));
 assert(calls[2].route.includes('version=eq.4'));assert.deepEqual(calls[2].opts.body.payload.documents,[{id:D,name:'Estudio.pdf',type:'application/pdf',category:'Estudio técnico'}]);
 await assert.rejects(technicalStudies('study-link',request('study-link',{asada:A,document:D,project:P,link:true}),deps(auth('Operación'),()=>{throw Error('must not write');})),e=>e.status===403);
});
test('only an admin issues a random single-use quote link; public submit stores attachment once',async()=>{
 let record;const calls=[];const sb=async(route,opts)=>{calls.push({route,opts});if(opts?.method==='POST'){record={...opts.body,id:D};return [record];}if(opts?.method==='PATCH'){if(record.submitted_at)return [];Object.assign(record,opts.body);return [{id:D}];}return record&&!record.submitted_at?[{id:D}]:[];};
 const r=await technicalStudies('study-quote-new',request('study-quote-new',{label:'ASADA de prueba'}),deps(auth('Star Water'),sb));
 const data=await r.json(),token=new URL(data.url).hash.slice(1);assert.equal(token.length,43);assert.equal(record.token_hash.length,64);assert.notEqual(token,record.token_hash);assert(!JSON.stringify(record).includes(token));
 const publicDeps={...deps(null,sb),authorized:()=>{throw Error('no session needed');}};
 const submit=()=>technicalStudies('study-quote-submit',request('study-quote-submit',{...base,token}),publicDeps);
 assert.equal((await submit()).status,201);assert(record.submitted_at);assert.equal(record.details.users,100);
 await assert.rejects(submit(),e=>e.status===410);
 assert(calls.filter(x=>x.opts?.method==='PATCH').every(x=>x.route.includes('submitted_at=is.null')&&x.route.includes('expires_at=gt.')));
});

test('propuestas: cuatro hitos como máximo, sumas exactas y tratamiento explícito de IVA',async()=>{
 const {defaultProposal,normalizeProposal,proposalTotals}=await import('../public/study-proposal-model.js');
 const p={...defaultProposal('2026-11-29'),asadaName:'ASADA de prueba',priceCents:587044534};
 const d=normalizeProposal(p),t=proposalTotals(d);assert.equal(t.total,587044534);assert.equal(t.payments.reduce((s,x)=>s+x.cents,0),t.total);
 const taxed=proposalTotals(normalizeProposal({...p,taxMode:'added',taxRateBps:1300}));assert.equal(taxed.total,taxed.base+taxed.tax);
 for(const bad of [{...p,payments:[...p.payments,p.payments[0]]},{...p,payments:p.payments.slice(0,3)},{...p,priceCents:-1},{...p,date:'2026-02-30'}])assert.throws(()=>normalizeProposal(bad));
 const two=normalizeProposal({...p,payments:[{stage:'initial',percentBps:5000},{stage:'aya',percentBps:5000}]});assert.equal(proposalTotals(two).payments.length,2);
});
test('propuestas: solamente Star Water puede guardar, listar y descargar PDF privado; versión anterior no se sobrescribe',async()=>{
 const {defaultProposal}=await import('../public/study-proposal-model.js');
 const p={...defaultProposal('2026-11-29'),asadaName:'ASADA de prueba',priceCents:150000000};
 const pdf=Buffer.from('%PDF-1.7\n'+'a'.repeat(150)+'\n%%EOF').toString('base64'),rows=[];
 const sb=async(route,opts)=>{if(opts?.method==='POST'){const r={...opts.body,created_at:'2026-11-29T00:00:00Z'};rows.push(r);return [r];}if(route.includes('id=eq.'))return rows.filter(r=>route.includes('id=eq.'+r.id));return rows;};
 const deny=deps(auth('Administración'),()=>{throw Error('No debe acceder a la base');});
 for(const api of ['study-proposal-list','study-proposal-file','study-proposal-save'])await assert.rejects(technicalStudies(api,request(api,api.endsWith('save')?{}:undefined),deny),e=>e.status===403);
 const admin=deps(auth('Star Water'),sb),save=async(id,previousId=null)=>technicalStudies('study-proposal-save',request('study-proposal-save',{id,previousId,proposal:p,pdf}),admin);
 assert.equal((await save(D)).status,201);assert.equal((await save(P,D)).status,201);assert.equal(rows.length,2);assert.equal(rows[1].previous_id,D);assert.equal(rows[0].pdf_base64,pdf);
 const file=await technicalStudies('study-proposal-file',request('study-proposal-file?id='+D),admin);assert.equal(file.headers.get('Content-Type'),'application/pdf');assert.equal(Buffer.from(await file.arrayBuffer()).toString('base64'),pdf);
 await assert.rejects(technicalStudies('study-proposal-save',request('study-proposal-save',{id:B,proposal:p,pdf:'invalid'}),admin),e=>e.status===400);
});

test('el cotizador y PDF se sirven por rutas privadas de Netlify y Preparar propuesta tiene controlador directo',async()=>{
 const {readFileSync}=await import('node:fs');
 const config=readFileSync('netlify.toml','utf8'),gateway=readFileSync('netlify/functions/gateway.mjs','utf8'),page=readFileSync('private/estudio-tecnico.js','utf8');
 for(const file of ['study-proposal-ui.js','study-proposal-pdf.js']){
  assert(config.includes('from = "/'+file+'"\n  to = "/.netlify/functions/gateway?file='+file+'"\n  status = 200\n  force = true'));
  assert(gateway.includes("'"+file+"'"));
 }
 assert.match(page,/await ensureProposalUI\(\);ui\.fromInvitation/);
 assert.match(page,/No pudimos abrir el cotizador/);
});

test('cotización vinculada conserva la referencia original de la solicitud y un único firmante institucional',async()=>{
 const {defaultProposal,normalizeProposal,proposalReference,SIGNER,SIGNER_ROLE}=await import('../public/study-proposal-model.js');
 const p={...defaultProposal('2026-11-29'),asadaName:'ASADA de prueba',priceCents:100000000,signer:'Otro nombre',signerRole:'Otro cargo'};
 assert.equal(normalizeProposal(p).signer,SIGNER);assert.equal(normalizeProposal(p).signerRole,SIGNER_ROLE);
 assert.equal(proposalReference(P,p.date,D),D.slice(0,8).toUpperCase());
 const pdf=Buffer.from('%PDF-1.7\n'+'a'.repeat(150)+'\n%%EOF').toString('base64'),saved=[];
 const sb=async(route,opts)=>{if(route.includes('technical_study_quote_invitations'))return [{id:D}];if(opts?.method==='POST'){saved.push(opts.body);return [{id:opts.body.id}];}return saved.filter(r=>route.includes('id=eq.'+r.id));};
 const admin=deps(auth('Star Water'),sb);
 const run=async(id,previousId=null)=>technicalStudies('study-proposal-save',request('study-proposal-save',{id,sourceInvitationId:D,previousId,proposal:p,pdf}),admin);
 assert.equal((await (await run(P)).json()).reference,D.slice(0,8).toUpperCase());
 assert.equal((await (await run(B,P)).json()).reference,D.slice(0,8).toUpperCase());
 assert.equal(saved[0].payload.signer,'MBA. Starlen Hidalgo Castro');
});

test('editar reemplaza PDF y datos de la misma cotización; eliminar solo borra el registro confirmado',async()=>{
 const {defaultProposal}=await import('../public/study-proposal-model.js');
 const p={...defaultProposal('2026-11-29'),asadaName:'ASADA de prueba',priceCents:150000000};
 const pdf=Buffer.from('%PDF-1.7\n'+'a'.repeat(150)+'\n%%EOF').toString('base64');
 const newPDF=Buffer.from('%PDF-1.7\n'+'b'.repeat(150)+'\n%%EOF').toString('base64');
 const saved=[{id:D,source_invitation_id:B,previous_id:null,payload:p,revision:1,pdf_base64:pdf},{id:P,source_invitation_id:B,previous_id:D,payload:p,revision:1,pdf_base64:pdf}];
 const sb=async(route,opts)=>{
  if(route.includes('technical_study_quote_invitations'))return [{id:B}];
  const id=route.match(/(?:\?|&)id=eq\.([^&]+)/)?.[1],rev=route.match(/(?:\?|&)revision=eq\.(\d+)/)?.[1];
  const matches=saved.filter(r=>(!id||r.id===id)&&(!rev||r.revision===Number(rev)));
  if(opts?.method==='PATCH'){assert(id&&rev);matches.forEach(r=>Object.assign(r,opts.body));return matches;}
  if(opts?.method==='DELETE'){assert(id&&rev);for(const r of matches){saved.splice(saved.indexOf(r),1);saved.forEach(x=>{if(x.previous_id===r.id)x.previous_id=null;});}return matches;}
  return matches;
 };
 const admin=deps(auth('Star Water'),sb);
 const edit={id:D,sourceInvitationId:B,revision:1,proposal:{...p,priceCents:200000000},pdf:newPDF};
 const call=(api,input,d=admin)=>technicalStudies('study-proposal-'+api,request('study-proposal-'+api,input),d);
 const denied=deps(auth('Administración'),()=>{throw Error('No debe consultar la base');});
 for(const api of ['edit','delete'])await assert.rejects(call(api,{},denied),e=>e.status===403);
 await assert.rejects(call('edit',{...edit,sourceInvitationId:P}),e=>e.status===400);
 assert.equal((await call('edit',edit)).status,200);
 assert.equal(saved.length,2);assert.equal(saved[0].id,D);assert.equal(saved[0].revision,2);assert.equal(saved[0].payload.priceCents,200000000);assert.equal(saved[0].pdf_base64,newPDF);assert.equal(saved[1].pdf_base64,pdf);
 await assert.rejects(call('edit',edit),e=>e.status===409);
 await assert.rejects(call('delete',{id:D,revision:1,confirm:true}),e=>e.status===409);
 await assert.rejects(call('delete',{id:D,revision:2,confirm:false}),e=>e.status===400);
 assert.equal((await call('delete',{id:D,revision:2,confirm:true})).status,200);
 assert.equal(saved.length,1);assert.equal(saved[0].id,P);assert.equal(saved[0].previous_id,null);assert.equal(saved[0].source_invitation_id,B);
 await assert.rejects(technicalStudies('study-proposal-file',request('study-proposal-file?id='+D),admin),e=>e.status===404);
});
