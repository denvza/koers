// Bitvavo as second source (mock): switch in the menu, chart per second from trades (flat when nobody trades),
// minute candles with gaps filled, 3m built from 1m, week candles, live updates, watchlist, search, pairs from both
// sources side by side, alarms on a Bitvavo pair, stream blocked, unknown pair
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true});
  await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(`(${mockInit})(sessionStorage.f ? JSON.parse(sessionStorage.f) : undefined);
    if (!sessionStorage.i) { sessionStorage.i = 1; localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:1,range:300,tab:'menuView'})); }`);
  const st = () => p.evaluate(() => { const a = __agg(), l = a[a.length - 1]; let gaps = 0, ms = a.length > 1 ? Math.min(...a.slice(1).map((x, i) => x.t - a[i].t)) : 0;
    for (let i = 1; i < a.length; i++) if (a[i].t - a[i - 1].t !== ms && ms < 604800000) gaps++;
    return {n: a.length, sym: document.querySelector('#legend .t b') && document.querySelector('#legend .t b').textContent, c: l && l.c, age: l ? Date.now() - l.t : -1, step: ms, gaps,
      conn: document.getElementById('conn').textContent, leg: document.getElementById('legend').innerText.replace(/\s+/g, ' ')}; });
  const setS = o => p.evaluate(o => { const s = JSON.parse(localStorage.kps); Object.assign(s, o); localStorage.kps = JSON.stringify(s); }, o);
  await p.goto('https://koers.app/'); await p.waitForTimeout(1500);
  ok(await p.isVisible('#srcSeg [data-x="bv"]'), 'menu has the source choice Binance / Bitvavo');
  await p.tap('#srcSeg [data-x="bv"]'); await p.waitForTimeout(300);
  const qs = await p.evaluate(() => [...document.querySelectorAll('#quoteSeg button')].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')).join(','));
  ok(qs === 'EUR*,USDC', 'Bitvavo currencies: ' + qs);
  await p.tap('#tabs [data-tab="chartView"]'); await p.waitForTimeout(5000);
  let s = await st();
  ok(s.sym === 'BTC-EUR' && /· Bitvavo/.test(s.leg) && s.n > 250 && s.step === 1000 && s.gaps === 0, `BTC-EUR 1s from trades: ${s.n} candles, step ${s.step}, gaps ${s.gaps}`);
  const n0 = s.n; await p.waitForTimeout(4000); s = await st();
  ok(s.n >= n0 + 3 && s.age < 2000 && /live/.test(s.conn), `live: +${s.n - n0} candles in 4 s, last ${s.age} ms old (${s.conn})`);
  const flat = await p.evaluate(() => __agg().filter(b => b.v === 0 && b.o === b.c && b.h === b.c).length); ok(flat > 50, `seconds without a trade are flat candles (${flat})`);
  ok(/Trades \d/.test(s.leg), 'legend shows the number of trades per second: ' + /Trades \S+/.exec(s.leg));
  for (const [iv, want] of [[60, 60000], [180, 180000], [3600, 3600000], [604800, 0]]) {
    await setS({iv, range: iv === 604800 ? 31536000 : iv * 200}); await p.reload(); await p.waitForTimeout(3500); s = await st();
    ok(s.n > 20 && (want ? s.step === want && s.gaps === 0 : true) && !/NaN|undefined/.test(s.leg) && /live/.test(s.conn), `interval ${iv}s: ${s.n} candles, step ${s.step}, gaps ${s.gaps}, ${s.conn}${/Trades –/.test(s.leg) ? ', trades –' : ''}`);
  }
  // DOT-EUR: few trades, Bitvavo leaves minutes out -> filled
  await setS({coin: 'DOT', iv: 60, range: 14400}); await p.reload(); await p.waitForTimeout(3500); s = await st();
  ok(s.sym === 'DOT-EUR' && s.step === 60000 && s.gaps === 0, `DOT-EUR 1m: minutes without trades filled (${s.n} candles, gaps ${s.gaps})`);
  await setS({iv: 1, range: 300}); await p.reload(); await p.waitForTimeout(3500); s = await st();
  ok(s.n > 250 && s.gaps === 0 && s.age < 2000, `DOT-EUR 1s: chart moves every second although few trades (${s.n}, last ${s.age} ms)`);
  // watchlist: Bitvavo prices, search, a Bitvavo pair stays when switching back to Binance
  await p.tap('#tabs [data-tab="listView"]'); await p.waitForTimeout(2500);
  let rows = await p.evaluate(() => [...document.querySelectorAll('#list [data-c]')].map(r => [r.dataset.src, r.querySelector('b').textContent, r.querySelector('.p').textContent]));
  ok(rows.length >= 14 && rows.every(r => r[0] === 'bv' && /-EUR$/.test(r[1]) && /\d/.test(r[2])), `watchlist: ${rows.length} Bitvavo pairs with a price, e.g. ${rows[3]}`);
  for (const [inp, re] of [['WIF', /^WIF\/EUR toegevoegd/], ['ETH/USDC', /^ETH\/USDC toegevoegd/], ['XRP USDT', /USDT als valuta kan niet op Bitvavo/], ['NOPE', /NOPE wordt niet verhandeld op Bitvavo/], ['BTC', /BTC\/EUR staat al/]]) {
    await p.fill('#findIn', inp); await p.press('#findIn', 'Enter'); await p.waitForTimeout(700);
    const m = await p.textContent('#findMsg'); ok(re.test(m), `search "${inp}": ${m}`);
  }
  await p.waitForTimeout(2000);
  ok(await p.evaluate(() => /\d/.test(document.getElementById('p-ETH-USDC').textContent)), 'added ETH-USDC gets a live price');
  await p.tap('#list [data-c="ETH"][data-q="USDC"]'); await p.waitForTimeout(3000); s = await st();
  ok(s.sym === 'ETH-USDC' && s.n > 100, `opening ETH-USDC from the list: ${s.sym}, ${s.n} candles`);
  // price alarm on a Bitvavo pair goes off; RSI alarm is stored with the Bitvavo pair
  await p.tap('#bell'); await p.waitForTimeout(300);
  const now = await p.evaluate(() => __agg()[__agg().length - 1].c);
  await p.fill('#aPrice', String(now * 0.5).replace('.', ',')); await p.tap('#aAdd'); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#aMode [data-m="p"]').click());
  await p.fill('#aPrice', String(now * 2).replace('.', ',')); await p.tap('#aAdd'); await p.tap('#aClose');
  await p.evaluate(() => { const a = JSON.parse(localStorage['kps-alarms']); a[0].p = a[0].p * 3; a[0].up = false; localStorage['kps-alarms'] = JSON.stringify(a); }); // first: below a price far above -> fires at once
  await p.reload(); await p.waitForTimeout(4000);
  const al = await p.evaluate(() => JSON.parse(localStorage['kps-alarms']).map(a => a.s + (a.fired ? ':fired' : '')));
  ok(al[0] === 'ETH-USDC:fired' && al[1] === 'ETH-USDC', 'alarms on the Bitvavo pair: ' + al);
  // back to Binance: standard list from Binance, the Bitvavo pairs stay with their source
  await p.tap('#tabs [data-tab="menuView"]'); await p.tap('#srcSeg [data-x="bn"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => [...document.querySelectorAll('#quoteSeg button')].map(b => b.textContent).join()) === 'USDT,EUR', 'Binance currencies back');
  await p.tap('#tabs [data-tab="listView"]'); await p.waitForTimeout(2500);
  rows = await p.evaluate(() => [...document.querySelectorAll('#list [data-c]')].map(r => r.dataset.src + ' ' + r.innerText.replace(/\s+/g, ' ')));
  ok(rows.filter(r => r.startsWith('bn')).length >= 14 && rows.some(r => /^bv ETH-USDC Ethereum · Bitvavo/.test(r)) && rows.every(r => /\d,\d/.test(r)), 'Binance list keeps ETH-USDC (Bitvavo), all priced: ' + rows.filter(r => r.startsWith('bv')));
  await p.screenshot({path: 'shots/bv-list-mixed.png'});
  await p.tap('#list [data-c="ETH"][data-q="USDC"]'); await p.waitForTimeout(2500); s = await st();
  ok(s.sym === 'ETH-USDC' && /Bitvavo/.test(s.leg), 'Bitvavo pair opens from the Binance list: ' + s.sym);
  await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list [data-c="ETH"][data-q="USDT"]'); await p.waitForTimeout(2500); s = await st();
  ok(s.sym === 'ETHUSDT' && /Binance/.test(s.leg), 'and back to a Binance pair: ' + s.sym);
  // Bitvavo stream blocked: chart and list continue by asking
  await setS({src: 'bv', ls: 'bv', coin: 'XRP', quote: 'EUR', lq: 'EUR', iv: 1, range: 300, tab: 'chartView'});
  await p.evaluate(() => { sessionStorage.f = JSON.stringify({fail: {bvws: true}}); }); await p.reload(); await p.waitForTimeout(9000); s = await st();
  ok(s.sym === 'XRP-EUR' && s.age < 4000 && /REST/.test(s.conn), `Bitvavo stream blocked: chart continues (${s.conn}, last ${s.age} ms)`);
  const nb = await p.evaluate(() => window.__net.bv24 || 0); ok(nb > 0, `watchlist asks Bitvavo prices (${nb} requests)`);
  // unknown Bitvavo pair
  await p.evaluate(() => { sessionStorage.f = ''; }); await setS({coin: 'XRP', quote: 'USDC'});
  await p.evaluate(() => { sessionStorage.f = JSON.stringify({fail: {missing: ['XRP-USDC']}}); }); await p.reload(); await p.waitForTimeout(2500); s = await st();
  ok(/XRP-USDC bestaat niet op Bitvavo/.test(s.conn), 'unknown pair: ' + s.conn);
  await p.evaluate(() => { sessionStorage.f = ''; });
  ok(errs.length === 0, 'no errors ' + errs.slice(0, 3).join(' | '));
  console.log('TOTAL FAILS', fails); await b.close(); })();
