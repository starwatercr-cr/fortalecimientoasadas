import {randomUUID} from 'node:crypto';
const kinds=['baseline','commitment','payment','adjustment','funding','pledge','milestone','progress','vendor'];
const financial=['commitment','payment','adjustment','funding','pledge'];
const dateVal=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export function validateExecution(kind,p,fail){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Revise los datos.');
 const str=(k,max=200,required=false)=>{const v=p[k]??'';if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Revise '+k+'.');return v.trim();};
 const number=(k,{min=0,max=1e12,optional=false}={})=>{const v=p[k];if(optional&&(v===null||v===undefined||v===''))return null;if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail('Revise '+k+'.');return Math.round(v*100)/100;};
 const date=str('date',10,true);if(!dateVal(date)||date>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}))fail('Revise la fecha; no puede ser futura.');const note=str('note',1500);
 if(kind==='baseline')return {date,approved:number('approved'),committed:number('committed'),paid:number('paid'),confirmed:number('confirmed'),received:number('received',{optional:true}),progress:number('progress',{max:100}),reference:str('reference',200),note};
 if(kind==='commitment')return {date,concept:str('concept',250,true),supplier:str('supplier',180,true),part:str('part',200),reference:str('reference',150,true),amount:number('amount',{min:.01}),note};
 if(kind==='payment')return {date,concept:str('concept',250,true),supplier:str('supplier',180,true),reference:str('reference',150,true),amount:number('amount',{min:.01}),note};
 if(kind==='adjustment'){const amount=number('amount',{min:-1e12});return {date,concept:str('concept',250,true),reference:str('reference',180,true),amount,origin:str('origin',200),destination:str('destination',200),note};}
 if(kind==='funding'||kind==='pledge')return {date,source:str('source',180,true),reference:str('reference',150,true),amount:number('amount',{min:.01}),note};
 if(kind==='milestone'){const due=str('due',10,true),status=str('status',30,true);if(!dateVal(due)||!['Pendiente','En proceso','Cumplido','Cancelado'].includes(status))fail('Revise la fecha meta y el estado.');return {date,concept:str('concept',250,true),responsible:str('responsible',180,true),due,status,note};}
 if(kind==='progress')return {date,progress:number('progress',{max:100}),concept:str('concept',250,true),responsible:str('responsible',180,true),note};
 if(kind==='vendor'){const status=str('status',30,true);if(!['En cotización','Contratado','Finalizado','Suspendido'].includes(status))fail('Revise el estado del proveedor.');return {date,supplier:str('supplier',180,true),concept:str('concept',250,true),reference:str('reference',150),contact:str('contact',180),status,note};}
 fail('Registro no válido.');
}
export async function projectExecutionAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},who=await authorized(sessionToken(request));if(who.external)fail('La ejecución de proyectos es de uso interno de la ASADA.',403);
 const canEdit=who.admin||['Administración','Junta Directiva'].includes(who.role);
 const u=new URL(request.url),input=request.method==='POST'&&api!=='project-execution-upload'?await body(request):null,requested=input?.asada||u.searchParams.get('asada');let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))[0];if(!asada)fail('ASADA no disponible.',403);}else if(!asada||requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const projectId=input?.project||u.searchParams.get('project');if(!uuid(projectId))fail('Seleccione un proyecto válido.');
 const project=(await sb('/rest/v1/panel_records?asada_id=eq.'+asada.id+'&id=eq.'+projectId+'&kind=eq.project&deleted=eq.false&select=id,year,payload,version'))[0];if(!project)fail('El proyecto no está disponible.',404);
 const table='/rest/v1/project_execution_records',filesTable='/rest/v1/project_execution_files',scope='project_id=eq.'+projectId;
 const find=async id=>{if(!uuid(id))fail('Registro inválido.');const row=(await sb(table+'?'+scope+'&id=eq.'+id+'&archived=eq.false&select=*'))[0];if(!row)fail('Registro no disponible.',404);return row;};
 if(api==='project-execution-data'&&request.method==='GET'){
  const rows=[];for(let offset=0;offset<20000;offset+=1000){const page=await sb(table+'?'+scope+'&archived=eq.false&select=*&order=date.desc,created_at.desc,id.asc&limit=1000&offset='+offset);rows.push(...page);if(page.length<1000)break;if(offset===19000)fail('Demasiados registros.',413);}
  const files=[];for(let i=0;i<rows.length;i+=50){const ids=rows.slice(i,i+50).map(r=>r.id).join(',');files.push(...await sb(filesTable+'?'+scope+'&record_id=in.('+ids+')&select=id,record_id,filename,type,size,created_at&order=created_at.asc&limit=1000'));}
  return json({project,asada,records:rows,files,canEdit});
 }
 if(api==='project-execution-history'&&request.method==='GET'){const changes=await sb('/rest/v1/project_execution_changes?'+scope+'&select=action,record_id,changed_at,current_data&order=changed_at.desc&limit=100');return json({changes});}
 if(api==='project-execution-file'&&request.method==='GET'){const id=u.searchParams.get('id');if(!uuid(id))fail('Archivo inválido.');const f=(await sb(filesTable+'?'+scope+'&id=eq.'+id+'&select=*'))[0];if(!f||!f.path.startsWith(asada.id+'/proyectos/'+projectId+'/'))fail('Archivo no disponible.',404);await find(f.record_id);return new Response(await storage('GET',f.path),{headers:{'Content-Type':f.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(f.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});}
 if(!canEdit)fail('Su perfil permite consultar. La Administración o Junta registran cambios.',403);
 if(api==='project-execution-upload'&&request.method==='POST'){
  const row=await find(u.searchParams.get('record'));const existing=await sb(filesTable+'?'+scope+'&record_id=eq.'+row.id+'&select=id&limit=6');if(existing.length>=5)fail('Hasta cinco documentos por registro.');
  const name=(u.searchParams.get('name')||'').trim().replace(/[\\/\r\n]/g,'_'),type=request.headers.get('content-type'),max=5*1024*1024;
  if(!name||name.length>160||!['application/pdf','image/jpeg','image/png'].includes(type))fail('Adjunte un PDF, JPG o PNG.');
  if(Number(request.headers.get('content-length'))>max)fail('Máximo 5 MB por archivo.',413);
  const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');const chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();fail('Máximo 5 MB por archivo.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('Revise el formato del archivo.');
  const ext={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}[type],path=asada.id+'/proyectos/'+projectId+'/'+randomUUID()+'.'+ext;await storage('POST',path,bytes,type);
  try{const rows=await sb(filesTable,{method:'POST',body:{project_id:projectId,record_id:row.id,path,filename:name,type,size,created_by:who.user.id},prefer:'return=representation'});return json({file:rows[0]},201);}catch(e){try{await storage('DELETE',path);}catch{}throw e;}
 }
 if(api!=='project-execution-save'||request.method!=='POST')fail('Operación no disponible.',404);
 const {kind,id,version,archive}=input||{};if(!kinds.includes(kind))fail('Tipo de registro no válido.');const old=id?await find(id):null;if(old&&(old.kind!==kind||old.version!==version))fail('El registro cambió. Actualice antes de editar.',409);if(archive&&!old)fail('Seleccione un registro.');
 const baseline=(await sb(table+'?'+scope+'&kind=eq.baseline&archived=eq.false&select=*&limit=1'))[0];
 if(kind==='baseline'&&!old&&baseline)fail('El saldo inicial ya existe. Actualice la información.',409);
 if(kind!=='baseline'&&!baseline)fail('Configure primero el corte inicial.');
 if(kind==='baseline'&&archive)fail('El corte inicial no se puede archivar.');
 const p=archive?old.payload:validateExecution(kind,input.payload,fail);
 if(kind==='baseline'&&old){const later=await sb(table+'?'+scope+'&archived=eq.false&kind=in.('+financial.join(',')+')&date=lte.'+p.date+'&select=id&limit=1');if(later.length)fail('El corte inicial debe ser anterior a todos los movimientos posteriores.');}
 if(financial.includes(kind)&&!archive&&p.date<=baseline.date)fail('Registre movimientos posteriores al corte inicial para evitar duplicar montos.');
 let parent=old?.parent_id||null;
 if(kind==='payment'&&!old&&input.parent){const c=await find(input.parent);if(c.kind!=='commitment')fail('Seleccione un compromiso válido.');parent=c.id;}
 if(kind==='payment'&&parent&&!archive){const commitment=await find(parent);if(p.date<commitment.date)fail('La fecha de pago no puede ser anterior al compromiso.');}
 if(kind==='commitment'&&old&&archive){const linked=await sb(table+'?'+scope+'&parent_id=eq.'+old.id+'&archived=eq.false&select=id&limit=1');if(linked.length)fail('Hay pagos vinculados. Revise esos registros antes de archivar este compromiso.');}
 const row={date:p.date,payload:p,updated_by:who.user.id,updated_at:new Date().toISOString()};let saved;
 if(old){saved=await sb(table+'?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&archived=eq.false',{method:'PATCH',body:{...row,version:old.version+1,archived:archive===true},prefer:'return=representation'});if(!saved.length)fail('Actualice antes de editar.',409);}
 else saved=await sb(table,{method:'POST',body:{...row,project_id:projectId,kind,parent_id:parent,created_by:who.user.id},prefer:'return=representation'});
 return json({record:saved[0]},old?200:201);
}
