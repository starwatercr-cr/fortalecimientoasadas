const SOURCE = 'https://api.hacienda.go.cr/indicadores/tc/dolar';

export async function handler() {
  try {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(4500), headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error('Exchange source unavailable');
    const data = await response.json();
    const rate = Number(data?.venta?.valor);
    const date = data?.venta?.fecha;
    if (!Number.isFinite(rate) || rate <= 0 || rate > 2000 || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      throw new Error('Invalid exchange rate');
    }
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=1800' },
      body: JSON.stringify({ sale: rate, date, source: 'Ministerio de Hacienda de Costa Rica' })
    };
  } catch {
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: JSON.stringify({ error: 'Tipo de cambio no disponible' })
    };
  }
}
