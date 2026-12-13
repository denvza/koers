// "App open for hours": fill the candle memory to its maximum (14,400) and measure the work per live tick on a slow phone CPU
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const LIMIT = +process.env.SOAK_LIMIT || 250; // ms main-thread time per second allowed
(async () => { const b = await chromium.launch(); let fails = 0;
  for (const iv of [1, 15]) {
    const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true});
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:${iv},range:${iv * 300},tab:'chartView'}))`);
    await p.goto(KPS_URL); await p.waitForTimeout(3000);
    const n = await p.evaluate(iv => { const a = window.__agg(), f = a[0], add = []; let c = f.o;
      for (let i = 14400 - a.length; i > 0; i--) { const o = c; c = c * (1 + (Math.sin(i / 50) * 0.0004 + (Math.random() - 0.5) * 0.0006)); add.push({t: f.t - i * iv * 1000, o, h: Math.max(o, c) * 1.0002, l: Math.min(o, c) * 0.9998, c, v: 1, n: 1}); }
      a.unshift(...add); return a.length; }, iv);
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    await p.waitForTimeout(3000);
    const r = await p.evaluate(() => new Promise(res => { let busy = 0, n = 0, max = 0; const po = new PerformanceObserver(l => { for (const e of l.getEntries()) { busy += e.duration; n++; max = Math.max(max, e.duration); } }); po.observe({type: 'longtask'});
      setTimeout(() => { po.disconnect(); res({busyPerSec: Math.round(busy / 10), longTasks: n, max: Math.round(max)}); }, 10000); }));
    const mem = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null);
    const bad = r.busyPerSec > LIMIT || errs.length;
    if (bad) fails++;
    console.log(`${bad ? 'FAIL' : 'ok  '} ${iv}s-kaarsen, ${n} kaarsen in geheugen: ${r.busyPerSec} ms/s bezig (max ${r.max} ms), heap ${mem} MB`, errs.join(';'));
    await ctx.close();
  }
  console.log('TOTAL FAILS', fails); await b.close(); })();
