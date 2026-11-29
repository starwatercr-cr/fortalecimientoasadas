import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {panelAPI} from '../netlify/lib/panel.mjs';
const source=readFileSync('private/panel-gestion.js','utf8'),ctx={year:2026,base:2025,asada:'a',asadas:[{id:'a',name:'ASADA Ejemplo'}],canEdit:true,esc:s=>String(s??''),money:n=>'₡'+n,pct:n=>n.toFixed(1)+' %',table:(h,r)=>JSON.stringify([h,r]),values:()=>[],endpoint:r=>r};
const current={date:'2026-12-31',cash:10,receivables:20,fixed:30,other:40,liabilities:25,payables:10,equity:75,income:100,expenses:120,note:''};
ctx.statementOverview={statements:[{year:2026,payload:current},{year:2025,payload:{...current,date:'2025-12-31',income:90,expenses:50}}],documents:[{id:'doc',name:'Estado original',start_date:'2026-12-31',size:1000}],canUpload:true};
vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function statementRows('),source.indexOf('async function compare()')),ctx);
test('dashboard presenta períodos claros, gráficos con cifras positivas y negativas y PDF separado',()=>{
 const h=vm.runInContext('statementDashboard()',ctx);
 assert.match(h,/Año principal/);assert.match(h,/Año de comparación/);assert.match(h,/2025 <span>vs.<\/span> 2026/);
 assert.match(h,/2026 Resultado ₡-20/);assert.match(h,/Estado original/);assert.match(h,/panel-statement-file/);assert.match(h,/Comparativo detallado de cuentas/);
});
test('dashboard no inventa datos ni compara cortes distintos',()=>{
 const original=ctx.statementOverview;
 ctx.statementOverview={...original,statements:[{year:2025,payload:{...current,date:'2025-12-31'}}]};
 assert.match(vm.runInContext('statementDashboard()',ctx),/Aún no hay cifras para 2026/);
 assert.match(vm.runInContext('statementDashboard()',ctx),/Estado original/);
 ctx.statementOverview={...original,statements:[{year:2025,payload:{...current,date:'2025-12-31'}},{year:2026,payload:{...current,date:'2026-10-31'}}]};
 assert.match(vm.runInContext('statementComparisonHtml()',ctx),/Los cortes no corresponden/);
 ctx.statementOverview=original;
});
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',ID='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
test('listado y descarga de estado financiero quedan limitados a la ASADA y a PDF internos',async()=>{
 const who={user:{id:ID},asada:{id:A,name:'Ejemplo'},role:'Administración'},calls=[];
 const deps={authorized:async()=>who,sessionToken:()=>'',body:r=>r.json(),uuid:v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v),json:(d,status=200)=>Response.json(d,{status}),PublicError,sb:async(route)=>{calls.push(route);assert(route.includes('asada_id=eq.'+A));if(route.includes('panel_records'))return [];if(route.includes('category=eq.Estado%20financiero'))return [{id:ID,path:A+'/test.pdf',type:'application/pdf',filename:'estado.pdf'}];throw Error('unexpected route');},profileStorage:async(method,path)=>{assert.equal(method,'SIGN_DOWNLOAD');assert.equal(path,A+'/test.pdf');return {url:'https://storage.example/signed'};}};
 const call=(api,q)=>panelAPI(api,new Request('https://test/api/'+api+'?'+new URLSearchParams(q)),deps);
 const d=await (await call('panel-statement-overview',{asada:A,year:2026})).json();assert.equal(d.statements.length,0);assert.equal(d.documents.length,1);assert(calls[1].includes('start_date=gte.2026-01-01'));
 assert.equal((await call('panel-statement-file',{asada:A,id:ID})).status,302);
 await assert.rejects(call('panel-statement-overview',{asada:B,year:2026}),e=>e.status===403);
 who.external=true;assert.equal((await (await call('panel-statement-overview',{asada:A,year:2026})).json()).documents.length,0);await assert.rejects(call('panel-statement-file',{asada:A,id:ID}),e=>e.status===403);
});
