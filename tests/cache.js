// Remembered charts: instant chart on opening (also offline), at most 6 charts, old or broken cache ignored
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true});
  await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  // slow network (3 s per request) and an offline switch that survives reloads
  await p.addInitScript(`(${mockInit})(); window.__offline = sessionStorage.off === '1';
    if (sessionStorage.age === '1') { sessionStorage.age = '0'; const a = JSON.parse(localStorage.getItem('kps-cache')); a.forEach(x => x.at -= 8 * 864e5); localStorage.setItem('kps-cache', JSON.stringify(a)); }
    const f0 = window.fetch; window.fetch = (...a) => new Promise(r => setTimeout(r, +(sessionStorage.delay || 0))).then(() => f0(...a));
    if (!localStorage.getItem('kps')) localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:60,range:9000,tab:'chartView'}));`);
  const status = () => p.evaluate(() => document.getElementById('conn').textContent);
  const firstBars = async () => { const t0 = Date.now(); await p.waitForFunction(() => window.__agg && __agg().length > 0, null, {timeout: 20000}).catch(() => {}); return Date.now() - t0; };
  await p.goto('https://koers.app/'); await p.waitForTimeout(3000);
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  let c = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-cache') || '[]').map(x => x.id + ':' + x.bars.length));
  ok(c.length === 1 && /^BTCUSDT\|60:\d+/.test(c[0]), 'chart remembered after loading ' + c);
  // slow network: with cache the chart is there at once, without cache only after the network answers
  await p.evaluate(() => { sessionStorage.delay = '3000'; });
  await p.reload(); const tCache = await firstBars(); const st1 = await status();
  ok(tCache < 1500 && /Bewaarde koers van \d\d:\d\d/.test(st1), `slow network: chart after ${tCache} ms from memory ("${st1}")`);
  await p.waitForTimeout(5000); const st2 = await status(); ok(!/Bewaarde/.test(st2), 'then updated from Binance: ' + st2);
  await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.coin = 'DOT'; localStorage.kps = JSON.stringify(s); }); await p.reload(); const tNo = await firstBars();
  ok(tNo > 2500, `a chart that is not remembered (DOT) takes ${tNo} ms (network)`);
  await p.evaluate(() => { sessionStorage.delay = '0'; }); await p.waitForTimeout(4000);
  // offline start: last chart visible with a clear message
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); sessionStorage.off = '1'; });
  await p.reload(); await p.waitForTimeout(2500);
  const off = await p.evaluate(() => [__agg().length, document.getElementById('conn').textContent]);
  ok(off[0] > 0 && /Geen verbinding – je ziet de koers van/.test(off[1]), 'offline start shows the remembered chart: ' + off);
  await p.screenshot({path: 'shots/cache-offline.png'});
  await p.evaluate(() => { sessionStorage.off = '0'; window.__offline = false; dispatchEvent(new Event('online')); }); await p.waitForTimeout(4000);
  ok(!/Geen verbinding|Bewaarde/.test(await status()), 'back online: live again (' + await status() + ')');
  // many coins: at most 6 remembered, switching back is instant
  for (const coin of ['ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'LINK']) { await p.tap('#tabs [data-tab="listView"]'); await p.tap(`#list .row[data-c="${coin}"]`); await p.waitForTimeout(1800); }
  c = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-cache')).map(x => x.id));
  ok(c.length === 6 && c[0] === 'LINKUSDT|60' && !c.includes('ETHUSDT|60') && !c.includes('DOTUSDT|60'), 'at most 6 charts, newest first: ' + c);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('kps-cache')).every(x => { const want = {ETH: 3600, SOL: 230, XRP: 2.2, BNB: 700, DOGE: 0.4, ADA: 1.05, LINK: 25}[x.id.replace('USDT|60', '')]; const last = x.bars[x.bars.length - 1][4]; return Math.abs(last / want - 1) < 0.1; })),
    'every remembered chart holds the right coin (no mix-up when switching)');
  await p.evaluate(() => { sessionStorage.delay = '3000'; });
  await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="SOL"]');
  const tSw = await firstBars(); const sol = await p.evaluate(() => __agg()[__agg().length - 1].c);
  ok(tSw < 1500 && Math.abs(sol / 230 - 1) < 0.1, `switching back to SOL: chart after ${tSw} ms, price ${sol}`);
  await p.evaluate(() => { sessionStorage.delay = '0'; }); await p.waitForTimeout(4000);
  // custom interval uses the 1s memory; a different interval does not use a wrong chart
  await p.evaluate(() => setSpan(15)); await p.waitForTimeout(3000); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  c = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-cache')).map(x => x.id)); ok(c.includes('SOLUSDT|1'), '15s chart remembered as 1s data: ' + c[0]);
  // older than 7 days or broken: ignored, no errors
  await p.evaluate(() => { sessionStorage.age = '1'; sessionStorage.off = '1'; });
  await p.reload(); await p.waitForTimeout(2500);
  ok((await p.evaluate(() => __agg().length)) === 0 && /Geen verbinding – opnieuw/.test(await status()), 'cache older than 7 days is not shown');
  await p.evaluate(() => { localStorage.setItem('kps-cache', '{broken'); sessionStorage.off = '0'; }); await p.reload(); await p.waitForTimeout(3000);
  ok((await p.evaluate(() => __agg().length)) > 0, 'broken cache: app still loads');
  // full storage: keeps working, stores fewer charts
  await p.evaluate(() => { const si = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'kps-cache' && v.length > 150000) throw new DOMException('full', 'QuotaExceededError'); return si.call(this, k, v); }; });
  for (const coin of ['ETH', 'BTC']) { await p.tap('#tabs [data-tab="listView"]'); await p.tap(`#list .row[data-c="${coin}"]`); await p.waitForTimeout(1800); }
  c = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-cache')).map(x => x.id)); ok(c.length >= 1 && c.length < 6 && c[0] === 'BTCUSDT|1', 'full storage: fewer charts kept ' + c);
  ok(errs.length === 0, 'no errors ' + errs.join(';'));
  console.log('TOTAL FAILS', fails); await b.close(); })();
