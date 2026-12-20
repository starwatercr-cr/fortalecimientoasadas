(async()=>{
  const message=document.getElementById('case-message'),content=document.getElementById('case-content');
  const match=/^#([a-f0-9-]{36})\.([-_A-Za-z0-9]{43})$/i.exec(location.hash);
  if(!match){message.textContent='Este enlace no está disponible. Solicite uno nuevo a Star Water.';return;}
  try{
    const response=await fetch('/api/client-request-public-view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:match[1],token:match[2]}),cache:'no-store'});
    if(!response.ok)throw Error('Este enlace no está disponible. Solicite uno nuevo a Star Water.');
    const record=await response.json();
    document.getElementById('case-reference').textContent=record.reference||'—';
    document.getElementById('case-state').textContent=record.status;
    const summary=document.getElementById('case-summary');
    const summaryField=(label,value)=>{
      if(!value)return;
      const term=document.createElement('dt'),description=document.createElement('dd');
      term.textContent=label;description.textContent=value;summary.append(term,description);
    };
    summaryField('Persona de contacto',record.summary?.name);
    if(record.summary?.ownerName&&record.summary.ownerName!==record.summary.name)summaryField('Persona propietaria o sociedad',record.summary.ownerName);
    summaryField('Ubicación de la propiedad',record.summary?.location);
    summaryField('Entidad que respondió',record.summary?.operator);
    if(record.createdAt)summaryField('Expediente registrado',new Date(record.createdAt).toLocaleDateString('es-CR',{timeZone:'America/Costa_Rica',year:'numeric',month:'long',day:'numeric'}));
    const list=document.getElementById('case-steps');
    for(const step of [...record.steps].sort((a,b)=>b.date.localeCompare(a.date))){
      const li=document.createElement('li'),title=document.createElement('strong'),meta=document.createElement('p'),note=document.createElement('p');
      const date=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.slice(8,10)+'/'+value.slice(5,7)+'/'+value.slice(0,4):value||'';
      title.textContent=step.title;meta.textContent=date(step.date)+(step.dueDate?' · fecha de seguimiento: '+date(step.dueDate):'')+(step.completed?' · atendido':'')+(step.voided?' · anulado':'');note.textContent=step.note||'';li.append(title,meta,note);list.append(li);
    }
    if(!record.steps.length)list.textContent='Todavía no hay avances publicados.';
    const payments=Array.isArray(record.payments)?record.payments:[];
    if(payments.length){
      const section=document.getElementById('case-payments'),paymentList=document.getElementById('case-payment-list');
      const amount=new Intl.NumberFormat('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
      const field=(item,label,value)=>{const line=document.createElement('p'),strong=document.createElement('strong');strong.textContent=label+': ';line.append(strong,document.createTextNode(value||'—'));item.append(line);};
      for(const payment of [...payments].reverse()){
        const item=document.createElement('article'),heading=document.createElement('h3'),button=document.createElement('button');
        item.className='requests-payment-item client-payment';heading.textContent='Star Water Ingeniería S.A. · '+payment.number+(payment.voided?' · ANULADO':'');item.append(heading);
        field(item,'Fecha del pago',/^\d{4}-\d{2}-\d{2}$/.test(payment.date||'')?payment.date.slice(8,10)+'/'+payment.date.slice(5,7)+'/'+payment.date.slice(0,4):payment.date);
        field(item,'Recibido de',payment.payer);
        field(item,'Monto recibido',(payment.currency==='USD'?'$':'₡')+amount.format(Number(payment.amount))+' '+payment.currency);
        field(item,'Medio de pago',payment.method);
        if(payment.reference)field(item,'Referencia',payment.reference);
        field(item,'Concepto',payment.concept);
        if(!payment.voided){
          button.type='button';button.className='button outline';button.textContent='Imprimir o guardar como PDF';
          button.addEventListener('click',()=>{document.body.classList.add('receipt-print');item.classList.add('receipt-selected');window.print();});
          item.append(button);
        }
        paymentList.append(item);
      }
      window.addEventListener('afterprint',()=>{document.body.classList.remove('receipt-print');paymentList.querySelectorAll('.receipt-selected').forEach(item=>item.classList.remove('receipt-selected'));});
      section.hidden=false;
    }
    message.hidden=true;content.hidden=false;
  }catch(error){message.textContent=error.message;}
})();
