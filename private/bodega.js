import {warehouseView,warehouseExportRows} from './warehouse-model.js';
import {downloadWarehouseExcel} from './warehouse-excel.js';
const root=document.getElementById('warehouse'),$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),number=n=>new Intl.NumberFormat('es-CR',{maximumFractionDigits:3}).format(n);
let docxPromise;
function loadDocx(){
 if(window.docx?.Packer)return Promise.resolve(window.docx);
 if(!docxPromise)docxPromise=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='/assets/docx.js';
  script.onload=()=>window.docx?.Packer?resolve(window.docx):reject(Error('No se pudo cargar la descarga de Word. Puede imprimir el borrador.'));
  script.onerror=()=>reject(Error('No se pudo cargar la descarga de Word. Puede imprimir el borrador.'));
  document.head.append(script);
 }).catch(error=>{docxPromise=undefined;throw error;});
 return docxPromise;
}
const exploring=Boolean(document.getElementById('example-return'));
if(exploring){
 document.getElementById('wh-asada').closest('label').hidden=true;
 for(const id of ['wh-excel', 'wh-pdf', 'wh-history'])document.getElementById(id).hidden=true;
 document.querySelector('[data-section=tdr]').hidden=true;
}

let asada='',name='',records=[],moves=[],canManage=false,canMove=false,busy=false,tab='items',editing=null,requestId=null,loadedAt='';
const status=t=>$('wh-status').textContent=t;
async function api(route,input){if(exploring){if(input)throw Error('El ejemplo es de consulta.');return (await import('./asada-ejemplo.js?v=2')).exampleData(route);}const r=await fetch('/api/'+route,{method:input?'POST':'GET',credentials:'same-origin',headers:input?{'Content-Type':'application/json'}:{},body:input?JSON.stringify(input):undefined});let data;try{data=await r.json();}catch{throw Error('No se pudo leer la respuesta de la plataforma.');}if(!r.ok)throw Error(data.error||'No se pudo completar la operación.');return data;}
function lock(on){busy=on;root.querySelectorAll('button:not(#portal-logout):not(.sw-workspace-logout),input,select,textarea').forEach(x=>x.disabled=on);if(!on)syncTdr();}
function filters(){return {search:$('wh-search').value,category:$('wh-category').value,state:$('wh-state').value,inactive:$('wh-inactive').value==='yes',start:$('wh-start').value,end:$('wh-end').value,item:$('wh-item-filter').value};}
const view=()=>warehouseView(records,moves,filters()),activeItems=()=>records.filter(r=>r.kind==='item'&&!r.archived),activeSuppliers=()=>records.filter(r=>r.kind==='supplier'&&!r.archived);
const button=(text,action,id)=>'<button type="button" class="button outline" data-action="'+action+'" data-id="'+esc(id)+'">'+text+'</button>';
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">No hay registros con estos filtros.</td></tr>')+'</tbody></table>';
const itemState=r=>r.stock===0?{key:'empty',label:'Agotado'}:r.stock<r.payload.minimum?{key:'critical',label:'Reponer'}:r.stock===r.payload.minimum?{key:'low',label:'Llegó al mínimo'}:{key:'ok',label:'Disponible'};
const badge=r=>{const state=itemState(r);return '<span class="stock '+state.key+'">'+state.label+'</span>';};
function itemCards(rows,reorder=false){rows=[...rows].sort((a,b)=>({empty:0,critical:1,low:2,ok:3}[itemState(a).key]-{empty:0,critical:1,low:2,ok:3}[itemState(b).key])||a.payload.name.localeCompare(b.payload.name,'es'));return rows.length?'<p class="wh-result-summary">'+rows.length+' '+(reorder?'materiales por comprar':'materiales encontrados')+'</p><div class="wh-card-grid">'+rows.map(r=>{const p=r.payload,st=itemState(r);return '<article class="wh-card '+st.key+(r.archived?' inactive':'')+'"><span class="wh-code">'+esc(p.code)+' · '+esc(p.category)+'</span><h2>'+esc(p.name)+'</h2>'+badge(r)+(r.archived?' <span class="stock">Inactivo</span>':'')+'<p class="wh-stock-number">'+number(r.stock)+' <small>'+esc(p.unit)+'</small></p><p class="wh-meta">Mínimo: <strong>'+number(p.minimum)+' '+esc(p.unit)+'</strong></p><p class="wh-meta">Ubicación: '+esc(p.location||'Por indicar')+'</p>'+(reorder?'<p class="wh-meta">Cantidad sugerida: <strong>'+number(r.suggested)+' '+esc(p.unit)+'</strong></p><p class="wh-meta">Proveedor: '+esc(r.supplierName||'Sin asignar')+(r.supplierInactive?' (inactivo)':'')+'</p>':'')+'<div class="actions">'+(canMove&&!r.archived?button('Entrada','entry',r.id)+button('Salida','exit',r.id):'')+button('Ver detalle','detail',r.id)+'</div></article>';}).join('')+'</div>':'<div class="wh-empty"><strong>'+(reorder?'No hay materiales por comprar con estos filtros.':'No hay materiales con estos filtros.')+'</strong><p>'+(records.some(r=>r.kind==='item')?'Cambie la búsqueda o los filtros para consultar otros registros.':'Agregue los materiales y registre sus existencias iniciales con una entrada.')+'</p></div>';}
function supplierCards(rows){return rows.length?'<div class="wh-card-grid">'+rows.map(r=>{const p=r.payload;return '<article class="wh-card'+(r.archived?' inactive':'')+'"><span class="wh-code">'+(r.archived?'Inactivo':'Proveedor activo')+'</span><h2>'+esc(p.name)+'</h2><p>'+esc(p.category)+'</p><p class="wh-meta">Contacto: '+esc(p.contact||'Por indicar')+'</p><p class="wh-meta">Teléfono: '+esc(p.phone||'Por indicar')+'</p>'+(p.phone&&/^[+\d\s().-]+$/.test(p.phone)?'<a class="button outline" href="tel:'+esc(p.phone.replace(/[^+\d]/g,''))+'">Llamar</a>':'')+'<div class="actions">'+button('Consultar datos','detail',r.id)+'</div></article>';}).join('')+'</div>':'<div class="wh-empty"><strong>No hay proveedores con estos filtros.</strong><p>Registre a quienes suministran materiales, equipos o servicios a la ASADA.</p></div>';}
function draw(){$('wh-stock-view').hidden=tab==='tdr';$('wh-tdr').hidden=tab!=='tdr';$('wh-counts').hidden=$('wh-stock-options').hidden=tab==='tdr';const v=view(),all=warehouseView(records,moves),stock=badge;
 $('wh-counts').innerHTML='<p><strong>'+activeItems().length+'</strong>Materiales en bodega</p><p><strong>'+all.reorder.length+'</strong>Por comprar</p><p><strong>'+all.reorder.filter(r=>r.stock===0).length+'</strong>Agotados</p><p><strong>'+activeSuppliers().length+'</strong>Proveedores</p>';
 root.querySelectorAll('[data-section]').forEach(b=>b.setAttribute('aria-pressed',String((['suppliers','tdr'].includes(tab)?tab:'warehouse')===b.dataset.section)));$('wh-subtabs').hidden=tab==='suppliers';root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
 root.querySelectorAll('[data-item-filter]').forEach(l=>l.hidden=!['items','reorder'].includes(tab));root.querySelectorAll('[data-move-filter]').forEach(l=>l.hidden=tab!=='moves');$('wh-inactive-label').hidden=tab==='moves'||tab==='reorder';$('wh-legend').hidden=!['items','reorder'].includes(tab);$('wh-new').hidden=!(canManage&&['items','reorder','suppliers'].includes(tab));$('wh-new').textContent=tab==='suppliers'?'Agregar proveedor':'Agregar material';for(const id of ['wh-entry','wh-exit'])$(id).hidden=tab==='suppliers'||!canMove||!activeItems().length;
 const search=$('wh-search');search.placeholder=tab==='suppliers'?'Nombre, suministro o contacto':tab==='moves'?'Material, responsable o motivo':'Buscar material por nombre o código';search.parentElement.firstChild.textContent=tab==='suppliers'?'¿Qué proveedor necesita?':tab==='moves'?'Buscar en los movimientos':'¿Qué material necesita?';
 $('wh-context').textContent=tab==='moves'?'Cada movimiento conserva su responsable, motivo y saldo al registrar.':tab==='reorder'?'Sugerencia = existencia deseada menos cantidad disponible. Revise los pedidos en tránsito antes de comprar.':exploring?'Inventario ficticio al 30 de setiembre de 2026.':'Última consulta: '+new Date(loadedAt||Date.now()).toLocaleString('es-CR');
 if(tab==='items')$('wh-content').innerHTML=itemCards(v.items);
 if(tab==='reorder')$('wh-content').innerHTML=itemCards(v.reorder,true);
 if(tab==='suppliers')$('wh-content').innerHTML=supplierCards(v.suppliers);
 if(tab==='moves')$('wh-content').innerHTML='<div class="scroll">'+table(['Fecha','Material','Movimiento','Cantidad','Saldo','Responsable','Uso / motivo','Proveedor'],v.moves.map(m=>[esc(m.date),esc(m.item.code)+' · '+esc(m.item.name),m.type==='in'?'Entrada':m.type==='out'?'Salida':'Ajuste',number(m.quantity)+' '+esc(m.item.unit),number(m.balance)+' '+esc(m.item.unit),esc(m.responsible),esc(m.reason)+'<small>'+esc(m.reference)+'</small>',esc(m.supplierName)]))+'</div>';
}
function detail(r){close();const p=r.payload,item=r.kind==='item',enriched=item?warehouseView(records,moves,{inactive:true}).items.find(i=>i.id===r.id):null;const entries=item?[['Código',p.code],['Categoría',p.category],['Disponible',number(enriched.stock)+' '+p.unit],['Mínimo',number(p.minimum)+' '+p.unit],['Existencia deseada',number(p.target)+' '+p.unit],['Ubicación',p.location],['Características',p.specs],['Proveedor habitual',enriched.supplierName+(enriched.supplierInactive?' (inactivo)':'')],['Observaciones',p.note]]:[['Suministros / servicios',p.category],['Contacto',p.contact],['Teléfono',p.phone],['Correo',p.email],['Razón social',p.legal],['Cédula',p.tax],['Condiciones de pago',p.terms],['Plazo de entrega',p.delivery],['Experiencia',p.quality],['Observaciones',p.note]];const ledger=warehouseView(records,moves,{item:r.id}).moves.slice(0,5);$('wh-editor').hidden=false;$('wh-editor').innerHTML='<section class="wh-detail"><h2>'+esc(p.name)+'</h2>'+(item?badge(enriched):'')+'<dl>'+entries.map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v||'Por indicar')+'</dd>').join('')+'</dl><div class="actions">'+(canManage?button('Editar ficha','edit',r.id)+button(r.archived?'Activar':'Desactivar','archive',r.id)+(item&&!r.archived?button('Corregir con un ajuste','adjust',r.id):''):'')+'<button class="button outline" id="wh-cancel" type="button">Cerrar detalle</button></div>'+(item?'<h3>Últimos movimientos</h3><div class="scroll">'+table(['Fecha','Movimiento','Cantidad','Responsable','Uso / motivo'],ledger.map(m=>[esc(m.date),m.type==='in'?'Entrada':m.type==='out'?'Salida':'Ajuste',number(m.quantity)+' '+esc(p.unit),esc(m.responsible),esc(m.reason)]))+'</div>':'')+'</section>';$('wh-editor').scrollIntoView({behavior:'smooth',block:'start'});}
function close(){editing=null;requestId=null;$('wh-editor').hidden=true;$('wh-editor').innerHTML='';}
async function load(){if(!asada){records=[];moves=[];draw();status('Seleccione una ASADA.');return;}lock(true);try{const d=await api('warehouse-data?asada='+encodeURIComponent(asada));records=d.records;moves=d.moves;canManage=d.canManage;canMove=d.canMove;name=d.asada.name;loadedAt=d.loadedAt;close();const category=$('wh-category').value;$('wh-category').innerHTML='<option value="">Todas</option>'+[...new Set(activeItems().map(r=>r.payload.category))].sort().map(c=>'<option>'+esc(c)+'</option>').join('');$('wh-category').value=category;const item=$('wh-item-filter').value;$('wh-item-filter').innerHTML='<option value="">Todos</option>'+records.filter(r=>r.kind==='item').map(r=>'<option value="'+r.id+'">'+esc(r.payload.code+' · '+r.payload.name)+'</option>').join('');$('wh-item-filter').value=item;$('wh-role').textContent=canManage?'Administración: proveedores, materiales, movimientos y ajustes.':canMove?'Operación: consulta y registro de entradas y salidas. Los ajustes corresponden a Administración.':'Junta Directiva: consulta, seguimiento y descargas.';draw();status(exploring?'Materiales y proveedores ficticios.':'Registros cargados desde la nube.');}catch(e){records=[];moves=[];close();draw();status(e.message);}finally{lock(false);}}
function field(k,label,value='',type='text',required=false){return '<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+' '+(type==='number'?'step="0.001" min="0" max="1000000000"':'maxlength="1000"')+'></label>';}
function text(k,label,value='',max=1500){return '<label>'+label+'<textarea name="'+k+'" rows="3" maxlength="'+max+'">'+esc(value)+'</textarea></label>';}
function suppliers(selected=''){const current=records.find(r=>r.id===selected);return '<label>Proveedor<select name="supplier"><option value="">Sin proveedor asignado</option>'+[...activeSuppliers(),...(current?.archived?[current]:[])].map(r=>'<option value="'+r.id+'" '+(r.id===selected?'selected':'')+'>'+esc(r.payload.name)+(r.archived?' (inactivo: seleccione otro)':'')+'</option>').join('')+'</select></label>';}
function open(kind,r=null,initialType='in'){if(!asada)return;editing=r;requestId=crypto.randomUUID();let html='',title='',p=r?.payload||{};
 const more=content=>'<details class="wh-form-more"><summary>Más datos (opcionales)</summary><div class="fields">'+content+'</div></details>';
 if(kind==='supplier'){title=r?'Editar proveedor':'Nuevo proveedor';for(const [k,l,req]of [['name','Nombre del proveedor',true],['category','¿Qué suministra?',true],['contact','Persona de contacto'],['phone','Teléfono / WhatsApp']])html+=field(k,l,p[k]||'','text',req);html+=more(field('email','Correo',p.email||'','email')+field('legal','Razón social',p.legal||'')+field('tax','Cédula',p.tax||'')+field('delivery','Plazo habitual de entrega',p.delivery||'')+text('terms','Condiciones de pago',p.terms||'',500)+text('quality','Experiencia: calidad, cumplimiento y atención',p.quality||'',1000)+text('note','Observaciones',p.note||''));}
 if(kind==='item'){title=r?'Editar material':'Nuevo material';for(const [k,l,req]of [['name','Nombre del material',true],['code','Código',true],['category','Categoría',true],['unit','Unidad (unidad, metro, litro, caja…)',true],['location','Ubicación en bodega']])html+=field(k,l,p[k]||'','text',req);html+=field('minimum','Mínimo para pedir',p.minimum??0,'number',true)+field('target','Cantidad deseada después de reponer',p.target??0,'number',true)+more(suppliers(p.supplier)+text('specs','Características: diámetro, tipo, presentación…',p.specs||'',1000)+text('note','Observaciones',p.note||''));html+='<p class="small">Al crear el material, registre una entrada con la cantidad inicial que verificó en bodega.</p>';}
 if(kind==='move'){title=initialType==='out'?'Registrar salida':initialType==='adjust'?'Corregir existencias con un ajuste':'Registrar entrada';html='<label>Material<select name="material">'+activeItems().map(i=>'<option value="'+esc(i.id)+'" '+(i.id===r.id?'selected':'')+'>'+esc(i.payload.name+' · '+i.payload.code)+'</option>').join('')+'</select></label><input type="hidden" name="type" value="'+initialType+'"><p class="wh-move-stock" id="wh-available">Disponible: <strong>'+number(Number(r.stock))+' '+esc(p.unit)+'</strong></p>'+field('quantity','Cantidad ('+esc(p.unit)+')','','number',true)+field('responsible','Persona responsable','','text',true)+text('reason',initialType==='out'?'¿Dónde se utilizó? Obra, reparación o destino':initialType==='adjust'?'Explique por qué hay que corregir':'Motivo de la entrada: compra, devolución o existencia inicial','',1000)+more(field('date','Fecha de trabajo',new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}),'date',true)+field('reference','Factura, boleta o documento')+(initialType==='in'?suppliers():'<input type="hidden" name="supplier" value="">'))+(initialType==='adjust'?'<p class="small">Ingrese la diferencia: +2 suma dos; −2 resta dos. El saldo no puede ser negativo.</p>':'');}
 $('wh-editor').hidden=false;$('wh-editor').innerHTML='<form id="wh-form" data-kind="'+kind+'"><fieldset><legend>'+esc(title)+'</legend><div class="fields">'+html+'</div><div class="actions"><button type="submit" class="button primary">Guardar '+(kind==='move'?(initialType==='out'?'salida':initialType==='in'?'entrada':'ajuste'):'ficha')+'</button><button type="button" class="button outline" id="wh-cancel">Cancelar</button></div><p id="wh-form-error" role="alert"></p></fieldset></form>';if(kind==='move'){const f=$('wh-form');f.elements.reason.required=true;f.elements.quantity.min=initialType==='adjust'?'-1000000000':'0';f.elements.material.addEventListener('change',()=>{editing=warehouseView(records,moves).items.find(i=>i.id===f.elements.material.value);requestId=crypto.randomUUID();$('wh-available').innerHTML='Disponible: <strong>'+number(editing.stock)+' '+esc(editing.payload.unit)+'</strong>';f.elements.quantity.parentElement.firstChild.textContent='Cantidad ('+editing.payload.unit+')';});}$('wh-editor').scrollIntoView({behavior:'smooth',block:'start'});}
root.addEventListener('submit',async e=>{if(e.target.id!=='wh-form')return;e.preventDefault();if(busy)return;const f=e.target,kind=f.dataset.kind,p=Object.fromEntries(new FormData(f)),r=editing;for(const k of kind==='item'?['minimum','target']:kind==='move'?['quantity']:[])p[k]=Number(p[k]);if(kind==='move'){p.supplier=p.supplier||'';if(!p.quantity){$('wh-form-error').textContent='La cantidad debe ser distinta de cero.';return;}if(p.type==='out'&&p.quantity>Number(r.stock)){$('wh-form-error').textContent='La salida supera la cantidad disponible. Revise la cantidad o registre primero la entrada pendiente.';return;}}
 lock(true);try{if(kind==='move')await api('warehouse-move',{asada,item:r.id,version:r.version,request_id:requestId,payload:p});else await api('warehouse-save',{asada,kind,id:r?.id,version:r?.version,payload:p});await load();status('Guardado en la nube. Las existencias y avisos están actualizados.');}catch(error){status(error.message);if($('wh-form-error'))$('wh-form-error').textContent=error.message;}finally{lock(false);}});
root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||busy)return;try{if(b.dataset.tab||b.dataset.section){if(!$('wh-editor').hidden&&!confirm('Se cerrará el formulario sin guardar. ¿Continuar?'))return;const next=b.dataset.tab||(['suppliers','tdr'].includes(b.dataset.section)?b.dataset.section:'items');if((tab==='suppliers')!==(next==='suppliers')){$('wh-search').value='';$('wh-inactive').value='';}tab=next;close();draw();if(tab==='tdr')await listTdr();return;}if(b.id==='wh-cancel'){close();return;}if(b.id==='wh-new'){open(tab==='suppliers'?'supplier':'item');return;}if(['wh-entry','wh-exit'].includes(b.id)){const r=warehouseView(records,moves).items.find(i=>!i.archived);if(r)open('move',r,b.id==='wh-exit'?'out':'in');return;}if(b.dataset.action){const r=records.find(r=>r.id===b.dataset.id);if(!r)return;if(b.dataset.action==='edit')open(r.kind,r);if(b.dataset.action==='detail')detail(r);if(['entry','exit','adjust'].includes(b.dataset.action)){const i=warehouseView(records,moves).items.find(i=>i.id===r.id);if(i&&canMove&&(!r.archived)&&(b.dataset.action!=='adjust'||canManage))open('move',i,b.dataset.action==='exit'?'out':b.dataset.action==='adjust'?'adjust':'in');}if(b.dataset.action==='archive'){if(!confirm((r.archived?'Activar':'Desactivar')+' '+r.payload.name+'? Los registros e historial se conservan.'))return;lock(true);try{await api('warehouse-save',{asada,kind:r.kind,id:r.id,version:r.version,payload:r.payload,archived:!r.archived});await load();}finally{lock(false);}}return;}
 if(b.id==='wh-reload'){if(!$('wh-editor').hidden&&!confirm('Actualizar cerrará el formulario sin guardar. ¿Continuar?'))return;await load();}if(b.id==='wh-excel'){if(!asada)throw Error('Seleccione una ASADA.');lock(true);try{await downloadWarehouseExcel({name,rows:warehouseExportRows(view()),filter:filters(),loadedAt});status('Excel descargado con los filtros actuales.');}finally{lock(false);}}
 if(b.id==='wh-pdf')await printView();if(b.id==='wh-history'){if(!asada)return;lock(true);try{const d=await api('warehouse-history?asada='+asada);$('wh-content').innerHTML='<div class="scroll">'+table(['Fecha','Registro','Cambio'],d.changes.map(c=>[esc(new Date(c.changed_at).toLocaleString('es-CR')),esc(c.current_data.payload.name),esc(c.previous_data?'Versión '+c.previous_data.version+' → '+c.current_data.version+'; existencia '+c.current_data.stock:'Creación del registro')]))+'</div>';$('wh-context').textContent='Últimos 200 cambios. Las entradas y salidas completas se consultan en su apartado.';}finally{lock(false);}}
 }catch(error){status(error.message);}});
async function printView(){const membrete=await window.SWLetterhead.html();if(!asada)throw Error('Seleccione una ASADA.');const frame=document.createElement('iframe');frame.style.position='fixed';frame.style.width='1px';frame.style.height='1px';frame.style.opacity='0';frame.title='Informe de bodega para imprimir';frame.onload=()=>{frame.contentWindow.focus();frame.contentWindow.print();status('Seleccione Guardar como PDF en la ventana de impresión.');};frame.srcdoc='<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>'+esc(name)+'</title><style>@page{size:A4 landscape;margin:12mm}body{font:10px Arial;color:#193b4b}table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid #ccd9df;text-align:left;overflow-wrap:anywhere}th{background:#edf5f7}button,a{display:none}.actions{display:none}.wh-card{border:1px solid #ccd9df;padding:12px;margin:12px 0;break-inside:avoid}.wh-card h2{font-size:16px}.wh-stock-number{font-size:20px;font-weight:bold}.wh-meta{margin:5px 0}small{display:block}.stock.low{color:#745300}.stock.empty{color:#91322f}.stock.ok{color:#195a34}thead{display:table-header-group}tr{break-inside:avoid}</style></head><body>'+membrete+'<h1>Proveeduría · '+esc(name)+'</h1><h2>'+esc({items:'Inventario',reorder:'Materiales por reponer',suppliers:'Proveedores',moves:'Entradas y salidas'}[tab])+'</h2><p>Consulta: '+esc(new Date(loadedAt).toLocaleString('es-CR'))+' · Búsqueda: '+esc(filters().search||'Todas')+' · Categoría: '+esc(filters().category||'Todas')+' · Estado: '+esc(filters().state||'Todos')+' · Fechas de trabajo: '+esc(filters().start||'Sin inicio')+' a '+esc(filters().end||'Sin final')+'</p>'+$('wh-content').innerHTML+'</body></html>';document.body.appendChild(frame);frame.contentWindow?.addEventListener('afterprint',()=>frame.remove());}
for(const id of ['wh-search','wh-category','wh-state','wh-inactive','wh-start','wh-end','wh-item-filter'])$(id).addEventListener(id==='wh-search'?'input':'change',draw);
$('wh-asada').addEventListener('change',async e=>{if(!$('wh-editor').hidden&&!confirm('Cambiar la ASADA cerrará el formulario sin guardar. ¿Continuar?')){e.target.value=asada;return;}if(asada!==e.target.value)switchTdr(e.target.value);asada=e.target.value;name='';['wh-search','wh-category','wh-state','wh-inactive','wh-start','wh-end','wh-item-filter'].forEach(id=>$(id).value='');await load();if(tab==='tdr')await listTdr();});
(async()=>{lock(true);try{const d=await api('panel-asadas');$('wh-asada').innerHTML='<option value="">Seleccione una ASADA</option>'+d.asadas.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('');const q=new URLSearchParams(location.search),requested=q.get('asada');if(d.asadas.some(a=>a.id===requested))asada=requested;else if(d.asadas.length===1)asada=d.asadas[0].id;$('wh-asada').value=asada;if(['attention','empty','low','ok'].includes(q.get('state')))$('wh-state').value=q.get('state');await load();}catch(e){status(e.message);}finally{lock(false);}})();

const tdrGuides={
 'Tubería PVC':'Diámetro nominal y unidad; clase o presión de trabajo; longitud por tramo; tipo de unión; uso previsto y compatibilidad con la red.',
 'Tubería de polietileno':'Diámetro exterior; material; SDR o presión de trabajo; presentación en rollo o tramo; tipo de unión y accesorios compatibles.',
 'Medidores':'Diámetro y conexión; rango de caudal; tipo de lectura; instalación prevista; cómo se verificará la precisión o la conformidad.',
 'Hidrantes':'Tipo; diámetro de entrada; salidas y conexiones; presión de trabajo; accesorios y pruebas requeridas.',
 'Válvulas':'Tipo y función; diámetro; conexión; presión; materiales; forma de operación y prueba de recepción.',
 'Vehículo liviano':'Uso y terreno; capacidad de pasajeros o carga; tracción; equipamiento de seguridad; garantía y mantenimiento.',
 'Camión':'Carga útil y carrocería; terreno; dimensiones o capacidades; equipamiento; documentación, garantía y servicio.',
 'Cuadraciclo':'Uso, terreno y carga; tracción; seguridad y accesorios; garantía, repuestos y mantenimiento.',
 'Computadora':'Trabajo que debe realizar; desempeño mínimo; memoria y almacenamiento; pantalla o periféricos; licencias y garantía.',
 'Otro bien':'Material, dimensiones, rendimiento, compatibilidad, accesorios y documentación, según corresponda.'
};
const tdrForm=$('tdr-form'),tdrDrafts=new Map();
let tdrRecord=null,tdrDirty=false,tdrCanSave=false,tdrListToken=0;
const tdrOffer=tdrForm.elements.offer.defaultValue;
function tdrLine(item={}){
 const list=$('tdr-items');if(list.children.length>=30)return;
 const row=document.createElement('fieldset');row.className='tdr-product';row.innerHTML='<legend>Producto o material</legend><div class="fields tdr-product-fields"><label>Descripción del bien<input data-field="item" required maxlength="180" placeholder="Ej.: Tubería PVC de 2 pulgadas"></label><label>Cantidad<input data-field="quantity" type="number" min="0.001" step="any" required placeholder="Ej.: 100"></label><label>Unidad de medida<input data-field="unit" required maxlength="50" placeholder="m, unid."></label><label class="tdr-wide">Especificaciones técnicas mínimas<textarea data-field="specs" required maxlength="3500" rows="3" placeholder="Material, tamaño, capacidad, compatibilidad u otras condiciones necesarias."></textarea></label></div><div class="tdr-product-tools"><details class="tdr-optional"><summary>Consultar guía de características</summary><label>Tipo de bien<select data-field="guide">'+Object.keys(tdrGuides).map(k=>'<option>'+esc(k)+'</option>').join('')+'</select></label><p class="small" data-guide-text></p></details><button class="button outline" type="button" data-tdr-remove>Quitar producto</button></div>';
 list.append(row);for(const el of row.querySelectorAll('[data-field]'))if(item[el.dataset.field]!==undefined)el.value=item[el.dataset.field];
 if(item.guide===undefined)row.querySelector('[data-field="guide"]').value='Otro bien';
 const guide=row.querySelector('[data-field="guide"]');const hint=()=>row.querySelector('[data-guide-text]').textContent=tdrGuides[guide.value]||tdrGuides['Otro bien'];guide.addEventListener('change',hint);hint();syncTdr();
}
function tdrValues(){return {fields:Object.fromEntries([...tdrForm.elements].filter(e=>e.name).map(e=>[e.name,e.value])),items:[...$('tdr-items').children].map(row=>Object.fromEntries([...row.querySelectorAll('[data-field]')].map(e=>[e.dataset.field,e.value])))};}
function fillTdr(d,record=null,dirty=false){
 tdrRecord=record;tdrDirty=dirty;tdrForm.reset();for(const [k,v] of Object.entries(d?.fields||{offer:tdrOffer})){const field=tdrForm.elements.namedItem(k);if(field)field.value=v;}
 $('tdr-items').replaceChildren();for(const i of d?.items||[{}])tdrLine(i);clearTdr();openTdrStep(1,false);syncTdr();
}
function switchTdr(id){
 if(asada)tdrDrafts.set(asada,{draft:tdrValues(),record:tdrRecord,dirty:tdrDirty});
 tdrCanSave=false;tdrListToken++;$('tdr-saved').innerHTML='<option value="">Seleccione un borrador</option>';$('tdr-cloud-status').textContent='';
 const d=tdrDrafts.get(id);fillTdr(d?.draft,d?.record,d?.dirty);
}
async function listTdr(selected=tdrRecord?.id){
 const id=asada,token=++tdrListToken;if(!id)return;
 const status=$('tdr-cloud-status');status.textContent='Cargando borradores…';
 try{
  const d=await api('warehouse-tdr-list?asada='+encodeURIComponent(id));if(asada!==id||token!==tdrListToken)return;
  tdrCanSave=d.canEdit;$('tdr-saved').innerHTML='<option value="">Seleccione un borrador</option>'+d.records.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.title)+' · '+esc(new Date(r.updated_at).toLocaleString('es-CR',{timeZone:'America/Costa_Rica'}))+'</option>').join('');
  $('tdr-saved').value=selected||'';status.textContent=d.records.length?'':'Todavía no hay borradores guardados.';
 }catch(e){if(asada===id&&token===tdrListToken)status.textContent='No se pudo cargar la lista de borradores. Vuelva a abrir esta pestaña para reintentar.';}
 finally{syncTdr();}
}
function tdrRequired(step){const goods=tdrForm.elements.kind.value==='goods';return [...step.querySelectorAll('[required]')].filter(e=>goods?!e.closest('#tdr-services'):!e.closest('#tdr-goods'));}
function updateTdrProgress(){
 if(busy)return;
 let complete=0;for(const step of tdrForm.querySelectorAll('[data-tdr-step]')){
  const required=tdrRequired(step),ready=required.length>0&&required.every(e=>String(e.value).trim()&&e.validity.valid);
  if(ready)complete++;
  const tag=step.querySelector('[data-step-state]');tag.textContent=ready?'Completa':'Por completar';tag.classList.toggle('complete',ready);
 }
 $('tdr-progress-label').textContent=complete+' de 4 secciones';$('tdr-progress-bar').style.width=(complete*25)+'%';$('tdr-progress-bar').parentElement.setAttribute('aria-valuenow',String(complete));
}
function openTdrStep(n,scroll=true){
 const step=tdrForm.querySelector('[data-tdr-step="'+n+'"]');if(!step)return;
 tdrForm.querySelectorAll('[data-tdr-step]').forEach(x=>x.open=x===step);
 if(scroll){step.scrollIntoView({behavior:'smooth',block:'nearest'});step.querySelector('summary').focus({preventScroll:true});}
}
function syncTdr(){
 const goods=tdrForm.elements.kind.value==='goods',service=tdrForm.elements.serviceType.selectedIndex;
 $('tdr-service-guide').textContent=[
  'Para un estudio técnico, defina el área de estudio, datos disponibles, visitas o mediciones requeridas, metodología esperada y productos: informe, anexos, planos o archivos editables según corresponda.',
  'Para servicios profesionales en una obra, indique qué obra es, qué tareas asume el profesional, frecuencia de visitas si aplica, informes o actas esperadas y cómo se aprueba cada producto.',
  'Describa qué debe hacer el proveedor, qué queda fuera y cómo verificará cada producto.'
 ][service]||'';
 $('tdr-goods').hidden=!goods;$('tdr-services').hidden=goods;$('tdr-scope-title').textContent=goods?'Bienes y especificaciones':'Alcance y entregables';
 for(const [id,disabled] of [['tdr-goods',!goods],['tdr-services',goods]])$(id).querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=busy||disabled);
 $('tdr-save').disabled=busy||!tdrCanSave;
 $('tdr-save').textContent=tdrRecord?'Guardar cambios en la nube':'Guardar en la nube';
 $('tdr-open').disabled=busy||!$('tdr-saved').value;
 $('tdr-current').textContent=tdrRecord?'Editando: '+tdrRecord.title+' · Versión '+tdrRecord.version:'Borrador nuevo.';
 $('tdr-add').disabled=busy||!goods||$('tdr-items').children.length>=30;
 $('tdr-items').querySelectorAll('[data-tdr-remove]').forEach(e=>e.disabled=busy||!goods||$('tdr-items').children.length<2);[...$('tdr-items').children].forEach((row,i)=>row.querySelector('legend').textContent='Producto '+(i+1));updateTdrProgress();
}
function clearTdr(){$('tdr-preview').hidden=true;$('tdr-status').textContent='';}
function tdrDocument(){
 if(!asada||!name)throw Error('Seleccione una ASADA y espere a que carguen sus datos.');
 if(!tdrForm.reportValidity())return null;
 const blank=[...tdrForm.querySelectorAll('[required]')].find(e=>!e.disabled&&!String(e.value).trim());if(blank){const step=blank.closest('[data-tdr-step]');if(step)step.open=true;blank.focus();throw Error('Complete los campos obligatorios con información verificable.');}
 const {fields,items}=tdrValues(),f=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.trim()]));
 for(const key of ['subject','purpose','location','term','acceptance','date','time','channel','offer','criteria'])if(!f[key])throw Error('Complete los campos obligatorios con información verificable.');
 const goods=f.kind==='goods';
 if(goods&&items.some(i=>!i.item.trim()||!i.unit.trim()||!i.specs.trim()||!Number.isFinite(Number(i.quantity))||Number(i.quantity)<=0))throw Error('Indique nombre, cantidad, unidad y especificaciones de cada bien.');
 if(!goods&&(!f.activities||!f.deliverables))throw Error('Describa las actividades y los entregables del servicio.');
 const sections=[
  ['Objeto y necesidad',[[null,f.subject],['Necesidad de la ASADA',f.purpose]]],
  goods?['Bienes y especificaciones mínimas',items.map((i,n)=>[(n+1)+'. '+i.item.trim()+' — '+number(Number(i.quantity))+' '+i.unit.trim(),i.specs.trim()])]:['Alcance y entregables',[['Tipo de servicio',f.serviceType],['Actividades y límites',f.activities],['Entregables, formato y plazos',f.deliverables],['Perfil y experiencia',f.profile],['Insumos y exclusiones',f.inputs]]],
  ['Entrega y aceptación',[['Lugar',f.location],['Plazo',f.term],['Verificación y recepción',f.acceptance],['Garantía, soporte o correcciones',f.warranty],['Condiciones de pago',f.payment]]],
  ['Presentación y comparación de ofertas',[['Fecha y hora límite',f.date.split('-').reverse().join('/')+' · '+f.time+' (hora de Costa Rica)'],['Ofertas y consultas',f.channel],['Contenido de la oferta',f.offer],['Criterios de comparación',f.criteria]]]
 ];
 return {name,reference:f.reference,type:goods?'Compra de bienes o equipos':'Contratación de servicios',sections:sections.map(([h,rows])=>[h,rows.filter(([,v])=>v)])};
}
function tdrHtml(d){return '<div class="tdr-doc-heading"><p class="eyebrow">'+esc(d.type)+'</p><h1>Términos de referencia</h1><p class="tdr-doc-asada"><strong>'+esc(d.name)+'</strong>'+(d.reference?' · Referencia: '+esc(d.reference):'')+'</p></div>'+d.sections.map(([title,rows],i)=>'<section class="tdr-doc-section"><h2>'+String(i+1).padStart(2,'0')+'. '+esc(title)+'</h2>'+rows.map(([label,value])=>'<div class="tdr-doc-row">'+(label?'<strong>'+esc(label)+'</strong>':'')+'<p>'+esc(value)+'</p></div>').join('')+'</section>').join('');}
async function tdrAction(fn){if(busy)return;try{const d=tdrDocument();if(d)await fn(d);}catch(e){$('tdr-status').textContent=e.message;}}
tdrLine();
tdrForm.elements.kind.addEventListener('change',syncTdr);
tdrForm.elements.serviceType.addEventListener('change',syncTdr);
tdrForm.addEventListener('input',()=>{tdrDirty=true;clearTdr();updateTdrProgress();});
// Open the first field that needs attention even when its section is collapsed.
tdrForm.addEventListener('invalid',e=>{const first=[...tdrForm.elements].find(x=>x.willValidate&&!x.validity.valid);if(e.target!==first)return;let node=e.target.parentElement;while(node&&node!==tdrForm){if(node.tagName==='DETAILS')node.open=true;node=node.parentElement;}},true);
tdrForm.addEventListener('click',e=>{const b=e.target.closest('[data-tdr-next]');if(!b||busy)return;const step=b.closest('[data-tdr-step]'),bad=tdrRequired(step).find(x=>!String(x.value).trim()||!x.validity.valid);if(bad){bad.reportValidity();if(!String(bad.value).trim()){$('tdr-status').textContent='Complete los campos de esta sección antes de continuar.';bad.focus();}return;}openTdrStep(Number(b.dataset.tdrNext));});
$('tdr-add').addEventListener('click',()=>{tdrLine({guide:'Otro bien'});tdrDirty=true;clearTdr();$('tdr-items').lastElementChild.querySelector('[data-field="item"]').focus();});
$('tdr-items').addEventListener('click',e=>{const b=e.target.closest('[data-tdr-remove]');if(b&&$('tdr-items').children.length>1){b.closest('fieldset').remove();tdrDirty=true;syncTdr();clearTdr();$('tdr-add').focus();}});
tdrForm.addEventListener('submit',e=>{e.preventDefault();tdrAction(d=>{const out=$('tdr-preview');out.innerHTML=tdrHtml(d);out.hidden=false;out.focus();});});
$('tdr-word').addEventListener('click',()=>tdrAction(async d=>{
 lock(true);try{
 const lib=window.docx?.Packer?window.docx:await loadDocx();
 const {Document,Paragraph,HeadingLevel,Packer,TextRun}=lib;
 const children=[...(await window.SWLetterhead?.word()||[]),new Paragraph({text:'Términos de referencia',heading:HeadingLevel.TITLE}),new Paragraph({children:[new TextRun({text:d.name,bold:true,size:25,color:'173B49'})],spacing:{after:80}}),new Paragraph({text:d.type+(d.reference?' · Referencia: '+d.reference:''),spacing:{after:260}})];
 d.sections.forEach(([h,rows],i)=>{children.push(new Paragraph({text:(i+1)+'. '+h,heading:HeadingLevel.HEADING_1}));for(const [l,v] of rows){if(l)children.push(new Paragraph({children:[new TextRun({text:l,bold:true,color:'42636D',size:22})],keepNext:true,spacing:{before:120,after:60}}));for(const line of v.split('\n'))children.push(new Paragraph({text:line,spacing:{after:100}}));}});
 const url=URL.createObjectURL(await Packer.toBlob(new Document({creator:d.name,title:'Términos de referencia',styles:{default:{document:{run:{font:'Open Sans',size:22,color:'243A43'},paragraph:{spacing:{after:100,line:290}}}},paragraphStyles:[{id:'Title',name:'Title',basedOn:'Normal',run:{size:40,bold:true,color:'123D49'},paragraph:{spacing:{after:180},keepNext:true}},{id:'Heading1',name:'Heading 1',basedOn:'Normal',run:{size:28,bold:true,color:'13767D'},paragraph:{spacing:{before:220,after:120},keepNext:true}}]},sections:[{children}]}))),a=document.createElement('a');a.href=url;a.download='Terminos-de-referencia.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);$('tdr-status').textContent='Word descargado. Revise el documento antes de enviarlo.';
 }finally{lock(false);}
}));
$('tdr-print').addEventListener('click',()=>tdrAction(async d=>{
 lock(true);try{
 const h=await window.SWLetterhead?.html()||'',frame=document.createElement('iframe');
 $('tdr-print-frame')?.remove();frame.id='tdr-print-frame';frame.title='Términos de referencia para imprimir';frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0;border:0;pointer-events:none';frame.tabIndex=-1;
 frame.onload=async()=>{await Promise.all([...frame.contentDocument.images].map(img=>img.decode().catch(()=>{})));frame.contentWindow.focus();frame.contentWindow.print();};
 frame.srcdoc='<!doctype html><html lang="es"><meta charset="utf-8"><title>Términos de referencia</title><style>@page{size:A4;margin:18mm}body{font:11pt/1.5 Arial;color:#183744}h1{font-size:24pt;letter-spacing:-.4pt;margin:6px 0;color:#153d4b}h2{font-size:13pt;color:#13767d;break-after:avoid;border-bottom:1px solid #d5e5e9;padding-bottom:5px}.tdr-doc-section{margin-top:20px}.tdr-doc-row{margin:12px 0}.tdr-doc-row strong{display:block;font-size:10pt;color:#42636d;break-after:avoid}.tdr-doc-row p{margin:3px 0 8px}p{white-space:pre-wrap;overflow-wrap:anywhere;orphans:2;widows:2}.eyebrow{color:#13767d;text-transform:uppercase;font-weight:bold;font-size:9pt}.tdr-doc-asada{margin:7px 0 17px}</style><body>'+h+tdrHtml(d)+'</body></html>';document.body.append(frame);$('tdr-status').textContent='Seleccione Guardar como PDF en la ventana de impresión.';
 }finally{lock(false);}
}));

$('tdr-saved').addEventListener('change',syncTdr);
const allowDraftSwitch=()=>!tdrDirty||confirm('Hay cambios sin guardar. ¿Desea continuar?');
$('tdr-new').addEventListener('click',()=>{if(!allowDraftSwitch())return;fillTdr();$('tdr-saved').value='';syncTdr();tdrForm.elements.subject.focus();});
$('tdr-open').addEventListener('click',async()=>{
 const id=$('tdr-saved').value;if(busy||!id||!allowDraftSwitch())return;
 lock(true);try{const {record}=await api('warehouse-tdr-get?asada='+encodeURIComponent(asada)+'&id='+encodeURIComponent(id));fillTdr(record.payload,record);$('tdr-status').textContent='Borrador abierto.';tdrForm.elements.subject.focus();}catch(e){$('tdr-status').textContent=e.message;}finally{lock(false);}
});
$('tdr-save').addEventListener('click',async()=>{
 if(busy||!tdrCanSave||!asada)return;
 if(!tdrForm.elements.subject.value.trim()){$('tdr-status').textContent='Indique el objeto de la contratación para guardar el borrador.';openTdrStep(1,false);tdrForm.elements.subject.focus();return;}
 lock(true);try{
  const {record}=await api('warehouse-tdr-save',{asada,id:tdrRecord?.id,version:tdrRecord?.version,payload:tdrValues()});
  tdrRecord=record;tdrDirty=false;$('tdr-status').textContent='Borrador guardado en la nube.';await listTdr(record.id);
 }catch(e){$('tdr-status').textContent=e.message;}finally{lock(false);}
});
