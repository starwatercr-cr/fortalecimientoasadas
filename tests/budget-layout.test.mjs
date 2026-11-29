import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync('private/panel-gestion.js','utf8');
const ctx=vm.createContext({months:['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'],sum:a=>a.reduce((s,n)=>s+Number(n||0),0),esc:s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'),money:n=>'₡'+n,pct:n=>Number.isFinite(n)?n+' %':'Sin base'});
vm.runInContext(source.slice(source.indexOf('const budgetServices='),source.indexOf('function cashMatrix(')),ctx);
const part={service:'Acueducto',budgetType:'expense',group:'Operativos',part:'Sueldos'};
test('Presupuesto: doce meses, corte acumulado, centavos y partidas separadas por servicio y grupo',()=>{
 const budgets=[{...part,amount:100},{...part,group:'Administrativos',amount:200},{...part,service:'Hidrantes',amount:300}];
 const tx=[{...part,type:'out',amount:20.10,date:'2026-01-01'},{...part,type:'out',amount:0.20,date:'2026-01-02'},{...part,type:'out',amount:110,date:'2026-12-31'},{...part,group:'Administrativos',type:'out',amount:40,date:'2026-02-01'}];
 const rows=ctx.budgetMatrix(budgets,tx,2);assert.equal(rows.length,3);const operating=rows.find(r=>r.service==='Acueducto'&&r.group==='Operativos');assert.equal(operating.executed,20.30);assert.equal(operating.remaining,79.70);assert.equal(operating.monthly[11],110);assert.equal(operating.monthly.length,12);
 const html=ctx.budgetHorizontal(rows,2);assert.equal((html.match(/scope="col"/g)||[]).length,17);assert.match(html,/Acumulado a Feb/);assert.match(html,/sw-budget-future/);assert.match(ctx.budgetHorizontal(ctx.budgetMatrix(budgets,tx,12),12),/sw-negative/);
});
test('Presupuesto: ingresos e inversiones conservan clasificación, filtros y movimientos sin presupuesto',()=>{
 const budgets=[{...part,budgetType:'income',group:'Ingresos',amount:500},{...part,budgetType:'investment',group:'Inversiones',amount:100}];
 const tx=[{...budgets[0],type:'in',date:'2026-01-01',amount:50},{...budgets[1],type:'out',date:'2026-02-01',amount:150},{date:'2026-01-01',type:'out',amount:10,part:'<img>'}];
 const rows=ctx.budgetMatrix(budgets,tx);assert.equal(rows.length,3);assert.equal(rows.find(r=>r.budgetType==='income').remaining,450);assert.equal(rows.find(r=>r.budgetType==='investment').remaining,-50);assert.equal(rows.find(r=>r.service==='Sin clasificar').hasBudget,false);assert.equal(ctx.budgetMatrix(budgets,tx,12,'Hidrantes').length,0);assert.equal(ctx.budgetMatrix(budgets,tx,12,'Acueducto','income').length,1);assert.match(ctx.budgetHorizontal(rows,12),/&lt;img&gt;/);assert.doesNotMatch(ctx.budgetHorizontal(rows,12),/<img>/);
});
test('Presupuesto: registros anteriores se conservan sin inventar un servicio ni duplicar caja chica',()=>{
 const rows=ctx.budgetMatrix([{part:'Administración',amount:100}],[{date:'2026-01-01',type:'out',part:'Administración',amount:10}]);assert.equal(rows.length,1);assert.equal(rows[0].service,'Sin clasificar');assert.equal(rows[0].budgetType,'expense');assert.equal(rows[0].executed,10);
});

test('Presupuesto: mantiene importe original y aplica junio y noviembre únicamente al corte',()=>{
 const budget={...part,amount:135,originalAmount:100,adjustments:[{month:6,delta:50},{month:11,delta:-15}]};
 const tx=[{...part,type:'out',amount:90,date:'2026-05-25'},{...part,type:'out',amount:20,date:'2026-06-01'},{...part,type:'out',amount:10,date:'2026-11-01'}];
 const m5=ctx.budgetMatrix([budget],tx,5)[0],m6=ctx.budgetMatrix([budget],tx,6)[0],m11=ctx.budgetMatrix([budget],tx,11)[0];
 assert.equal(m5.annual,100);assert.equal(m5.remaining,10);assert.equal(m6.annual,150);assert.equal(m6.remaining,40);assert.equal(m11.annual,135);assert.equal(m11.remaining,15);assert.equal(m11.original,100);assert.equal(m11.june,50);assert.equal(m11.november,-15);
});

test('Junio: una reasignación conserva total, reduce origen y crea destino para ejecución',()=>{
 const originalBudget={...part,amount:75,originalAmount:100,adjustments:[{month:6,date:'2026-06-15',delta:-25,redirect:{purpose:'Compra de activo',budgetType:'investment',group:'Inversiones',part:'Medidor'}}]};
 const tx=[{...part,type:'out',amount:50,date:'2026-05-20'},{service:'Acueducto',budgetType:'investment',group:'Inversiones',part:'Medidor',type:'out',amount:10,date:'2026-07-01'}];
 const may=ctx.budgetMatrix([originalBudget],tx,5),july=ctx.budgetMatrix([originalBudget],tx,7);
 assert.equal(may.reduce((s,r)=>s+r.annual,0),100);assert.equal(july.reduce((s,r)=>s+r.annual,0),100);
 assert.equal(july.find(r=>r.part==='Sueldos').remaining,25);assert.equal(july.find(r=>r.part==='Medidor').annual,25);assert.equal(july.find(r=>r.part==='Medidor').remaining,15);
});
