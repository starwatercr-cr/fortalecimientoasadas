import test from 'node:test';
import assert from 'node:assert/strict';
import {panelAPI} from '../netlify/lib/panel.mjs';
import {decisionSummary} from '../private/decision-model.js';
import {computeWater} from '../private/water-model.js';
const tenant='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const water={name:'Verano actual',date:'2026-02-01',note:'Aforos del mes',season:'summer',sources:[{name:'Naciente',summer:2,winter:null,summerDate:'2026-01-20',winterDate:''}],days:30,connections:100,average:20,loss:20,input:null,recorded:0,reduction:50,added:50,improvement:10};
const plan={objective:'Mejorar mantenimiento',title:'Lavar tanque',indicator:'Tanques lavados',target:'Un tanque',area:'Operación',responsible:'Fontanería',date:'2026-02-01',due:'2026-02-28',budget:50000,part:'Mantenimiento',progress:0,state:'Pendiente',approval:'Borrador',approvalDate:'',agreement:'',note:''};
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
function harness(role='Administración'){
 let rows=[],queries=[];const ctx={PublicError,sessionToken:()=>'',authorized:async()=>({admin:false,role,asada:{id:tenant,name:'ASADA de prueba'},user:{id:other}}),body:r=>r.json(),uuid:s=>/^[0-9a-f-]{36}$/.test(s),json:(data,status=200)=>({data,status}),sb:async(route,opts)=>{queries.push(route);const url=new URL(route,'https://test.local'),q=url.searchParams;const filtered=()=>rows.filter(r=>(!q.get('id')||q.get('id')==='eq.'+r.id)&&(!q.get('version')||q.get('version')==='eq.'+r.version)&&(!q.get('deleted')||!r.deleted)&&(!q.get('year')||q.get('year')==='eq.'+r.year)&&(!q.get('asada_id')||q.get('asada_id')==='eq.'+r.asada_id)&&(!q.get('kind')||['water','workplan'].includes(r.kind)));
 if(opts?.method==='POST'){const row={id:'33333333-3333-4333-8333-'+String(rows.length+1).padStart(12,'0'),version:1,created_at:'2026-02-01',...opts.body};rows.push(row);return [row];}
 if(opts?.method==='PATCH'){const result=filtered().map(r=>Object.assign(r,opts.body));return result;}
 return filtered().slice(Number(q.get('offset')||0));}};
 return {queries,call:async(api,input)=>panelAPI(api,new Request('https://test.local/api/'+api+(input?'':'?asada='+tenant+'&year=2026'),input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({asada:tenant,year:2026,...input})}:{}),ctx)};
}
const rejectStatus=(status)=>e=>e.status===status;
test('saved water round trip keeps zeros and pending values and computes trusted results',async()=>{const h=harness();const saved=await h.call('panel-save',{kind:'water',payload:{...water,results:{scenarioMargin:999}}});assert.equal(saved.status,201);assert.equal(saved.data.record.payload.recorded,0);assert.equal(saved.data.record.payload.input,null);assert.equal(saved.data.record.payload.results.scenarioMargin,2592-150*20/.9);const loaded=await h.call('panel-planning');assert.equal(loaded.data.records[0].payload.sources[0].winter,null);assert.equal(loaded.data.canSaveWater,true);assert(h.queries.at(-1).includes('&kind=in.(workplan,water)'));});
test('tenant isolation, role limits and optimistic updates',async()=>{const h=harness('Operación');await assert.rejects(h.call('panel-save',{asada:other,kind:'water',payload:water}),rejectStatus(403));await assert.rejects(h.call('panel-save',{kind:'workplan',payload:plan}),rejectStatus(403));const {data}=await h.call('panel-save',{kind:'water',payload:water});const r=data.record;await h.call('panel-save',{id:r.id,version:1,kind:'water',payload:{...water,name:'Actualizado'}});await assert.rejects(h.call('panel-save',{id:r.id,version:1,kind:'water',payload:water}),rejectStatus(409));await h.call('panel-save',{id:r.id,version:2,kind:'water',archive:true});assert.equal((await h.call('panel-planning')).data.records.length,0);});
test('validates water dates, precision, bounds, example data and missing fields',async()=>{const h=harness();for(const changes of [{days:0},{date:'2026-02-30'},{loss:96},{connections:1.5},{example:true},{sources:Array(21).fill(water.sources[0])},{season:'x'},{reduction:101},{input:-1},{sources:[{...water.sources[0],summerDate:'2026-02-30'}]}])await assert.rejects(h.call('panel-save',{kind:'water',payload:{...water,...changes}}),rejectStatus(400));const p=(await h.call('panel-save',{kind:'water',payload:{...water,connections:null,average:null}})).data.record.payload;assert.equal(p.results.scenarioMargin,null);assert.equal(p.sources[0].summer,2);});
test('validates annual plan approval, deadlines and completion state',async()=>{const h=harness('Junta Directiva');for(const changes of [{due:'2025-12-31'},{due:'2026-01-01'},{approval:'Aprobado'},{progress:100},{state:'Cumplido',progress:50}])await assert.rejects(h.call('panel-save',{kind:'workplan',payload:{...plan,...changes}}),rejectStatus(400));const r=(await h.call('panel-save',{kind:'workplan',payload:{...plan,approval:'Aprobado',approvalDate:'2026-01-01',agreement:'Acta 01, acuerdo 4',progress:100,state:'Cumplido'}})).data.record;assert.equal(r.payload.budget,50000);});
test('nota rápida conserva su identidad al asignarle fecha dentro del plan',async()=>{
 const h=harness(),draft={title:'Consultar aforos',area:'Administración',date:'2026-02-03',due:'2026-02-03',responsible:'Por asignar',state:'Pendiente',approval:'Borrador',progress:0,budget:0,quickNote:true,scheduled:false};
 const saved=(await h.call('panel-save',{kind:'workplan',payload:draft})).data.record;
 assert.equal(saved.payload.scheduled,false);assert.equal(saved.payload.agreement,'');
 const updated=(await h.call('panel-save',{kind:'workplan',id:saved.id,version:saved.version,payload:{...saved.payload,date:'2026-02-10',due:'2026-02-10',scheduled:true}})).data.record;
 assert.equal(updated.id,saved.id);assert.equal(updated.payload.quickNote,true);assert.equal(updated.payload.scheduled,true);
 await assert.rejects(h.call('panel-save',{kind:'workplan',payload:{...plan,scheduled:false}}),rejectStatus(400));
});
test('decision center respects cutoff and excludes cancelled/completed deadlines',()=>{const rows=[{id:'past',kind:'water',payload:water,updated_at:'2026-02-01'},{id:'future',kind:'water',payload:{...water,date:'2026-03-01'},updated_at:'2026-03-01'},{kind:'workplan',payload:plan},{kind:'workplan',payload:{...plan,state:'Cancelado'}},{kind:'workplan',payload:{...plan,state:'Cumplido',progress:100}},{kind:'workplan',payload:{...plan,quickNote:true,scheduled:false,title:'Idea sin fecha'}}];const s=decisionSummary({panel:{records:[]},planning:{records:rows},year:2026,month:2,today:'2026-03-01'});assert.equal(s.water.id,'past');assert.equal(s.planLate.length,1);assert.equal(s.plans.length,3);assert.equal(s.expense,null);assert.equal(s.annual,null);assert.equal(s.waterResults.scenarioMargin,computeWater({...water,flows:[2]}).scenarioMargin);const empty=decisionSummary({year:2026,month:1,today:'2026-01-01',planning:{records:rows}});assert.equal(empty.water,null);assert.equal(empty.plans.length,0);});

test('el plan admite tareas rápidas y conserva el seguimiento y la aprobación cuando se agregan',async()=>{
 const h=harness();
 const quick={...plan,objective:'',target:'',indicator:'',part:'',budget:0};
 const {data:{record}}=await h.call('panel-save',{kind:'workplan',payload:quick});
 assert.deepEqual(record.payload,quick);
 const started=(await h.call('panel-save',{kind:'workplan',id:record.id,version:record.version,
  payload:{...record.payload,state:'En proceso',approval:'Aprobado',approvalDate:'2026-02-01',agreement:'Acta 01-2026'}})).data.record;
 const completed=(await h.call('panel-save',{kind:'workplan',id:started.id,version:started.version,
  payload:{...started.payload,state:'Cumplido',progress:100,note:'Trabajo verificado'}})).data.record;
 assert.equal(completed.payload.progress,100);
 assert.equal(completed.payload.note,'Trabajo verificado');
 assert.equal(completed.payload.due,quick.due);
 assert.equal(completed.payload.approval,'Aprobado');
 assert.equal(completed.payload.agreement,'Acta 01-2026');
});

test('agenda admite tipos y horas opcionales y conserva los registros anteriores',async()=>{
 const h=harness();
 const response=await h.call('panel-save',{kind:'workplan',payload:{...plan,activityType:'Sello Regulatorio',time:'09:30'}});
 assert.equal(response.data.record.payload.activityType,'Sello Regulatorio');
 assert.equal(response.data.record.payload.time,'09:30');
 for(const changes of [{activityType:'No permitido'},{time:'24:00'},{time:'09:60'},{time:'9:00'}])await assert.rejects(h.call('panel-save',{kind:'workplan',payload:{...plan,...changes}}),rejectStatus(400));
 const r=response.data.record;
 const completed=await h.call('panel-save',{kind:'workplan',id:r.id,version:r.version,payload:{...r.payload,state:'Cumplido',progress:100}});
 assert.equal(completed.data.record.payload.time,'09:30');
});
test('water scenario saves planning assumptions and server computes tank figures, validates climate and measured storage',async()=>{
 const h=harness(),payload={...water,demandBasis:'population',occupancy:3.8,perCapita:170,climate:8,reserveHours:24,peakFactor:1.2,tankCapacity:100,tankStored:50};
 const {data:{record}}=await h.call('panel-save',{kind:'water',payload});assert.equal(record.payload.modelVersion,2);assert.equal(record.payload.occupancy,3.8);assert.equal(record.payload.results.tankPercent,50);assert.equal(record.payload.results.projectedReserve,record.payload.results.projectedDaily*1.2);
 for(const c of [{climate:11},{tankStored:101},{occupancy:0},{peakFactor:.5}])await assert.rejects(h.call('panel-save',{kind:'water',payload:{...payload,...c}}),rejectStatus(400));
});
