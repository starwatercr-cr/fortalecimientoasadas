import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {TOOLS,allowedTools,filterTools,preferenceKey,readPreferences,savePreferences,rememberVisit} from '../public/tools-catalog.js';import {externalAllowed} from '../netlify/lib/access.mjs';import {protectedFiles} from '../netlify/functions/gateway.mjs';
const who={email:'ana@example.test',role:'Administración',asada:{id:'A'}};const mem=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};};
test('herramientas: todas las rutas privadas existen y conservan protección del servidor',()=>{for(const t of TOOLS.filter(t=>!t.external)){assert(fs.existsSync('private/'+t.href),t.href);assert(protectedFiles.has(t.href),t.href);}assert(protectedFiles.has('tools-page.js'));assert(!fs.existsSync('build/tools-page.js'));assert(externalAllowed({external:true,modules:['agua']},'tools-page.js'));});
test('herramientas: permisos administrativos y consulta externa filtran todas las vistas',()=>{assert(allowedTools(who).some(x=>x.id==='equipo'));assert(!allowedTools({...who,role:'Junta Directiva'}).some(x=>x.id==='equipo'));assert(!allowedTools({...who,role:'Operación'}).some(x=>['equipo','morosidad'].includes(x.id)));assert(allowedTools({...who,role:'Junta Directiva'}).some(x=>x.id==='morosidad'));const ext={...who,external:true,modules:['agua']};const allowed=allowedTools(ext);assert(allowed.some(x=>x.id==='agua'));assert(allowed.some(x=>x.id==='minae'));assert(!allowed.some(x=>x.id==='bodega'));assert(!allowed.some(x=>x.id==='registro'));assert(filterTools(ext,{tab:'favorites',prefs:{favorites:['equipo','bodega','agua'],recent:[]}}).every(x=>x.id==='agua'));assert(allowedTools({...who,external:true,modules:[]}).length===0);});
test('herramientas: favoritas y recientes aislados por persona y ASADA; visitas autorizadas',()=>{const s=mem(),other={...who,email:'beto@example.test'},otherASADA={...who,asada:{id:'B'}};assert.notEqual(preferenceKey(who),preferenceKey(otherASADA));savePreferences(who,{favorites:['agua'],recent:[]},s);assert.deepEqual(readPreferences(other,s).favorites,[]);assert.deepEqual(readPreferences(otherASADA,s).favorites,[]);rememberVisit(who,'/bodega.html',s);rememberVisit(who,'/nuestra-agua.html',s);rememberVisit(who,'/bodega.html',s);assert.deepEqual(readPreferences(who,s).recent,['bodega','agua']);rememberVisit({...who,external:true,modules:['agua']},'/equipo.html',s);assert(!readPreferences(who,s).recent.includes('equipo'));assert.deepEqual(filterTools(who,{tab:'recent',prefs:readPreferences(who,s)}).map(x=>x.id),['bodega','agua']);});
test('herramientas: búsqueda sin tildes, filtros combinados y almacenamiento inválido tolerado',()=>{assert(filterTools(who,{search:'diagnostico'}).some(x=>x.id==='diagnostico'));assert(filterTools(who,{area:'agua',search:'proveedores'}).some(x=>x.id==='bodega'));assert.deepEqual(readPreferences(who,{getItem:()=>'{bad'}),{favorites:[],recent:[]});assert.equal(savePreferences(who,{}, {setItem(){throw Error('blocked')}}),false);const p=readPreferences(who,{getItem:()=>JSON.stringify({favorites:['evil','agua','agua'],recent:['evil','bodega']})});assert.deepEqual(p,{favorites:['agua'],recent:['bodega']});});
import vm from 'node:vm';
test('herramientas: página real carga enlaces, busca y cambia favoritas con sesión autorizada',async()=>{const events={},els={},buttons=['all','finanzas','agua','cobros','junta','consulta'].map(area=>({dataset:{area},hidden:false,setAttribute(){},insertAdjacentHTML(){}})),tabs=['all','favorites','recent'].map(tab=>({dataset:{tab},setAttribute(){}}));const field=id=>({id,hidden:false,textContent:'',innerHTML:'',value:'',addEventListener:(ev,fn)=>events[id+':'+ev]=fn,setAttribute(){},replaceChildren(){}});for(const id of ['sw-tools','sw-area-title','sw-count','sw-grid','sw-search','sw-mobile','sw-status','sw-asada-name','sw-person-name','sw-person-role','sw-avatar','sw-decision','sw-content','sw-asada-location','sw-asada-icon','sw-booking-dialog','sw-booking-open','sw-booking-close','sw-booking-calendar','sw-admin-presentation'])els[id]=field(id);els['sw-booking-calendar'].dataset={src:'about:blank'};els['sw-booking-dialog'].showModal=()=>{};els['sw-booking-dialog'].close=()=>{};els['sw-booking-open'].focus=()=>{};els['sw-tools'].querySelectorAll=s=>s==='[data-area]'?buttons:tabs;els['sw-tools'].querySelector=()=>({classList:{toggle:()=>true}});const s=mem(),c={...await import('../public/tools-catalog.js'),readPreferences:w=>readPreferences(w,s),savePreferences:(w,p)=>savePreferences(w,p,s),document:{getElementById:id=>els[id],createElement:()=>({})},localStorage:s,URL,URLSearchParams,history:{pushState(){},replaceState(){}},location:{search:'',href:'https://example.test/herramientas.html',origin:'https://example.test',replace(){}},fetch:async url=>({ok:true,json:async()=>url==='/api/me'?{...who,asada:{id:'A',name:'ASADA Brasilito'},fullName:'Ana Rodríguez'}:{letterhead:{address:'Guanacaste',logo:''}}})};vm.createContext(c);vm.runInContext(fs.readFileSync('private/tools-page.js','utf8').replace(/^import .*;\n/,''),c);await new Promise(r=>setImmediate(r));assert.equal(els['sw-content'].hidden,false);assert.equal((els['sw-grid'].innerHTML.match(/data-open-area=/g)||[]).length,5);assert(!els['sw-grid'].innerHTML.includes('data-visit='));events['sw-tools:click']({target:{closest:()=>({dataset:{openArea:'finanzas'}})}});assert(els['sw-grid'].innerHTML.includes('href="/panel-gestion.html?module=home&amp;from=herramientas&amp;volverArea=finanzas"'));events['sw-tools:click']({target:{closest:()=>({dataset:{openArea:'all'}})}});assert.equal(els['sw-asada-name'].textContent,'ASADA Brasilito');events['sw-search:input']({target:{value:'proveedores'}});assert(els['sw-grid'].innerHTML.includes('bodega.html'));assert(!els['sw-grid'].innerHTML.includes('equipo.html'));
 const card=els['sw-grid'].innerHTML.match(/<article class="sw-tool"[^>]*><a class="sw-tool-title" data-visit="bodega".*?<\/article>/)?.[0];
 assert(card);
 assert.match(card,/<a class="sw-tool-title" data-visit="bodega" href="\/bodega.html\?volverArea=all"><span class="sw-tool-icon" aria-hidden="true">.*?<h3>[^<]+<\/h3><\/a><button class="sw-star"/);
 assert.match(card,/<a class="sw-open" data-visit="bodega" href="\/bodega.html\?volverArea=all"/);
 events['sw-tools:click']({target:{closest:()=>({dataset:{visit:'bodega'}})}});
 assert.deepEqual(readPreferences(who,s).recent,['bodega']);
 events['sw-tools:click']({target:{closest:()=>({dataset:{star:'bodega'}})}});assert.deepEqual(readPreferences(who,s).favorites,['bodega']);events['sw-search:input']({target:{value:''}});events['sw-tools:click']({target:{closest:()=>({dataset:{tab:'favorites'}})}});assert(els['sw-grid'].innerHTML.includes('bodega.html'));assert(!els['sw-grid'].innerHTML.includes('panel-gestion.html'));});

test('menú unificado: 34 herramientas, cinco áreas y vistas de panel distintas',()=>{assert.equal(TOOLS.length,34);assert.equal(TOOLS.filter(t=>!t.external).length,32);assert.equal(new Set(TOOLS.flatMap(t=>t.areas)).size,5);assert(TOOLS.every(t=>t.areas.length===1));assert.equal(new Set(TOOLS.filter(t=>t.view).map(t=>t.view)).size,13);const s=mem();rememberVisit(who,'/panel-gestion.html',s,'?module=statements');assert.deepEqual(readPreferences(who,s).recent,['estados']);assert(!allowedTools({...who,external:true,modules:['agua']}).some(t=>t.view));});

test('Star Water abre su espacio comercial y las cuentas de ASADA conservan su directorio',async()=>{
 const html=fs.readFileSync('private/herramientas.html','utf8');
 const source=fs.readFileSync('private/tools-page.js','utf8').replace(/^import .*;\n/,'');
 const catalog=await import('../public/tools-catalog.js');
 const fields=[...html.matchAll(/<[^>]*\bid="(sw-[^"]+|decision-center-entry)"[^>]*>/g)];
 const admin={admin:true,email:'admin@example.test',role:'Star Water',asadas:[]};
 const cases=[
  {user:admin,query:'',commercial:true},
  {user:admin,query:'?perfil=asadas',commercial:false},
  {user:admin,query:'?area=agua',commercial:false},
  {user:who,query:'',commercial:false},
  {user:{...who,external:true,modules:['agua']},query:'',commercial:false}
 ];
 for(const {user,query,commercial} of cases){
  const elements=Object.fromEntries(fields.map(([tag,id])=>[id,{
   hidden:/\shidden\b/.test(tag),addEventListener(){},setAttribute(name,value){this[name]=value;},querySelectorAll(){return [];},
  }]));
  const storage=mem();
  const context=vm.createContext({
   ...catalog,readPreferences:user=>readPreferences(user,storage),
   document:{getElementById:id=>elements[id]},URL,URLSearchParams,addEventListener(){},
   location:new URL('https://example.test/herramientas.html'+query),history:{replaceState(){}},
   fetch:async path=>({ok:true,json:async()=>path==='/api/me'?user:{}}),
  });
  vm.runInContext(source,context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements['sw-admin-home'].hidden,!commercial);
  assert.equal(elements['sw-admin-nav'].hidden,!user.admin);
  assert.equal(elements['sw-content'].hidden,commercial);
  assert.equal(elements['sw-nav'].hidden,commercial);
  assert.equal(elements['sw-admin-commercial-link']['aria-current'],commercial?'page':undefined);
  assert.equal(elements['sw-admin-asadas-link']['aria-current'],user.admin&&!commercial?'page':undefined);
  if(commercial)assert.equal(elements['sw-status'].textContent,'');
 }
 const menu=html.match(/<div class="sw-nav-section" id="sw-admin-nav" hidden>[\s\S]*?<\/div>/)[0];
 assert.equal((menu.match(/<a /g)||[]).length,3);
 assert.match(menu,/href="\/mi-negocio\.html"[^>]*>Mi negocio<\/a>/);
 assert.match(menu,/href="\/herramientas\.html\?perfil=asadas"[^>]*>Gestión de ASADAS<\/a>/);
 assert.match(menu,/href="\/herramientas\.html"[^>]*><span>Propuestas\/Cotizaciones<\/span><\/a>/);
 for(const id of ['cotizaciones','propuestas','contratos','solicitudes']){
  assert(html.includes('id="sw-'+id+'"'));
 }
});

test('Agua y operación muestra Balance Hídrico y no ofrece Mapa del acueducto',()=>{const tools=filterTools(who,{area:'agua'});assert.equal(tools.find(t=>t.id==='agua').name,'Nuestra agua: Balance Hídrico');assert(!tools.some(t=>t.id==='network'));});

test('acuerdos de pago pertenecen a Junta Directiva; calendario y facturación no aparecen en el menú',()=>{assert(filterTools(who,{area:'junta'}).some(t=>t.id==='pagos'));assert(!filterTools(who,{area:'cobros'}).some(t=>t.id==='pagos'));assert(!TOOLS.some(t=>['calendar','facturacion'].includes(t.id)));});

test('Abonados y cobros conserva morosidad y retira el análisis de abonados incluso de favoritos y recientes',()=>{assert.deepEqual(filterTools(who,{area:'cobros'}).map(x=>x.id),['atencion','disponibilidades','morosidad']);const p=readPreferences(who,{getItem:()=>JSON.stringify({favorites:['abonados','morosidad'],recent:['abonados']})});assert.deepEqual(p,{favorites:['morosidad'],recent:[]});assert(protectedFiles.has('abonados.html'));assert(protectedFiles.has('atencion-abonados.html'));});

test('Prioridades de la Administración stays in the existing workspace without adding a sidebar item',()=>{
 const home=fs.readFileSync('private/herramientas.html','utf8'),legacy=fs.readFileSync('private/decision-center.html','utf8'),script=fs.readFileSync('private/tools-page.js','utf8');
 assert.match(home,/id="decision-center-entry"[^>]*href="herramientas.html\?vista=prioridades"[^>]*data-priorities/);
 assert.match(home,/id="quick-note-entry"[^>]*aria-controls="sw-quick-note-dialog"/);
 assert.match(home,/id="sw-quick-note-form"/);
 assert.match(home,/id="sw-priorities-panel"[^>]*hidden/);
 assert.match(home,/Prioridades de la Administración/);
 assert.equal((home.match(/class="sw-nav" data-area=/g)||[]).length,6);
 assert.doesNotMatch(legacy,/<a class="sw-nav" href="\/decision-center.html"/);
 assert.match(script,/import\('\.\/decision-center.js\?v=\d+'\)/);
 assert.match(script,/who\.external\)return/);
});
