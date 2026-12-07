import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const base='https://solucionesstarwater.com';
const urls=['/estudios-tecnicos-asadas','/capacitacion-asadas','/deteccion-de-fugas'];
const read=(p,dir='public')=>readFileSync(dir+p+'.html','utf8');
test('three focused public search landings have unique titles, single H1, canonical URL, service schema and crawlable links',()=>{
 const sitemap=readFileSync('public/sitemap.xml','utf8'),home=read('/index'),services=read('/servicios-generales'),program=read('/programa');
 const titles=[];
 for(const url of urls){
  const html=read(url);assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,url);
  const title=html.match(/<title>(.*?)<\/title>/)?.[1];assert(title,url);titles.push(title);
  assert(html.includes('<link rel="canonical" href="'+base+url+'">'));assert(sitemap.includes('<loc>'+base+url+'</loc>'));
  assert(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
  assert(html.includes('https://wa.me/50673006172'));assert(home.includes('href="'+url+'"'));
  const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  const service=schemas.flatMap(s=>s['@graph']||[s]).find(s=>s['@type']==='Service');
  assert(service);assert.equal(service.url,base+url);
  if(url!=='/deteccion-de-fugas'){assert(services.includes('href="'+url+'"'));assert(program.includes('href="'+url+'"'));assert(!html.includes('/estudio-tecnico.html?'));assert(!html.includes('/solicitar-estudio-tecnico.html'))}
 }
 assert.equal(new Set(titles).size,urls.length);
});
test('regional leak service highlights all five priority areas and preserves the calendar, private portal is not indexed',()=>{
 const html=read('/deteccion-de-fugas'),schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 for(const region of ['Limón','Guápiles','Sarapiquí','San Carlos','Guatuso','Ciudad Quesada','Aguas Zarcas']){assert(html.includes(region));assert(schema.areaServed.some(a=>a.name.includes(region)));}
 assert(html.includes('id="reservar"'));assert(html.includes('calendar.google.com/calendar/appointments'));
 const map=readFileSync('public/sitemap.xml','utf8');assert(!map.includes('/estudio-tecnico.html'));assert(!map.includes('/propuestas-asesoria.html'));assert(!map.includes('/solicitar-estudio-tecnico'));
});
test('build exposes new landing pages and consent-based analytics without exposing private quotation pages',()=>{
 for(const url of urls){const html=read(url,'build');assert(html.includes('data-page="'+url+'"'));assert(html.includes('/analytics-public.js'));}
 assert(!existsSync('build/estudio-tecnico.html'));assert(!existsSync('build/propuestas-asesoria.html'));
 const analytics=readFileSync('public/analytics-public.js','utf8');
 assert(analytics.includes("'/estudios-tecnicos-asadas','/capacitacion-asadas'"));
});
test('las direcciones públicas alternativas redirigen a las URL canónicas del sitemap',()=>{
 const redirects=readFileSync('netlify.toml','utf8');
 const sitemap=readFileSync('public/sitemap.xml','utf8');
 for(const canonical of ['/', '/deteccion-de-fugas','/tienda','/tienda/filtros-de-agua','/estudios-tecnicos-asadas','/gestion-de-asadas','/consulta-agua','/servicios-generales']){
  const source=canonical==='/'?'/index':canonical;
  const rules=redirects.split('[[redirects]]').filter(block=>block.includes('from = "'+source+'.html"'));
  assert.equal(rules.length,1,source);
  assert(rules[0].includes('to = "'+canonical+'"'));
  assert(rules[0].includes('status = 301')&&rules[0].includes('force = true'));
  assert(read(source).includes('rel="canonical" href="'+base+canonical+'"'));
  assert(sitemap.includes('<loc>'+base+canonical+'</loc>'));
 }
});
test('la categoría de cloración enlaza productos reales, se puede rastrear y mide las consultas',()=>{
 const route='/tienda/cloradores-de-agua',html=read(route);
 assert.match(html,/<h1>Dosificadores de cloro y clorímetros en Costa Rica<\/h1>/);
 assert(html.includes('rel="canonical" href="'+base+route+'"'));
 for(const name of ['sitemap.xml','sitemap-tienda.xml']){
  assert(readFileSync('public/'+name,'utf8').includes('<loc>'+base+route+'</loc>'));
 }
 for(const incoming of ['/tienda','/tienda/filtros-de-agua','/como-elegir-equipos-de-agua']){
  assert(read(incoming).includes('href="'+route+'"'));
 }
 const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert(schema['@graph'].some(item=>item['@type']==='BreadcrumbList'));
 const items=schema['@graph'].find(item=>item['@type']==='ItemList').itemListElement;
 assert.equal(items.length,4);
 for(const {url} of items){
  const link=new URL(url).pathname;
  assert(existsSync('public'+link));
  assert(html.includes('href="'+link+'"'));
 }
 assert(read(route,'build').includes('data-page="'+route+'"'));
 assert.match(html,/class="button primary sw-consulta" href="https:\/\/wa.me\//);
});
