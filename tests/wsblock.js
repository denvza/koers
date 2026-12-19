// Price stream blocked (some wifi networks): the watchlist still gets prices and price alarms still go off,
// also when a pair in the list no longer exists; with a working stream there are no extra requests
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  for (const block of [true, false]) {
    const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true}); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/navigator.vibrate/.test(m.text())) errs.push(m.text()); }); // vibrating needs a tap first in a browser
    await p.addInitScript(`(${mockInit})(${block ? "{fail: {ws: true, missing: ['GONEUSDT']}}" : 'undefined'});
      localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:60,range:9000,tab:'listView'}));
      localStorage.setItem('kps-coins', JSON.stringify([['XRP','XRP','EUR'],['GONE','Gone']]));
      localStorage.setItem('kps-alarms', JSON.stringify([{s:'ETHUSDT',p:1e9,up:false,d:2,at:1},{s:'XRPEUR',p:1e9,up:false,d:4,at:2}]));`);
    await p.goto(KPS_URL); await p.waitForTimeout(16000);
    const rows = await p.evaluate(() => [...document.querySelectorAll('#list [data-c]')].map(r => [r.dataset.c + r.dataset.q, r.querySelector('.p') ? r.querySelector('.p').textContent : '']));
    const priced = rows.filter(([, t]) => /\d/.test(t)), missing = rows.filter(([s, t]) => !/\d/.test(t)).map(r => r[0]);
    const al = await p.evaluate(() => JSON.parse(localStorage['kps-alarms']).map(a => !!a.fired));
    const net = await p.evaluate(() => window.__net);
    const tag = block ? 'stream blocked' : 'stream works';
    ok(priced.length === rows.length - 1 && missing.join() === 'GONEUSDT', `${tag}: ${priced.length}/${rows.length} rows with a price, without: ${missing}`);
    ok(al.every(Boolean), `${tag}: price alarms went off (ETH, XRP/EUR): ${al}`);
    if (block) ok(net.t24 >= 2 && net.t24 <= 25, `${tag}: prices asked ${net.t24}x in 16 s (every 4 s, the missing pair only once)`);
    else ok(!net.t24, `${tag}: no extra price requests (${net.t24 || 0})`);
    if (block) await p.screenshot({path: 'shots/wsblock-list.png'});
    ok(errs.length === 0, `${tag}: no errors ${errs.join(';')}`);
    await ctx.close();
  }
  console.log('TOTAL FAILS', fails); await b.close(); })();
