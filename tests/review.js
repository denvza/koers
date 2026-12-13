// Fixes from the code review: no repeated signal alarms from a sliding window, old signal alarms stay quiet after the
// formula update, no alarms from a remembered (not yet refreshed) chart, list currency while viewing a pair,
// short coin names such as T, a pair that disappeared from Binance, L/S lines after a fast coin switch
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true});
  await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(`(${mockInit})(sessionStorage.gone === '1' ? {fail: {missing: ['DOTUSDT']}} : undefined);
    window.__offline = sessionStorage.off === '1';
    const f0 = window.fetch; window.fetch = (...a) => new Promise(r => setTimeout(r, +(sessionStorage.delay || 0))).then(() => f0(...a));
    if (!sessionStorage.init) { sessionStorage.init = '1';
      localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:1,range:300,tab:'chartView'}));
      localStorage.setItem('kps-alarms', JSON.stringify([{k:'sig',s:'BTCUSDT',iv:1,lab:'1s',atr:10,mult:3,last:0,lastSide:0,d:2,at:1}])); }`);
  await p.goto('https://koers.app/'); await p.waitForTimeout(6000);

  // 1. sliding window over a steady uptrend: the start-up flip of each window must not count as a signal
  const slide = await p.evaluate(() => {
    const src = []; let c = 100;
    for (let i = 0; i < 900; i++) { const o = c; c = c * (1 + 0.0008 + 0.002 * Math.sin(i * 1.7)); src.push({t: i * 1000, o, h: Math.max(o, c) * 1.0007, l: Math.min(o, c) * 0.9993, c}); }
    const seen = new Set();
    for (let s = 0; s + 300 <= src.length; s += 7) { const st = sigScanTest(src.slice(s, s + 300), 10, 3); if (st && st.t) seen.add(st.t); }
    return [...seen];
  });
  ok(slide.length === 0, 'steady uptrend in a sliding window: no signals (' + slide.length + ')');
  const real = await p.evaluate(() => { // a real flip inside the window is still found, at the same candle in every window
    const src = []; let c = 100;
    for (let i = 0; i < 600; i++) { const o = c; c = c * (1 + (i < 400 ? -0.002 : 0.004)); src.push({t: i * 1000, o, h: Math.max(o, c) * 1.0005, l: Math.min(o, c) * 0.9995, c}); }
    const seen = new Set(); for (let s = 150; s + 300 <= src.length; s += 10) { const st = sigScanTest(src.slice(s, s + 300), 10, 3); seen.add(st.t + ':' + st.side); }
    return [...seen];
  });
  ok(real.length === 1 && /^4\d\d000:1$/.test(real[0]), 'real flip still found, always the same candle: ' + real);

  // 2. an existing signal alarm from before the formula update fires no message, it is only brought up to date
  const al = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms'))[0]);
  ok(al.v === 2 && al.last > 0, 'old signal alarm upgraded quietly: v=' + al.v + ' last=' + al.last);
  ok(await p.isHidden('#toast'), 'no message for the old alarm');

  // 3. list currency while viewing a pair: tapping EUR while XRP/EUR is open switches the list to EUR
  await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.coin = 'XRP'; s.quote = 'EUR'; s.lq = 'USDT'; localStorage.kps = JSON.stringify(s); });
  await p.reload(); await p.waitForTimeout(2500);
  await p.tap('#tabs [data-tab="menuView"]'); await p.tap('#quoteSeg [data-q="EUR"]'); await p.waitForTimeout(500);
  ok(JSON.parse(await p.evaluate(() => localStorage.kps)).lq === 'EUR', 'EUR tapped while on XRP/EUR: list currency is EUR');
  await p.tap('#quoteSeg [data-q="USDT"]'); await p.waitForTimeout(500);

  // 4. a coin with a one-letter name: "TUSDT" is T in USDT
  await p.tap('#tabs [data-tab="listView"]').catch(() => {}); await p.waitForTimeout(300);
  await p.fill('#findIn', 'TUSDT'); await p.press('#findIn', 'Enter'); await p.waitForTimeout(1500);
  const fm = await p.textContent('#findMsg'); ok(/^T\/USDT toegevoegd/.test(fm), 'TUSDT found: ' + fm);

  // 5. remembered chart that is not refreshed yet (slow network): no RSI or signal alarm from old data
  await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.coin = 'BTC'; s.quote = 'USDT'; s.tab = 'chartView'; localStorage.kps = JSON.stringify(s); });
  await p.reload(); await p.waitForTimeout(3000); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.evaluate(() => { sessionStorage.delay = '8000'; }); await p.reload(); await p.waitForTimeout(1500);
  ok(/Bewaarde koers/.test(await p.textContent('#conn')), 'remembered chart is shown');
  await p.tap('#bell'); await p.waitForTimeout(500);
  for (const m of ['r', 's']) {
    await p.evaluate(m => { const b = document.querySelector(`[data-m="${m}"]`); b && b.click(); }, m);
    if (m === 'r') await p.fill('#aRsi', '70').catch(() => {});
    await p.tap('#aAdd'); await p.waitForTimeout(200);
    ok(/Even wachten tot de koers is bijgewerkt/.test(await p.textContent('#aErr')), `${m === 'r' ? 'RSI' : 'signal'} alarm refused on remembered chart`);
  }
  const nA = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms')).length); ok(nA === 1, 'no alarm added (' + nA + ')');
  await p.tap('#aClose'); await p.evaluate(() => { sessionStorage.delay = '0'; });
  await p.waitForTimeout(9000);
  ok(!/Bewaarde/.test(await p.textContent('#conn')), 'refreshed after the slow answer');

  // 6. a pair that disappeared from Binance: the old remembered chart is removed
  await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.coin = 'DOT'; localStorage.kps = JSON.stringify(s); });
  await p.reload(); await p.waitForTimeout(3000); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(await p.evaluate(() => JSON.parse(localStorage['kps-cache']).some(c => c.id.startsWith('DOTUSDT|'))), 'DOT chart remembered');
  await p.evaluate(() => { sessionStorage.gone = '1'; }); await p.reload(); await p.waitForTimeout(3000);
  const gone = await p.evaluate(() => [__agg().length, document.getElementById('conn').textContent, JSON.parse(localStorage['kps-cache']).some(c => c.id.startsWith('DOTUSDT|'))]);
  ok(gone[0] === 0 && /bestaat niet/.test(gone[1]) && !gone[2], 'delisted pair: chart cleared, memory removed: ' + gone);
  await p.screenshot({path: 'shots/review-delisted.png'});
  await p.evaluate(() => { sessionStorage.gone = '0'; });

  // 7. L/S lines after switching coin while the panel is still loading
  await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.coin = 'BTC'; s.lsShow = true; localStorage.kps = JSON.stringify(s); });
  await p.evaluate(() => { sessionStorage.delay = '1500'; }); await p.reload(); await p.waitForTimeout(2200);
  await p.tap('#tabs [data-tab="listView"]').catch(() => {}); await p.waitForTimeout(300);
  await p.tap('#list [data-c="ETH"][data-q="USDT"]'); await p.waitForTimeout(12000);
  const ls = await p.evaluate(() => [typeof __lsLines === 'function' ? __lsLines() : null, window.__ls && window.__ls.A && window.__ls.A.cur]);
  console.log('ls', JSON.stringify(ls).slice(0, 200));
  ok(ls[1] > 1000 && ls[1] < 10000, 'after a fast switch the L/S data is about ETH: ' + ls[1]);
  ok(errs.length === 0, 'no errors ' + errs.join(';'));
  console.log('TOTAL FAILS', fails); await b.close(); })();
