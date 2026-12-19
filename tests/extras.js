// Alarm list with live distance, the explanation in the menu
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true}); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:1,range:300,tab:'chartView'}));
    localStorage.setItem('kps-alarms', JSON.stringify([{s:'BTCUSDT',p:120000,up:true,d:2,at:1},{s:'ETHUSDT',p:1000,up:false,d:2,at:2},{k:'rsi',s:'BTCUSDT',p:80,up:true,iv:60,lab:'1m',len:14,d:1,at:3}]));`);
  await p.goto(KPS_URL); await p.waitForTimeout(3000);
  await p.tap('#bell'); await p.waitForTimeout(1500);
  const d1 = await p.evaluate(() => [...document.querySelectorAll('#aList small')].map(e => e.textContent));
  console.log(d1);
  ok(/^nu [\d.]+,\d\d · nog \+\d+,\d%$/.test(d1[0]), 'BTC alarm: price and distance up ' + d1[0]);
  ok(/^nu [\d.]+,\d\d · nog -\d+,\d%$/.test(d1[1]), 'ETH alarm (other coin): distance down ' + d1[1]);
  ok(d1[2] === '', 'RSI alarm: no price distance');
  await p.waitForTimeout(3000);
  const d2 = await p.evaluate(() => document.querySelector('#aList small').textContent);
  ok(d2 !== d1[0], 'distance updates live: ' + d2);
  await p.screenshot({path: 'shots/alarm-dist.png'});
  await p.tap('#aClose'); await p.tap('#tabs [data-tab="menuView"]');
  const n = await p.locator('#help details').count(); ok(n === 7, n + ' explanations in the menu');
  await p.tap('#help summary >> nth=0'); await p.waitForTimeout(200);
  ok(/Supertrend/.test(await p.innerText('#help details >> nth=0')), 'explanation opens');
  // the menu is longer than the screen: it must scroll, with the tab bar staying at the bottom (also on a small phone)
  for (const [w, h] of [[412, 915], [412, 780], [360, 640]]) {
    await p.setViewportSize({width: w, height: h}); await p.waitForTimeout(300);
    for (const tab of ['menuView', 'listView', 'chartView']) {
      await p.tap(`#tabs [data-tab="${tab}"]`); await p.waitForTimeout(200);
      const r = await p.evaluate(tab => { const v = document.getElementById(tab); for (const e of [v, ...v.querySelectorAll("*")]) if (e.scrollHeight > e.clientHeight) e.scrollTop = 1e6; const t = document.getElementById('tabs').getBoundingClientRect();
        const last = [...v.querySelectorAll('details,button,p')].pop(); return {tb: t.bottom, ih: innerHeight, lb: last ? last.getBoundingClientRect().bottom : 0, tt: t.top}; }, tab);
      ok(r.tb <= r.ih + 1 && r.lb <= r.tt + 1, `${w}x${h} ${tab}: tab bar on screen (${r.tb}/${r.ih}) and the end reachable (${Math.round(r.lb)} < ${r.tt})`);
    }
  }
  ok(errs.length === 0, 'no errors ' + errs.join(';'));
  console.log('TOTAL FAILS', fails); await b.close(); })();
