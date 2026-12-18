(async()=>{
  const message=document.getElementById('case-message'),content=document.getElementById('case-content');
  const match=/^#([a-f0-9-]{36})\.([-_A-Za-z0-9]{43})$/i.exec(location.hash);
  if(!match){message.textContent='Este enlace no está disponible. Solicite uno nuevo a Star Water.';return;}
  try{
    const response=await fetch('/api/client-request-public-view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:match[1],token:match[2]}),cache:'no-store'});
    if(!response.ok)throw Error('Este enlace no está disponible. Solicite uno nuevo a Star Water.');
    const record=await response.json();document.getElementById('case-state').textContent=record.status;
    const list=document.getElementById('case-steps');
    for(const step of [...record.steps].sort((a,b)=>b.date.localeCompare(a.date))){
      const li=document.createElement('li'),title=document.createElement('strong'),meta=document.createElement('p'),note=document.createElement('p');
      title.textContent=step.title;meta.textContent=step.date+(step.dueDate?' · fecha de seguimiento: '+step.dueDate:'')+(step.completed?' · atendido':'');note.textContent=step.note||'';li.append(title,meta,note);list.append(li);
    }
    if(!record.steps.length)list.textContent='Todavía no hay avances publicados.';
    message.hidden=true;content.hidden=false;
  }catch(error){message.textContent=error.message;}
})();
