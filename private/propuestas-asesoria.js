import {makeAdvisoryPDF,normalizeAdvisory,formatFee} from './advisory-proposal-pdf.js?v=1';
const $=id=>document.getElementById(id),form=$('advisory-form'),status=$('advisory-status'),download=$('advisory-download');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Costa_Rica'});
function update(){
 const name=form.elements.asadaName.value.trim(),amount=Number(form.elements.fee.value);
 $('advisory-recipient').textContent=name?'Para consideración de la Junta Directiva · '+name:'Personalizá el nombre de la ASADA para empezar.';
 $('advisory-fee').textContent=Number.isFinite(amount)&&amount>0?formatFee(amount):'—';
}
function reset(){form.reset();form.elements.date.value=today();status.textContent='';update();form.elements.asadaName.focus();}
form.addEventListener('input',update);$('advisory-reset').addEventListener('click',reset);
form.addEventListener('submit',async event=>{
 event.preventDefault();if(download.disabled)return;
 download.disabled=true;status.setAttribute('role','status');status.textContent='Preparando el documento…';
 try{
  const p=normalizeAdvisory({asadaName:form.elements.asadaName.value,date:form.elements.date.value,duration:Number(form.elements.duration.value),fee:Number(form.elements.fee.value)});
  const pdf=await makeAdvisoryPDF(p);const url=URL.createObjectURL(pdf);const a=document.createElement('a');
  a.href=url;a.download='Propuesta_asesoria_mensual_'+p.asadaName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,110)+'_'+p.date+'.pdf';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  status.textContent='Propuesta descargada. Revisala antes de firmarla y compartirla.';
 }catch(e){status.setAttribute('role','alert');status.textContent=e.message||'No se pudo generar la propuesta. Intente nuevamente.';}
 finally{download.disabled=false;}
});
(async()=>{try{const r=await fetch('/api/me',{credentials:'same-origin',cache:'no-store'}),who=await r.json();if(!r.ok||who.admin!==true||who.external)throw Error('Esta herramienta es exclusiva de la administración de Star Water.');form.elements.date.value=today();$('advisory-workspace').hidden=false;$('advisory-access').hidden=true;update();}catch(e){$('advisory-access').textContent=e.message;}})();
