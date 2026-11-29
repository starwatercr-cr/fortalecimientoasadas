import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{}});vm.runInContext(readFileSync('private/diagnostic-model.js','utf8'),ctx);const catalog=ctx.window.AsadaDiagnostic;
const roles=['Junta Directiva','Administración'],models=roles.map(r=>catalog.forRole(r));
const all=(m,value)=>Object.fromEntries(m.questions.map(q=>[q.id,{value}]));
test('Dos diagnósticos independientes: 40 preguntas en 10 áreas por perspectiva, 80 identificadores y opciones específicas',()=>{
 assert.equal(catalog.version,3);assert.equal(catalog.roles.length,2);assert.equal(catalog.forRole('Equipo conjunto'),null);
 for(const m of models){assert.equal(m.areas.length,10);assert.equal(m.questions.length,40);assert(m.areas.every(a=>a.questions.length===4));assert(m.questions.every(q=>q.options.length===4&&q.action));assert.equal(new Set(m.questions.map(q=>q.options.join('|'))).size,40);}
 const allQuestions=models.flatMap(m=>Array.from(m.questions));assert.equal(new Set(allQuestions.map(q=>q.id)).size,80);assert.equal(new Set(allQuestions.map(q=>q.text)).size,80);
 for(const m of models){const text=m.questions.map(q=>q.text).join(' ').toLowerCase();for(const key of ['contabilidad','sello regulatorio','estudio técnico','presupuesto','proyectos','contratos','ambiental','operativ','rendición de cuentas'])assert(text.includes(key),m.role+': '+key);}
});
test('Escala y cobertura propias de cada ruta sin asignar puntos por falta de información',()=>{
 for(const m of models){assert.equal(m.result(all(m,'3')).score,100);assert.equal(m.result(all(m,'0')).score,0);assert.equal(m.result(all(m,'unknown')).score,null);const a=all(m,'unknown');a[m.questions[0].id]={value:'3'};const r=m.result(a);assert.equal(r.score,100);assert.equal(r.coverage,3);assert.equal(r.unknown,39);assert.equal(r.provisional,true);assert.equal(r.strengths.length,0);assert.equal(r.areas[1].score,null);assert.match(r.narrative,/provisional/);}
 // Answers from the other instrument must not be used.
 assert.equal(models[1].result(all(models[0],'3')).score,null);
});
test('No aplica solo en preguntas habilitadas y con justificación',()=>{
 for(const m of models){const a=all(m,'3'),q=m.questions.find(q=>q.allowNA);a[q.id]={value:'na',reason:'No hay personal contratado.'};let r=m.result(a);assert.equal(r.na,1);assert.equal(r.coverage,100);assert.equal(r.score,100);assert.match(r.rows.find(r=>r.id===q.id).answer,/No hay personal/);a[q.id]={value:'na',reason:''};r=m.result(a);assert.equal(r.na,0);assert.equal(r.unknown,1);a[m.questions[0].id]={value:'na',reason:'No quiero responder'};assert.equal(m.result(a).na,0);}
});
test('Plan de mejora cubre áreas con brechas y ordena acciones por puntuación',()=>{
 for(const m of models){const a=all(m,'3');a[m.questions[0].id]={value:'0'};a[m.questions[19].id]={value:'1'};const r=m.result(a);assert.equal(r.priorities[0].id,m.questions[0].id);assert.equal(r.priorities[1].id,m.questions[19].id);assert(r.strengths.length>0);assert.equal(r.verify.length,0);assert.equal(r.provisional,false);const low=m.result(all(m,'0'));assert.equal(low.priorities.length,10);assert.equal(new Set(low.priorities.map(q=>q.areaIndex)).size,10);}
});
test('Selector muestra solo dos perspectivas, informe y progreso dinámicos; diagnóstico aparece como punto inicial autorizado',()=>{
 const page=readFileSync('private/diagnostico.html','utf8'),js=readFileSync('private/diagnostic.js','utf8'),tools=readFileSync('private/tools-page.js','utf8'),pdf=readFileSync('private/diagnostic-pdf.js','utf8');
 assert.equal((page.match(/name="role" value=/g)||[]).length,2);assert(!page.includes('Equipo conjunto'));assert(js.includes('model.questions.length'));assert(js.includes('catalog.forRole(meta.role)'));assert(js.includes('roleChanged||asadaChanged'));assert(pdf.includes('Diagnóstico inicial - '));assert(tools.includes("t.id==='diagnostico'&&canOpenTool"));
});

test('La navegación vuelve al inicio del bloque y respeta encabezado fijo y movimiento reducido',()=>{
 const js=readFileSync('private/diagnostic.js','utf8');
 assert.match(js,/revealBlock\(\$\('diagnostic-questions'\),\$\('group-title'\)\)/);
 assert.match(js,/revealBlock\(\$\('diagnostic-result'\),\$\('result-title'\)\)/);
 assert.match(js,/getBoundingClientRect\(\)\.bottom/);
 assert.match(js,/prefers-reduced-motion: reduce/);
});
