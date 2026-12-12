const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(`(${mockInit})();if(!localStorage.kps)localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:15,range:1800,tab:'chartView'}))`);
  await p.goto(KPS_URL); await p.waitForTimeout(4000);
  for (const [iv, lab] of [[15, '15s'], [60, '1m'], [90, '90s']]) {
    await p.evaluate(iv => { document.getElementById('ivBtn').click(); const b = document.querySelector(`#ivGrid [data-s="${iv}"]`); if (b) b.click(); else { document.getElementById('ivCustom').value = iv; document.getElementById('ivOk').click(); } }, iv);
    await p.waitForTimeout(6000);
    const r = await p.evaluate(async () => { const a = __agg(); return {chart: rsiNow(), remote: await fetchRsiTest('BTCUSDT', JSON.parse(localStorage.kps).iv, 14), n: a.length}; });
    console.log(lab, 'chart RSI', r.chart?.toFixed(2), 'remote', r.remote?.toFixed(2), 'bars', r.n);
  }
  // set an RSI alarm on BTC 1m that will trigger soon, then switch to ETH and wait for the background check
  await p.evaluate(() => { document.getElementById('ivBtn').click(); document.querySelector('#ivGrid [data-s="60"]').click(); });
  await p.waitForTimeout(4000);
  await p.tap('#bell'); await p.tap('#aMode [data-m=r]');
  const now = await p.evaluate(() => rsiNow());
  await p.fill('#aRsi', (now + 0.3).toFixed(1).replace('.', ',')); await p.tap('#aAdd');
  await p.fill('#aRsi', (now - 0.3).toFixed(1).replace('.', ',')); await p.tap('#aAdd');
  console.log('alarms:', (await p.textContent('#aList')).replace(/✕/g, ' | '));
  await p.tap('#aClose');
  await p.evaluate(() => { document.querySelector('#tabs [data-tab=listView]').click(); document.querySelector('#list [data-c="ETH"]').click(); });
  for (let i = 0; i < 25; i++) { await p.waitForTimeout(2000); const t = await p.evaluate(() => document.getElementById('toast').hidden ? null : document.getElementById('toastT').textContent); if (t) { console.log('fired while viewing ETH after', (i+1)*2, 's:', t); break; } if (i === 24) console.log('NOT FIRED'); }
  await p.evaluate(() => document.getElementById('toast').click()); await p.tap('#bell'); await p.screenshot({path: 'shots/rsi-list.png'});
  console.log('errors', errs); await b.close(); })();
