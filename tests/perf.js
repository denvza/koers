const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // CPU throttle like a mid-range phone
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:1,range:14400,tab:'chartView'}))`);
  const t0 = Date.now();
  await p.goto(KPS_URL);
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(2000); const n = await p.evaluate(() => window.__agg().length); if (i % 5 === 0) console.log(i*2, "s bars", n); if (n >= 14000) break; }
  console.log('4h of 1s bars loaded in', Date.now() - t0, 'ms (4x slower CPU)');
  // measure main-thread busy time over 10 s of live updates
  const busy = await p.evaluate(() => new Promise(r => { let long = 0, n = 0; const po = new PerformanceObserver(l => { for (const e of l.getEntries()) { long += e.duration; n++; } }); po.observe({type: 'longtask'}); setTimeout(() => { po.disconnect(); r({long: Math.round(long), n}); }, 10000); }));
  console.log('long tasks in 10s live:', busy);
  console.log('errors', errs); await b.close(); })();
