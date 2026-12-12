const {chromium} = require('playwright'); const check = require('./run.js');
(async () => { const b = await chromium.launch(); let f = 0;
  for (const o of ['P','L']) for (const c of ['PEPE','SHIB','TRX','BTC']) f += await check(b, c, c==='BTC'?3600:15, o);
  console.log('FAILS', f); await b.close(); })();
