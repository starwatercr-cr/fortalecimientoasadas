import {createHash} from 'node:crypto';
import {normalizeCommercial,commercialFilename,validReference,normalizeCatalogItem,productCode} from '../../private/commercial-quote-model.js';
import {isDeepStrictEqual} from 'node:util';
import {normalizeAdvisory} from '../../private/advisory-proposal-pdf.js';
const table='/rest/v1/advisory_proposals';
const select='id,payload,revision,created_at,updated_at';
const catalog='/rest/v1/commercial_catalog';
const catalogSelect='code,type,name,description,unit,price,tax,revision';
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function advisoryProposals(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError}){
 const fail=(message,status=400)=>{throw new PublicError(status,message);};
 const who=await authorized(sessionToken(request));
 if(who.termsPending)fail('Acepte las condiciones de la prueba.',428);
 if(who.admin!==true||who.external===true)fail('Las propuestas de asesoría son exclusivas de Star Water.',403);
 const u=new URL(request.url),method=request.method,kind=u.searchParams.get('kind');
 if(kind!==null&&!['platform','commercial'].includes(kind))fail('Tipo de propuesta inválido.');
 const platform=kind==='platform',commercial=kind==='commercial',filter='&payload-%3E%3Ekind='+(commercial?'eq.commercial':platform?'eq.platform':'is.null');
 const numbers='/rest/v1/commercial_quote_numbers';
 async function getNumber(id){const row=(await sb(numbers+'?quote_id=eq.'+id+'&select=number'))?.[0];return row?'SW-'+String(row.number):'';}
 if(api==='advisory-proposal-catalog'&&commercial){
  if(method==='GET'){
   if(!u.searchParams.has('code')){
    const offset=Number(u.searchParams.get('offset')??0);
    const search=(u.searchParams.get('q')??'').trim();
    if(!Number.isSafeInteger(offset)||offset<0||offset>50000||search.length>100||/[\x00-\x1F\x7F]/.test(search))fail('Revise la búsqueda del catálogo.');
    const q=new URLSearchParams({select:catalogSelect,order:'code.asc',limit:'31',offset:String(offset)});
    if(search){
     const pattern='"%'+search.replace(/["\\%_*]/g,'\\$&')+'%"';
     q.set('or','(code.ilike.'+pattern+',name.ilike.'+pattern+')');
    }
    const items=await sb(catalog+'?'+q);
    return json({items:items.slice(0,30),hasMore:items.length>30});
   }
   let code;try{code=productCode(u.searchParams.get('code'));}catch(e){fail(e.message);}
   const [item]=await sb(catalog+'?'+new URLSearchParams({code:'eq.'+code,select:catalogSelect}));
   if(!item)fail('No se encontró ese código en el catálogo.',404);
   return json({item});
  }
  if(method==='POST'){
   const input=await body(request,5000);
   const revision=input?.revision;
   if(revision!==null&&(!Number.isSafeInteger(revision)||revision<1))fail('Volvé a cargar el producto para editarlo.');
   let item;try{item=normalizeCatalogItem(input.item);}catch(e){fail(e.message);}
   if(revision===null){
    const [created]=await sb(catalog+'?on_conflict=code&select='+catalogSelect,{method:'POST',body:item,prefer:'resolution=ignore-duplicates,return=representation'});
    if(!created)fail('Ese código ya existe. Cargalo para editarlo.',409);
    return json({item:created},201);
   }
   if(item.type==='Servicio'){
    const [inventory]=await sb('/rest/v1/starwater_inventory?sku=eq.'+encodeURIComponent(item.code)+'&select=stock');
    if(inventory?.stock>0)fail('Este producto tiene existencias. Registrá las salidas antes de cambiarlo a servicio.',409);
   }
   const q=new URLSearchParams({code:'eq.'+item.code,revision:'eq.'+revision,select:catalogSelect});
   const [updated]=await sb(catalog+'?'+q,{method:'PATCH',body:{...item,revision:revision+1},prefer:'return=representation'});
   if(!updated)fail('El producto cambió. Volvé a cargarlo antes de guardar.',409);
   return json({item:updated});
  }
 }
 if(api==='advisory-proposal-number'&&method==='POST'&&commercial){
  const input=await body(request,1000);if(!uuid(input?.id))fail('Revise la referencia de la cotización.');
  let reference=await getNumber(input.id);
  if(!reference){const rows=await sb(numbers+'?on_conflict=quote_id&select=number',{method:'POST',body:{quote_id:input.id},prefer:'resolution=ignore-duplicates,return=representation'});reference=rows?.[0]?'SW-'+String(rows[0].number):await getNumber(input.id);}
  if(!validReference(reference))fail('No hay números de cotización disponibles.',503);
  return json({reference});
 }
 if(api==='advisory-proposal-list'&&method==='GET'){
  const offset=Number(u.searchParams.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0||offset>50000)fail('Revise el listado.');
  const rows=await sb(table+'?select='+select+filter+'&order=updated_at.desc,id.asc&limit=51&offset='+offset);
  return json({rows:rows.slice(0,50),hasMore:rows.length>50});
 }
 if(api==='advisory-proposal-save'&&method==='POST'){
  const input=await body(request,2850000);
  if(!uuid(input?.id)||input.revision!==null&&(!Number.isSafeInteger(input.revision)||input.revision<1))fail('Revise la referencia de la propuesta.');
  let payload;const reference=commercial?await getNumber(input.id):'';if(commercial&&(!validReference(reference)||input.proposal?.reference!==reference))fail('Obtené un número válido antes de guardar la cotización.',409);try{payload=commercial?normalizeCommercial(input.proposal,reference):normalizeAdvisory({...input.proposal,kind:platform?'platform':undefined});}catch(e){fail(e.message);}
  const a=input.pdf;if(typeof a!=='string'||a.length>2796204||a.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(a))fail('No se pudo validar el documento PDF.');
  const bytes=Buffer.from(a,'base64');if(bytes.length<100||bytes.length>2097152||bytes.subarray(0,5).toString()!=='%PDF-')fail('El PDF debe ser válido y menor a 2 MB.');
  const now=new Date().toISOString(),record={payload,pdf_base64:a,pdf_sha256:hash(bytes),updated_at:now,updated_by:who.user.id};
  if(input.revision!==null){
   const rows=await sb(table+'?id=eq.'+input.id+'&revision=eq.'+input.revision+filter+'&select='+select,{method:'PATCH',body:{...record,revision:input.revision+1},prefer:'return=representation'});
   if(!rows?.length)fail('La propuesta cambió o fue eliminada. Actualice el listado y vuelva a abrirla.',409);
   return json({row:rows[0]});
  }
  // Retrying the same client-generated ID must not create a second proposal.
  const existing=(await sb(table+'?id=eq.'+input.id+filter+'&select='+select))?.[0];
  if(existing){
   const same=isDeepStrictEqual(existing.payload,payload);
   if(!same)fail('Esta propuesta ya fue guardada. Actualice el listado para editarla.',409);
   return json({row:existing});
  }
  const rows=await sb(table+'?select='+select,{method:'POST',body:{...record,id:input.id,created_by:who.user.id,revision:1},prefer:'return=representation'});
  if(!rows?.length)fail('No se pudo guardar la propuesta.',500);
  return json({row:rows[0]},201);
 }
 if(api==='advisory-proposal-file'&&method==='GET'){
  const id=u.searchParams.get('id');if(!uuid(id))fail('Propuesta inválida.');
  const row=(await sb(table+'?id=eq.'+id+filter+'&select=payload,pdf_base64,pdf_sha256'))?.[0];if(!row)fail('Propuesta no disponible.',404);
  const bytes=Buffer.from(row.pdf_base64,'base64');if(hash(bytes)!==row.pdf_sha256)fail('El archivo guardado requiere revisión.',409);
  const name=commercial?'':row.payload.asadaName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,110);
  const filename=commercial?commercialFilename(row.payload):(platform?'Propuesta_alquiler_plataforma_':'Propuesta_asesoria_mensual_')+name+'_'+row.payload.date+'.pdf';
  return new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if(api==='advisory-proposal-delete'&&method==='POST'){
  const input=await body(request,3000);
  if(!uuid(input?.id)||!Number.isSafeInteger(input.revision)||input.revision<1||input.confirm!==true)fail('Confirme la eliminación definitiva de la propuesta.');
  const rows=await sb(table+'?id=eq.'+input.id+'&revision=eq.'+input.revision+filter+'&select=id',{method:'DELETE',prefer:'return=representation'});
  if(!rows?.length)fail('La propuesta cambió o ya fue eliminada. Actualice el listado.',409);
  return json({ok:true});
 }
 fail('Operación no disponible.',404);
}
