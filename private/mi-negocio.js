(() => {
 const $=id=>document.getElementById(id),safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Costa_Rica'}).format(new Date());
 const fmt={CRC:new Intl.NumberFormat('es-CR',{style:'currency',currency:'CRC',maximumFractionDigits:0}),USD:new Intl.NumberFormat('es-CR',{style:'currency',currency:'USD'})};
 const money=(n,c)=>fmt[c].format(n/100),escDate=v=>v?new Date(v+'T12:00:00-06:00').toLocaleDateString('es-CR'):'Sin fecha';
 const amount=v=>Math.round(Number(v)*100);
 let data={engagements:[],cash:[],inventory:[],notes:[],proposals:[]};
 function message(value,error=false){$('status').textContent=value;$('status').classList.toggle('error',error);}
 async function api(route,payload){const response=await fetch('/api/business-'+route,{method:payload?'POST':'GET',credentials:'same-origin',headers:payload?{'Content-Type':'application/json'}:{},body:payload?JSON.stringify(payload):undefined,cache:'no-store'});let body;try{body=await response.json();}catch{throw Error('No se pudo consultar Mi negocio.');}if(!response.ok)throw Error(body.error||'No se pudo guardar.');return body;}
 const paidFor=id=>data.cash.filter(x=>x.engagement_id===id&&!x.voided_at).reduce((sum,x)=>sum+x.amount_cents,0);
 function summary(){
  const month=$('cash-month').value||today().slice(0,7),totals={due:{CRC:0,USD:0},income:{CRC:0,USD:0},expense:{CRC:0,USD:0}};
  for(const job of data.engagements)if(['pendiente','finalizado'].includes(job.status))totals.due[job.currency]+=Math.max(0,job.amount_cents-paidFor(job.id));
  for(const row of data.cash)if(!row.voided_at&&row.transaction_date.startsWith(month))totals[row.kind==='ingreso'?'income':'expense'][row.currency]+=row.amount_cents;
  for(const [key,value] of Object.entries(totals)){ $(key+'-crc').textContent=money(value.CRC,'CRC');$(key+'-usd').textContent=value.USD?'+ '+money(value.USD,'USD'):' '; }
  $('low-stock').textContent=data.inventory.filter(x=>x.stock<=x.min_stock).length;
  $('cash-net').textContent='Saldo del mes: '+money(totals.income.CRC-totals.expense.CRC,'CRC')+(totals.income.USD||totals.expense.USD?' · '+money(totals.income.USD-totals.expense.USD,'USD'):'');
 }
 function renderNotes(){const ordered=[...data.notes].sort((a,b)=>Number(a.done)-Number(b.done)||String(a.due_date||'9999').localeCompare(String(b.due_date||'9999'))||String(b.created_at).localeCompare(String(a.created_at)));
  $('notes-list').innerHTML=ordered.length?ordered.slice(0,50).map(n=>`<div class="record ${n.done?'is-done':''}"><div><strong>${safe(n.title)}</strong><small>${n.due_date?'Resolver: '+safe(escDate(n.due_date)):'Sin fecha asignada'}</small></div><button type="button" data-note="${safe(n.id)}" data-done="${!n.done}">${n.done?'Reabrir':'Marcar resuelta'}</button></div>`).join(''):'<p class="empty">Anotá aquí lo que no querés olvidar.</p>';
 }
 function renderJobs(){const filter=$('job-filter').value,rows=data.engagements.filter(x=>filter==='all'||x.kind===filter);
  $('jobs-list').innerHTML=rows.length?rows.map(x=>{const paid=paidFor(x.id),pending=Math.max(0,x.amount_cents-paid);return `<div class="record"><div><strong>${safe(x.client)} · ${safe(x.kind)}</strong><small>${safe(x.description||x.reference||'Sin detalle')} ${x.reference?'· '+safe(x.reference):''} · ${safe(x.status)}${x.due_date?' · Previsto '+safe(escDate(x.due_date)):''}</small></div><div class="actions"><span class="amount">${money(x.amount_cents,x.currency)}</span><small>Cobrado ${money(paid,x.currency)} · Falta ${money(pending,x.currency)}</small><select aria-label="Estado de ${safe(x.client)}" data-job-state="${safe(x.id)}"><option value="cotizado" ${x.status==='cotizado'?'selected':''}>Cotizado</option><option value="pendiente" ${x.status==='pendiente'?'selected':''}>Por cobrar</option><option value="finalizado" ${x.status==='finalizado'?'selected':''}>Finalizado</option><option value="cancelado" ${x.status==='cancelado'?'selected':''}>Cancelado</option></select>${pending&&['pendiente','finalizado'].includes(x.status)?`<button type="button" data-pay="${safe(x.id)}">Registrar pago</button>`:''}</div></div>`}).join(''):'<p class="empty">No hay trabajos en esta categoría.</p>';
  const available=data.engagements.filter(x=>['pendiente','finalizado'].includes(x.status)&&paidFor(x.id)<x.amount_cents);const selected=$('cash-job').value;
  $('cash-job').innerHTML='<option value="">Sin vincular</option>'+available.map(x=>`<option value="${safe(x.id)}">${safe(x.client)} · ${safe(x.kind)} · Falta ${money(x.amount_cents-paidFor(x.id),x.currency)}</option>`).join('');
  if(available.some(x=>x.id===selected))$('cash-job').value=selected;
  const existing=$('proposal-select').value;const imported=new Set(data.engagements.map(x=>x.source_proposal_id));
  $('proposal-select').innerHTML='<option value="">Sin vincular · registro manual</option>'+data.proposals.filter(p=>!imported.has(p.id)).map(p=>`<option value="${safe(p.id)}">${safe(p.client)} · ${safe(p.reference||p.id.slice(0,8))} · ${money(p.amount_cents,'CRC')}</option>`).join('');
  if(data.proposals.some(p=>p.id===existing&&!imported.has(p.id)))$('proposal-select').value=existing;
 }
 function renderCash(){const rows=data.cash.filter(x=>!x.voided_at&&x.transaction_date.startsWith($('cash-month').value||today().slice(0,7)));$('cash-list').innerHTML=rows.length?rows.slice(0,80).map(x=>`<div class="record"><div><strong>${safe(x.description)}</strong><small>${safe(escDate(x.transaction_date))} · ${safe(x.category)}${x.engagement_id?' · Vinculado a trabajo':''}</small></div><div class="actions"><span class="amount">${x.kind==='gasto'?'−':'+'} ${money(x.amount_cents,x.currency)}</span><button type="button" data-void="${safe(x.id)}">Anular</button></div></div>`).join(''):'<p class="empty">Todavía no hay ingresos ni gastos registrados.</p>';
 }
 function renderStock(){ $('stock-list').innerHTML=data.inventory.length?data.inventory.map(x=>`<div class="record ${x.stock<=x.min_stock?'is-low':''}"><div><strong>${safe(x.name)}</strong><small>${safe(x.sku)} · Mínimo ${x.min_stock}</small></div><span class="pill">${x.stock} en existencia${x.stock<=x.min_stock?' · Reponer':''}</span></div>`).join(''):'<p class="empty">Agregá tu primer producto para controlar existencias.</p>';
  const selected=$('stock-item').value;$('stock-item').innerHTML='<option value="">Seleccioná un producto</option>'+data.inventory.map(x=>`<option value="${safe(x.id)}">${safe(x.name)} · ${x.stock} disponibles</option>`).join('');if(data.inventory.some(x=>x.id===selected))$('stock-item').value=selected;
 }
 function render(){summary();renderNotes();renderJobs();renderCash();renderStock();}
 async function refresh(){data=await api('overview');render();}
 async function submit(form,route,prepare){const button=form.querySelector('[type=submit]');button.disabled=true;message('Guardando…');try{await api(route,prepare(new FormData(form)));form.reset();if(form.id==='cash-form')form.elements.transaction_date.value=today();await refresh();message('Guardado correctamente.');}catch(e){message(e.message,true);}finally{button.disabled=false;}}
 $('note-form').addEventListener('submit',e=>{e.preventDefault();submit(e.currentTarget,'note-save',f=>({title:f.get('title'),due_date:f.get('due_date')||null}));});
 $('job-form').addEventListener('submit',e=>{e.preventDefault();submit(e.currentTarget,'engagement-save',f=>({kind:f.get('kind'),source_proposal_id:f.get('source_proposal_id')||null,client:f.get('client'),reference:f.get('reference'),description:f.get('description'),amount_cents:amount(f.get('amount')),currency:f.get('currency'),status:f.get('status'),due_date:f.get('due_date')||null}));});
 $('cash-form').addEventListener('submit',e=>{e.preventDefault();submit(e.currentTarget,'cash-save',f=>({kind:f.get('kind'),category:f.get('category'),description:f.get('description'),transaction_date:f.get('transaction_date'),amount_cents:amount(f.get('amount')),currency:f.get('currency'),engagement_id:f.get('engagement_id')||null}));});
 $('item-form').addEventListener('submit',e=>{e.preventDefault();submit(e.currentTarget,'inventory-save',f=>({sku:f.get('sku'),name:f.get('name'),min_stock:Number(f.get('min_stock'))}));});
 $('stock-form').addEventListener('submit',e=>{e.preventDefault();submit(e.currentTarget,'stock-move',f=>({item_id:f.get('item_id'),direction:f.get('direction'),quantity:Number(f.get('quantity')),note:f.get('note')}));});
 $('proposal-select').addEventListener('change',e=>{const p=data.proposals.find(x=>x.id===e.target.value);if(!p)return;const form=$('job-form');form.elements.kind.value='estudio';form.elements.client.value=p.client;form.elements.reference.value=p.reference;form.elements.amount.value=(p.amount_cents/100).toFixed(2);form.elements.currency.value='CRC';form.elements.status.value='cotizado';form.elements.description.value='Estudio técnico';});
 $('job-filter').addEventListener('change',renderJobs);$('cash-month').value=today().slice(0,7);$('cash-month').addEventListener('change',()=>{summary();renderCash();});
 function categories(){const kind=$('cash-kind').value,select=$('cash-category'),categories=kind==='ingreso'?['venta','asesoria','estudio','plataforma','otro']:['operacion','administracion','personal','inversion','otro'];const current=select.value;select.innerHTML=categories.map(x=>`<option value="${x}">${x.charAt(0).toUpperCase()+x.slice(1)}</option>`).join('');if(categories.includes(current))select.value=current;$('cash-job').disabled=kind==='gasto';if(kind==='gasto')$('cash-job').value='';}
 $('cash-kind').addEventListener('change',categories);categories();$('cash-form').elements.transaction_date.value=today();
 $('cash-job').addEventListener('change',e=>{const job=data.engagements.find(x=>x.id===e.target.value);if(!job)return;const form=$('cash-form');form.elements.currency.value=job.currency;form.elements.category.value=job.kind;form.elements.description.value='Pago de '+job.kind+' · '+job.client;form.elements.amount.value=((job.amount_cents-paidFor(job.id))/100).toFixed(2);});
 document.addEventListener('click',async e=>{
  const note=e.target.closest('[data-note]'),pay=e.target.closest('[data-pay]'),voided=e.target.closest('[data-void]');
  if(pay){const job=data.engagements.find(x=>x.id===pay.dataset.pay);$('cash-kind').value='ingreso';categories();$('cash-job').value=job.id;$('cash-job').dispatchEvent(new Event('change'));location.hash='caja';$('cash-form').elements.amount.focus();return;}
  if(!note&&!voided)return;
  if(voided&&!confirm('¿Anular este movimiento? Quedará registrado como anulado y se actualizará el saldo.'))return;
  try{await api(note?'note-toggle':'cash-void',note?{id:note.dataset.note,done:note.dataset.done==='true'}:{id:voided.dataset.void});await refresh();message(note?'Nota actualizada.':'Movimiento anulado.');}catch(err){message(err.message,true);}
 });
 document.addEventListener('change',async e=>{const id=e.target.dataset.jobState;if(!id)return;const status=e.target.value;try{await api('engagement-status',{id,status});await refresh();message('Estado actualizado.');}catch(err){message(err.message,true);await refresh();}});
 (async()=>{try{const me=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'}).then(r=>r.json());if(!me.admin)throw Error('Este espacio corresponde a la administración de Star Water.');await refresh();$('business').hidden=false;$('loading').hidden=true;}catch(e){$('loading').textContent=e.message||'No se pudo abrir Mi negocio.';}})();
})();
