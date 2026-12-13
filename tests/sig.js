// Long/Short signals, trend ribbon, timeframe table and signal alarm
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  for (const [coin, iv, vp] of [['BTC', 60, {width:412,height:915}], ['PEPE', 15, {width:412,height:915}], ['XRP', 300, {width:915,height:412}], ['ETH', 3600, {width:1280,height:800}]]) {
    const ctx = await b.newContext({viewport: vp, isMobile: vp.width < 900, hasTouch: true});
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
    await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'${coin}',quote:'USDT',iv:${iv},range:${iv*150},tab:'chartView'}))`);
    // same origin as the Android app; headless Chromium sometimes loses localStorage of file:// pages on reload
    await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
    await p.goto('https://koers.app/'); await p.waitForTimeout(3500);
    const st = await p.evaluate(() => ({leg: document.getElementById('legend').innerText, mtf: document.getElementById('mtf').hidden ? null : document.getElementById('mtf').innerText,
      sig: sigScanTest(__agg(), 10, 3), n: __agg().length}));
    const tag = `${coin} ${iv}s ${vp.width}x${vp.height}`;
    console.log(tag, JSON.stringify(st.leg.replace(/\n/g,' | ')), st.mtf && st.mtf.replace(/\n/g,' '));
    ok(/L\/S/.test(st.leg), tag + ' legend has L/S stats'); ok(/Trend 55/.test(st.leg), tag + ' legend has trend');
    ok(vp.width >= 700 ? /Bullish|Bearish|Neutraal/.test(st.mtf || '') : /1m.*5m.*1D/.test(st.leg), tag + ' MTF shown');
    ok(errs.length === 0, tag + ' no errors ' + errs.join(';'));
    // overlap check: legend vs mtf box
    if (st.mtf) { const r = await p.evaluate(() => { const a = document.getElementById('legend').getBoundingClientRect(), m = document.getElementById('mtf').getBoundingClientRect(); return [a.right, m.left]; }); ok(r[0] <= r[1] + 1, tag + ' legend does not overlap table ' + r); }
    await p.screenshot({path: `shots/sig-${coin}.png`});
    if (coin === 'BTC') {
      // toggle off via sheet
      await p.tap('#legend .ind'); await p.waitForTimeout(300);
      await p.evaluate(() => { const c = document.getElementById('i_st'); c.checked = false; c.dispatchEvent(new Event('change', {bubbles: true})); });
      await p.waitForTimeout(300);
      ok(!/L\/S/.test(await p.innerText('#legend')), 'L/S off removes it');
      await p.evaluate(() => { const c = document.getElementById('i_st'); c.checked = true; c.dispatchEvent(new Event('change', {bubbles: true})); });
      await p.tap('#indClose'); await p.waitForTimeout(300);
      // tap MTF compact line -> table opens, tap table -> closes
      await p.tap('#legend .mtfl'); await p.waitForTimeout(300); ok(!(await p.evaluate(() => document.getElementById('mtf').hidden)), 'MTF expands on tap');
      await p.screenshot({path: 'shots/sig-mtf-open.png'});
      await p.tap('#mtf'); await p.waitForTimeout(300); ok(await p.evaluate(() => document.getElementById('mtf').hidden), 'MTF collapses on tap');
      // signal alarm
      await p.tap('#bell'); await p.tap('#aMode [data-m=s]'); await p.waitForTimeout(200);
      console.log(' sheet:', await p.innerText('#aSigBox'));
      await p.tap('#aAdd'); await p.tap('#aAdd');
      ok(/al een/.test(await p.textContent('#aErr')), 'duplicate signal alarm refused');
      // make the alarm think the last signal was long ago -> fires live
      await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('kps-alarms')); a.forEach(x => { if (x.k === 'sig') x.last = 1; }); a.push({k:'sig', s:'SOLUSDT', iv:15, lab:'15s', atr:10, mult:3, last:1, d:2, at:3}); localStorage.setItem('kps-alarms', JSON.stringify(a)); location.reload(); });
      await p.waitForTimeout(4000);
      let toast = ''; for (let i = 0; i < 10 && !/SOL/.test(toast); i++) { await p.waitForTimeout(2000); toast = await p.textContent('#toastT').catch(() => ''); }
      const al = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms')));
      console.log(' toast:', toast, '| alarms:', al.map(a => a.s + ' last=' + a.last + ' side=' + a.lastSide).join(', '));
      ok(al.every(a => a.last > 1), 'both signal alarms updated (live + remote)');
      ok(al.length === 2 && !al.some(a => a.fired), 'signal alarms stay active');
      const c15 = await p.evaluate(async () => { const k = await candlesForTest('SOLUSDT', 15, 100); return [k.length, k[1].t - k[0].t]; });
      ok(c15[0] > 60 && c15[1] === 15000, 'custom-interval candles ' + c15);
      ok(errs.length === 0, 'no errors after alarm ' + errs.join(';'));
    }
    await ctx.close();
  }
  console.log('TOTAL FAILS', fails); await b.close(); })();
