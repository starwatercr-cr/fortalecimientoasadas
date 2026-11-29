/* No network calls, storage or analytics of form inputs. */
(() => {
 const form=document.getElementById('leak-estimate');if(!form)return;
 const results=document.getElementById('leak-estimate-results'),error=document.getElementById('leak-estimate-error');
 const fmt=n=>n.toLocaleString('es-CR',{maximumFractionDigits:3});
 form.addEventListener('input',()=>{results.hidden=true;error.textContent='';});
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const liters=Number(form.elements.liters.value),minutes=Number(form.elements.minutes.value);
  if(form.elements.liters.value===''||form.elements.minutes.value===''||!Number.isFinite(liters)||!Number.isFinite(minutes)||liters<0||liters>1000000||minutes<.1||minutes>1440){error.textContent='Revise los litros registrados y el tiempo de observación.';results.hidden=true;return;}
  const hour=liters/minutes*60,day=hour*24/1000,month=day*30;
  document.getElementById('estimate-hour').textContent=fmt(hour)+' L';
  document.getElementById('estimate-day').textContent=fmt(day)+' m³';
  document.getElementById('estimate-month').textContent=fmt(month)+' m³';
  error.textContent='';results.hidden=false;
 });
})();
