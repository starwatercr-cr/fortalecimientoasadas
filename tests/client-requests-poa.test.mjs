import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import { clientRequests } from '../netlify/lib/client-requests.mjs';

class PublicError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const id = 'fa59f51a-4d6a-4680-8ead-eb05f872484f';
const payload = {
  id, kind: 'poa', asadaName: 'ASADA de prueba', subscribers: '325',
  location: 'Florencia, San Carlos, Alajuela', financialStatements: 'En preparación',
  name: 'Contacto de prueba', email: 'contacto@example.test', accept: true
};
const deps = (sb, owner = async () => {}) => ({
  sb, owner, PublicError,
  body: request => request.json(),
  uuid: value => typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value),
  json: (value, status = 200) => Response.json(value, {status})
});
const submit = (input, d) => clientRequests('client-request-submit', new Request('https://example.test/api/client-request-submit', {
  method: 'POST', body: JSON.stringify(input)
}), d);

test('POA submissions appear in the private inbox with a reference and are idempotent', async () => {
  let record;
  const d = deps(async (route, options) => {
    if (options?.method === 'POST') {
      if (record) return [];
      record = {...options.body, case_number: 12, status: 'Nuevo'};
      return [record];
    }
    if (route.includes('&kind=eq.poa')) return [record];
    assert.match(route, new RegExp('id=eq.' + id));
    return [{case_number: record.case_number}];
  });
  const first = await submit(payload, d);
  assert.equal(first.status, 201);
  assert.equal((await first.json()).caseNumber, '6009-12');
  assert.equal((await (await submit(payload, d)).json()).caseNumber, '6009-12');
  const inbox = new Request('https://example.test/api/client-request-list?kind=poa');
  const {rows} = await (await clientRequests('client-request-list', inbox, d)).json();
  assert.deepEqual(rows.map(row => [row.kind, row.status, row.details.asadaName, row.details.subscribers, row.details.financialStatements]),
    [['poa', 'Nuevo', 'ASADA de prueba', '325', 'En preparación']]);
});

test('POA submissions require valid data and only Star Water can read the inbox', async () => {
  const noDb = () => assert.fail('Invalid or unauthorized request must not reach storage');
  for (const change of [{subscribers: '12.5'}, {asadaName: ''}, {financialStatements: 'Omitir'}, {email: 'contacto'}, {accept: false}]) {
    await assert.rejects(submit({...payload, ...change}, deps(noDb)), {status: 400});
  }
  const inbox = new Request('https://example.test/api/client-request-list?kind=poa');
  const notOwner = async () => { throw new PublicError(403, 'Acceso restringido'); };
  await assert.rejects(clientRequests('client-request-list', inbox, deps(noDb, notOwner)), {status: 403});
});

test('POA accepts a blank or formatted phone and explains incomplete numbers', async () => {
  const d = deps(async (_route, options) => {
    assert.ok(['', '+506 8888-8888'].includes(options.body.details.phone));
    return [{case_number: 12}];
  });
  await assert.rejects(submit({...payload, phone: '12345'}, deps(() => assert.fail('Invalid phone must not reach storage'))),
    {status: 400, message: /al menos 8 dígitos.*dejarlo en blanco/});
  assert.equal((await submit({...payload, phone: ''}, d)).status, 201);
  assert.equal((await submit({...payload, phone: '+506 8888-8888'}, d)).status, 201);
});

test('the existing service requests keep their contact and description requirements', async () => {
  await assert.rejects(submit({...payload, kind: 'proyecto', projectType: 'Urbanización'},
    deps(() => assert.fail('Incomplete request must not reach storage'))), {status: 400});
});


test('the proposal PDF uses the selected ASADA and preserves price, term and signing line',()=>{
  const ctx={console,TextEncoder,TextDecoder,atob,btoa,navigator:{userAgent:'node'},Blob,setTimeout,clearTimeout,Uint8Array,ArrayBuffer};
  ctx.window=ctx;
  ctx.self=ctx;
  vm.createContext(ctx);
  for(const file of ['jspdf.umd.min.js','minutes-fonts.js','diagnostic-fonts.js']){
    vm.runInContext(readFileSync('private/assets/'+file,'utf8'),ctx);
  }
  const source=readFileSync('private/solicitudes-clientes.js','utf8');
  vm.runInContext(source.slice(source.indexOf('function makePoaProposal('),source.indexOf('function render(entry)')),ctx);
  const written=[],C=ctx.jspdf.jsPDF;
  function jsPDF(options){
    const doc=new C(options),original=doc.text;
    doc.text=function(text,...args){written.push(String(text));return original.call(this,text,...args);};
    return doc;
  }
  const doc=ctx.makePoaProposal({case_number:12,details:{...payload,phone:'8888-1234'}},{
    jsPDF,fonts:ctx.SWMinutesFonts,currencyFont:ctx.AsadaDiagnosticFonts.bold,
    logo:'data:image/png;base64,'+readFileSync('public/assets/logo.png').toString('base64')
  });
  const content=written.join('\n');
  for(const text of ['ASADA de prueba','Florencia, San Carlos','325','En preparación','contacto@example.test','8888-1234','6009-12','₡65.000','7 días hábiles','MBA. Starlen Hidalgo Castro']){
    assert(content.includes(text),text);
  }
  assert.equal(Buffer.from(doc.output('arraybuffer')).subarray(0,4).toString(),'%PDF');
  assert.equal(doc.getNumberOfPages(),1);
});

test('archiving moves a request out of the inbox without changing the case or its documents',async()=>{
  const record={id,kind:'poa',status:'Nuevo',archived_at:null,attachment_type:'application/pdf',details:{asadaName:'ASADA de prueba'}};
  const d=deps(async(route,options)=>{
    const filters=new URL('https://example.test'+route).searchParams;
    if(options?.method==='PATCH'){
      assert.equal(filters.get('id'),'eq.'+id);
      assert.deepEqual(Object.keys(options.body),['archived_at']);
      Object.assign(record,options.body);
      return [{id,archived_at:record.archived_at}];
    }
    const archived=filters.get('archived_at');
    if(options?.count){
      assert.equal(archived,'is.null');
      return record.archived_at ? 0 : 1;
    }
    if(filters.has('id'))return [record];
    assert.ok(['not.is.null','is.null'].includes(archived));
    return Boolean(record.archived_at)===(archived==='not.is.null') ? [record] : [];
  });
  const call=async(action,params='',body)=>clientRequests('client-request-'+action,new Request('https://example.test/api/client-request-'+action+params,
    body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),d);
  assert.equal((await (await call('new-count')).json()).count,1);
  assert.deepEqual(await (await call('archive','?id='+id,{archived:true})).json(),{archived:true});
  assert.equal((await (await call('new-count')).json()).count,0);
  assert.equal((await (await call('list')).json()).rows.length,0);
  assert.equal((await (await call('list','?folder=archive&kind=poa')).json()).rows[0].id,id);
  assert.equal((await (await call('list','?id='+id)).json()).rows[0].status,'Nuevo');
  assert.equal(record.attachment_type,'application/pdf');
  assert.deepEqual(await (await call('archive','?id='+id,{archived:false})).json(),{archived:false});
  assert.equal((await (await call('list')).json()).rows[0].id,id);
  await assert.rejects(call('archive','?id='+id,{archived:'true'}),{status:400});
  await assert.rejects(call('list','?folder=unknown'),{status:400});
  await assert.rejects(clientRequests('client-request-archive',new Request('https://example.test/api/client-request-archive?id='+id,{
    method:'POST',body:JSON.stringify({archived:true})
  }),deps(()=>assert.fail('Only Star Water can archive'),async()=>{throw new PublicError(403,'Acceso restringido');})),{status:403});
});

test('permanent deletion requires an archived case, its reference and Star Water authorization',async()=>{
  let row={id,case_number:12,archived_at:null,attachment:'stored-with-case'};
  const sb=async(route,options)=>{
    const filters=new URL('https://example.test'+route).searchParams;
    assert.equal(options.method,'DELETE');
    assert.equal(options.prefer,'return=representation');
    assert.equal(filters.get('id'),'eq.'+id);
    assert.equal(filters.get('archived_at'),'not.is.null');
    if(!row?.archived_at||filters.get('case_number')!=='eq.'+row.case_number)return [];
    const confirmed=row;
    row=null;
    return [{id:confirmed.id}];
  };
  const request=reference=>new Request('https://example.test/api/client-request-delete?id='+id,{
    method:'POST',body:JSON.stringify({reference})
  });
  const remove=(reference,d=deps(sb))=>clientRequests('client-request-delete',request(reference),d);
  await assert.rejects(remove('6009-12'),{status:409});
  assert.equal(row.attachment,'stored-with-case');
  row.archived_at='2026-12-04T04:00:00Z';
  await assert.rejects(remove('6009-15'),{status:409});
  await assert.rejects(remove('12'),{status:400});
  await assert.rejects(remove('6009-12',deps(()=>assert.fail('Unauthorized deletion reached storage'),async()=>{
    throw new PublicError(403,'Acceso restringido');
  })),{status:403});
  assert(row);
  const result=await remove('6009-12');
  assert.deepEqual(await result.json(),{ok:true});
  assert.equal(row,null);
  await assert.rejects(remove('6009-12'),{status:409});
});
