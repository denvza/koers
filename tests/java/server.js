if (process.env.FIXED_NOW) { const f = +process.env.FIXED_NOW; Date.now = () => f; }
globalThis.window = globalThis; globalThis.WebSocket = class {};
require('../mock.js')();
const mockFetch = window.fetch;
require('http').createServer(async (req, res) => {
  const host = /^\/(fapi|futures)\//.test(req.url) ? 'fapi.binance.com' : /^\/v5\//.test(req.url) ? 'api.bybit.com' : /^\/v2\//.test(req.url) ? 'api.bitvavo.com' : 'x';
  const r = await mockFetch('https://' + host + req.url); res.writeHead(r.status, {'content-type': 'application/json'}); res.end(JSON.stringify(await r.json()));
}).listen(18765, () => console.log('listening'));
