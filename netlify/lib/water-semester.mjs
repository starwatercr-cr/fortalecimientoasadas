import {randomUUID} from 'node:crypto';
const kinds=['field','lab','report'],datestr=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const costaRicaToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
const fieldKeys=['chlorine','turbidity','odor','taste','ph'];
const labKeys=['color','turbidity','odor','taste','temperature','ph','conductivity','coliform','ecoli','chlorine','combined'];
const generalKeys=['system','operator','psf','psfExpiry','legalId','province','canton','district','communities','subscribers','population','legalName','legalCedula','legalPhone','legalEmail','legalProvince','legalCanton','legalDistrict','legalAddress','officeName','officeCedula','officePhone','officeFax','officeEmail','officeProvince','officeCanton','officeDistrict','officeAddress','reporter','reportNo','springs','rivers','wells','tanks','pipes','technical','evaluation','damage','corrective','safetyPlan'];
export function cleanPayload(kind,p,year,semester,fail){
 if(!p||typeof p!=='object'||Array.isArray(p))fail('Revise los datos del registro.');
 const str=(key,cap=200,required=false)=>{const v=p[key]??'';if(typeof v!=='string'||v.length>cap||required&&!v.trim())fail('Revise '+key+'.');return v.trim();};
 if(kind==='report'){const out={};for(const key of generalKeys)out[key]=str(key,['technical','evaluation','damage','corrective','safetyPlan'].includes(key)?1500:250);return {date:year+'-'+(semester===1?'01':'07')+'-01',payload:out};}
 const date=str('date',10,true);if(!datestr(date)||date>costaRicaToday()||Number(date.slice(0,4))!==year||(Number(date.slice(5,7))<=6?1:2)!==semester)fail('La fecha debe corresponder al semestre seleccionado.');
 const location=str('location',180,true),group=str('group',120)||'Sistema general',responsible=str('responsible',160,true),pointType=str('pointType',30,true);
 if(!['Fuente','Tanque','Red'].includes(pointType))fail('Seleccione el tipo de punto.');
 const keys=kind==='field'?fieldKeys:labKeys,values={};
 if(!p.values||typeof p.values!=='object'||Array.isArray(p.values))fail('Registre los resultados obtenidos.');
 for(const key of keys){const v=p.values[key]??'';if(typeof v!=='string'||v.length>70)fail('Revise los resultados.');values[key]=v.trim();}
 if(!Object.values(values).some(Boolean))fail('Ingrese al menos un resultado real; deje en blanco los no medidos.');
 const base={date,location,group,pointType,responsible,values,note:str('note',1200)};
 if(kind==='field'){const time=str('time',5,true);if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('Revise la hora.');return {date,payload:{...base,time,method:str('method',180)}};}
 const lab=str('lab',180,true),report=str('report',160,true),reportDate=str('reportDate',10),psfExpiry=str('labPsfExpiry',10);
 if(reportDate&&!datestr(reportDate)||psfExpiry&&!datestr(psfExpiry))fail('Revise las fechas del laboratorio.');
 return {date,payload:{...base,lab,report,reportDate,labPsf:str('labPsf',100),labPsfExpiry:psfExpiry,accreditation:str('accreditation',180),unitMicro:str('unitMicro',30),verified:p.verified===true}};
}
export async function waterSemesterAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError,storage}){
 const fail=(m,s=400)=>{throw new PublicError(s,m);},who=await authorized(sessionToken(request));
 if(who.external||!who.admin&&!['Administración','Junta Directiva','Operación'].includes(who.role))fail('Su perfil no tiene acceso a este expediente.',403);
 const manager=who.admin||who.role==='Administración',labEdit=manager||who.role==='Junta Directiva',fieldEdit=manager||who.role==='Operación';
 if(api==='water-semester-asadas'&&request.method==='GET')return json({asadas:who.admin?await sb('/rest/v1/asadas?active=eq.true&select=id,name&order=name.asc'):[who.asada],fieldEdit,labEdit,user:who.user.id,manager});
 const u=new URL(request.url),input=request.method==='POST'&&api!=='water-semester-upload'?await body(request):null,requested=input?.asada||u.searchParams.get('asada');let asada=who.asada;
 if(who.admin){if(!uuid(requested))fail('Seleccione una ASADA.');asada=(await sb('/rest/v1/asadas?id=eq.'+requested+'&active=eq.true&select=id,name'))[0];if(!asada)fail('ASADA no disponible.',403);}else if(!asada||requested&&requested!==asada.id)fail('No tiene acceso a esta ASADA.',403);
 const scope='asada_id=eq.'+asada.id,table='/rest/v1/water_quality_semester_records',filesTable='/rest/v1/water_quality_semester_files';
 const find=async id=>{if(!uuid(id))fail('Seleccione un registro válido.');const r=(await sb(table+'?'+scope+'&id=eq.'+id+'&archived=eq.false&select=*'))[0];if(!r)fail('Registro no disponible.',404);return r;};
 const edit=(kind,old)=>{if(kind==='field'?!fieldEdit:!labEdit)fail('Su perfil permite consultar este registro.',403);if(old&&!manager&&kind==='field'&&old.created_by!==who.user.id)fail('Operación puede editar sus propios registros.',403);};
 if(api==='water-semester-data'&&request.method==='GET'){
  const year=Number(u.searchParams.get('year')),semester=Number(u.searchParams.get('semester'));if(!Number.isInteger(year)||year<1900||year>2200||![1,2].includes(semester))fail('Seleccione el período.');
  const records=[];const kindFilter=labEdit?'':'&kind=neq.report';for(let offset=0;offset<20000;offset+=1000){const rows=await sb(table+'?'+scope+'&year=eq.'+year+'&semester=eq.'+semester+'&archived=eq.false'+kindFilter+'&select=*&order=date.desc,created_at.desc,id.asc&limit=1000&offset='+offset);records.push(...rows);if(rows.length<1000)break;if(offset===19000)fail('Demasiados registros en el período.',413);}
  const files=[];for(let i=0;i<records.length;i+=50){const ids=records.slice(i,i+50).map(r=>r.id).join(',');files.push(...await sb(filesTable+'?'+scope+'&record_id=in.('+ids+')&select=id,record_id,filename,type,size,created_at&order=created_at.asc&limit=1000'));}
  let defaults={};if(labEdit){const profile=(await sb('/rest/v1/asada_profiles?'+scope+'&select=payload&limit=1'))[0]?.payload||{};const map={system:'name',operator:'name',legalId:'tax',province:'province',canton:'canton',district:'district',communities:'communities',subscribers:'users',population:'population',officePhone:'phone',officeEmail:'email',officeAddress:'address'};for(const [key,value] of Object.entries(map))if(profile[value]!==null&&profile[value]!==undefined)defaults[key]=String(profile[value]).slice(0,250);}
  return json({asada,records,files,defaults,fieldEdit,labEdit,manager,user:who.user.id});
 }
 if(api==='water-semester-file'&&request.method==='GET'){
  const id=u.searchParams.get('id');if(!uuid(id))fail('Archivo inválido.');
  const f=(await sb(filesTable+'?'+scope+'&id=eq.'+id+'&select=*'))[0];if(!f||!f.path.startsWith(asada.id+'/semestral/'))fail('Archivo no disponible.',404);await find(f.record_id);
  return new Response(await storage('GET',f.path),{headers:{'Content-Type':f.type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(f.filename),'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }
 if(api==='water-semester-upload'&&request.method==='POST'){
  const r=await find(u.searchParams.get('record'));edit(r.kind,r);if(r.kind==='report')fail('Adjunte archivos a la medición o análisis correspondiente.');
  const existing=await sb(filesTable+'?'+scope+'&record_id=eq.'+r.id+'&select=id&limit=6');if(existing.length>=5)fail('Puede adjuntar hasta cinco archivos por registro.');
  const type=request.headers.get('content-type'),name=(u.searchParams.get('name')||'').trim().replace(/[\\/\r\n]/g,'_'),MAX=5*1024*1024;
  if(!name||name.length>160||!(r.kind==='field'?['image/jpeg','image/png']:['application/pdf','image/jpeg','image/png']).includes(type))fail('Seleccione un archivo válido.');
  if(Number(request.headers.get('content-length'))>MAX)fail('Máximo 5 MB por archivo.',413);const reader=request.body?.getReader();if(!reader)fail('Seleccione un archivo.');
  const chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();fail('Máximo 5 MB por archivo.',413);}chunks.push(value);}
  const bytes=Buffer.concat(chunks);if(!size||type==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-'||type==='image/png'&&bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')!=='ffd8ff')fail('Revise el formato del archivo.');
  const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[type],path=asada.id+'/semestral/'+randomUUID()+'.'+ext;await storage('POST',path,bytes,type);
  try{const rows=await sb(filesTable,{method:'POST',body:{asada_id:asada.id,record_id:r.id,path,filename:name,type,size,created_by:who.user.id},prefer:'return=representation'});return json({file:rows[0]},201);}catch(e){try{await storage('DELETE',path);}catch{}throw e;}
 }
 if(api!=='water-semester-save'||request.method!=='POST')fail('Operación no disponible.',404);
 const {kind,year,semester,id,version,archive}=input||{};if(!kinds.includes(kind)||!Number.isInteger(year)||year<1900||year>2200||![1,2].includes(semester))fail('Revise el período y tipo de registro.');
 const old=id?await find(id):null;if(old&&(old.kind!==kind||old.year!==year||old.semester!==semester||old.version!==version))fail('El registro cambió. Actualice antes de editar.',409);edit(kind,old);if(archive&&!old)fail('Seleccione un registro.');
 const clean=archive?{date:old.date,payload:old.payload}:cleanPayload(kind,input.payload,year,semester,fail);
 if(kind==='report'&&!old){const same=await sb(table+'?'+scope+'&year=eq.'+year+'&semester=eq.'+semester+'&kind=eq.report&archived=eq.false&select=id');if(same.length)fail('Ya existe un reporte. Actualice antes de guardar.',409);}
 const row={...clean,updated_by:who.user.id,updated_at:new Date().toISOString()};let rows;
 if(old){rows=await sb(table+'?'+scope+'&id=eq.'+old.id+'&version=eq.'+old.version+'&archived=eq.false',{method:'PATCH',body:{...row,version:old.version+1,archived:archive===true},prefer:'return=representation'});if(!rows.length)fail('El registro cambió. Actualice antes de editar.',409);}
 else rows=await sb(table,{method:'POST',body:{...row,asada_id:asada.id,kind,year,semester,created_by:who.user.id},prefer:'return=representation'});
 return json({record:rows[0]},old?200:201);
}
