import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clientRequests} from '../netlify/lib/client-requests.mjs';

const id='fa59f51a-4d6a-4680-8ead-eb05f872484f';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const deps=(sb,owner=async()=>{})=>({sb,owner,PublicError,body:request=>request.json(),uuid:value=>value===id,json:(value,status=200)=>Response.json(value,{status})});
const payload={id,kind:'negativa',name:'Persona de prueba',phone:'8888-1234',email:'',location:'San Carlos',operator:'ASADA',description:'Negativa recibida por WhatsApp'};
const post=(action,input,d)=>clientRequests(action,new Request('https://example.test/api/'+action+(action.endsWith('documents')?'?id='+id:''),{method:'POST',body:JSON.stringify(input)}),d);
const pdf={slot:1,type:'application/pdf',value:Buffer.from('%PDF-1.4\n').toString('base64')};
const png={slot:2,type:'image/png',value:Buffer.from('iVBORw0KGgo=','base64').toString('base64')};

test('Star Water registers WhatsApp cases without email and retrieves their case number',async()=>{
  let record;
  const d=deps(async(route,options)=>{
    if(options?.method==='POST'){record={...options.body,case_number:25};return [record];}
    throw Error('Unexpected route: '+route);
  });
  const response=await post('client-request-create',{...payload,documents:[pdf]},d);
  assert.equal(response.status,201);
  assert.equal((await response.json()).caseNumber,'6009-25');
  assert.equal(record.details.email,'');
  assert.equal(record.details.intakeSource,'WhatsApp · registrado por Star Water');
  assert.deepEqual(record.details.documentSlots,[1]);
  await assert.rejects(post('client-request-create',payload,deps(()=>assert.fail('No storage'),async()=>{throw new PublicError(403,'No autorizado');})),{status:403});
  await assert.rejects(post('client-request-submit',{...payload,accept:true},deps(()=>assert.fail('Public negativa is closed'))),{status:400});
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
