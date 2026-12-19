// Run with Node 24. Real HTTP between both services, fake collection for offline tests.
const http = require('node:http');
const assert = require('node:assert/strict');
const test = require('node:test');
const start = async server => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  return 'http://127.0.0.1:' + server.address().port;
};
test('ChargeLog HTTP integration with a memory collection', async t => {
  const saved = [];
  const records = {
    insertOne(item) {saved.unshift(item);},
    find() {return this;}, sort() {return this;}, limit() {return this;}, toArray() {return saved;}
  };
  const price = http.createServer(require('./price/server'));
  const app = require('./log/server')(records, await start(price));
  const root = await start(app);
  t.after(() => {app.close(); if (price.listening) price.close();});
  const url = root + '/api/sessions';
  const post = data => fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.match(await (await fetch(root)).text(),/ChargeLog/);
  assert.deepEqual(await (await fetch(url)).json(),[]);
  const result = await post({kWh:40,rate:2.5,cost:1});
  assert.equal(result.status,201);
  assert.equal((await result.json()).cost,100);
  assert.equal((await (await post({kWh:10,rate:0})).json()).cost,0);
  for (const data of [{kWh:-1,rate:2},{kWh:10,rate:101},{}])
    assert.equal((await post(data)).status,400);
  assert.equal((await (await fetch(url)).json()).length,2);
  price.close();
  price.closeAllConnections();
  assert.equal((await post({kWh:10,rate:2})).status,503);
  assert.equal(saved.length,2);
});
