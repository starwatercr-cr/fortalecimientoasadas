import test from 'node:test';
import assert from 'node:assert/strict';
import {computeWater,waterAnalysisComments} from '../private/water-model.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const base={flows:[3,2],days:30,connections:400,average:20,loss:30,input:null,recorded:null,reduction:0,added:50,improvement:0,occupancy:3.5,climate:5,reserveHours:24,peakFactor:1,tankCapacity:350,tankStored:175,demandBasis:'connections',perCapita:null};
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
test('water model separates climate sensitivity, projected demand, measured level and reserve capacity',()=>{
 const r=computeWater(base);close(r.measuredFlow,5);close(r.projectedFlow,4.75);close(r.population,1400);close(r.projectedPopulation,1575);close(r.projectedDaily,450*20/30/.7);close(r.projectedReserve,r.projectedDaily);close(r.tankGap,r.projectedDaily-350);assert.equal(r.tankPercent,50);close(r.actualCoverage,175/r.projectedDaily*24);assert.equal(r.theoreticalAdditional,0);assert(waterAnalysisComments(base,r).some(t=>t.includes('no genera caudal')));
 const adjusted=computeWater({...base,reduction:10,climate:10});close(adjusted.projectedFlow,4.05);
});
test('population method affects demand only when chosen and missing inputs never imply an empty tank',()=>{
 const a=computeWater({...base,demandBasis:'population',perCapita:170,occupancy:3.8});
 close(a.average,3.8*170*30/1000);close(a.projectedDaily,450*3.8*170/1000/.7);
 assert.equal(computeWater({...base,occupancy:3.8}).demand,computeWater(base).demand);
 assert.equal(computeWater({...base,demandBasis:'population',perCapita:null}).demand,null);
 assert.equal(computeWater({...base,tankStored:null}).tankPercent,null);
 assert.equal(computeWater({...base,tankStored:0}).tankPercent,0);
 assert.equal(computeWater({...base,tankStored:350}).tankPercent,100);
 assert.equal(computeWater({...base,tankStored:400}).tankPercent,null);
 assert.equal(computeWater({...base,peakFactor:null}).projectedReserve,null);
});
test('positive water balance never implies automatic availability; equivalent connections calculated after additions',()=>{
 const d={...base,flows:[10],loss:0,climate:0,added:100,tankCapacity:1000,peakFactor:1.5,reserveHours:12};const r=computeWater(d);
 close(r.projectedReserve,r.projectedDaily*1.5*.5);
 assert.equal(r.theoreticalAdditional,796);assert(waterAnalysisComments(d,r).some(t=>t.includes('Antes de recomendar nuevas previstas')));
 assert.equal(computeWater({...d,flows:[null]}).theoreticalAdditional,null);
});
test('tank illustration distinguishes actual full, half, empty and unknown in rendered UI',()=>{
 const js=readFileSync('private/agua.js','utf8'),out={innerHTML:''},ctx={el:()=>out,safe:s=>String(s),waterAnalysisComments,Intl,Number,Math};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('function renderProfessional('),js.indexOf('function update(){')),ctx);
 for(const [stored,expected]of [[350,'Lleno'],[175,'Parcialmente lleno'],[0,'Vacío'],[null,'Nivel no medido']]){
  const d={...base,tankStored:stored};ctx.d=d;ctx.r=computeWater(d);ctx.sources=[{name:'Naciente A',summer:3,winter:4,summerDate:'2026-04-01'}];vm.runInContext("renderProfessional(d,r,sources,'summer')",ctx);assert(out.innerHTML.includes(expected));assert(out.innerHTML.includes('Almacenamiento adicional'));assert(out.innerHTML.includes('Naciente A'));
 }
});

test('professional recommendation distinguishes deficit, storage gap, incomplete data and conditional margin',async()=>{
 const {buildWaterDecision}=await import('../private/water-model.js');
 const sources=[{summer:5,winter:7,summerDate:'2026-04-01',winterDate:'2026-09-01'}],context={sources,season:'summer',days:30};
 const d=base,r=computeWater(d),deficit=buildWaterDecision(d,r,context);
 assert.equal(deficit.tone,'critical');assert.match(deficit.summary,/Brecha de/);assert.equal(deficit.actions[0].rank,1);assert.match(deficit.actions[0].decision,/sustituto de caudal/);assert(deficit.actions.some(a=>a.title.includes('almacenamiento')&&a.evidence.includes('Brecha')));
 const gap={...d,flows:[10],tankCapacity:100},gapDecision=buildWaterDecision(gap,computeWater(gap),context);assert.equal(gapDecision.tone,'warning');
 const full={...gap,tankCapacity:1000},favorable=buildWaterDecision(full,computeWater(full),context);assert.equal(favorable.tone,'conditional');assert.match(favorable.summary,/no constituye una autorización/);
 const unknown={...d,flows:[null]},missing=buildWaterDecision(unknown,computeWater(unknown),context);assert.equal(missing.tone,'pending');
 assert.equal(buildWaterDecision(full,computeWater(full),{...context,sources:[{summer:5}]}).tone,'pending');
 assert(favorable.actions.every(a=>a.evidence&&a.decision&&a.owner&&a.deliverable));assert(!favorable.summary.includes('NaN'));
});
test('decision report is rendered with priorities and removed MINAE map section',()=>{
 const html=readFileSync('private/nuestra-agua.html','utf8'),js=readFileSync('private/agua.js','utf8');assert.match(html,/Recomendación técnica para la toma de decisiones/);assert(!html.includes('Consultar fuentes en el mapa del MINAE'));assert(!html.includes('mapas.da.go.cr'));assert.match(js,/RECOMENDACIÓN TÉCNICA PARA LA TOMA DE DECISIONES/);assert.match(js,/Responsable sugerido/);assert.match(js,/Entregable esperado/);
});
test('connection capacity display shows remaining estimate separately from projected connections',()=>{
 const js=readFileSync('private/agua.js','utf8'),out={innerHTML:''},d={...base,flows:[10],tankCapacity:1000},ctx={el:()=>out,safe:s=>String(s),waterAnalysisComments,d,r:computeWater(d),sources:[{name:'Fuente',summer:10,winter:12,summerDate:'2026-04-01'}]};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('function renderProfessional('),js.indexOf('function renderDecision(')),ctx);
 vm.runInContext("renderProfessional(d,r,sources,'summer')",ctx);
 assert.match(out.innerHTML,/CONEXIONES ADICIONALES ESTIMADAS/);
 assert.match(out.innerHTML,/Nuevas ya proyectadas<\/small><strong>50<\/strong>/);
 assert.match(out.innerHTML,/Total del escenario<\/small><strong>450<\/strong>/);
 assert.match(readFileSync('public/water-analysis.css','utf8'),/wa-capacity-top>b\{[^}]*white-space:nowrap/);
});
