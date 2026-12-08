import {CHECKLIST} from '../../private/asada-management-catalog.js';
const items='/rest/v1/asada_management_items', visits='/rest/v1/asada_management_visits', itemIds=new Set(CHECKLIST.map(item=>item.id));
const priorities=['Crítica','Alta','Media','Baja'], statuses=['Por revisar','En revisión','Verificado','Requiere acción','No aplica'];
const date=v=>v===null||v===''?null:typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v?v:undefined;
const string=(v,max)=>typeof v==='string'&&v.length<=max?v.trim():undefined;
export function validateManagementItem(input){
 if(!input||!itemIds.has(input.itemId))return null;
 const p=input.payload;
 if(!p||p.priority!==null&&!priorities.includes(p.priority)||!statuses.includes(p.status))return null;
 const out={priority:p.priority,status:p.status,finding:string(p.finding,2000),next_action:string(p.nextAction,2000),assignee:string(p.assignee,160),due_date:date(p.dueDate),evidence:string(p.evidence,1000)};
 return Object.values(out).some(x=>x===undefined)?null:out;
}
export async function asadaManagementAPI(api,request,{sb,authorized,sessionToken,body,uuid,json,PublicError}){
 const who=await authorized(sessionToken(request));
 if(!who.admin)throw new PublicError(403,'El seguimiento central corresponde a Star Water.');
 const method=request.method,u=new URL(request.url);
 if(api==='asada-management-asadas'&&method==='GET'){
  const asadas=await sb('/rest/v1/asadas?select=id,name,active&order=name.asc');
  return json({asadas});
 }
 const input=method==='POST'?await body(request,14000):null;
 const asada=input?.asada||u.searchParams.get('asada');
 if(!uuid(asada))throw new PublicError(400,'Seleccione una ASADA.');
 const found=(await sb('/rest/v1/asadas?id=eq.'+asada+'&select=id,name,active'))?.[0];
 if(!found)throw new PublicError(404,'ASADA no disponible.');
 const scope='asada_id=eq.'+asada;
 if(api==='asada-management-list'&&method==='GET'){
  const [records,logs]=await Promise.all([
   sb(items+'?'+scope+'&select=*&order=item_id.asc&limit='+CHECKLIST.length),
   sb(visits+'?'+scope+'&select=*&order=date.desc,created_at.desc&limit=100')
  ]);
  return json({asada:found,records,logs});
 }
 if(!found.active)throw new PublicError(409,'Esta ASADA está inactiva. No se pueden registrar cambios.');
 if(api==='asada-management-save'&&method==='POST'){
  const data=validateManagementItem(input);
  if(!data||!Number.isInteger(input.version)||input.version<0)throw new PublicError(400,'Revise los datos del punto.');
  const query=items+'?'+scope+'&item_id=eq.'+input.itemId+'&select=*';
  let rows;
  if(input.version===0){
   const existing=await sb(query);
   if(existing?.length)throw new PublicError(409,'Este punto cambió. Recargue la información.');
   rows=await sb(items+'?select=*',{method:'POST',body:{asada_id:asada,item_id:input.itemId,...data,version:1,updated_by:who.user.id},prefer:'return=representation'});
  }else{
   rows=await sb(items+'?'+scope+'&item_id=eq.'+input.itemId+'&version=eq.'+input.version+'&select=*',{method:'PATCH',body:{...data,version:input.version+1,updated_by:who.user.id,updated_at:new Date().toISOString()},prefer:'return=representation'});
  }
  if(!rows?.length)throw new PublicError(409,'Este punto cambió. Recargue la información.');
  return json({record:rows[0]});
 }
 if(api==='asada-management-visit'&&method==='POST'){
  const d=date(input.date),next=date(input.nextDate),summary=string(input.summary,3000),agreements=string(input.agreements,3000);
  if(!d||next===undefined||!summary||agreements===undefined||!['Presencial','Remoto'].includes(input.mode))throw new PublicError(400,'Revise la fecha, modalidad y resumen de la visita.');
  const rows=await sb(visits+'?select=*',{method:'POST',body:{asada_id:asada,date:d,mode:input.mode,summary,agreements,next_date:next,created_by:who.user.id},prefer:'return=representation'});
  if(!rows?.length)throw new PublicError(502,'No se pudo guardar el seguimiento.');
  return json({log:rows[0]},201);
 }
 throw new PublicError(404,'Operación no disponible.');
}
