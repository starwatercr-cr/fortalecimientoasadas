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

test('Informe profesional: PDF real con fuentes embebidas, resultados, anexo completo, firma y membrete sin marca adicional',async()=>{
 const c={console,TextEncoder,TextDecoder,atob,btoa,navigator:{userAgent:'node'},Blob,setTimeout,clearTimeout,Uint8Array,ArrayBuffer,Intl,Date};c.window=c;c.self=c;vm.createContext(c);
 for(const f of ['assets/jspdf.umd.min.js','assets/minutes-fonts.js','assets/diagnostic-fonts.js','diagnostic-model.js','diagnostic-pdf.js'])vm.runInContext(readFileSync('private/'+f,'utf8'),c);
 const logo='data:image/png;base64,'+readFileSync('tests/fixtures/letterhead.png').toString('base64');
 let scoped=true;c.SWLetterhead={get:()=>{if(!scoped)throw Error('No se debe consultar el membrete de otra ASADA');return {name:'ASADA de prueba',tax:'3-002-123456',logo,address:'Costa Rica'};}};
 const original=c.jspdf.jsPDF;let lines=[],coords=[];
 c.jspdf.jsPDF=function(opts){const doc=new original(opts),write=doc.text;doc.text=function(v,x,y,opt){lines.push(String(v));coords.push({x,y,page:doc.getCurrentPageInfo().pageNumber});return write.call(this,v,x,y,opt);};return doc;};
 const m=c.AsadaDiagnostic.forRole('Junta Directiva'),a=Object.fromEntries(m.questions.map(q=>[q.id,{value:'1'}]));a[m.questions[0].id]={value:'0'};a[m.questions[1].id]={value:'unknown'};
 const optional=m.questions.find(q=>q.allowNA);a[optional.id]={value:'na',reason:'No hay personal contratado.'};
 const r=m.result(a),meta={asada:'ASADA de prueba',role:'Junta Directiva',date:'2026-11-29',evaluator:'Persona evaluadora',evaluatorRole:'Asesoría',interviewee:'Persona entrevistada',intervieweeRole:'Presidencia'};
 const doc=c.buildDiagnosticPDF({meta,result:r,notes:{0:'Información pendiente y monto ₡100.000.'},signature:logo});
 const bytes=Buffer.from(doc.output('arraybuffer'));assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert.match(bytes.toString('latin1'),/\/FontFile2/);assert(doc.getNumberOfPages()>5);
 const content=lines.join('\n');for(const word of ['Diagnóstico inicial','Panorama por área','Hallazgos por área','Plan inicial de mejora','Anexo de respuestas','Participantes y firmas','Cédula jurídica','No hay personal contratado','₡100.000','Resultado provisional','firma dibujada'])assert(content.includes(word),word);
 for(const q of m.questions)assert(lines.includes(q.id.toUpperCase()),q.id);
 assert(lines.includes('Página '+doc.getNumberOfPages()+' de '+doc.getNumberOfPages()));assert(!/STAR WATER/i.test(content));assert(coords.every(p=>p.y>=0&&p.y<=287),JSON.stringify(coords.filter(p=>p.y>287)));
 // A prospective ASADA without a platform profile must obtain a report without a stale logo.
 scoped=false;lines=[];coords=[];const admin=c.AsadaDiagnostic.forRole('Administración'),unknown=Object.fromEntries(admin.questions.map(q=>[q.id,{value:'unknown'}]));
 const prospect=c.buildDiagnosticPDF({meta:{...meta,asada:'ASADA sin registrar',role:'Administración',evaluator:'Nombre extenso '.repeat(10),evaluatorRole:'Función extensa '.repeat(9)},result:admin.result(unknown),notes:{0:'Observación extensa. '.repeat(45)},useLetterhead:false});
 assert.equal(Buffer.from(prospect.output('arraybuffer')).subarray(0,4).toString(),'%PDF');assert(lines.includes('Sin valoración'));assert(!lines.some(x=>x.includes('3-002-123456')));assert(coords.every(p=>p.y<=287));
});
test('Las tipografías del informe se permiten al perfil externo autorizado sin abrir otros módulos',async()=>{
 const {externalAllowed}=await import('../netlify/lib/access.mjs');
 assert(externalAllowed({external:true,modules:['diagnostico']},'assets/minutes-fonts.js'));
 assert(!externalAllowed({external:true,modules:['agua']},'assets/minutes-fonts.js'));
 assert(!externalAllowed({external:true,modules:['diagnostico']},'minutas.js'));
});
