import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('private/bodega.html','utf8'),source=readFileSync('private/bodega.js','utf8');
test('TDR retains every named field and makes only the first step open initially',()=>{
 const tdr=html.slice(html.indexOf('<section id="wh-tdr"'),html.lastIndexOf('</section>')+10);
 assert.deepEqual([...tdr.matchAll(/data-tdr-step="(\d+)"/g)].map(m=>m[1]),['1','2','3','4']);
 assert.equal((tdr.match(/data-tdr-step="\d+" open/g)||[]).length,1);
 assert.deepEqual([...tdr.matchAll(/name="([^"]+)"/g)].map(m=>m[1]).sort(),['acceptance','activities','channel','criteria','date','deliverables','inputs','kind','location','offer','payment','profile','purpose','reference','serviceType','subject','term','time','warranty'].sort());
 for(const id of ['tdr-save','tdr-word','tdr-print','tdr-saved','tdr-new','tdr-open'])assert(tdr.includes('id="'+id+'"'));
 assert.match(source,/addEventListener\('invalid'/);
});
test('TDR preparation counter checks only the selected type of contracting',()=>{
 const make=(value,kind=null)=>({value,validity:{valid:true},closest:s=>s==='#tdr-'+kind?{}:null});
 const step=fields=>({open:false,querySelectorAll:()=>fields,querySelector:()=>({textContent:'',classList:{toggle(){}}})});
 const steps=[step([make('Compra'),make('Justificación')]),step([make('Tubo','goods'),make('','services')]),step([make('')]),step([make('')])];
 const controls={'tdr-progress-label':{},'tdr-progress-bar':{style:{},parentElement:{setAttribute(){}}}};
 const tdrForm={elements:{kind:{value:'goods'}},querySelectorAll:()=>steps,querySelector:s=>steps[Number(s.match(/"(\d+)"/)?.[1])-1]};
 const c={tdrForm,busy:false,$:id=>controls[id]};vm.createContext(c);
 vm.runInContext(source.slice(source.indexOf('function tdrRequired('),source.indexOf('function syncTdr()')),c);
 vm.runInContext('updateTdrProgress()',c);assert.equal(controls['tdr-progress-label'].textContent,'2 de 4 secciones');assert.equal(controls['tdr-progress-bar'].style.width,'50%');
 tdrForm.elements.kind.value='services';vm.runInContext('updateTdrProgress()',c);assert.equal(controls['tdr-progress-label'].textContent,'1 de 4 secciones');
 vm.runInContext('openTdrStep(3,false)',c);assert.deepEqual(steps.map(x=>x.open),[false,false,true,false]);
});
test('preview is professionally grouped, retains content and escapes injected input',()=>{
 const c={esc:s=>String(s??'').replace(/</g,'&lt;').replace(/>/g,'&gt;'),d:{name:'ASADA Ejemplo',reference:'REF-1',type:'Compra',sections:[['Objeto',[[null,'<script>'],['Justificación','Necesidad']]],['Bienes',[['Tubo','Descripción']]]]}};
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function tdrHtml('),source.indexOf('async function tdrAction(')),c);
 const result=vm.runInContext('tdrHtml(d)',c);assert.match(result,/Referencia: REF-1/);assert.match(result,/01\. Objeto/);assert.match(result,/02\. Bienes/);assert.match(result,/&lt;script&gt;/);assert(!result.includes('<script>'));assert(!/star water/i.test(result));
});
test('Word download creates real editable document with the new formatting',async()=>{
 const c={console,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,Blob,btoa,atob,setTimeout,clearTimeout,navigator:{userAgent:'node'}};
 c.window=c;c.self=c;vm.createContext(c);vm.runInContext(readFileSync('private/assets/docx.js','utf8'),c);
 let downloaded,callback;
 const d={name:'ASADA Ejemplo',type:'Compra de bienes',reference:'REF-1',sections:[['Objeto y necesidad',[[null,'Compra de materiales'],['Necesidad','Reposición']]],['Entrega',[['Lugar','Plantel']]]]};
 c.$=id=>id==='tdr-word'?{addEventListener:(_,fn)=>callback=fn}:{};c.tdrAction=fn=>fn(d);c.lock=()=>{};c.URL={createObjectURL:b=>{downloaded=b;return 'blob:test';},revokeObjectURL(){}};c.document={createElement:()=>({click(){}})};c.setTimeout=(fn,delay,...args)=>delay===10000?0:setTimeout(fn,delay,...args);
 vm.runInContext(source.slice(source.indexOf("$('tdr-word').addEventListener"),source.indexOf("$('tdr-print').addEventListener")),c);
 await callback();assert(downloaded.size>1000);const data=Buffer.from(await downloaded.arrayBuffer());assert.equal(data.subarray(0,2).toString(),'PK');
});
