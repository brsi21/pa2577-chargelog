const http = require('node:http');
const page = require('node:fs').readFileSync(__dirname + '/index.html');

// The web service knows where to send requests. Only price knows the formula.
function createApp(records, priceURL) {
  return http.createServer(async (req, res) => {
    console.log(req.method, req.url);
    function reply(status, data) {
      res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    }
    try {
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'});
        return res.end(page);
      }
      if (req.url !== '/api/sessions') return reply(404, {error:'Unknown route'});
      if (req.method === 'GET') {
        return reply(200, await records.find().sort({_id:-1}).limit(20).toArray());
      }
      if (req.method !== 'POST') return reply(405, {error:'Use GET or POST'});
      if (req.headers['content-type']?.split(';')[0] !== 'application/json')
        return reply(415, {error:'Expected JSON'});
      let body = '';
      for await (const part of req) {
        body += part;
        if (body.length > 1024) return reply(413, {error:'Too much data'});
      }
      let input;
      try { input = JSON.parse(body); } catch { return reply(400, {error:'Invalid JSON'}); }
      if (!Number.isFinite(input?.kWh) || !Number.isFinite(input?.rate))
        return reply(400, {error:'Two numbers are required.'});

      const query = new URLSearchParams({kWh:input.kWh, rate:input.rate});
      const response = await fetch(priceURL + '/api/price?' + query, {
        signal: AbortSignal.timeout(3000)
      });
      if (response.status === 400) return reply(400, await response.json());
      if (!response.ok) return reply(502, {error:'Price service unavailable'});
      const session = {...await response.json(), time:new Date().toISOString()};
      await records.insertOne(session);
      console.log('Saved', session.cost, 'SEK');
      reply(201, session);
    } catch (error) {
      console.error(error.name);
      reply(503, {error:'Service unavailable. Refresh history before retrying.'});
    }
  });
}

if (require.main === module) {
  const {MongoClient} = require('mongodb');
  const db = new MongoClient(process.env.MONGO_URL, {serverSelectionTimeoutMS:3000});
  createApp(db.db('charging').collection('sessions'), process.env.PRICE_URL).listen(3000);
}
module.exports = createApp;
