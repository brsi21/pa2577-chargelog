// One responsibility: calculate the energy charge. No database or session state.
const http = require('node:http');

function calculate(kWh, rate) {
  if (!Number.isFinite(kWh) || kWh <= 0 || kWh > 2000 ||
      !Number.isFinite(rate) || rate < 0 || rate > 100) return null;
  return { kWh, rate, cost: Math.round(kWh * rate * 100) / 100 };
}

function handler(req, res) {
  const url = new URL(req.url, 'http://local');
  const read = key => url.searchParams.get(key)?.trim() || 'NaN';
  const result = calculate(Number(read('kWh')), Number(read('rate')));
  if (req.method !== 'GET' || url.pathname !== '/api/price') {
    res.writeHead(404).end();
    return;
  }
  console.log('GET /api/price', result || 'invalid inputs');
  res.writeHead(result ? 200 : 400, {'Content-Type':'application/json'});
  res.end(JSON.stringify(result || {error:'Use 0 < kWh <= 2000 and 0 <= rate <= 100.'}));
}

if (require.main === module) http.createServer(handler).listen(3001);
module.exports = handler;
