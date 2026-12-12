const {chromium} = require('playwright'); const check = require('./run.js');
(async () => { const b = await chromium.launch(); let f = 0;
  for (const o of ['P','L']) for (const iv of [90, 45, 120, 240]) f += await check(b, 'XRP', iv, o);
  console.log('FAILS', f); await b.close(); })();
