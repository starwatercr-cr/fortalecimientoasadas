const form = document.querySelector('#poa-request');
const result = document.querySelector('#poa-result');
const submit = form.querySelector('button[type=submit]');
const phone = form.elements.phone;
let requestId;

phone.addEventListener('input', () => phone.setCustomValidity(''));

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const details = Object.fromEntries(new FormData(form));
  const number = details.phone.trim();
  if (number && number.replace(/\D/g, '').length < 8) {
    phone.setCustomValidity('Ingrese al menos 8 dígitos o deje el teléfono en blanco.');
    phone.reportValidity();
    return;
  }
  submit.disabled = true;
  result.textContent = 'Enviando solicitud…';
  try {
    requestId ||= crypto.randomUUID();
    const response = await fetch('/api/client-request-submit', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({...details, id: requestId, kind: 'poa', accept: details.accept === 'on'})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo enviar la solicitud.');
    result.textContent = 'Solicitud recibida. Su referencia es ' + data.caseNumber + '. Le contactaremos al correo indicado.';
    form.reset();
    requestId = undefined;
  } catch (error) {
    result.textContent = error instanceof TypeError
      ? 'No se pudo conectar. Revise su conexión y vuelva a intentar; los datos siguen en el formulario.'
      : error.message;
  } finally {
    submit.disabled = false;
    result.focus();
  }
});
