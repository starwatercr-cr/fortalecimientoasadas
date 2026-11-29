import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../public/project-model.js';
import '../public/project-workspace.js';
import {panelAPI} from '../netlify/lib/panel.mjs';
const model=globalThis.SWProjectModel,workspace=globalThis.SWProjectWorkspace;
const plan={estimate:5000000,contingency:10,lines:[
 {category:'Preinversión',description:'Estudio',unit:'servicio',qty:1,cost:100000,vat:13,source:'Cotización A'},
 {category:'Inversión',description:'Tubería',unit:'m',qty:100,cost:10000,vat:13,source:'Cotización B'},
 {category:'Operación anual',description:'Mantenimiento',unit:'año',qty:1,cost:200000,vat:0,source:''}
]};
const legacy={title:'Tanque de prueba',type:'Tanque',sector:'Sector A',state:'Idea',priority:'Normal',problem:'Interrupciones registradas',solution:'',benefit:'',scope:'',technical:'',budget:5000000,secured:250000,funding:'',responsible:'',agreement:'',permits:'',start:'',target:'',progress:0,notes:'',documents:[]};
test('IVA por partida, reserva sobre inversión con IVA y operación anual separada',()=>{
 const t=model.totals(model.normalizePlan(plan));assert.deepEqual(t,{detailed:true,net:1100000,tax:143000,gross:1243000,pre:113000,investment:1130000,reserve:124300,total:1367300,annual:200000});
 assert.equal(model.totals(null,5000000).total,5000000);
 assert.equal(model.totals({estimate:5000000,contingency:10,lines:[plan.lines[2]]}).total,5000000);
 assert.deepEqual(model.lineAmounts({qty:2.5,cost:123.45,vat:13}),{net:308.63,tax:40.12,gross:348.75});
});
test('Matriz replica los pesos de la guía; datos pendientes no producen una falsa calificación',()=>{
 assert.equal(model.score({ratings:{risk:5,impact:4,readiness:2,sustainability:3}}),75);
 assert.equal(model.score({ratings:{risk:5,impact:4,readiness:null,sustainability:3}}),null);
 assert.throws(()=>model.normalizeMethod({ratings:{risk:6}}));
 assert.throws(()=>model.normalizeMethod({reviewDate:'2026-02-30'}));
 assert.equal(model.normalizeMethod({approved:0,paid:null}).approved,0);
});
test('Rechaza cantidades, tasas y partidas inválidas y evita confiar en valores calculados por el cliente',()=>{
 for(const patch of [{qty:0},{qty:-1},{cost:-1},{vat:101},{vat:null},{description:''},{category:'Otra'}]){
  assert.throws(()=>model.normalizePlan({...plan,lines:[{...plan.lines[0],...patch}]}));
 }
 assert.throws(()=>model.normalizePlan({...plan,contingency:-1}));
 assert.throws(()=>model.normalizePlan({...plan,lines:Array(41).fill(plan.lines[0])}));
 assert.equal(model.normalizePlan({...plan,total:1,lines:[{...plan.lines[0],gross:0}]}).total,undefined);
});
test('El editor tiene siete secciones y los datos previos no se pierden; el perfil incluye método y partidas escapadas',()=>{
 const editor=workspace.editor(legacy,true);assert.equal((editor.match(/data-pj-step=/g)||[]).length,7);
 for(const s of model.methodSections)assert(editor.includes(s.title));
 assert(editor.includes('5000000'));assert(editor.includes('Interrupciones registradas'));
 for(const field of ['title','problem','state','budget','secured','progress','projectFile'])assert(editor.includes('name="'+field+'"'));
 const profile=workspace.profile({year:2026,version:3,payload:{...legacy,method:{objective:'<script>no</script>',ratings:{risk:5,impact:4,readiness:2,sustainability:3}},budgetPlan:plan}},'ASADA ejemplo');
 assert(profile.includes('75 / 100'));assert(profile.includes('Tubería'));assert(profile.includes('&lt;script&gt;'));assert(!profile.includes('<script>'));
});
test('Servidor recalcula presupuesto, conserva un proyecto anterior y aísla los registros',async()=>{
 const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',U='cccccccc-cccc-4ccc-8ccc-cccccccccccc',P='dddddddd-dddd-4ddd-8ddd-dddddddddddd';let record,role='Administración';
 class PublicError extends Error{constructor(status,m){super(m);this.status=status;}}
 const deps={PublicError,uuid:s=>typeof s==='string'&&/^[0-9a-f-]{36}$/.test(s),json:(d,s=200)=>Response.json(d,{status:s}),body:r=>r.json(),sessionToken:()=>'',authorized:async()=>({user:{id:U},admin:false,role,asada:{id:A,name:'ASADA'}}),sb:async(path,opt={})=>{if(opt.method==='POST'){record={...opt.body,id:P,version:1};return [record];}if(opt.method==='PATCH'){record={...record,...opt.body};return [record];}return record?[record]:[];}};
 const save=(payload,extra={})=>panelAPI('panel-save',new Request('https://site/api/panel-save',{method:'POST',body:JSON.stringify({asada:A,year:2026,kind:'project',payload,...extra})}),deps);
 assert.equal((await save(legacy)).status,201);assert.equal(record.payload.budget,5000000);
 await save({...legacy,budget:1,budgetPlan:plan,method:{objective:'Mejorar continuidad',ratings:{risk:5,impact:4,readiness:2,sustainability:3}}},{id:P,version:1});
 assert.equal(record.payload.budget,1367300);assert.equal(record.payload.budgetPlan.lines.length,3);
 await save({...legacy,title:'Editado por vista anterior'},{id:P,version:2});assert.equal(record.payload.method.objective,'Mejorar continuidad');assert.equal(record.payload.budget,1367300);
 await assert.rejects(save({...legacy,budgetPlan:plan,secured:2000000}),e=>e.status===400);
 await assert.rejects(save(legacy,{asada:B}),e=>e.status===403);
 role='Operación';await assert.rejects(save(legacy),e=>e.status===403);
});
test('la migración aumenta solo el límite de proyectos existentes',()=>{const sql=fs.readFileSync('supabase/migrations/20261129132945_project_methodology_payload.sql','utf8');assert.match(sql,/case when kind = 'project' then 60000 else 10000 end/i);assert(!/delete from|truncate|drop table/i.test(sql));});
