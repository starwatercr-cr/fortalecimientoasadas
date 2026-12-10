(() => {
  const notice = document.getElementById('shop-exchange-rate');
  if (!notice) return;
  const crc = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC', maximumFractionDigits: 0 });
  const rateFormat = new Intl.NumberFormat('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const products = [...document.querySelectorAll('.shop-price')];

  fetch('/.netlify/functions/shop-exchange-rate', { headers: { accept: 'application/json' } })
    .then(response => { if (!response.ok) throw new Error('Exchange rate unavailable'); return response.json(); })
    .then(({ sale, date }) => {
      if (!Number.isFinite(sale) || sale <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return;
      const day = new Date(`${date}T12:00:00-06:00`);
      if (Number.isNaN(day.getTime()) || Date.now() - day.getTime() > 4 * 24 * 60 * 60 * 1000) return;
      notice.textContent = `Dólar de referencia: ₡${rateFormat.format(sale)} · venta · Hacienda · ${new Intl.DateTimeFormat('es-CR', { timeZone: 'America/Costa_Rica', day: 'numeric', month: 'short', year: 'numeric' }).format(day)}`;
      notice.hidden = false;
      for (const price of products) {
        const usd = Number(price.querySelector('strong')?.textContent.replace(/[^0-9.]/g, ''));
        if (!Number.isFinite(usd) || usd <= 0) continue;
        const equivalent = document.createElement('small');
        equivalent.className = 'shop-price-crc';
        equivalent.textContent = `≈ ${crc.format(usd * sale)} en colones`;
        price.insertAdjacentElement('afterend', equivalent);
      }
    })
    .catch(() => { /* Keep the USD prices visible without an outdated conversion. */ });
})();
