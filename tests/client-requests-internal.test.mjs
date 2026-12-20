import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {clientRequests} from '../netlify/lib/client-requests.mjs';

const id='fa59f51a-4d6a-4680-8ead-eb05f872484f';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const deps=(sb,owner=async()=>{})=>({sb,owner,PublicError,body:request=>request.json(),uuid:value=>value===id,json:(value,status=200)=>Response.json(value,{status})});
const payload={id,kind:'negativa',name:'Persona de prueba',phone:'8888-1234',email:'',location:'San Carlos',operator:'ASADA',description:'Negativa recibida por WhatsApp'};
const post=(action,input,d)=>clientRequests(action,new Request('https://example.test/api/'+action+(['client-request-documents','client-request-edit','client-request-document-remove','client-request-payment'].includes(action)?'?id='+id:''),{method:'POST',body:JSON.stringify(input)}),d);
const pdf={slot:1,type:'application/pdf',value:Buffer.from('%PDF-1.4\n').toString('base64')};
const png={slot:2,type:'image/png',value:Buffer.from('iVBORw0KGgo=','base64').toString('base64')};

test('negative case workflow stages and private memory note save without replacing other details',async()=>{
  let row={kind:'negativa',appointment:'2026-12-20T18:30:00Z',details:{name:'Cliente',timeline:[{title:'Oficio remitido'}]}};
  const d=deps(async(_route,options)=>{
    if(options?.method==='PATCH'){row={...row,...options.body};return [{id}];}
    return [row];
  });
  const update=input=>clientRequests('client-request-update',new Request('https://example.test/api/client-request-update?id='+id,{method:'POST',body:JSON.stringify(input)}),d);
  const response=await update({status:'En seguimiento del primer documento',workflowNote:'Esperando respuesta del AyA. Llamar al cliente el lunes.'});
  assert.equal(response.status,200);
  assert.equal(row.status,'En seguimiento del primer documento');
  assert.equal(row.details.workflowNote,'Esperando respuesta del AyA. Llamar al cliente el lunes.');
  assert.equal(row.details.timeline[0].title,'Oficio remitido');
  assert.equal(row.appointment,null);
  await assert.rejects(update({status:'Etapa inventada',workflowNote:''}),{status:400});
  await assert.rejects(update({status:'Pendiente de revisión',workflowNote:'x'.repeat(1201)}),{status:400});
  row={kind:'poa',details:{name:'ASADA'}};
  await assert.rejects(update({status:'Primer documento remitido'}),{status:400});
});

test('closing starts a nine-month deletion window and reopening resets it',async()=>{
  let row={kind:'negativa',status:'En revisión',details:{workflowNote:'Seguimiento del cliente'}};
  let deleted=false;
  const d=deps(async(route,options)=>{
    if(options?.method==='PATCH'){row={...row,...options.body};return [{id}];}
    if(options?.method==='DELETE'){assert(route.includes('status=eq.Cerrado'));deleted=true;return [{id}];}
    return [row];
  });
  const removedFiles=[];
  d.storage=async(method,path)=>{assert.equal(method,'DELETE');removedFiles.push(path);};
  const call=(action,input)=>clientRequests('client-request-'+action,new Request('https://example.test/api/client-request-'+action+'?id='+id,{method:'POST',body:JSON.stringify(input)}),d);
  const reference='6009-25';
  await assert.rejects(call('delete',{reference}),{status:409});
  const closed=await call('update',{status:'Cerrado',workflowNote:'Seguimiento del cliente'});
  assert.equal(closed.status,200);
  assert.equal((await closed.json()).closedAt,row.details.closedAt);
  assert(row.details.closedAt);
  await assert.rejects(call('delete',{reference}),{status:409});
  const closedAt=row.details.closedAt;
  await call('update',{status:'Cerrado',workflowNote:'Actualización'});
  assert.equal(row.details.closedAt,closedAt);
  await call('update',{status:'En revisión',workflowNote:'Reabierto'});
  assert.equal(row.details.closedAt,undefined);
  const path='star-water/negative-cases/'+id+'/oficio.pdf';
  row={...row,status:'Cerrado',details:{...row.details,closedAt:'2025-01-31T12:00:00.000Z',timeline:[{documentPath:path}]}};
  assert.equal((await call('delete',{reference})).status,200);
  assert.equal(deleted,true);
  assert.deepEqual(removedFiles,[path]);
});

test('Star Water registers WhatsApp cases without email and retrieves their case number',async()=>{
  let record;
  const d=deps(async(route,options)=>{
    if(options?.method==='POST'){record={...options.body,case_number:25};return [record];}
    throw Error('Unexpected route: '+route);
  });
  const response=await post('client-request-create',{...payload,documents:[pdf]},d);
  assert.equal(response.status,201);
  assert.equal((await response.json()).caseNumber,'SW-88881234');
  assert.equal(record.details.email,'');
  assert.equal(record.details.intakeSource,'WhatsApp · registrado por Star Water');
  assert.equal(record.details.caseReference,'SW-88881234');
  assert.deepEqual(record.details.documentSlots,[1]);
  await assert.rejects(post('client-request-create',payload,deps(()=>assert.fail('No storage'),async()=>{throw new PublicError(403,'No autorizado');})),{status:403});
  await assert.rejects(post('client-request-submit',{...payload,accept:true},deps(()=>assert.fail('Public negativa is closed'))),{status:400});
});

test('case search queries all records by activity, not only the visible page',async()=>{
  let query;
  const d=deps(async route=>{query=route;return [];});
  const response=await clientRequests('client-request-list',new Request('https://example.test/api/client-request-list?kind=negativa&q=dennis&offset=30'),d);
  assert.equal(response.status,200);
  assert(query.includes('search_text=ilike.*dennis*'));
  assert(query.includes('order=updated_at.desc'));
  assert(query.includes('offset=30'));
});

test('inbox, archive and closed folders partition cases',async()=>{
  const queries=[];
  const d=deps(async route=>{queries.push(route);return [];});
  for(const folder of ['inbox','archive','closed']){
    const response=await clientRequests('client-request-list',new Request('https://example.test/api/client-request-list?folder='+folder),d);
    assert.equal(response.status,200);
  }
  assert(queries[0].includes('archived_at=is.null&status=neq.Cerrado'));
  assert(queries[1].includes('archived_at=not.is.null&status=neq.Cerrado'));
  assert(queries[2].includes('status=eq.Cerrado'));
});

test('private client link shows case identity and summary without internal notes',async()=>{
  const token='A'.repeat(43);
  const row={case_number:25,status:'En revisión',created_at:'2026-12-18T15:00:00Z',details:{caseReference:'SW-88881234',name:'Persona cliente',ownerName:'Sociedad de prueba',location:'San Carlos',operator:'ASADA',phone:'88881234',email:'interno@example.test',workflowNote:'Nota privada',clientAccessHash:createHash('sha256').update(token).digest('hex'),timeline:[]}};
  const d=deps(async()=>[row]);
  const request=new Request('https://example.test/api/client-request-public-view',{method:'POST',body:JSON.stringify({id,token})});
  const response=await clientRequests('client-request-public-view',request,d);
  const result=await response.json();
  assert.equal(result.reference,'SW-88881234');
  assert.equal(result.status,'En revisión');
  assert.deepEqual(result.summary,{name:'Persona cliente',ownerName:'Sociedad de prueba',location:'San Carlos',operator:'ASADA'});
  assert(!JSON.stringify(result).includes('Nota privada'));
  assert(!JSON.stringify(result).includes('interno@example.test'));
  await assert.rejects(clientRequests('client-request-public-view',new Request('https://example.test/api/client-request-public-view',{method:'POST',body:JSON.stringify({id,token:'B'.repeat(43)})}),d),{status:404});
});

test('payments stay on the case, have unique receipt numbers and can be voided without erasure',async()=>{
  let row={case_number:25,details:{name:'Persona de prueba',phone:'88881234'}};
  const d={...deps(async(_route,options)=>{
    if(options?.method==='PATCH'){row={...row,...options.body};return [{id}];}
    return [row];
  }),uuid:value=>value===id||/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value)};
  const payment={action:'add',date:'2026-12-18',amount:'24750.00',currency:'CRC',method:'SINPE Móvil',payer:'Cliente',reference:'123456',concept:'Primer abono'};
  assert.equal((await post('client-request-payment',payment,d)).status,200);
  assert.equal(row.details.payments[0].number,'SW-00025-P01');
  await post('client-request-payment',{...payment,concept:'Segundo abono'},d);
  assert.equal(row.details.payments[1].number,'SW-00025-P02');
  await post('client-request-payment',{action:'void',paymentId:row.details.payments[0].id,reason:'Duplicado'},d);
  assert.equal(row.details.payments.length,2);
  assert.equal(row.details.payments[0].voidReason,'Duplicado');
  assert(row.details.payments[0].voidedAt);
  await assert.rejects(post('client-request-payment',{...payment,amount:'0'},d),{status:400});
  await assert.rejects(post('client-request-payment',{...payment,date:'2027-01-01'},d),{status:400});
  await assert.rejects(post('client-request-payment',payment,deps(()=>assert.fail('No storage'),async()=>{throw new PublicError(403,'No autorizado');})),{status:403});
});

test('the administrator adds later files while preserving prior documents',async()=>{
  let row={kind:'negativa',details:{name:'Persona de prueba',documentSlots:[1]},attachment:JSON.stringify([pdf]),attachment_type:'star-water/negative-documents'};
  const d=deps(async(route,options)=>{
    if(options?.method==='PATCH'){
      assert.deepEqual(options.body.details.documentSlots,[1,2]);
      assert.equal(JSON.parse(options.body.attachment).length,2);
      row={...row,...options.body};return [{id}];
    }
    return [row];
  });
  const response=await post('client-request-documents',{documents:[png]},d);
  assert.deepEqual(await response.json(),{ok:true,documentSlots:[1,2]});
  await assert.rejects(post('client-request-documents',{documents:[png]},deps(()=>assert.fail('No storage'),async()=>{throw new PublicError(403,'No autorizado');})),{status:403});
});

test('sending a document records one private follow-up with the uploaded file',async()=>{
  let row={kind:'negativa',details:{name:'Persona de prueba',phone:'88881234',timeline:[]},attachment:null,attachment_type:null};
  const d=deps(async(_route,options)=>{
    if(options?.method==='PATCH'){row={...row,...options.body};return [{id}];}
    return [row];
  });
  const uploads=[];d.storage=async(method,path,bytes)=>{uploads.push({method,path,bytes});return bytes;};
  const submission={recipient:'Dirección de Aguas (MINAE)',date:'2026-12-18',dueDate:'2027-01-18',note:'Oficio de consulta'};
  await post('client-request-documents',{documents:[pdf],submission},d);
  assert.equal(row.details.timeline.length,1);
  assert.equal(row.details.timeline[0].recipient,'Dirección de Aguas (MINAE)');
  assert.equal(row.details.timeline[0].dueDate,'2027-01-18');
  assert.equal(row.details.timeline[0].visibility,'internal');
  assert.equal(row.details.timeline[0].documentFiles.length,1);
  assert.equal(uploads[0].method,'POST');
  assert.equal(Buffer.from(uploads[0].bytes).toString(),Buffer.from(pdf.value,'base64').toString());
  await assert.rejects(post('client-request-documents',{documents:[png],submission:{...submission,dueDate:'2026-12-17'}},d),{status:400});
  assert.equal(row.details.timeline.length,1);
});

test('six document slots are retained and a seventh is rejected',async()=>{
  const files=Array.from({length:6},(_,index)=>({...pdf,slot:index+1}));
  let row={kind:'negativa',details:{documentSlots:[1,2,3]},attachment:JSON.stringify(files.slice(0,3)),attachment_type:'star-water/negative-documents'};
  const d=deps(async(route,options)=>{
    if(options?.method==='PATCH'){
      assert.deepEqual(options.body.details.documentSlots,[1,2,3,4,5,6]);
      assert.equal(JSON.parse(options.body.attachment).length,6);
      row={...row,...options.body};return [{id}];
    }
    return [row];
  });
  const response=await post('client-request-documents',{documents:files.slice(3)},d);
  assert.deepEqual((await response.json()).documentSlots,[1,2,3,4,5,6]);
  await assert.rejects(post('client-request-documents',{documents:[{...pdf,slot:7}]},d),{status:400});
  const file=await clientRequests('client-request-file',new Request('https://example.test/api/client-request-file?id='+id+'&document=negativa-6'),d);
  assert.equal(file.status,200);
});

test('a legacy document linked to a past management action cannot be replaced or removed',async()=>{
  const row={kind:'negativa',details:{documentSlots:[1],timeline:[{id:'old-step',documentSlot:1}]},attachment:JSON.stringify([pdf]),attachment_type:'star-water/negative-documents'};
  const d=deps(async(_route,options)=>{assert.notEqual(options?.method,'PATCH');return [row];});
  await assert.rejects(post('client-request-documents',{documents:[pdf]},d),{status:409});
  await assert.rejects(post('client-request-document-remove',{slot:1},d),{status:409});
});

test('the administrator corrects the case without losing attachments or its internal identity',async()=>{
  const old={intakeSource:'WhatsApp · registrado por Star Water',documentSlots:[1],name:'Persona anterior'};
  const d=deps(async(route,options)=>{
    if(options?.method==='PATCH'){
      assert.equal(options.body.details.phone,'+506 8888-9999');
      assert.equal(options.body.details.ownerIdentification,'');
      assert.deepEqual(options.body.details.documentSlots,[1]);
      assert.equal(options.body.details.intakeSource,old.intakeSource);
      assert(!('attachment' in options.body));
      return [{id}];
    }
    return [{details:old}];
  });
  const response=await post('client-request-edit',{...payload,phone:'+506 8888-9999',ownerIdentification:''},d);
  assert.equal(response.status,200);
  await assert.rejects(post('client-request-edit',{...payload,phone:'123'},deps(()=>assert.fail('No storage'))),{status:400});
  await assert.rejects(post('client-request-edit',payload,deps(()=>assert.fail('No storage'),async()=>{throw new PublicError(403,'No autorizado');})),{status:403});
});

test('a document can be removed without deleting the expediente or other files',async()=>{
  const old={kind:'negativa',details:{name:'Persona de prueba',documentSlots:[1,2]},attachment:JSON.stringify([pdf,png]),attachment_type:'star-water/negative-documents'};
  const d=deps(async(route,options)=>{
    if(options?.method==='PATCH'){
      assert.deepEqual(options.body.details.documentSlots,[2]);
      assert.deepEqual(JSON.parse(options.body.attachment).map(file=>file.slot),[2]);
      return [{id}];
    }
    return [old];
  });
  assert.equal((await post('client-request-document-remove',{slot:1},d)).status,200);
  await assert.rejects(post('client-request-document-remove',{slot:3},d),{status:404});
  const last=deps(async(route,options)=>{
    if(options?.method==='PATCH'){
      assert.equal(options.body.attachment,null);
      assert.equal(options.body.attachment_type,null);
      assert.deepEqual(options.body.details.documentSlots,[]);
      return [{id}];
    }
    return [{...old,attachment:JSON.stringify([pdf]),details:{documentSlots:[1]}}];
  });
  assert.equal((await post('client-request-document-remove',{slot:1},last)).status,200);
});

test('full PDF includes the case details while the shareable summary omits personal identifiers',()=>{
  const ctx={console,TextEncoder,TextDecoder,atob,btoa,navigator:{userAgent:'node'},Blob,setTimeout,clearTimeout,Uint8Array,ArrayBuffer};
  ctx.window=ctx;ctx.self=ctx;vm.createContext(ctx);
  for(const file of ['jspdf.umd.min.js','minutes-fonts.js'])vm.runInContext(readFileSync('private/assets/'+file,'utf8'),ctx);
  const source=readFileSync('private/solicitudes-clientes.js','utf8');
  vm.runInContext(source.slice(source.indexOf('const labels='),source.indexOf('const list='))+
    source.slice(source.indexOf('function caseReference('),source.indexOf('function setBadge('))+
    source.slice(source.indexOf('function makeNegativeReport('),source.indexOf('function enableNegativeReport(')),ctx);
  const row={kind:'negativa',case_number:25,status:'En revisión',created_at:'2026-12-18T14:00:00Z',
    details:{name:'Persona de prueba',phone:'8888-1234',email:'privado@example.test',location:'San Carlos',
      ownerIdentification:'123456789',operator:'ASADA',description:'El agua fue denegada por falta de caudal.',documentSlots:[1,4]}};
  const assets={fonts:ctx.SWMinutesFonts,logo:'data:image/png;base64,'+readFileSync('public/assets/logo.png').toString('base64')};
  const make=mode=>{
    const written=[],C=ctx.jspdf.jsPDF;
    function jsPDF(options){const doc=new C(options),original=doc.text;doc.text=function(value,...args){written.push(String(value));return original.call(this,value,...args);};return doc;}
    const doc=ctx.makeNegativeReport(row,mode,{...assets,jsPDF});
    assert.equal(Buffer.from(doc.output('arraybuffer')).subarray(0,4).toString(),'%PDF');
    return written.join('\n');
  };
  const full=make('full'),summary=make('summary');
  for(const value of ['SW-88881234','privado@example.test','123456789','Documento adicional 1','falta de caudal'])assert(full.includes(value),value);
  assert(summary.includes('SW-88881234'));
  assert(summary.includes('falta de caudal'));
  assert(!summary.includes('privado@example.test'));
  assert(!summary.includes('123456789'));
  const receipt=ctx.makePaymentReceipt(row,{number:'SW-00025-P01',date:'2026-12-18',payer:'Persona de prueba',amount:'24750.00',currency:'CRC',method:'SINPE Móvil',reference:'123456',concept:'Primer abono'}, {...assets,jsPDF:ctx.jspdf.jsPDF});
  assert.equal(Buffer.from(receipt.output('arraybuffer')).subarray(0,4).toString(),'%PDF');
  assert.equal(receipt.getNumberOfPages(),1);
  const long={...row,details:{...row.details,description:'Detalle de seguimiento y revisión. '.repeat(100)}};
  const paginated=ctx.makeNegativeReport(long,'full',{...assets,jsPDF:ctx.jspdf.jsPDF});
  assert(paginated.getNumberOfPages()>1);
});
