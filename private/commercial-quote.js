import {templates,units,normalizeCommercial,validReference,totals,lineAmounts,money,commercialFilename,normalizeCatalogItem,productCode} from './commercial-quote-model.js';
import {makeCommercialPDF} from './commercial-quote-pdf.js';
const $=id=>document.getElementById(id),form=$('cq-form'),lines=$('cq-lines'),list=$('cq-list'),today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'}),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let id=crypto.randomUUID(),reference='',editing=null,rows=[],offset=0,busy=false,loading=false,dirty=false;
const empty={code:'',type:'Producto',name:'',description:'',unit:'unidad',quantity:1,price:'',tax:13};

const options=(items,v)=>items.map(x=>'<option value="'+esc(x)+'"'+(x===v?' selected':'')+'>'+esc(x)+'</option>').join('');
function rawItem(el){const v=k=>el.querySelector('[data-field="'+k+'"]').value;return {code:v('code'),type:v('type'),name:v('name'),description:v('description'),unit:v('unit'),quantity:Number(v('quantity')),price:Number(v('price')),tax:Number(v('tax'))};}
function add(item=empty){
 if(lines.children.length>=25){notice('Máximo 25 líneas por cotización.',true);return;}
 const el=document.createElement('tr');
 el.dataset.catalogCode=item.code??'';
 el.innerHTML=`
  <td><span class="cq-mobile-label">Cantidad</span><input data-field="quantity" aria-label="Cantidad" type="number" min=".001" max="100000" step=".001" required value="${esc(item.quantity)}"></td>
  <td><span class="cq-mobile-label">Código</span><input data-field="code" aria-label="Código del artículo" list="cq-code-options" autocomplete="off" maxlength="40" placeholder="Buscar" value="${esc(item.code)}"></td>
  <td class="cq-description-cell">
   <span class="cq-mobile-label">Descripción</span>
   <input data-field="name" aria-label="Descripción" maxlength="130" placeholder="Producto o servicio" required value="${esc(item.name)}">
   <details class="cq-disclosure cq-item-more">
    <summary>Detalles</summary>
    <div class="cq-form-grid">
     <label>Unidad<select data-field="unit">${options(units,item.unit)}</select></label>
     <label>Tipo<select data-field="type">${options(['Producto','Servicio'],item.type)}</select></label>
     <label class="cq-wide">Especificación<textarea data-field="description" maxlength="250">${esc(item.description)}</textarea></label>
    </div>
   </details>
  </td>
  <td><span class="cq-mobile-label">Precio sin IVA</span><input data-field="price" aria-label="Precio unitario sin IVA en colones" type="number" min=".01" max="1000000000" step=".01" required value="${esc(item.price)}"></td>
  <td><span class="cq-mobile-label">IVA</span><select data-field="tax" aria-label="IVA">
   <option value="13"${item.tax===13?' selected':''}>13 %</option>
   <option value="0"${item.tax===0?' selected':''}>0 %</option>
  </select></td>
  <td class="cq-amount"><span class="cq-mobile-label">Total</span><span class="cq-line-total"></span></td>
  <td class="cq-row-actions"><button type="button" class="cq-danger cq-remove-line" data-remove aria-label="Quitar fila">×</button></td>`;
 lines.append(el);update();return el;
}
function addQuoteItem(item,focusField){
 if(lines.children.length===1){
  const first=rawItem(lines.firstElementChild);
  const untouched=Object.entries(empty).every(([key,value])=>first[key]===(key==='price'?0:value));
  if(untouched)lines.replaceChildren();
 }
 const added=add(item);
 if(!added)return false;
 dirty=true;
 added.querySelector('[data-field="'+focusField+'"]').focus();
 return true;
}
function update(){
 const items=[...lines.children].map(rawItem);
 const valid=items.map(item=>({
  ...item,
  quantity:Math.max(0,Math.min(Number.isFinite(item.quantity)?item.quantity:0,100000)),
  price:Math.max(0,Math.min(Number.isFinite(item.price)?item.price:0,1000000000)),
 }));
 valid.forEach((item,i)=>{
  const line=lines.children[i];
  line.querySelector('.cq-line-total').textContent=money(lineAmounts(item).total);
  line.querySelector('[data-remove]').setAttribute('aria-label','Quitar fila '+(i+1));
 });
 const total=totals(valid),full=items.length>=25;
 $('cq-subtotal').textContent=money(total.subtotal);
 $('cq-tax').textContent=money(total.tax);
 $('cq-total').textContent=money(total.total);
 $('cq-ref').textContent=reference;
 $('cq-add').disabled=busy||full;
 $('cq-template-add').disabled=busy||full;
}
function notice(s,error=false){$('cq-status').textContent=s;$('cq-status').setAttribute('role',error?'alert':'status');}
function reset(){editing=null;id=crypto.randomUUID();reference='';form.reset();form.elements.date.value=today();$('cq-code-status').textContent='';lines.replaceChildren();form.querySelectorAll('details').forEach(details=>details.open=false);add();$('cq-save').textContent='Guardar cotización';notice('');dirty=false;update();}
function read(){const fields=['name','taxId','contact','email','phone','location','date','delivery','payment','terms'],p=Object.fromEntries(fields.map(k=>[k,form.elements[k].value]));p.validity=Number(form.elements.validity.value);p.items=[...lines.children].map(rawItem);return normalizeCommercial(p,reference);}
function lock(on){busy=on;form.querySelectorAll('button,input,select,textarea').forEach(x=>x.disabled=on);list.querySelectorAll('button').forEach(b=>b.disabled=on);if(!on)update();}
async function api(route,p){const r=await fetch('/api/advisory-proposal-'+route+(route.includes('?')?'&':'?')+'kind=commercial',{method:p?'POST':'GET',headers:p?{'Content-Type':'application/json'}:{},body:p?JSON.stringify(p):undefined,credentials:'same-origin',cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo completar la operación.');return d;}
function draw(){const q=$('cq-search').value.trim().toLocaleLowerCase('es');const filtered=rows.filter(r=>(r.payload.name+' '+r.payload.reference).toLocaleLowerCase('es').includes(q));list.innerHTML=filtered.length?filtered.map(r=>'<article class="cq-record"><div><strong>'+esc(r.payload.name)+'</strong><p>'+esc(r.payload.reference)+' · '+esc(r.payload.date.split('-').reverse().join('/'))+' · '+r.payload.items.length+' línea(s)</p><strong>'+esc(money(totals(r.payload.items).total))+'</strong></div><div class="cq-record-actions"><a href="/api/advisory-proposal-file?kind=commercial&id='+encodeURIComponent(r.id)+'">Descargar PDF ↓</a><button type="button" data-edit="'+esc(r.id)+'">Editar</button><button type="button" class="cq-danger" data-delete="'+esc(r.id)+'">Eliminar</button></div></article>').join(''):'<p class="cq-help">'+(rows.length?'No hay coincidencias.':'Todavía no se han guardado cotizaciones.')+'</p>';list.querySelectorAll('button').forEach(b=>b.disabled=busy);}
async function refresh(first=true){if(loading)return;loading=true;$('cq-refresh').disabled=true;$('cq-more').disabled=true;$('cq-list-status').textContent='Cargando cotizaciones…';try{const d=await api('list?offset='+(first?0:offset));rows=first?d.rows:[...rows,...d.rows];offset=rows.length;$('cq-more').hidden=!d.hasMore;draw();$('cq-list-status').textContent=rows.length+' cotización(es) cargadas.';}catch(e){$('cq-list-status').textContent=e.message;}finally{loading=false;$('cq-refresh').disabled=false;$('cq-more').disabled=false;}}
function edit(row){if(dirty&&!confirm('Hay cambios sin guardar. ¿Desea descartarlos?'))return;id=row.id;editing=row;const p=row.payload;reference=validReference(p.reference)?p.reference:'';for(const k of ['name','taxId','contact','email','phone','location','date','delivery','payment','terms','validity'])form.elements[k].value=p[k]??'';lines.replaceChildren();p.items.forEach(add);$('cq-save').textContent='Guardar cambios';notice('Edición de una cotización guardada. Guardar sustituye su PDF y datos.');dirty=false;update();window.scrollTo({top:0,behavior:'smooth'});}
$('cq-template').innerHTML=templates.map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('');
$('cq-add').addEventListener('click',()=>{
 const row=add();
 if(row){dirty=true;row.querySelector('[data-field="code"]').focus();}
});
$('cq-template-add').addEventListener('click',()=>{
 const [name,type,unit]=templates[Number($('cq-template').value)];
 addQuoteItem({...empty,name:name==='Otro producto o servicio'?'':name,type,unit},'name');
});
const catalogForm=$('cq-catalog-form'),catalogFields=catalogForm.elements;
const catalogStatus=$('cq-catalog-status'),codeStatus=$('cq-code-status');
const catalogFieldset=catalogForm.querySelector('fieldset');
const productList=$('cq-product-list'),productStatus=$('cq-product-status'),productMore=$('cq-product-more');
const productQuery=$('cq-product-query'),catalogDetails=$('cq-catalog');
const itemFields=['code','name','type','description','unit','price','tax'];
let catalogRevision=null;
let products=[],productSearch='',productRequest=0,productOffset=0,productsLoaded=false;
catalogFields.unit.innerHTML=options(units,'unidad');
function showView(isProducts){
 $('cq-view-quote').setAttribute('aria-pressed',String(!isProducts));
 $('cq-view-products').setAttribute('aria-pressed',String(isProducts));
 $('cq-quote-panel').hidden=isProducts;
 $('cq-product-panel').hidden=!isProducts;
 if(isProducts&&!productsLoaded)refreshProducts();
}
function drawProducts(){
 productList.innerHTML=products.map(item=>{
  const code=esc(item.code),name=esc(item.name);
  return `<article class="cq-record">
   <div><span class="cq-product-code">${code}</span><h3>${name}</h3>
   <p><strong>${money(item.price)}</strong> por ${esc(item.unit)} sin IVA · IVA ${item.tax} %</p></div>
   <div class="cq-record-actions">
    <button type="button" class="cq-primary" data-catalog-use="${code}">Agregar al cotizador</button>
    <button type="button" data-catalog-edit="${code}" aria-label="Editar ${name}">Editar</button>
   </div>
  </article>`;
 }).join('');
}
async function refreshProducts(search=productSearch,more=false){
 const request=++productRequest;
 productSearch=search;
 if(!more){products=[];productOffset=0;productsLoaded=false;drawProducts();productMore.hidden=true;}
 productMore.disabled=true;
 productStatus.textContent='Cargando productos…';
 try{
  const query=new URLSearchParams({q:search,offset:String(productOffset)});
  const result=await api('catalog?'+query);
  if(request!==productRequest)return;
  productOffset+=result.items.length;
  products=more?[...new Map([...products,...result.items].map(item=>[item.code,item])).values()]:result.items;
  productsLoaded=true;
  productMore.hidden=!result.hasMore;
  drawProducts();
  productStatus.textContent=products.length
   ? products.length+(products.length===1?' producto mostrado.':' productos mostrados.')
   : search?'No hay productos con ese código o nombre.':'Todavía no hay productos registrados.';
 }catch(e){if(request===productRequest)productStatus.textContent=e.message;}
 finally{if(request===productRequest)productMore.disabled=false;}
}
$('cq-view-quote').addEventListener('click',()=>showView(false));
$('cq-view-products').addEventListener('click',()=>showView(true));
$('cq-open-products').addEventListener('click',()=>{showView(true);productQuery.focus();});
$('cq-product-search-form').addEventListener('submit',e=>{e.preventDefault();refreshProducts(productQuery.value.trim());});
productQuery.addEventListener('input',()=>{if(!productQuery.value.trim()&&productSearch)refreshProducts('');});
productMore.addEventListener('click',()=>refreshProducts(productSearch,true));
productList.addEventListener('click',e=>{
 const button=e.target.closest('[data-catalog-use],[data-catalog-edit]');
 if(!button)return;
 const item=products.find(row=>row.code===(button.dataset.catalogUse||button.dataset.catalogEdit));
 if(!item)return;
 if(button.dataset.catalogEdit){
  if(catalogFieldset.disabled)return;
  showCatalogItem(item);
  catalogDetails.open=true;
  catalogStatus.textContent='';
  catalogFields.name.focus();
  return;
 }
 if(busy){productStatus.textContent='Esperá a que termine la operación de la cotización.';return;}
 if(lines.children.length>=25){productStatus.textContent='La cotización ya tiene 25 líneas.';return;}
 showView(false);
 if(addQuoteItem({...empty,...item},'quantity'))codeStatus.textContent=item.code+' · '+item.name+' se agregó a la cotización.';
});
function showCatalogItem(item){
 for(const name of itemFields)catalogFields[name].value=item[name];
 catalogFields.code.readOnly=true;
 catalogRevision=item.revision;
 $('cq-catalog-title').textContent='Editar producto o servicio';
 $('cq-catalog-save').textContent='Guardar cambios';
}
async function lookup(code){
 return (await api('catalog?'+new URLSearchParams({code:productCode(code)}))).item;
}
async function catalogAction(action){
 if(catalogFieldset.disabled)return;
 catalogFieldset.disabled=true;
 catalogStatus.textContent='Procesando…';
 try{await action();}catch(e){catalogStatus.textContent=e.message;}
 finally{catalogFieldset.disabled=false;}
}
$('cq-catalog-new').addEventListener('click',()=>{
 catalogForm.reset();
 catalogFields.code.readOnly=false;
 catalogRevision=null;
 $('cq-catalog-title').textContent='Nuevo producto o servicio';
 $('cq-catalog-save').textContent='Guardar en el catálogo';
 catalogStatus.textContent='';
 catalogFields.code.focus();
});
catalogForm.addEventListener('submit',e=>{
 e.preventDefault();
 catalogAction(async()=>{
  const item=Object.fromEntries(itemFields.map(key=>[key,catalogFields[key].value]));
  const normalized=normalizeCatalogItem({...item,price:Number(item.price),tax:Number(item.tax)});
  const saved=await api('catalog',{item:normalized,revision:catalogRevision});
  showCatalogItem(saved.item);
  suggestedItems.clear();
  codeOptions.replaceChildren();
  catalogStatus.textContent=saved.item.code+' · '+saved.item.name+' se guardó en el catálogo.';
  refreshProducts();
 });
});
const codeOptions=$('cq-code-options');
let suggestedItems=new Map(),suggestionTimer,suggestionRequest=0;
const pendingCodes=new WeakMap();
function showCodeSuggestions(input){
 clearTimeout(suggestionTimer);
 const request=++suggestionRequest;
 const search=input.value.trim();
 suggestionTimer=setTimeout(async()=>{
  try{
   const result=await api('catalog?'+new URLSearchParams({q:search}));
   if(request!==suggestionRequest||document.activeElement!==input)return;
   suggestedItems=new Map(result.items.map(item=>[item.code,item]));
   codeOptions.innerHTML=result.items.map(item=>`<option value="${esc(item.code)}" label="${esc(item.name)}"></option>`).join('');
  }catch{
   if(request===suggestionRequest)codeOptions.replaceChildren();
  }
 },search?180:0);
}
function fillFromCatalog(row,item){
 row.dataset.catalogCode=item.code;
 for(const field of itemFields){
  row.querySelector('[data-field="'+field+'"]').value=item[field];
 }
 dirty=true;update();
 codeStatus.textContent=item.code+' agregado a la fila.';
}
async function applyCode(input){
 const row=input.closest('tr'),entered=input.value.trim(),code=entered.toUpperCase();
 if(!entered){row.dataset.catalogCode='';codeStatus.textContent='';return;}
 if(busy||row.dataset.catalogCode===code||pendingCodes.get(input)===code)return;
 const cached=suggestedItems.get(code);
 if(cached){fillFromCatalog(row,cached);return;}
 pendingCodes.set(input,code);
 try{
  const item=await lookup(entered);
  if(!busy&&row.isConnected&&input.value.trim()===entered)fillFromCatalog(row,item);
 }catch(e){
  if(row.isConnected&&input.value.trim()===entered)codeStatus.textContent=e.message;
 }finally{
  if(pendingCodes.get(input)===code)pendingCodes.delete(input);
 }
}
lines.addEventListener('focusin',e=>{
 if(e.target.dataset.field==='code'){
  codeOptions.replaceChildren();
  showCodeSuggestions(e.target);
 }
});
lines.addEventListener('input',e=>{
 if(e.target.dataset.field!=='code')return;
 const code=e.target.value.trim().toUpperCase();
 if(suggestedItems.has(code))applyCode(e.target);
 else showCodeSuggestions(e.target);
});
lines.addEventListener('change',e=>{if(e.target.dataset.field==='code')applyCode(e.target);});
lines.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.dataset.field==='code'&&e.target.value.trim()){
  e.preventDefault();
  applyCode(e.target);
 }
});
lines.addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(!b)return;b.closest('tr').remove();if(!lines.children.length)add();dirty=true;update();});
form.addEventListener('input',e=>{
 if(!e.target.name&&!e.target.hasAttribute('data-field'))return;
 dirty=true;update();
});
form.addEventListener('invalid',e=>{
 const details=e.target.closest('details');
 if(details)details.open=true;
},true);$('cq-reset').addEventListener('click',()=>{if(!dirty||confirm('¿Descartar los cambios sin guardar y preparar otra cotización?'))reset();});$('cq-search').addEventListener('input',draw);$('cq-refresh').addEventListener('click',()=>refresh());$('cq-more').addEventListener('click',()=>refresh(false));
list.addEventListener('click',async e=>{const b=e.target.closest('[data-edit],[data-delete]');if(!b||busy)return;const row=rows.find(r=>r.id===(b.dataset.edit||b.dataset.delete));if(!row)return;if(b.dataset.edit){edit(row);return;}if(!confirm('¿Eliminar definitivamente la cotización '+row.payload.reference+' de '+row.payload.name+'?'))return;lock(true);try{await api('delete',{id:row.id,revision:row.revision,confirm:true});if(id===row.id)reset();await refresh();$('cq-list-status').textContent='Cotización eliminada.';}catch(e){$('cq-list-status').textContent=e.message;}finally{lock(false);}});
const b64=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob);});
form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;let p;try{p=read();}catch(err){notice(err.message,true);return;}const save=e.submitter?.id==='cq-save';lock(true);notice(save?'Guardando el documento…':'Preparando PDF…');try{if(!reference){const assigned=await api('number',{id});if(!validReference(assigned.reference))throw Error('No se pudo asignar el número de cotización.');reference=assigned.reference;update();}p=normalizeCommercial(p,reference);const pdf=await makeCommercialPDF(p,reference);if(save){const result=await api('save',{id,revision:editing?.revision??null,proposal:p,pdf:await b64(pdf)});editing=result.row;dirty=false;$('cq-save').textContent='Guardar cambios';notice('Cotización guardada. Puede descargarla desde el archivo comercial.');await refresh();}else{const url=URL.createObjectURL(pdf),a=document.createElement('a');a.href=url;a.download=commercialFilename(p);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);notice('PDF descargado sin guardar los datos del cliente ni enviar la cotización.');}}catch(err){notice(err.message,true);}finally{lock(false);}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
(async()=>{try{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'}),who=await r.json();if(!r.ok||who.admin!==true||who.external===true)throw Error('Esta herramienta es exclusiva de la Administración de Star Water.');reset();$('cq-workspace').hidden=false;$('cq-access').hidden=true;refresh();}catch(e){$('cq-access').textContent=e.message;}})();
