import {costaRicaToday} from '../lib/negative-followup.mjs';

// 08:00 Costa Rica. El correo contiene solo un total y un enlace al panel privado.
// En producción requiere RESEND_API_KEY, STAR_WATER_ALERT_FROM y STAR_WATER_ALERT_TO en Functions.
export const config={schedule:'0 14 * * *'};

export async function countPending({base,key,today,fetcher=fetch}){
  const headers={apikey:key};
  if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
  let count=0;
  for(let offset=0;offset<10000;offset+=500){
    const url=base.replace(/\/$/,'')+'/rest/v1/client_requests?kind=eq.negativa&status=neq.Cerrado&archived_at=is.null&select=timeline:details-%3Etimeline&limit=500&offset='+offset;
    const response=await fetcher(url,{headers,signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('No se pudo consultar el total de seguimientos.');
    const page=await response.json();
    for(const row of page){
      if(!Array.isArray(row.timeline))continue;
      count+=row.timeline.filter(step=>typeof step?.dueDate==='string'&&step.dueDate<=today&&step.completedAt==null).length;
    }
    if(page.length<500)break;
  }
  return count;
}

export default async function handler(){
  const {SUPABASE_URL:base,SUPABASE_SERVICE_ROLE_KEY:key,RESEND_API_KEY:mailKey,STAR_WATER_ALERT_FROM:from,STAR_WATER_ALERT_TO:to}=process.env;
  if(!base||!key||!mailKey||!from||!to){console.log('Recordatorio diario sin remitente configurado.');return;}
  const today=costaRicaToday();
  const count=await countPending({base,key,today});
  if(!count)return;
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+mailKey,'Content-Type':'application/json','Idempotency-Key':'negativas-'+today+'-'+count},
    body:JSON.stringify({from,to:[to],subject:'Seguimientos de negativas pendientes · '+today,
      text:'Hay '+count+' gestiones de negativas de agua con seguimiento pendiente o vencido. Revise el panel privado: https://solucionesstarwater.com/solicitudes-clientes.html'}),
    signal:AbortSignal.timeout(12000)
  });
  if(!response.ok)throw Error('No se pudo enviar el recordatorio diario.');
}
