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

test('caja chica: intervalos inclusivos por comprobante o fecha efectiva de reintegro',()=>{
 const rows=[r({date:'2026-01-01',reimbursed:true,reimbursementDate:'2026-02-10',amount:500}),r({date:'2026-02-10',reimbursed:false,amount:200}),r({date:'2026-02-15',reimbursed:true,reimbursementDate:'2026-03-02',amount:300}),r({date:'2026-02-28',reimbursed:true,amount:100})];
 const f0={query:'',month:'all',status:'all',from:'2026-02-10',to:'2026-02-15',dateBasis:'voucher'};
 assert.equal(f.filterRows('petty',rows,f0).length,2);
 assert.equal(f.filterRows('petty',rows,{...f0,status:'pending'}).length,1);
 assert.equal(f.filterRows('petty',rows,{...f0,status:'reimbursed'}).length,1);
 assert.equal(f.filterRows('petty',rows,{...f0,dateBasis:'reimbursement'}).length,1);
 assert.equal(f.filterRows('petty',rows,{...f0,to:'',dateBasis:'reimbursement'}).length,2);
 assert.equal(f.filterRows('petty',rows,{...f0,from:'2026-03-01',to:'2026-02-01'}).length,0);
});

test('exportaciones de caja chica: solo registros filtrados, metadatos y valores numéricos',async()=>{
 const {reportData,createPettyWorkbook}=await import('../public/petty-export.js');
 const rows=[r({date:'2026-10-02',reference:'0009',concept:'=No ejecutar',amount:25000,reimbursed:false}),r({date:'2026-10-03',reference:'0010',concept:'Refrigerio',amount:1000.25,reimbursed:true,reimbursementDate:'2026-10-05'})];
 const filters={from:'2026-10-01',to:'2026-10-31',month:'all',status:'pending',query:'',dateBasis:'voucher'};
 const d=reportData({name:'ASADA de prueba',year:2026,rows:f.filterRows('petty',rows,filters),filters});
 assert.equal(d.data.length,1);assert.equal(d.data[0][1],'0009');assert.equal(d.data[0][5],25000);assert.deepEqual(d.totals,{pending:25000,reimbursed:0,total:25000});
 assert(d.criteria.some(([k,v])=>k==='Desde'&&v==='01/10/2026'));
 const blob=createPettyWorkbook(d),bytes=new Uint8Array(await blob.arrayBuffer()),xml=new TextDecoder().decode(bytes);
 assert.equal(blob.type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x04034b50);
 assert.match(xml,/<c r="F2" s="2"><v>25000<\/v><\/c>/);
 assert.match(xml,/<t xml:space="preserve">=No ejecutar<\/t>/);
 assert.doesNotMatch(xml,/<f>/);
 assert.doesNotMatch(xml,/Refrigerio/);
});
