import test from 'node:test';
import assert from 'node:assert/strict';
import {casesAPI,validateCase} from '../netlify/lib/subscriber-cases.mjs';
import {allowedTools} from '../public/tools-catalog.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',ID='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const who={user:{id:ID},role:'Administración',asada:{id:A,name:'ASADA Ejemplo'}};
const base={date:'2026-11-28',type:'Consulta',name:'Persona de prueba',subscriber:'P-1',contact:'prueba@example.test',subject:'Solicitud de revisión',description:'Revisión del servicio',channel:'Presencial',state:'Recibido',responsible:'Administración',due:'2026-12-01',response:'',responseDate:''};
const req=(api,data)=>new Request('https://test/api/'+api,{method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data)});
const deps=(w,sb,storage=async()=>{throw Error('unexpected storage');})=>({authorized:async()=>w,sessionToken:()=>'',body:r=>r.json(),uuid:v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v),json:(d,status=200)=>Response.json(d,{status}),PublicError,sb,storage});
const fail=m=>{throw Error(m);};
test('tool catalog exposes attention and availability without resurrecting analysis',()=>{
 const tools=allowedTools(who).filter(t=>t.areas.includes('cobros'));assert.deepEqual(tools.map(t=>t.id),['atencion','disponibilidades','morosidad']);assert(!allowedTools({...who,external:true,modules:['abonados']}).some(t=>t.id==='atencion'));
});
test('case validation requires response before closing; public submission cannot set state',()=>{
 assert.equal(validateCase(base,fail).state,'Recibido');
 assert.throws(()=>validateCase({...base,state:'Cerrado'},fail));
 assert.equal(validateCase({...base,state:'Resuelto',response:'Respuesta',responseDate:'2026-11-29'},fail).response,'Respuesta');
 const p=validateCase({...base,state:'Cerrado',responsible:'fake'},fail,{publicIntake:true});assert.equal(p.state,'Recibido');assert.equal(p.responsible,'');assert.equal(p.channel,'Formulario web');
});
const availability={identity:'1-1234-5678',capacity:'Propietario',location:'Santa Rita de Florencia, cerca de la escuela',property:'123456',plan:'A-12345',landNote:'',purpose:'Vivienda',services:'1',detail:'Casa nueva',map:'',entity:'',email:'cliente@example.test'};
test('water availability captures property and demand without trusting incomplete requests',()=>{
 const p=validateCase({...base,type:'Disponibilidad de agua',availability},fail,{publicIntake:true});
 assert.equal(p.availability.location,availability.location);assert.equal(p.availability.services,1);
 assert.throws(()=>validateCase({...base,type:'Disponibilidad de agua',availability:{...availability,services:'0'}},fail,{publicIntake:true}));
 assert.throws(()=>validateCase({...base,type:'Disponibilidad de agua',availability:{...availability,property:'',plan:'',landNote:''}},fail,{publicIntake:true}));
 assert.equal(validateCase({...base,type:'Disponibilidad de agua',availability:{...availability,property:'',plan:'',landNote:'En proceso de segregación'}},fail,{publicIntake:true}).availability.landNote,'En proceso de segregación');
});
test('case records preserve tracking and scope, reject stale update and unsafe attachment',async()=>{
 let row;const calls=[];const sb=async(route,opts)=>{calls.push(route);if(opts?.method==='POST'){assert.equal(opts.body.asada_id,A);row={...opts.body,id:ID,case_no:1,version:1,attachments:[]};return [row];}assert(route.includes('asada_id=eq.'+A));if(opts?.method==='PATCH'){assert(route.includes('version=eq.'+row.version));row={...row,...opts.body};}return row?[row]:[];};
 const d=deps(who,sb,async(method,path)=>{assert(path.startsWith(A+'/'+ID+'/'));return {url:'https://storage.example/signed'};}),call=(api,data)=>casesAPI(api.split('?')[0],req(api,data),d);
 await call('cases-save',{payload:base,followup:'Contacto inicial'});assert.equal(row.payload.log.length,1);
 await call('cases-save',{id:ID,version:1,payload:{...base,state:'En trámite'},followup:'Revisión de caso'});assert.equal(row.payload.log.length,2);
 await assert.rejects(call('cases-save',{id:ID,version:1,payload:base}),e=>e.status===409);
 await assert.rejects(call('cases-list?asada='+B),e=>e.status===403);
 const upload=body=>casesAPI('cases-upload',new Request('https://test/api/cases-upload?id='+ID+'&version=2&name=Respaldo',{method:'POST',headers:{'Content-Type':'application/pdf'},body}),d);
 await assert.rejects(upload('invalid'),e=>e.status===400);await upload('%PDF-1.4');assert.equal(row.attachments.length,1);
 assert.equal((await call('cases-file?id='+ID+'&file='+row.attachments[0].id)).status,302);
 await assert.rejects(casesAPI('cases-save',req('cases-save',{payload:base}),deps({...who,role:'Operación'},()=>{throw Error('no DB');})),e=>e.status===403);
});
test('issuing an oficio closes the case once and preserves it during email follow-up',async()=>{
 let row={id:ID,case_year:2026,version:1,payload:{...base,origin:'web',log:[]},attachments:[]};
 const d=deps(who,async(route,options)=>{
  if(options?.method==='PATCH')row={...row,...options.body};
  return [row];
 });
 const save=(operation,payload,followup)=>casesAPI('cases-save',req('cases-save',{id:ID,version:row.version,operation,payload,followup}),d);
 const letter={response:'Se revisó el consumo.',responseDate:'2026-12-03',signer:'Ana Rodríguez',signerRole:'Administración'};
 await assert.rejects(save('letter',{...letter,signer:''}),e=>e.status===400);
 await save('followup',{state:'En trámite',response:'Texto no autorizado'},'Revisión');
 assert.equal(row.payload.response,'');
 await save('letter',letter);
 assert.equal(row.payload.state,'Cerrado');
 assert.equal(row.payload.signer,letter.signer);
 await assert.rejects(save('letter',{...letter,response:'Otra respuesta'}),e=>e.status===409);
 await assert.rejects(save('followup',{sentDate:'2026-12-02'}),e=>e.status===400);
 await save('followup',{sentDate:'2026-12-03',due:'2026-12-10',state:'Recibido',response:'Otra respuesta'},'Correo enviado');
 assert.equal(row.payload.sentDate,'2026-12-03');
 assert.equal(row.payload.due,'2026-12-10');
 assert.equal(row.payload.state,'Cerrado');
 assert.equal(row.payload.response,letter.response);
 assert.equal(row.payload.origin,'web');
 assert.equal(row.payload.log.at(-1).note,'Correo enviado');
});
test('a subscriber claim creates one linked field order and scopes the lookup to its ASADA',async()=>{
 const caseRow={id:ID,case_year:2026,case_no:4,version:1,payload:{...base},attachments:[]};let order;
 const sb=async(route,options)=>{
  if(route.startsWith('/rest/v1/subscriber_cases'))return route.includes('asada_id=eq.'+A)?[caseRow]:[];
  if(route.startsWith('/rest/v1/panel_records')){
   assert(route.includes('asada_id=eq.'+A)||options?.body?.asada_id===A);
   if(options?.method==='POST'){order={id:B,version:1,...options.body};return [order];}
   return order?[order]:[];
  }
  throw Error(route);
 };
 const d=deps(who,sb),input={asada:A,id:ID,version:1,responsible:'Fontanero',sector:'Centro',due:'2026-12-20',priority:'Prioritaria'};
 const created=await(await casesAPI('cases-order-create',req('cases-order-create',input),d)).json();
 assert.equal(created.order.payload.sourceCaseId,ID);assert.match(created.order.payload.description,/AT-2026-0004/);
 await assert.rejects(casesAPI('cases-order-create',req('cases-order-create',input),d),e=>e.status===409);
 const found=await(await casesAPI('cases-orders',req('cases-orders?asada='+A+'&id='+ID),d)).json();assert.equal(found.orders[0].id,B);
 await assert.rejects(casesAPI('cases-orders',req('cases-orders?asada='+B+'&id='+ID),d),e=>e.status===403);
});
test('recent activity mixes cases and orders by update time, and calendar uses their scheduled dates',async()=>{
 const record={id:ID,case_year:2026,case_no:5,received_date:'2026-12-12',updated_at:'2026-12-12T18:00:00Z',payload:{...base,subject:'Reclamo del medidor',due:'2026-12-13'}};
 const order={id:B,year:2026,created_at:'2026-12-12T19:00:00Z',updated_at:'2026-12-12T20:00:00Z',payload:{title:'Revisar medidor',state:'Terminada',responsible:'Fontanero',due:'2026-12-13',sourceCaseId:ID}};
 const sb=async route=>{assert(route.includes('asada_id=eq.'+A));return route.includes('panel_records')?[order]:[record];},d=deps(who,sb);
 const recent=await(await casesAPI('cases-activity',req('cases-activity?asada='+A),d)).json();assert.deepEqual(recent.items.map(x=>x.kind),['order','case']);assert.equal(recent.next,null);
 const calendar=await(await casesAPI('cases-calendar',req('cases-calendar?asada='+A+'&month=2026-12'),d)).json();assert(calendar.items.some(x=>x.type==='Recibida'&&x.date==='2026-12-12'));assert(calendar.items.some(x=>x.type==='Seguimiento'&&x.date==='2026-12-13'));assert(calendar.items.some(x=>x.type==='Trabajo previsto'&&x.date==='2026-12-13'));
 await assert.rejects(casesAPI('cases-calendar',req('cases-calendar?asada='+A+'&month=2026-13'),d),e=>e.status===400);
 assert.match(readFileSync('netlify/lib/subscriber-cases.mjs','utf8'),/order=updated_at\.desc,id\.desc&limit=101/);
});
test('public invitation is hashed, cannot submit twice, and never exposes case details',async()=>{
 let invite,used=false;const sb=async(route,opts)=>{if(route.includes('subscriber_case_invites')&&opts?.method==='POST'){invite=opts.body;return null;}if(route.includes('rpc/submit_subscriber_case')){assert.equal(opts.body.p_hash,invite.token_hash);assert.equal(opts.body.p_payload.state,'Recibido');if(used)return [];used=true;return [{case_year:2026,case_no:2,id:ID}];}throw Error(route);};
 const d=deps(who,sb),r=await (await casesAPI('cases-invite',req('cases-invite',{asada:A}),d)).json(),token=new URL(r.url).hash.slice(1);assert.equal(token.length,43);assert.equal(invite.token_hash.length,64);assert.notEqual(token,invite.token_hash);
 const pub={...d,authorized:()=>{throw Error('no session should be needed');}};
 const submit=()=>casesAPI('cases-public-submit',req('cases-public-submit',{token,payload:base,accept:true}),pub);
 const data=await (await submit()).json();assert.deepEqual(data,{reference:'AT-2026-0002'});await assert.rejects(submit(),e=>e.status===410);
});
test('one-use invitation permits only limited availability documents on its own case',async()=>{
 const token='a'.repeat(43),row={id:ID,version:1,payload:{type:'Disponibilidad de agua'},attachments:[]};let stored=0;
 const sb=async(route,opts)=>{
  if(route.includes('subscriber_case_invites'))return [{asada_id:A,case_id:ID,created_by:ID}];
  if(route.includes('subscriber_cases')){assert(route.includes('asada_id=eq.'+A));if(opts?.method==='PATCH'){row.attachments=opts.body.attachments;row.version=opts.body.version;return [{id:ID}];}return [row];}
  throw Error(route);
 };
 const d=deps(who,sb,async(method,path)=>{assert.equal(method,'POST');assert(path.startsWith(A+'/'+ID+'/'));stored++;});
 const upload=kind=>casesAPI('cases-public-upload',new Request('https://test/api/cases-public-upload',{method:'POST',headers:{'Content-Type':'application/pdf','X-Case-Token':token,'X-Case-Document':kind},body:'%PDF-test'}),{...d,authorized:()=>{throw Error('public upload should not require login');}});
 assert.equal((await upload('Plano')).status,200);assert.equal(row.attachments[0].name,'Plano.pdf');assert.equal(stored,1);
 assert.equal((await upload('Plano')).status,200);assert.equal(stored,1);
 await assert.rejects(upload('Otro'),e=>e.status===400);
});
test('the pending field visit can be assigned only to its linked ASADA case',async()=>{
 const record={id:ID,version:1,payload:{...base}},order={id:B,version:1,payload:{state:'Pendiente',sourceCaseId:ID,needsScheduling:true,responsible:'Pendiente de asignar',sector:'Santa Rita'}};
 const sb=async(route,opts)=>{if(route.includes('subscriber_cases'))return [record];if(route.includes('panel_records')){if(opts?.method==='PATCH'){order.version=opts.body.version;order.payload=opts.body.payload;return [order];}return [order];}throw Error(route);};
 const input={asada:A,id:ID,order:B,version:1,responsible:'Fontanero',sector:'Santa Rita',due:'2099-01-01',priority:'Normal'};
 const d=deps(who,sb),result=await(await casesAPI('cases-order-assign',req('cases-order-assign',input),d)).json();assert.equal(result.order.payload.needsScheduling,false);assert.equal(result.order.payload.responsible,'Fontanero');
 await assert.rejects(casesAPI('cases-order-assign',req('cases-order-assign',{...input,version:2}),d),e=>e.status===409);
});
test('response generates actual unbranded PDF with recipient, case number and response only',async()=>{
 const c={console,TextEncoder,TextDecoder,atob,btoa,navigator:{userAgent:'node'},Blob,setTimeout,clearTimeout,Uint8Array,ArrayBuffer,Intl,Date};c.window=c;c.self=c;vm.createContext(c);
 for(const file of ['jspdf.umd.min.js','minutes-fonts.js'])vm.runInContext(readFileSync('private/assets/'+file,'utf8'),c);
 c.asada=A;c.name='ASADA Ejemplo';let generated,lines=[];const C=c.jspdf.jsPDF;c.jspdf.jsPDF=function(opts){const doc=new C(opts),original=doc.text;doc.text=function(v,...a){lines.push(String(v));return original.call(this,v,...a);};doc.save=()=>{generated=Buffer.from(doc.output('arraybuffer'));};return doc;};
 c.r={id:ID,case_year:2026,case_no:1,payload:{...base,response:'Oficio de respuesta a la solicitud.',responseDate:'2026-11-29',signer:'Ana Rodríguez',signerRole:'Presidencia de Junta Directiva',log:[{note:'Nota interna'}]}};
 const js=readFileSync('private/atencion-abonados.js','utf8');vm.runInContext("const pdfTools=async()=>{};const dateLabel=s=>s;const reference=r=>'AT-'+r.case_year+'-'+String(r.case_no).padStart(4,'0');"+js.slice(js.indexOf('async function pdf('),js.indexOf("$('new-case').onclick")),c);
 await vm.runInContext('pdf(r)',c);assert.equal(generated.subarray(0,4).toString(),'%PDF');assert(lines.some(x=>x.includes('AT-2026-0001')));assert(lines.some(x=>x.includes('Persona de prueba')));assert(lines.some(x=>x.includes('Oficio de respuesta')));assert(lines.includes('Ana Rodríguez'));assert(lines.includes('Presidencia de Junta Directiva'));assert(!lines.some(x=>/Star Water|Nota interna|Revisión del servicio/i.test(x)));
});
test('linked order shows the plumber report, materials and private photo in the subscriber case',()=>{
 const script=readFileSync('private/atencion-abonados.js','utf8');
 const source=script.slice(script.indexOf('const stamp='),script.indexOf('async function loadOrders('));
 const context={Intl,Date,canEdit:true,esc:s=>String(s).replaceAll('<','&lt;'),dateLabel:s=>s,ep:(route,q)=>route+'?asada='+A+'&id='+q.id};
 vm.createContext(context);vm.runInContext(source+';globalThis.render=orderSummary;',context);
 const html=context.render({id:ID,payload:{title:'Atender AT-2026-0005',state:'Terminada',responsible:'Fontanero',due:'2026-12-13',fieldCompletedAt:'2026-12-13T02:00:46Z',fieldReportedBy:'Star',resolution:'Revisó el medidor',fieldMaterials:[{name:'Empaque',quantity:2,unit:'unidad'}],fieldPhoto:{path:'private/photo.jpg'}}});
 assert.match(html,/Revisó el medidor/);assert.match(html,/Empaque · 2 unidad/);assert.match(html,/field-order-photo/);assert.match(html,/Pendiente de revisión administrativa/);
 assert(!context.render({id:ID,payload:{title:'Orden terminada',state:'Pendiente',responsible:'Fontanero',due:'2026-12-13'}},false).includes('data-order-share'));
 assert.match(readFileSync('private/atencion-abonados.html','utf8'),/id="case-technical-context"/);
});
