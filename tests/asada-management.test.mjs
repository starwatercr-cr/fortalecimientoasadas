import test from 'node:test';
import assert from 'node:assert/strict';
import {asadaManagementAPI,validateManagementItem} from '../netlify/lib/asada-management.mjs';
import {CHECKLIST} from '../private/asada-management-catalog.js';

const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const request=(api,method='GET',asada=id)=>new Request('https://solucionesstarwater.com/api/'+api+'?asada='+asada,{method,headers:method==='POST'?{'origin':'https://solucionesstarwater.com'}:undefined});
const deps=(who,queries)=>({authorized:async()=>who,sessionToken:()=>'',uuid:x=>/^[0-9a-f-]{36}$/.test(x),body:async()=>({asada:id,itemId:'DX-001',version:1,payload:{priority:'Crítica',status:'Requiere acción',finding:'Falta acta',nextAction:'Solicitar',assignee:'Junta',dueDate:'2026-12-15',evidence:''}}),json:x=>x,PublicError:class extends Error{constructor(status,message){super(message);this.status=status;}},sb:async(path,options)=>{queries.push({path,options});if(path.includes('/asadas?'))return path.includes('id=eq.'+id)?[]:[{id:other,name:'Otra',active:true}];return [];}});

test('el diagnóstico central rechaza cuentas de ASADA antes de consultar expedientes',async()=>{
 const queries=[],d=deps({admin:false},queries);
 await assert.rejects(asadaManagementAPI('asada-management-list',request('asada-management-list'),d),e=>e.status===403);
 assert.equal(queries.length,0);
});
test('el guardado verifica la ASADA seleccionada y nunca escribe en otra',async()=>{
 const queries=[],d=deps({admin:true,user:{id:other}},queries);
 await assert.rejects(asadaManagementAPI('asada-management-save',request('asada-management-save','POST'),d),e=>e.status===404);
 assert.equal(queries.length,1);
 assert.match(queries[0].path,/id=eq\.11111111/);
});
test('prioridad, fecha y punto deben pertenecer al catálogo',()=>{
 const base={itemId:'DX-150',payload:{priority:'Alta',status:'Por revisar',finding:'',nextAction:'',assignee:'',dueDate:null,evidence:''}};
 assert.equal(validateManagementItem(base).priority,'Alta');
 assert.equal(validateManagementItem({...base,itemId:'DX-151'}),null);
 assert.equal(validateManagementItem({...base,payload:{...base.payload,dueDate:'2026-02-30'}}),null);
});
test('el catálogo conserva los expedientes previos e incluye los nuevos frentes de mejora',()=>{
 assert.equal(CHECKLIST.length,150);
 assert.equal(CHECKLIST[93].id,'DX-094');
 assert.equal(CHECKLIST[93].title,'Estudio técnico del acueducto');
 assert.equal(CHECKLIST[115].id,'DX-116');
 assert.equal(new Set(CHECKLIST.map(x=>x.id)).size,150);
 for(const term of ['Bandera Azul Ecológica','Sello de Calidad Sanitaria','medidores inteligentes','Caudalímetros','Telemetría']){
  assert.ok(CHECKLIST.some(x=>x.title.toLowerCase().includes(term.toLowerCase())),term);
 }
});
