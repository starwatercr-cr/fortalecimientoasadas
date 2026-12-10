import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('private/panel-gestion.js','utf8');
const begin=source.indexOf('let planArea='),end=source.indexOf('function wireWorkplanForm',begin);
const base={area:'Administración',title:'Reunión con la Junta',date:'2026-02-03',due:'2026-02-03',time:'09:30',activityType:'Reunión',responsible:'Administración',state:'Pendiente',progress:0};
const records=[{id:'a',payload:base},{id:'b',payload:{...base,title:'Sello Regulatorio',date:'2026-02-02',due:'2026-02-05',area:'Operación',time:'',state:'Cumplido',progress:100}}];
const c={year:2026,assemblyLink:new URLSearchParams(),items:()=>records,state:p=>p.state,canEdit:true,esc:s=>String(s??''),money:n=>'₡'+n,btn:(label,kind)=>'<button data-new="'+kind+'">'+label+'</button>',table:(h,r)=>JSON.stringify(r),field:(key,label,value)=>'<input name="'+key+'" value="'+(value||'')+'">',amount:()=>'',selectField:()=>''};
vm.createContext(c);vm.runInContext(source.slice(begin,end),c);
test('calendario muestra 28 días, áreas y actividades con fecha y hora',()=>{
 vm.runInContext("planReference='2026-02-03';planArea='Todas';planDisplay='day'",c);
 const h=vm.runInContext('workplanView()',c);
 assert.equal((h.match(/data-plan-day=/g)||[]).length,28);
 assert.match(h,/data-plan-day="2026-02-03" aria-pressed="true"/);
 assert(h.includes('Reunión con la Junta'));assert(h.includes('9:30 a. m.'));assert(h.includes('Sello Regulatorio'));assert(h.includes('Cumplido'));
 assert(h.includes('data-plan-area="Operación"'));assert(h.includes('Nueva actividad'));
 vm.runInContext("planArea='Operación'",c);
 const op=vm.runInContext('workplanView()',c);assert(!op.includes('Reunión con la Junta'));assert(op.includes('Sello Regulatorio'));
});
test('día vacío, navegación mensual y formulario conservan fecha seleccionada',()=>{
 vm.runInContext("planArea='Todas';planReference='2026-02-20';planDisplay='day'",c);
 assert(vm.runInContext('workplanView()',c).includes('Día sin actividades'));
 assert(vm.runInContext('workplanFields(null)',c).includes('name="date" value="2026-02-20"'));
 vm.runInContext("planDisplay='month'",c);assert(vm.runInContext('workplanView()',c).includes('Reunión con la Junta'));
 assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext("workplanRange('month','2028-02-12')",c))),['2028-02-01','2028-02-29']);
 assert(vm.runInContext('workplanPrint()',c).includes('Reunión con la Junta'));
});
test('nota rápida sin fecha queda en la bandeja y al programarla entra en el calendario',()=>{
 const note={id:'nota',payload:{...base,title:'Consultar estado de los aforos',quickNote:true,scheduled:false,date:'2026-02-03',due:'2026-02-03'}};
 records.push(note);
 try{
  vm.runInContext("planArea='Todas';planReference='2026-02-03';planDisplay='day'",c);
  const inbox=vm.runInContext('workplanView()',c);
  assert.match(inbox,/Por planificar/);
  assert.match(inbox,/data-quick-plan="nota"/);
  assert.equal((inbox.match(/Consultar estado de los aforos/g)||[]).length,1);
  note.payload.scheduled=true;
  const planned=vm.runInContext('workplanView()',c);
  assert(!planned.includes('>Asignar fecha</button>'));
  assert.match(planned,/Consultar estado de los aforos/);
  assert.match(planned,/data-calendar-complete="nota"/);
 }finally{records.pop();}
});
