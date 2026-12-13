// Long/Short panel: trend/RSI 1h-4h-1D, positioning (Binance Futures -> Bybit), bias, long/short ideas in $ and €
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const NATIVE = `window.KoersApp = {getAlarms(){return null}, setAlarms(){}, notify(){}, askNotify(){}, batteryFree(){return true}, askBattery(){}, setFullscreen(){},
  httpGet(id, url){ window.__nat = (window.__nat || 0) + 1; fetch(url).then(async r => __ng(id, r.status, JSON.stringify(await r.json()))).catch(() => __ng(id, 0, null)); }};`;
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  const cases = [
    ['BTC', 'USDT', {}, {width: 412, height: 915}, 'Binance Futures', ''],
    ['PEPE', 'USDT', {}, {width: 360, height: 740}, 'Binance Futures', ''],
    ['SHIB', 'USDT', {fail: {fapi: true}}, {width: 412, height: 915}, 'Bybit', ''],
    ['XRP', 'EUR', {}, {width: 915, height: 412}, 'Binance Futures', ''],
    ['DOT', 'USDT', {}, {width: 412, height: 915}, null, ''],
    ['ETH', 'USDT', {fail: {fapi: true, bybit: true}}, {width: 1280, height: 800}, null, ''],
    ['SOL', 'USDT', {}, {width: 412, height: 915}, 'Binance Futures', NATIVE],
    ['PEPE', 'USDT', {fail: {fapi: true}}, {width: 412, height: 915}, 'Bybit', NATIVE],
  ];
  for (const [coin, quote, mo, vp, src, extra] of cases) {
    const tag = `${coin}${quote} ${vp.width}x${vp.height}${extra ? ' (Android)' : ''}${mo.fail ? ' ' + Object.keys(mo.fail).join('+') + ' geblokkeerd' : ''}`;
    const ctx = await b.newContext({viewport: vp, isMobile: vp.width < 900, hasTouch: true});
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(`(${mockInit})(${JSON.stringify(mo)});${extra}localStorage.setItem('kps', JSON.stringify({coin:'${coin}',quote:'${quote}',iv:60,range:9000,tab:'chartView'}))`);
    await p.goto(KPS_URL); await p.waitForTimeout(2500);
    // toolbar still fits
    const tb = await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); return [r('lsBtn').right, r('mode').right, innerWidth, r('lsBtn').width]; });
    ok(tb[1] <= tb[2] + 0.5 && tb[3] >= 36, tag + ' toolbar fits ' + tb.map(Math.round));
    await p.tap('#lsBtn'); await p.waitForFunction(() => document.getElementById('lsTime').textContent.startsWith('Bijgewerkt'), null, {timeout: 15000}).catch(() => {});
    const txt = await p.innerText('#lsBody'); const L = await p.evaluate(() => window.__ls);
    console.log('---- ' + tag + '\n' + txt.split('\n').filter(Boolean).join(' | '));
    ok(/1h.*4h.*1D/s.test(txt) && /(Bullish|Bearish|Neutral)/.test(txt) && /RSI \d/.test(txt), tag + ' trend + RSI 1h/4h/1D');
    ok(/(LONG|SHORT|NEUTRAL)/.test(txt), tag + ' bias');
    ok((await p.textContent('#lsTitle')) === 'Long/Short ' + coin, tag + ' panel is about ' + coin);
    ok(/Long boven \$[\d.,]+ · €[\d.,]+/.test(txt) && /Stop onder \$[\d.,]+ · €/.test(txt), tag + ' long idea in $ and €');
    ok(/Short onder \$[\d.,]+ · €[\d.,]+/.test(txt) && /Stop boven \$[\d.,]+ · €/.test(txt), tag + ' short idea in $ and €');
    if (L) {
      const A = L.A;
      ok(A.long.stop < A.long.lvl && A.short.stop > A.short.lvl && A.long.lvl > A.short.lvl, tag + ' levels in the right order');
      ok(Math.abs(L.eur - 0.95) < 0.001, tag + ' € rate ' + L.eur);
      ok(A.long.lvl / A.cur < 1.2 && A.short.lvl / A.cur > 0.8, tag + ' levels near the price');
    } else ok(false, tag + ' analysis ran');
    if (src) { ok(txt.includes('Bron: ' + src), tag + ' source ' + src); ok(/Long\/short-ratio\s+[\d,]+ \(\d+% long\)/.test(txt) && /Funding rate\s+[+-][\d,]+%/.test(txt) && /Open interest\s+(stijgt|daalt|gelijk) \([+-][\d,]+% in 24u\)/.test(txt), tag + ' ratio, funding, open interest'); }
    else ok(/Geen futures-data/.test(txt), tag + ' no futures shown clearly');
    if (extra) ok(await p.evaluate(() => window.__nat > 0), tag + ' futures fetched via the Android bridge');
    await p.screenshot({path: `shots/ls-${coin}${quote}-${vp.width}.png`, fullPage: false});
    // refresh + back button closes the panel
    await p.tap('#lsRefresh'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => window.koersBack() && document.getElementById('lsSheet').hidden), tag + ' back button closes the panel');
    ok(errs.length === 0, tag + ' no errors ' + errs.join(';'));
    await ctx.close();
  }
  // offline: no crash, clear message
  { const ctx = await b.newContext({viewport: {width: 412, height: 915}}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:60,range:9000,tab:'chartView'}))`);
    await p.goto(KPS_URL); await p.waitForTimeout(2500); await p.evaluate(() => window.__offline = true);
    await p.click('#lsBtn'); await p.waitForTimeout(3000);
    const t = await p.innerText('#lsBody'); console.log('offline:', t); ok(/Geen USDT-koersdata/.test(t) && !errs.length, 'offline gives a clear message ' + errs); await ctx.close(); }
  // header on narrow phones: name and change do not overlap, interval button and last button visible
  for (const [w, h] of [[320, 640], [360, 740], [412, 915], [640, 360]]) for (const c of ['PEPE', 'SHIB']) {
    const ctx = await b.newContext({viewport: {width: w, height: h}}); const p = await ctx.newPage();
    await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'${c}',quote:'EUR',iv:60,range:9000,tab:'chartView'}))`);
    await p.goto(KPS_URL); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); const n = r('symName'), ch = r('symChg'), iv = r('ivBtn'), ivs = r('ivs');
      return {overlap: n.right > ch.left + 1 && n.bottom > ch.top + 1, iv: iv.right <= ivs.right + 1 && iv.width > 30, last: r('mode').right <= innerWidth}; });
    ok(!r.overlap && r.iv && r.last, `header ${w}x${h} ${c}EUR ` + JSON.stringify(r)); await ctx.close();
  }
  // alarm buttons and levels in the chart
  { const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true}); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
    await p.addInitScript(`(${mockInit})();if(!localStorage.getItem('kps'))localStorage.setItem('kps', JSON.stringify({coin:'XRP',quote:'USDT',iv:60,range:9000,tab:'chartView'}))`);
    await p.goto('https://koers.app/'); await p.waitForTimeout(2500);
    await p.tap('#lsBtn'); await p.waitForFunction(() => document.getElementById('lsTime').textContent.startsWith('Bijgewerkt'));
    const L = await p.evaluate(() => window.__ls.A);
    await p.tap('.lsAl >> nth=0'); await p.waitForTimeout(200);
    let al = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms')));
    ok(al.length === 1 && al[0].s === 'XRPUSDT' && Math.abs(al[0].p - L.long.lvl) < 1e-9 && al[0].up === L.long.lvl > L.cur, 'alarm on the long level ' + JSON.stringify(al[0]) + ' ' + await p.textContent('.lsAl >> nth=0'));
    await p.tap('#lsRefresh'); await p.waitForTimeout(800); await p.tap('.lsAl >> nth=0'); await p.waitForTimeout(200);
    ok(/staat al/.test(await p.textContent('.lsAl >> nth=0')) && (await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms')).length)) === 1, 'no double alarm');
    await p.tap('.lsAl >> nth=1'); await p.waitForTimeout(200);
    al = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms'))); ok(al.length === 2 && al[1].up === false, 'alarm on the short level (below the price)');
    await p.tap('#lsShow'); await p.waitForTimeout(200);
    let ln = await p.evaluate(() => __lsLines()); ok(ln.length === 8 && Math.abs(ln[0] - L.long.lvl) < 1e-9, 'four levels drawn (candles + line) ' + ln.slice(0, 4));
    await p.tap('#lsClose'); await p.screenshot({path: 'shots/ls-lines.png'});
    // other pairs: EUR converts, BTC pair draws nothing, other coin reloads its own levels
    await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.quote = 'EUR'; localStorage.kps = JSON.stringify(s); }); await p.reload(); await p.waitForTimeout(5000);
    ln = await p.evaluate(() => __lsLines()); ok(ln.length === 8 && Math.abs(ln[0] / L.long.lvl - 0.95) < 0.01, 'XRP/EUR: levels in euro ' + ln[0]);
    await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="BTC"]'); await p.waitForTimeout(5000);
    ln = await p.evaluate(() => __lsLines()); ok(ln.length === 8 && ln[0] > 50000, 'other coin: its own levels ' + ln[0]);
    await p.evaluate(() => { const s = JSON.parse(localStorage.kps); s.coin = 'XRP'; s.quote = 'BTC'; localStorage.kps = JSON.stringify(s); }); await p.reload(); await p.waitForTimeout(5000);
    ok((await p.evaluate(() => __lsLines())).length === 0, 'XRP/BTC: no lines (levels are in $)');
    ok(errs.length === 0, 'no errors ' + errs.join(';')); await ctx.close(); }
  // pure bias logic
  { const ctx = await b.newContext(); const p = await ctx.newPage(); await p.addInitScript(`(${mockInit})()`); await p.goto(KPS_URL); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      const k = Array.from({length: 60}, (_, i) => ({t: i * 3600e3, o: 100 + i, h: 101 + i, l: 99 + i, c: 100.5 + i}));
      const T = (a, b, c, r = 55) => [['1h', {trend: a, rsi: r}], ['4h', {trend: b, rsi: r}], ['1D', {trend: c, rsi: r}]];
      const pos = (f, ratio, oi) => ({funding: f, ratio, oi});
      return {
        bull: lsAnalyseTest(T(1, 1, 1), k, null).bias, bear: lsAnalyseTest(T(-1, -1, -1), k, null).bias, mixed: lsAnalyseTest(T(1, -1, 0), k, null).bias,
        crowded: lsAnalyseTest(T(1, 1, 0, 75), k, pos(0.001, 3, [1, 1])).bias, two: lsAnalyseTest(T(1, 1, 0), k, pos(0.0001, 1.2, [100, 105])).score,
        lvl: (({long, short, cur}) => [long.lvl, short.lvl, cur, long.hit])(lsAnalyseTest(T(1, 1, 1), k, null))};
    });
    console.log('logic', JSON.stringify(r));
    ok(r.bull === 1 && r.bear === -1 && r.mixed === 0, 'bias follows the timeframes');
    ok(r.crowded === 0, 'overbought + crowded longs weakens a long bias');
    ok(r.two === 2.5, 'rising open interest with rising price adds to the score');
    ok(r.lvl[0] === 159 && r.lvl[1] === 134 && r.lvl[3] === true, 'levels = 24h high/low of closed 1h candles ' + r.lvl);
    await ctx.close(); }
  console.log('TOTAL FAILS', fails); await b.close(); })();
