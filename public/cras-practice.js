// An imported practice case stays in the current page. Private persistence is injected by the authenticated host.
const groups=['cash','current','plant','other','payables','debt','contributions','retained','income','operating','administration','financial'];
const creditGroups=new Set(['payables','debt','contributions','retained','income']);
const format=new Intl.NumberFormat('es-CR',{minimumFractionDigits:2,maximumFractionDigits:2});
const amount=n=>format.format(n/100);
const crc=n=>'₡'+amount(n);
const moneyFields=['before','debit','credit'];
const bound=99999999999;
const labels={before:'Saldo a noviembre',debit:'Debe diciembre',credit:'Haber diciembre'};
const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const assert=(valid,message)=>{if(!valid)throw Error(message);};
const validAmount=n=>Number.isSafeInteger(n)&&Math.abs(n)<=bound;
const limitText=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
export function parsePractice(value){
 assert(value?.version===1&&limitText(value.name,110)&&Number.isInteger(value.year)&&value.year>=2000&&value.year<=2099,'El archivo no corresponde a un caso contable válido.');
 const rows=value.rows;
 assert(Array.isArray(rows)&&rows.length>0&&rows.length<=200,'El caso debe tener entre 1 y 200 cuentas.');
 assert(value.prior&&groups.every(k=>validAmount(value.prior[k]??0)),'Revise las cifras del período anterior.');
 const codes=new Set();
 const validated=rows.map(r=>{
  assert(limitText(r?.code,26)&&limitText(r.name,130)&&groups.includes(r.group)&&!codes.has(r.code),'Hay una cuenta omitida, repetida o sin clasificación.');
  assert(moneyFields.every(k=>validAmount(r[k]))&&r.debit>=0&&r.credit>=0,'Revise los importes del caso.');
  codes.add(r.code);
  return {code:r.code,name:r.name,group:r.group,before:r.before,debit:r.debit,credit:r.credit};
 });
 return {version:1,name:value.name,year:value.year,prior:Object.fromEntries(groups.map(k=>[k,value.prior[k]??0])),rows:validated};
}
export function calculatePractice(data){
 const balances=Object.fromEntries(groups.map(k=>[k,0]));
 const month={income:0,expenses:0};
 let opening=0,debit=0,credit=0;
 for(const row of data.rows){
  const sign=creditGroups.has(row.group)?-1:1;
  const movement=row.debit-row.credit;
  balances[row.group]+=sign*(row.before+movement);
  if(row.group==='income')month.income-=movement;
  if(['operating','administration','financial'].includes(row.group))month.expenses+=movement;
  opening+=row.before;debit+=row.debit;credit+=row.credit;
 }
 const totals=b=>{
  const assets=b.cash+b.current+b.plant+b.other;
  const liabilities=b.payables+b.debt;
  const expenses=b.operating+b.administration+b.financial;
  const result=b.income-expenses;
  return {assets,liabilities,expenses,result,equity:b.contributions+b.retained+result};
 };
 const current=totals(balances),previous=totals(data.prior),b=balances,p=data.prior;
 // Reproduce the source workbook's indirect presentation. Practice only.
 const op=current.result+b.payables-p.payables+p.current-b.current;
 const inv=p.plant-b.plant+p.other-b.other;
 const financing=b.debt-p.debt+b.contributions-p.contributions;
 const movement=op+inv+financing;
 return {b,p,current,previous,month,opening,debit,credit,flow:{op,inv,financing,movement,end:p.cash+movement},
  ok:opening===0&&debit===credit&&current.assets===current.liabilities+current.equity};
}
export function practiceReports(data,calc=calculatePractice(data)){
 const {b,p,current:c,previous:q,flow:f}=calc;
 const report=(heading,rows,notes=[])=>({heading,columns:[100,18,33,33],rows:[['Concepto','',String(data.year),String(data.year-1)],...rows.map(([name,now,prior])=>[name,'',now==null?'-':amount(now),prior==null?'-':amount(prior)])],notes});
 return [
  report('Estado de situación financiera',[
   ['§Activos corrientes'],['Efectivo y equivalentes',b.cash,p.cash],['Otros activos corrientes',b.current,p.current],
   ['§Activos no corrientes'],['Propiedades, planta y equipo neto',b.plant,p.plant],['Otros activos no corrientes',b.other,p.other],['Total activos',c.assets,q.assets],
   ['§Pasivos y patrimonio'],['Cuentas y documentos por pagar',b.payables,p.payables],['Obligaciones a largo plazo',b.debt,p.debt],['Total pasivos',c.liabilities,q.liabilities],
   ['Aportes por donaciones',b.contributions,p.contributions],['Resultados acumulados',b.retained,p.retained],['Resultado del ejercicio',c.result,q.result],
   ['Total patrimonio',c.equity,q.equity],['Total pasivos y patrimonio',c.liabilities+c.equity,q.liabilities+q.equity]
  ],['Cifras generadas a partir del caso de práctica y el comparativo cargado.']),
  report('Estado de resultados',[
   ['Ingresos',b.income,p.income],['Operación y mantenimiento',b.operating,p.operating],['Gastos administrativos',b.administration,p.administration],
   ['Gastos financieros',b.financial,p.financial],['Total gastos',c.expenses,q.expenses],['Resultado del ejercicio',c.result,q.result]
  ],['El resultado se recalcula cuando cambian los saldos o movimientos de las cuentas.']),
  report('Estado de flujos de efectivo',[
   ['Efectivo inicial',p.cash],['Actividades de operación',f.op],['Actividades de inversión',f.inv],['Actividades de financiamiento',f.financing],
   ['Variación neta de efectivo',f.movement],['Efectivo final calculado',f.end],['Efectivo final en la balanza',b.cash],['Diferencia',f.end-b.cash]
  ],['Método indirecto con la clasificación del caso de origen. Comparativo de flujos no disponible. Validar las clasificaciones antes de uso oficial.']),
  report('Estado de cambios en el patrimonio',[
   ['Patrimonio inicial',q.equity],['Variación en aportes',b.contributions-p.contributions],['Otros movimientos patrimoniales',b.retained-p.retained-q.result],
   ['Resultado del ejercicio',c.result],['Total patrimonio',c.equity,q.equity]
  ],['El comparativo muestra el patrimonio al cierre anterior.']),
  {heading:'Balanza de comprobación de diciembre',columns:[32,85,39,38,38,39],landscape:true,
   rows:[['Código','Cuenta','Saldo noviembre','Debe','Haber','Saldo diciembre'],...data.rows.map(r=>[r.code,r.name,amount(r.before),amount(r.debit),amount(r.credit),amount(r.before+r.debit-r.credit)]),
    ['','Totales',amount(calc.opening),amount(calc.debit),amount(calc.credit),amount(calc.opening+calc.debit-calc.credit)]]
  }
 ];
}
function readInput(value){
 const m=/^(-?)(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(value.trim());
 assert(m,'Ingrese un monto con hasta dos decimales y sin separadores de miles.');
 const n=(Number(m[2])*100+Number((m[3]??'').padEnd(2,'0')))*(m[1]?-1:1);
 return n;
}
export function mountPractice({renderDefault,table,download,privateCase}){
 const $=id=>document.getElementById(id);
 const header=$('example').querySelector('.cras-example-heading');
 const scenario=$('example').querySelector('.cras-example-scenario');
 const journal=$('example').querySelector('.cras-example-journal');
 const subtitle=header.querySelector('p'),name=subtitle.textContent;
 const resultLabel=$('example-surplus').previousElementSibling,defaultResultLabel=resultLabel.textContent;
 const section=document.createElement('section');
 section.className='cras-example-scenario cras-import';
 section.innerHTML='<div class="cras-example-toolbar"><div><h3>Caso contable privado</h3><span>Cargue un caso para editar sus cifras y descargar los estados.</span></div><label>Archivo de práctica <input id="practice-file" type="file" accept=".json,application/json"></label></div><p id="practice-status" role="status"></p><div id="practice-controls" hidden><div class="cras-example-toolbar"><button type="button" id="practice-restore">Restaurar cifras iniciales</button><button type="button" id="practice-save-private" hidden>Guardar cambios de práctica</button><button type="button" id="practice-save">Descargar copia del caso</button><button type="button" id="practice-clear">Volver al ejemplo general</button></div><details><summary>Editar cuentas de la balanza</summary><p>El saldo de noviembre es positivo para deudor y negativo para acreedor. Use Debe y Haber para registrar los movimientos de diciembre.</p><div class="cras-scroll" id="practice-editor"></div></details></div>';
 header.after(section);
 let original=null,data=null,revision=null,saving=false;
 const cloudButton=$('practice-save-private');
 const reportIds=['example-position','example-results','example-cash','example-equity','example-trial'];
 function render(){
  if(!data)return false;
  const c=calculatePractice(data),reports=practiceReports(data,c);
  reports.forEach((r,i)=>{$(reportIds[i]).innerHTML=table(r.rows[0],r.rows.slice(1).filter(row=>!row[0].startsWith('§')));});
  $('example-assets').textContent=crc(c.current.assets);
  $('example-surplus').textContent=crc(c.current.result);
  $('example-ending-cash').textContent=crc(c.b.cash);
  $('practice-status').textContent=(c.ok?'Balanza cuadrada.':'Balanza descuadrada: ajuste las cuentas antes de descargar.')+
   ' · Debe '+crc(c.debit)+' · Haber '+crc(c.credit)+' · Resultado de diciembre '+crc(c.month.income-c.month.expenses);
  $('example-pdf').disabled=!c.ok||c.flow.end!==c.b.cash||section.querySelector('[aria-invalid=true]')!==null;
  if(c.flow.end!==c.b.cash)$('practice-status').textContent+=' · El flujo calculado difiere del efectivo en la balanza.';
  return true;
 }
 function fillEditor(){
  const headers=['Cuenta',...moneyFields.map(k=>labels[k])];
  $('practice-editor').innerHTML='<table><thead><tr>'+headers.map(h=>'<th scope="col">'+safe(h)+'</th>').join('')+'</tr></thead><tbody>'+
   data.rows.map((r,i)=>'<tr><th scope="row">'+safe(r.code+' · '+r.name)+'</th>'+moneyFields.map(k=>'<td><input style="min-width:7em" inputmode="decimal" aria-label="'+safe(labels[k]+' · '+r.code)+'" data-row="'+i+'" data-key="'+k+'" value="'+(r[k]/100).toFixed(2)+'"></td>').join('')+'</tr>').join('')+'</tbody></table>';
 }
 function load(value,options={}){
  const baseline=parsePractice(value);
  const next=options.draft?parsePractice(options.draft):structuredClone(baseline);
  original=baseline; data=next;
  revision=options.revision??null;
  cloudButton.hidden=revision===null;
  $('practice-clear').hidden=revision!==null;
  cloudButton.disabled=saving;
  subtitle.textContent=data.name+' · Diciembre '+data.year;
  resultLabel.textContent='Resultado anual';
  $('practice-controls').hidden=false;
  scenario.hidden=true;journal.hidden=true;
  fillEditor();render();
 }
 $('practice-file').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;
  try{assert(file.size<=300000,'El archivo supera el tamaño permitido.');load(JSON.parse(await file.text()));}
  catch(err){$('practice-status').textContent=err instanceof SyntaxError?'No se pudo leer el archivo JSON.':err.message;}
  finally{e.target.value='';}
 });
 $('practice-editor').addEventListener('input',e=>{
  const input=e.target,k=input.dataset.key;if(!data||!k)return;
  try{
   const n=readInput(input.value);assert(k==='before'||n>=0,'Debe y Haber deben ser positivos.');
   data.rows[Number(input.dataset.row)][k]=n;
   input.removeAttribute('aria-invalid');render();
  }catch(err){input.setAttribute('aria-invalid','true');$('example-pdf').disabled=true;$('practice-status').textContent=err.message;}
 });
 $('practice-restore').addEventListener('click',()=>load(original,{revision}));
 $('practice-clear').addEventListener('click',()=>{
  data=null;original=null;revision=null;subtitle.textContent=name;resultLabel.textContent=defaultResultLabel;$('practice-controls').hidden=true;
  scenario.hidden=false;journal.hidden=false;$('example-pdf').disabled=false;
  $('practice-editor').replaceChildren();$('practice-status').textContent='';renderDefault();
  if(privateCase&&section.dataset.hasPrivateCase==='true')preload();
 });
 $('practice-save').addEventListener('click',()=>{
  if(!data||section.querySelector('[aria-invalid=true]'))return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='Caso-contable-practica-'+data.year+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 async function preload(){
  const pendingData=data;
  $('practice-status').textContent='Abriendo caso privado…';
  try{
   const record=await privateCase.read();
   if(data!==pendingData)return;
   if(!record){$('practice-status').textContent='';return;}
   load(record.original,{draft:record.draft,revision:record.revision});
   section.dataset.hasPrivateCase='true';
   $('practice-clear').textContent='Volver al caso precargado';
   if(record.draft)$('practice-status').textContent+=' · Prueba guardada recuperada.';
  }catch(error){$('practice-status').textContent=error.message;}
 }
 cloudButton.addEventListener('click',async()=>{
  if(!data||revision===null||saving||section.querySelector('[aria-invalid=true]'))return;
  saving=true; cloudButton.disabled=true;
  const savedData=data;
  try{
   const result=await privateCase.save(structuredClone(data),revision);
   if(data!==savedData)return;
   revision=result.revision;
   render();$('practice-status').textContent+=' · Prueba guardada en tu cuenta.';
  }catch(error){if(data===savedData)$('practice-status').textContent=error.message;}
  finally{saving=false;cloudButton.disabled=false;}
 });
 return {load,render,preload,exportPDF(){
  if(!data)return false;
  if($('example-pdf').disabled)return true;
  download({name:data.name,period:'Cierre '+data.year+' · comparativo '+(data.year-1),cover:true,
   caseLabel:'Práctica contable · uso interno',detail:'Escenario de trabajo sin contabilización en la ASADA.',
   reports:practiceReports(data),filename:'Estados-financieros-practica-'+data.year+'.pdf'});
  return true;
 }};
}
