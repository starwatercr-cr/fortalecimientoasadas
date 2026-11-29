import {test} from 'node:test';
import assert from 'node:assert/strict';
import {panelAPI} from '../netlify/lib/panel.mjs';
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',U='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
class PublicError extends Error{constructor(status,message){super(message);this.status=status;}}
function harness({role='Administración',admin=false,race=false}={}){const db=[];let uid=0;const deps={PublicError,uuid:s=>/^[0-9a-f-]{36}$/.test(s),json:(d,s=200)=>Response.json(d,{status:s}),body:r=>r.json(),sessionToken:()=> 'token',authorized:async()=>({user:{id:U},admin,role,asada:admin?null:{id:A,name:'ASADA A'}}),sb:async(endpoint,options={})=>{const u=new URL('https://x'+endpoint);if(u.pathname==='/rest/v1/asadas')return [{id:A,name:'ASADA A'}];assert.equal(u.pathname,'/rest/v1/panel_records');if(options.method==='POST'){const r={...options.body,id:'dddddddd-dddd-4ddd-8ddd-'+String(++uid).padStart(12,'0'),version:1,deleted:false};db.push(r);return [r];}let rows=db.filter(x=>u.searchParams.get('asada_id')==='eq.'+x.asada_id&&u.searchParams.get('year')==='eq.'+x.year&&!x.deleted);if(u.searchParams.has('id'))rows=rows.filter(x=>u.searchParams.get('id')==='eq.'+x.id);if(u.searchParams.has('version'))rows=rows.filter(x=>u.searchParams.get('version')==='eq.'+x.version);if(options.method==='PATCH'){if(race)return [];for(const r of rows)Object.assign(r,options.body);return rows;}return rows.slice(Number(u.searchParams.get('offset')||0),Number(u.searchParams.get('offset')||0)+1000);}};
const request=(route,body)=>new Request('https://site/api/'+route,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});return {db,call:(route,body)=>panelAPI(route.split('?')[0],request(route,body),deps),save:(kind,payload,extra={})=>panelAPI('panel-save',request('panel-save',{asada:A,year:2026,kind,payload,...extra}),deps)};}
const samples={settings:{opening:200000,fund:100000,note:''},movement:{date:'2026-01-01',type:'out',amount:1500,part:'Administración',concept:'Pago',reference:''},petty:{date:'2026-01-01',amount:1000,concept:'Compra',reference:'CC1',responsible:'Ana',reimbursed:false},budget:{part:'Administración',amount:500000,reference:''},statement:{date:'2026-12-31',cash:10,receivables:20,fixed:30,other:40,liabilities:25,payables:10,equity:75,income:100,expenses:50,note:''},asset:{date:'2020-01-01',code:'A1',name:'Bomba',category:'Equipo',cost:5000,depreciation:1000,life:10,location:'Pozo',responsible:'Luis',state:'En servicio'},agreement:{date:'2026-01-01',due:'2027-01-01',code:'JD1',title:'Dar seguimiento',responsible:'Ana',progress:10,state:'En proceso',note:''}};
test('los siete tipos se guardan y se recuperan en una consulta nueva sin datos ficticios',async()=>{const h=harness();assert.equal((await (await h.call('panel-data?year=2026&asada='+A)).json()).records.length,0);for(const [kind,payload] of Object.entries(samples))assert.equal((await h.save(kind,payload)).status,201);const read=await (await h.call('panel-data?year=2026&asada='+A)).json();assert.equal(read.records.length,7);assert.deepEqual(read.records.find(x=>x.kind==='movement').payload,samples.movement);});
test('una ASADA no puede leer ni escribir bajo el identificador de otra',async()=>{const h=harness();await assert.rejects(h.call('panel-data?year=2026&asada='+B),e=>e.status===403);await assert.rejects(h.save('movement',samples.movement,{asada:B}),e=>e.status===403);assert.equal(h.db.length,0);});
test('Operación consulta pero no cambia los datos',async()=>{const h=harness({role:'Operación'});assert.equal((await (await h.call('panel-data?year=2026')).json()).canEdit,false);await assert.rejects(h.save('movement',samples.movement),e=>e.status===403);});
test('editar y archivar conservan versiones y rechazan datos desactualizados',async()=>{const h=harness();const r=(await (await h.save('movement',samples.movement)).json()).record;await h.save('movement',{...samples.movement,amount:2000},{id:r.id,version:1});await assert.rejects(h.save('movement',samples.movement,{id:r.id,version:1}),e=>e.status===409);await h.save('movement',{}, {id:r.id,version:2,archive:true});assert.equal(h.db[0].version,3);assert.equal((await (await h.call('panel-data?year=2026')).json()).records.length,0);});
test('una edición simultánea durante el PATCH no sobrescribe el registro',async()=>{const h=harness({race:true});const r=(await (await h.save('movement',samples.movement)).json()).record;await assert.rejects(h.save('movement',samples.movement,{id:r.id,version:1}),e=>e.status===409);});
test('validación rechaza fechas y montos; el servidor fija el avance según el estado',async()=>{const h=harness();for(const [kind,payload] of [['movement',{...samples.movement,amount:-1}],['movement',{...samples.movement,date:'2026-02-30'}],['asset',{...samples.asset,depreciation:9999}],['statement',{...samples.statement,payables:999}]])await assert.rejects(h.save(kind,payload),e=>e.status===400);assert.equal(h.db.length,0);const r=await h.save('agreement',{...samples.agreement,state:'Cumplido',progress:50});assert.equal((await r.json()).record.payload.progress,100);});
test('una consulta completa no trunca a mil movimientos',async()=>{const h=harness();for(let i=0;i<1001;i++)h.db.push({id:String(i),asada_id:A,year:2026,kind:'movement',payload:samples.movement});assert.equal((await (await h.call('panel-data?year=2026')).json()).records.length,1001);});
test('Presupuesto: guarda clasificación, rechaza categorías incompatibles y conserva caja chica',async()=>{
 const h=harness(),c={service:'Acueducto',budgetType:'expense',group:'Operativos'};
 for(const kind of ['budget','movement','petty']){const p={...samples[kind],...c,...(kind==='petty'?{part:'Materiales'}:{})};const r=await h.save(kind,p);assert.equal(r.status,201);assert.deepEqual((await r.json()).record.payload,p);}
 for(const [kind,fields] of [['budget',{service:'Otra ASADA'}],['budget',{budgetType:'income',group:'Operativos'}],['movement',{budgetType:'income',group:'Ingresos'}],['petty',{budgetType:'income',group:'Ingresos'}]])await assert.rejects(h.save(kind,{...samples[kind],...c,...fields}),e=>e.status===400);
 const income=await h.save('movement',{...samples.movement,type:'in',...c,budgetType:'income',group:'Ingresos'});assert.equal(income.status,201);
 const investment=await h.save('movement',{...samples.movement,...c,budgetType:'investment',group:'Inversiones'});assert.equal(investment.status,201);
});
test('estado financiero conserva detalle por cuenta y valida los totales del grupo',async()=>{
 const h=harness();const lines=[{group:'cash',name:'Caja',amount:3},{group:'cash',name:'Bancos',amount:7}];
 const saved=await (await h.save('statement',{...samples.statement,lines})).json();assert.deepEqual(saved.record.payload.lines,lines);
 await assert.rejects(h.save('statement',{...samples.statement,lines:[{...lines[0],amount:12}]}),e=>e.status===400);
 await assert.rejects(h.save('statement',{...samples.statement,lines:[{group:'unknown',name:'Caja',amount:10}]}),e=>e.status===400);
});

test('Presupuesto: junio reasigna con aprobación y noviembre histórico se conserva sin permitir cambios',async()=>{
 const h=harness(),base={...samples.budget,amount:100000,part:'Materiales',reference:'Acta inicial',service:'Acueducto',budgetType:'expense',group:'Operativos'};
 const r=(await (await h.save('budget',base)).json()).record;
 await h.save('movement',{...samples.movement,amount:45000,part:'Materiales',service:'Acueducto',budgetType:'expense',group:'Operativos',date:'2026-05-20'});
 const j={month:6,date:'2026-06-15',delta:-20000,reference:'Acuerdo 10',reason:'Compra no ejecutada',approvalConfirmed:true,redirect:{purpose:'Compra de activo',budgetType:'investment',group:'Inversiones',part:'Macromedidor'}},n={month:11,date:'2026-11-20',delta:-10000,reference:'Acuerdo 25',reason:'Cambio histórico'};
 const revision={...base,amount:80000,originalAmount:100000,adjustments:[j]};
 await assert.rejects(h.save('budget',{...revision,adjustments:[j,n]},{id:r.id,version:r.version}));
 await assert.rejects(h.save('budget',{...revision,adjustments:[{...j,approvalConfirmed:false}]},{id:r.id,version:r.version}));
 await assert.rejects(h.save('budget',{...revision,amount:40000,adjustments:[{...j,delta:-60000}]},{id:r.id,version:r.version}));
 const saved=(await (await h.save('budget',revision,{id:r.id,version:r.version})).json()).record;
 assert.equal(saved.payload.amount,80000);assert.equal(saved.payload.originalAmount,100000);assert.deepEqual(saved.payload.adjustments,[j]);
 // Fixture representing a modification saved in the previous version of the system.
 h.db.find(x=>x.id===r.id).payload={...revision,amount:70000,adjustments:[j,n]};
 const historical={...revision,amount:70000,adjustments:[j,n]};
 const preserved=(await (await h.save('budget',historical,{id:saved.id,version:saved.version})).json()).record;
 assert.deepEqual(preserved.payload.adjustments,[j,n]);
 for(const payload of [{...historical,originalAmount:110000},{...historical,adjustments:[j]},{...historical,part:'Otro'},{...historical,adjustments:[{...j,date:'2026-07-01'},n]},{...historical,adjustments:[j,{...n,delta:-20000}]},{...historical,adjustments:[{...j,reference:''},n]}])await assert.rejects(h.save('budget',payload,{id:preserved.id,version:preserved.version}));
 await assert.rejects(h.save('budget',{}, {id:preserved.id,version:preserved.version,archive:true}),e=>e.status===409);
});
