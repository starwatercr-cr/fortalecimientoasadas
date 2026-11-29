import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const base='https://solucionesstarwater.com';
const read=(path,dir='public')=>readFileSync(dir+'/'+path,'utf8');
test('practical guides are crawlable, contain article and breadcrumb metadata, and link back to the services',()=>{
 const pairs=[['como-preparar-un-estudio-tecnico-asada','estudios-tecnicos-asadas'],['capacitacion-junta-directiva-asada','capacitacion-asadas']];
 for(const [guide,service] of pairs){
  const html=read(guide+'.html');
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1);
  assert(html.includes('rel="canonical" href="'+base+'/'+guide+'"'));
  const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const article=graph.find(x=>x['@type']==='Article');
  assert.equal(article.mainEntityOfPage,base+'/'+guide);
  assert(existsSync('public'+new URL(article.image).pathname));
  assert(graph.some(x=>x['@type']==='BreadcrumbList'));
  assert(html.includes('href="/'+service+'"'));
  assert(read(service+'.html').includes('href="/'+guide+'"'));
  assert(read('index.html').includes('href="/'+guide+'"'));
  assert(read('sitemap.xml').includes('<loc>'+base+'/'+guide+'</loc>'));
  assert(read(guide+'.html','build').includes('data-page="/'+guide+'"'));
 }
});
test('water loss calculator estimates constant measured flow and clears stale results',()=>{
 const ids=['leak-estimate','leak-estimate-results','leak-estimate-error','estimate-hour','estimate-day','estimate-month'];
 const nodes=Object.fromEntries(ids.map(id=>[id,{textContent:'',hidden:true}]));
 const events={};const form=nodes['leak-estimate'];
 form.elements={liters:{value:'3'},minutes:{value:'10'}};
 form.addEventListener=(key,fn)=>events[key]=fn;
 const js=read('estimar-perdida-agua.js');
 assert(!/\b(?:fetch|localStorage|sessionStorage|XMLHttpRequest)\b/.test(js));
 runInNewContext(js,{document:{getElementById:id=>nodes[id]}});
 const submit=()=>events.submit({preventDefault(){}});
 submit();
 assert.equal(nodes['estimate-hour'].textContent,'18 L');
 assert.equal(nodes['estimate-day'].textContent,(.432).toLocaleString('es-CR')+' m³');
 assert.equal(nodes['estimate-month'].textContent,(12.96).toLocaleString('es-CR')+' m³');
 assert.equal(nodes['leak-estimate-results'].hidden,false);
 events.input();assert.equal(nodes['leak-estimate-results'].hidden,true);
 form.elements.minutes.value='0';submit();assert(nodes['leak-estimate-error'].textContent);assert(nodes['leak-estimate-results'].hidden);
 form.elements.minutes.value='10';form.elements.liters.value='0';submit();assert.equal(nodes['estimate-hour'].textContent,'0 L');assert.equal(nodes['leak-estimate-results'].hidden,false);
});
