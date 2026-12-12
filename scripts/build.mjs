import {cp,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {checkClientSyntax} from './check-client-syntax.mjs';
await checkClientSyntax();
await rm('build',{recursive:true,force:true});
const oldAccess=new Set(['activar.html','cuenta.html','administrar.html','portal-session.js']);
await cp('public','build',{recursive:true,filter:src=>!oldAccess.has(path.basename(src))&&path.relative('public',src).split(path.sep)[0]!=='public'});
// Normalize the shared marketing menu on older pages as part of the public build.
async function updateProgramMenu(dir){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory()){await updateProgramMenu(file);continue;}
  if(!entry.isFile()||!entry.name.endsWith('.html'))continue;
  const html=await readFile(file,'utf8');
  const normalized=html.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi,menu=>menu.replace(/(<a\b[^>]*\bhref=(["'])(?:\/programa|(?:\.\.\/)*programa\.html)\2[^>]*>)El programa<\/a>\s*<a\b[^>]*\bhref=(["'])(?:\/ejes-desarrollo|(?:\.\.\/)*ejes-desarrollo\.html)\3[^>]*>Ejes de desarrollo<\/a>/gi,'$1Programa</a>'));
  const updated=normalized.replace(/<nav\b[^>]*\bid=(["'])nav-links\1[^>]*>[\s\S]*?<\/nav>/gi,menu=>{
   menu=menu.replace(/<a\b[^>]*\bhref=(["'])(?:\/|(?:\.\.\/)*index\.html)?#inversion\1[^>]*>Precios<\/a>/gi,'');
   menu=menu.replace(/<a\b[^>]*>Agendar sesión<\/a>/gi,'');
   return menu.replace(/(<a\b[^>]*\bhref=(["'])(?:\/programa|(?:\.\.\/)*programa\.html)\2[^>]*>)Programa<\/a>/i,()=>{
    const platformCurrent=entry.name==='plataforma.html'?' aria-current="page"':'';
    const leaks=menu.includes('/deteccion-de-fugas')?'':'<a href="/deteccion-de-fugas">Detección de fugas</a>';
    const servicesCurrent=entry.name==='servicios-generales.html'?' aria-current="page"':['programa.html','consulta-agua.html'].includes(entry.name)?' aria-current="true"':'';
    return '<a href="/plataforma"'+platformCurrent+'>Plataforma</a><a href="/servicios-generales"'+servicesCurrent+'>Soluciones Integrales</a>'+leaks;
   }).replace(/(>\s*)Servicios generales(\s*<\/a>)/gi,'$1Soluciones Integrales$2');
  });
  const icons='<link rel="stylesheet" href="/site-icons.css?v=1"><script defer src="/site-icons.js?v=1"></script>';
  const withIcons=updated.includes('/site-icons.js')?updated:updated.replace('</head>',icons+'</head>');
  if(withIcons!==html)await writeFile(file,withIcons);
 }
}
await updateProgramMenu('build');
// Measure public commercial pages only; never embed the tag in private tools,
// login, or the personal-data intake form. The consent UI loads Google only after acceptance.
const commercialPages=new Set(['/', '/programa', '/deteccion-de-fugas', '/plataforma',
  '/servicios-generales', '/tienda', '/tienda/filtros-de-agua', '/tienda/cloradores-de-agua',
  '/como-detectar-fuga-de-agua', '/como-elegir-equipos-de-agua', '/gestion-de-asadas', '/estudios-tecnicos-asadas', '/capacitacion-asadas', '/como-preparar-un-estudio-tecnico-asada', '/capacitacion-junta-directiva-asada', '/balance-hidrico-asadas', '/como-elegir-clorador-agua-potable']);
const publicSitemap=await readFile('build/sitemap.xml','utf8');
for (const match of publicSitemap.matchAll(/<loc>(https:\/\/solucionesstarwater\.com[^<]*)<\/loc>/g)) {
  const page=new URL(match[1]).pathname;
  if (!commercialPages.has(page) && !/^\/tienda\/[a-z0-9-]+\.html$/.test(page)) continue;
  const file=path.join('build',page==='/'?'index.html':page.slice(1)+(page.endsWith('.html')?'':'.html'));
  const html=await readFile(file,'utf8');
  if (!html.includes('</head>')) throw new Error('No head found for public analytics: '+file);
  const snippet='<link rel="stylesheet" href="/analytics-public.css?v=2"><script defer src="/analytics-public.js?v=2" data-page="'+page+'"></script>';
  await writeFile(file,html.replace('</head>',snippet+'</head>'));
}
console.log('Archivos públicos preparados. Las herramientas se sirven con autorización.');
