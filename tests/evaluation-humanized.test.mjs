import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluationAreas,evaluationResult,evaluationRoles,evaluationAreasV3,evaluationResultV3} from '../private/evaluation-model.js';
import {validateTeam} from '../netlify/lib/team.mjs';
const fail=m=>{throw Error(m);};
const make=type=>({type,evaluationVersion:3,start:'2026-01-01',end:'2026-03-31',date:'2026-04-01',evaluator:'Administración',goals:'Metas acordadas',context:'Recursos disponibles',conversation:'Realizada',strengths:'Orden',difficulties:'Necesita capacitación',support:'Facilitar capacitación',workerComment:'Solicito acompañamiento',commitment:'Completar registro',successIndicator:'Revisar registro',responsible:'Administración',review:'2026-05-01',ratings:evaluationAreasV3(type).flatMap(a=>a.criteria.map(()=>({score:4,evidence:'Ejemplo verificado'}))),result:{score:100}});
test('All six role templates use 24 criteria and 100 base points; server derives the result',()=>{
 for(const type of evaluationRoles){const schema=evaluationAreasV3(type),p=make(type);assert.equal(schema.length,6);assert.equal(p.ratings.length,24);assert.equal(schema.reduce((s,a)=>s+a.weight,0),100);const r=validateTeam('evaluation',p,fail);assert.equal(r.result.score,80);assert(r.result.complete);assert.equal(r.ratings[0].criterion,'responsibility:1');assert.equal(r.context,p.context);}
});
test('Not applicable is excluded, unobserved remains pending, empty evidence rejected',()=>{
 const p=make('Fontanería y operación');p.ratings[0]={score:-1,evidence:'No corresponde'};p.ratings[1]={score:0,evidence:'No se observó'};
 const r=validateTeam('evaluation',p,fail);assert.equal(r.result.score,80);assert.equal(r.result.pending,1);assert.equal(r.result.excluded,1);assert.equal(r.result.complete,false);assert(r.result.coverage<100);
 p.ratings[1]={score:4,evidence:'Verificado'};assert.equal(validateTeam('evaluation',p,fail).result.coverage,100);
 p.ratings[0].evidence='';assert.throws(()=>validateTeam('evaluation',p,fail));assert.equal(evaluationResultV3({...p,ratings:p.ratings.map(()=>({score:-1}))}).score,null);
});
test('The previous weighted evaluation model is unchanged',()=>{const ratings=evaluationAreas('Administración').flatMap(a=>a.criteria.map(()=>({score:4})));assert.equal(ratings.length,15);assert.equal(evaluationResult({type:'Administración',ratings}).score,80);});
