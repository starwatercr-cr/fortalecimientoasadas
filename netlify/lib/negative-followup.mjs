// Fechas civiles de Costa Rica; el plazo mostrado es orientativo y admite ajuste manual.
export function suggestedDueDate(start,term){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start))return '';
  const date=new Date(start+'T12:00:00Z');
  if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==start)return '';
  if(term==='month'){
    const day=date.getUTCDate();
    date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+1);
    const end=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
    date.setUTCDate(Math.min(day,end));
  }else if(term==='business30'){
    let days=0;
    while(days<30){date.setUTCDate(date.getUTCDate()+1);if(date.getUTCDay()!==0&&date.getUTCDay()!==6)days++;}
  }else return '';
  return date.toISOString().slice(0,10);
}
export function costaRicaToday(now=new Date()){
  return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
export function openFollowups(rows){
  return rows.flatMap(row=>Array.isArray(row.details?.timeline)?row.details.timeline.filter(step=>step.dueDate&&!step.completedAt&&!step.voidedAt).map(step=>({id:row.id,caseNumber:row.case_number,reference:row.details?.caseReference||'',phone:row.details?.phone||'',name:row.details?.name||'',title:step.title,recipient:step.recipient||'',dueDate:step.dueDate})):[]).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
}
export function dueFollowups(rows,today=costaRicaToday()){
  return openFollowups(rows).filter(step=>step.dueDate<=today);
}
