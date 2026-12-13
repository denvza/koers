// Endurance: the app runs for ENDURE_MIN minutes (default 45) while coins, intervals, connection drops, offline periods and panels change.
// Checks every minute: JS memory, number of page elements, open connections, timers and page errors must not keep growing.
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const MIN = +process.env.ENDURE_MIN || 45;
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true});
  await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(`(${mockInit})();
    const si = window.setInterval, st = window.setTimeout; window.__iv = 0;
    window.setInterval = (f, t, ...a) => { window.__iv++; const id = si(f, t, ...a); return id; };
    const ci = window.clearInterval; window.clearInterval = id => { if (id) window.__iv--; return ci(id); };
    if(!localStorage.getItem('kps'))localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:1,range:300,tab:'chartView'}));
    localStorage.setItem('kps-alarms', JSON.stringify([{k:'sig',s:'SOLUSDT',iv:15,lab:'15s',atr:10,mult:3,last:1,d:2,at:1},{k:'rsi',s:'ETHUSDT',p:99,up:true,iv:60,lab:'1m',len:14,d:2,at:2},{s:'BTCUSDT',p:1e9,up:true,d:2,at:3}]));`);
  await p.goto('https://koers.app/'); await p.waitForTimeout(3000);
  const steps = [
    async () => { await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="ETH"]'); },
    async () => { await p.tap('#ivs [data-s="15"]').catch(() => p.evaluate(() => setSpan && setSpan(15))); },
    async () => { await p.evaluate(() => __drop()); },
    async () => { await p.tap('#lsBtn'); await p.waitForTimeout(4000); await p.tap('#lsClose'); },
    async () => { await p.evaluate(() => { window.__offline = true; }); await p.waitForTimeout(20000); await p.evaluate(() => { window.__offline = false; window.dispatchEvent(new Event('online')); }); },
    async () => { await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="PEPE"]'); },
    async () => { await p.tap('#mode'); },
    async () => { await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="BTC"]'); await p.tap('#mode'); },
    async () => { await p.evaluate(() => { Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(15000);
                  await p.evaluate(() => { Object.defineProperty(document, 'hidden', {value: false, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }); },
    async () => { await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="XRP"]'); },
  ];
  const samples = []; const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < MIN * 60000) {
    if (await p.isVisible('#toast')) await p.tap('#toast'); // an alarm message covers the top bar: tap it away like a user would
    try { await steps[k % steps.length](); } catch (e) { errs.push('step ' + k + ': ' + e.message.split('\n')[0]); }
    k++;
    await p.waitForTimeout(45000);
    const cdp = await ctx.newCDPSession(p); await cdp.send('HeapProfiler.collectGarbage'); await cdp.detach();
    const s = await p.evaluate(() => ({heap: Math.round(performance.memory.usedJSHeapSize / 1e6), dom: document.getElementsByTagName('*').length,
      open: __socks.filter(x => x.readyState === 1).length, timers: __iv, bars: __agg().length, sym: document.getElementById('symName').textContent,
      gap: (() => { const a = __agg(); let g = 0; for (let i = 1; i < a.length; i++) if (a[i].t - a[i - 1].t !== a[1].t - a[0].t) g++; return g; })()}));
    s.min = Math.round((Date.now() - t0) / 60000); samples.push(s);
    console.log(JSON.stringify(s), errs.length ? 'errs=' + errs.length : '');
  }
  const first = samples[2] || samples[0], last = samples[samples.length - 1], maxHeap = Math.max(...samples.map(s => s.heap));
  let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
  ok(last.heap < first.heap * 1.5 + 20 && maxHeap < 200, `geheugen stabiel: ${first.heap} -> ${last.heap} MB (max ${maxHeap})`);
  ok(last.dom < first.dom * 1.3 + 100, `pagina-elementen stabiel: ${first.dom} -> ${last.dom}`);
  ok(Math.max(...samples.map(s => s.open)) <= 3, `open verbindingen max ${Math.max(...samples.map(s => s.open))}`);
  ok(last.timers <= first.timers + 3, `timers: ${first.timers} -> ${last.timers}`);
  ok(errs.length === 0, 'geen fouten ' + errs.slice(0, 5).join(' ; '));
  console.log('TOTAL FAILS', fails); await b.close(); })();
