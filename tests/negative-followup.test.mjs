import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clientRequests} from '../netlify/lib/client-requests.mjs';
import {suggestedDueDate,dueFollowups,openFollowups} from '../netlify/lib/negative-followup.mjs';

const id='fa59f51a-4d6a-4680-8ead-eb05f872484f';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const deps=(sb,owner=async()=>{})=>({sb,owner,body:request=>request.json(),uuid:value=>value===id,json:(value,status=200)=>Response.json(value,{status}),PublicError});
const post=(action,payload,d)=>clientRequests(action,new Request('https://example.test/api/'+action+(action.endsWith('public-view')?'':'?id='+id),{method:'POST',body:JSON.stringify(payload)}),d);

test('each management action gets its own proposed date and pending alerts',()=>{
  assert.equal(suggestedDueDate('2027-01-31','month'),'2027-02-28');
  assert.equal(suggestedDueDate('2026-12-18','business30'),'2027-01-29');
  const rows=[{id,case_number:3,details:{timeline:[{title:'Primera nota',dueDate:'2026-12-17'},{title:'Cerrada',dueDate:'2026-12-17',completedAt:'2026-12-18'}]}}];
  assert.deepEqual(dueFollowups(rows,'2026-12-18').map(item=>item.title),['Primera nota']);
  assert.deepEqual(openFollowups([{id,details:{timeline:[{title:'Documento enviado a AyA',dueDate:'2027-01-10',recipient:'AyA'}]}}]).map(item=>item.recipient),['AyA']);
});

test('only admin can record an action and client access excludes private details',async()=>{
  let row={details:{name:'Persona privada',phone:'88881234',timeline:[]}};
  const storage=async(_route,options)=>{
    if(options?.method==='PATCH'){row={...row,...options.body};return [{id}];}
    return [{...row,status:'En revisión',created_at:'2026-12-18T12:00:00Z'}];
  };
  const action={action:'add',date:'2026-12-18',title:'Nota enviada',note:'Se consultó al operador',term:'month',dueDate:'2027-01-18',visibility:'client'};
  await assert.rejects(post('client-request-timeline',action,deps(storage,async()=>{throw new PublicError(403,'No autorizado');})),{status:403});
  assert.equal((await post('client-request-timeline',action,deps(storage))).status,200);
  const access=await (await post('client-request-access',{enabled:true},deps(storage))).json();
  row.details.payments=[{id:'pay-1',number:'SW-00025-P01',date:'2026-12-18',amount:'24750.00',currency:'CRC',method:'SINPE Móvil',payer:'Cliente',concept:'Primer abono',reference:'123456',voidReason:'Privado'}];
  const view=await (await post('client-request-public-view',{id,token:access.token},deps(storage,async()=>{throw Error('Should be public');}))).json();
  assert.equal(view.steps[0].title,'Nota enviada');
  assert.equal(view.payments[0].number,'SW-00025-P01');
  assert(!JSON.stringify(view).includes('Privado'));
  assert(!JSON.stringify(view).includes('88881234'));
  assert(!JSON.stringify(view).includes('Persona privada'));
  await post('client-request-access',{enabled:false},deps(storage));
  await assert.rejects(post('client-request-public-view',{id,token:access.token},deps(storage)),{status:404});
});

test('a document sent in the history is stored with its recipient and follow-up date',async()=>{
  let row={details:{name:'Persona privada',phone:'88881234',timeline:[]},attachment:null,attachment_type:null};
  const storage=async(_route,options)=>{
    if(options?.method==='PATCH'){row={...row,...options.body};return [{id}];}
    return [row];
  };
  const document={name:'Oficio al AyA.pdf',type:'application/pdf',value:Buffer.from('%PDF-1.4\n').toString('base64')};
  const action={action:'add',date:'2026-12-18',title:'Oficio presentado',note:'Solicitud de información',term:'custom',dueDate:'2027-01-18',visibility:'client',recipient:'AyA',document};
  assert.equal((await post('client-request-timeline',action,deps(storage))).status,200);
  assert.equal(row.details.timeline[0].recipient,'AyA');
  assert.equal(row.details.timeline[0].documentName,'Oficio al AyA.pdf');
  assert.deepEqual(row.details.documentSlots,[1]);
  assert.equal(JSON.parse(row.attachment)[0].value,document.value);
  assert.deepEqual(dueFollowups([{id,details:row.details}],'2027-01-18').map(item=>item.title),['Oficio presentado']);
  await assert.rejects(post('client-request-timeline',{...action,dueDate:'',document},deps(storage)),{status:400});
  assert.equal(row.details.timeline.length,1);
});
