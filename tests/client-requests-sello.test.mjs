import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clientRequests} from '../netlify/lib/client-requests.mjs';

const id='fa59f51a-4d6a-4680-8ead-eb05f872484f';
const payload={id,kind:'sello',asadaName:'ASADA Santa Rita',subscribers:'320',location:'Florencia, San Carlos',cluster:'C',currentStatus:'Primera solicitud',financialStatements:'En preparación',name:'Contacto',email:'contacto@example.test',phone:'',accept:true};
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
const deps=(sb,owner=async()=>{})=>({sb,owner,PublicError,body:request=>request.json(),uuid:value=>value===id,json:(value,status=200)=>Response.json(value,{status})});
const submit=(input,d)=>clientRequests('client-request-submit',new Request('https://example.test/api/client-request-submit',{method:'POST',body:JSON.stringify(input)}),d);

test('la solicitud de sello queda identificada y visible solo para Star Water',async()=>{
  let record;
  const d=deps(async(route,options)=>{
    if(options?.method==='POST'){record={...options.body,case_number:24,status:'Nuevo'};return [record];}
    if(route.includes('kind=eq.sello'))return [record];
    throw Error('Unexpected route: '+route);
  });
  const response=await submit(payload,d);
  assert.equal(response.status,201);
  assert.equal((await response.json()).caseNumber,'6009-24');
  const url='https://example.test/api/client-request-list?kind=sello';
  const {rows}=await (await clientRequests('client-request-list',new Request(url),d)).json();
  assert.equal(rows[0].details.cluster,'C');
  assert.equal(rows[0].details.currentStatus,'Primera solicitud');
  await assert.rejects(clientRequests('client-request-list',new Request(url),deps(()=>assert.fail('No DB read'),async()=>{throw new PublicError(403,'Acceso restringido');})),{status:403});
});

test('rechaza datos inválidos antes de guardarlos',async()=>{
  const d=deps(()=>assert.fail('No DB write'));
  for(const change of [{cluster:'E'},{currentStatus:''},{subscribers:'0'},{financialStatements:'Desconocido'},{email:'mal'},{phone:'1234'},{accept:false}]){
    await assert.rejects(submit({...payload,...change},d),{status:400});
  }
});
