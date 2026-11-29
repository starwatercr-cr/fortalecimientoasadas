import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/finance-registers.js';
const f=globalThis.SWFinanceRegisters;
const r=(payload)=>({payload});
const vouchers=[r({amount:65000,reimbursed:false,date:'2026-11-20',concept:'Reparación'}),r({amount:12000,reimbursed:true,date:'2026-10-01',concept:'Refrigerio'})];
test('caja chica: reintegros no duplican gastos y saldo refleja pendientes',()=>{
 assert.deepEqual(f.pettyNumbers(vouchers,150000),{fund:150000,pending:65000,reimbursed:12000,available:85000,total:77000,pendingCount:1});
 assert.equal(f.pettyNumbers(vouchers,50000).available,-15000);
 assert.equal(f.pettyNumbers([r({amount:0.1}),r({amount:0.2})],1).pending,0.3);
 assert.equal(f.filterRows('petty',vouchers,{query:'reparacion',month:'11',status:'pending'}).length,1);
 assert.equal(f.filterRows('petty',vouchers,{query:'',month:'all',status:'reimbursed'}).length,1);
});
test('activos: valor en libros usa la depreciación registrada y filtros no alteran totales',()=>{
 const assets=[r({name:'Vehículo',cost:25000000,depreciation:150000,category:'Vehículos',state:'En servicio'}),r({name:'Equipo',cost:450000,depreciation:250000,category:'Equipos',state:'En servicio'})];
 assert.deepEqual(f.assetNumbers(assets),{count:2,cost:25450000,depreciation:400000,book:25050000});
 assert.equal(f.filterRows('assets',assets,{query:'vehiculo',category:'all',status:'all'}).length,1);
 assert.match(f.print({module:'assets',rows:assets}),/Vehículo/);
 assert.match(f.print({module:'assets',rows:assets}),/Equipo/);
 assert.doesNotMatch(f.print({module:'assets',rows:[r({name:'<script>',cost:1,depreciation:0})]}),/<script>/);
});
