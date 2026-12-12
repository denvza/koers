if (process.env.FIXED_NOW) { const f = +process.env.FIXED_NOW; Date.now = () => f; }
globalThis.window = globalThis; globalThis.WebSocket = class {};
require('../mock.js')();
const mockFetch = window.fetch;
require('http').createServer(async (req, res) => {
  const r = await mockFetch('https://x' + req.url); res.writeHead(r.status, {'content-type': 'application/json'}); res.end(JSON.stringify(await r.json()));
}).listen(18765, () => console.log('listening'));
