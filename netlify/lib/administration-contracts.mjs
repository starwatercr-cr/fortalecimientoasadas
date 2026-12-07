import {createHash} from 'node:crypto';

const table='/rest/v1/administration_contracts';
const summaryFields='id,asada,reference,created_at,previous_id';
const fieldNames='asada taxId representative representativeId authority asadaEmail minutes agreement agreementDate reviewReference reference fee start end payDay tax place signDate visitDay visitHours lunch monthlyHours liaison backup incidents providerEmail authorizedSigner ordinaryEvent ordinaryMonth urgentEvent urgentMonth reviewed'.split(' ');
const checksum=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function administrationContracts(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError}){
 const who=await authorized(sessionToken(request));
 if(who.admin!==true||who.external===true)throw new PublicError(403,'El archivo de contratos es privado de Star Water.');
 if(who.termsPending)throw new PublicError(428,'Acepte las condiciones de la prueba.');
 const url=new URL(request.url);
 const fail=(status,message)=>{throw new PublicError(status,message);};

 if(api==='administration-contract-list'&&request.method==='GET'){
  const offset=Number(url.searchParams.get('offset')??0);
  const search=(url.searchParams.get('q')??'').trim();
  if(!Number.isSafeInteger(offset)||offset<0||offset>50000||search.length>100||/[\x00-\x1f\x7f]/.test(search))fail(400,'Revise la búsqueda de contratos.');
  const q=new URLSearchParams({select:summaryFields,order:'created_at.desc,id.desc',limit:'26',offset:String(offset)});
  if(search){
   const pattern='"%'+search.replace(/["\\%_*]/g,'\\$&')+'%"';
   q.set('or','(asada.ilike.'+pattern+',reference.ilike.'+pattern+')');
  }
  const rows=await sb(table+'?'+q);
  return json({rows:rows.slice(0,25),hasMore:rows.length>25});
 }

 if(api==='administration-contract-edit'&&request.method==='GET'){
  const id=url.searchParams.get('id');
  if(!uuid(id))fail(400,'Contrato inválido.');
  const q=new URLSearchParams({id:'eq.'+id,select:summaryFields+',form_data'});
  const [row]=await sb(table+'?'+q);
  if(!row)fail(404,'El contrato no está disponible.');
  const {form_data:formData,...summary}=row;
  return json({row:summary,formData});
 }

 if(api==='administration-contract-save'&&request.method==='POST'){
  const input=await body(request,2850000);
  if(!uuid(input?.id))fail(400,'Revise la referencia de guardado.');
  const asada=typeof input.asada==='string'?input.asada.trim():'';
  const reference=typeof input.reference==='string'?input.reference.trim():'';
  if(!asada||asada.length>200||!reference||reference.length>45||/[\x00-\x1f\x7f]/.test(asada+reference))fail(400,'Revise el nombre de la ASADA y el número del contrato.');
  const previousId=input.previousId??null;
  if(previousId!==null&&(!uuid(previousId)||previousId===input.id))fail(400,'Revisá el contrato que estás editando.');
  let formData=null;
  if(input.formData!==undefined){
   formData=input.formData;
   if(!formData||typeof formData!=='object'||Array.isArray(formData)||
      Object.entries(formData).some(([key,value])=>!fieldNames.includes(key)||typeof value!=='string'||value.length>240||/[\x00-\x1f\x7f]/.test(value))||
      formData.asada?.trim()!==asada||formData.reference?.trim()!==reference)fail(400,'Revisá los datos del formulario del contrato.');
  }
  if(previousId){
   if(!formData)fail(400,'Faltan los datos de la versión corregida.');
   const [previous]=await sb(table+'?'+new URLSearchParams({id:'eq.'+previousId,select:'id'}));
   if(!previous)fail(404,'El contrato original no está disponible.');
  }
  const pdf=input.pdf;
  if(typeof pdf!=='string'||pdf.length>2796204||pdf.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(pdf))fail(400,'El archivo PDF no es válido o supera los 2 MB.');
  const bytes=Buffer.from(pdf,'base64');
  if(bytes.length<100||bytes.length>2097152||bytes.subarray(0,5).toString()!=='%PDF-')fail(400,'El archivo PDF no es válido o supera los 2 MB.');
  const hash=checksum(bytes);
  const [created]=await sb(table+'?on_conflict=id&select='+summaryFields,{
   method:'POST',body:{id:input.id,asada,reference,pdf_base64:pdf,pdf_sha256:hash,created_by:who.user.id,form_data:formData,previous_id:previousId},
   prefer:'resolution=ignore-duplicates,return=representation',
  });
  if(created)return json({row:created},201);
  const q=new URLSearchParams({id:'eq.'+input.id,select:summaryFields+',pdf_sha256,form_data'});
  const [existing]=await sb(table+'?'+q);
  const sameForm=(existing?.form_data??null)===null
   ? formData===null
   : formData!==null&&Object.keys(existing.form_data).length===Object.keys(formData).length&&
     Object.entries(formData).every(([key,value])=>existing.form_data[key]===value);
  if(!existing||existing.pdf_sha256!==hash||existing.asada!==asada||existing.reference!==reference||
     (existing.previous_id??null)!==previousId||!sameForm)fail(409,'La referencia ya se usó para otro archivo. Volvé a generar el contrato.');
  const {pdf_sha256,form_data,...row}=existing;
  return json({row});
 }

 if(api==='administration-contract-file'&&request.method==='GET'){
  const id=url.searchParams.get('id');
  if(!uuid(id))fail(400,'Contrato inválido.');
  const q=new URLSearchParams({id:'eq.'+id,select:'asada,reference,pdf_base64,pdf_sha256'});
  const [row]=await sb(table+'?'+q);
  if(!row)fail(404,'El contrato no está disponible.');
  const bytes=Buffer.from(row.pdf_base64,'base64');
  if(checksum(bytes)!==row.pdf_sha256)fail(409,'El archivo guardado requiere revisión.');
  const token=value=>value.normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9-]+/gi,'-').slice(0,70);
  const filename='Contrato_'+token(row.reference)+'_'+token(row.asada)+'.pdf';
  const mode=url.searchParams.get('view')==='1'?'inline':'attachment';
  return new Response(bytes,{headers:{
   'Content-Type':'application/pdf',
   'Content-Disposition':mode+"; filename*=UTF-8''"+encodeURIComponent(filename),
   'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
  }});
 }
 fail(404,'Operación de contratos no disponible.');
}
