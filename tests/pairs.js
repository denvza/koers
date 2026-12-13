// Separate pairs in the watchlist: XRP/EUR next to XRP/USDT, BTC- and USDC-pairs, input variants, delete, reload, list currency
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok  ' + m); };
  const ctx = await b.newContext({viewport: {width: 412, height: 915}, isMobile: true, hasTouch: true});
  await ctx.route('https://koers.app/**', r => r.fulfill({path: require('url').fileURLToPath(KPS_URL), contentType: 'text/html'}));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(`(${mockInit})();if(!localStorage.getItem('kps'))localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:60,range:9000,tab:'listView'}))`);
  await p.goto('https://koers.app/'); await p.waitForTimeout(2500);
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#list .row')].map(r => r.querySelector('b').textContent + (r.querySelector('.del') ? '*' : '') + (r.classList.contains('cur') ? '<' : '')));
  const add = async t => { await p.fill('#findIn', t); await p.click('#find button'); await p.waitForFunction(() => !/Zoeken/.test(document.getElementById('findMsg').textContent)); return p.textContent('#findMsg'); };
  console.log('start', (await rows()).join(' '));
  for (const [inp, want] of [['XRP/EUR', /XRP\/EUR toegevoegd/], ['xrpbtc', /XRP\/BTC toegevoegd/], ['eth btc', /ETH\/BTC toegevoegd/], ['SOL-USDC', /SOL\/USDC toegevoegd/], ['SUI', /SUI\/USDT toegevoegd/],
      ['XRP/EUR', /XRP\/EUR staat al/], ['XRPUSDT', /XRP\/USDT staat al/], ["XRP", /XRP\/USDT staat al/], ['XRP GBP', /GBP als valuta kan niet/], ['FOO/EUR', /FOO\/EUR wordt niet verhandeld/], ['BTC/BTC', /BTC\/BTC wordt niet verhandeld/], ['FOO', /FOO wordt niet verhandeld.*FOO\/EUR/]]) {
    const m = await add(inp); ok(want.test(m), `"${inp}" -> ${m}`);
  }
  let r = await rows(); console.log('list', r.join(' '));
  ok(r.includes('XRPUSDT') && r.includes('XRPEUR*') && r.includes('XRPBTC*') && r.includes('ETHBTC*') && r.includes('SOLUSDC*') && r.includes('SUIUSDT*'), 'pairs next to the standard list');
  await p.waitForTimeout(2500);
  const px = await p.evaluate(() => ['XRPUSDT', 'XRPEUR', 'XRPBTC', 'SOLUSDC'].map(s => document.getElementById('p-' + s).textContent));
  console.log('prices', px); ok(px.every(x => x !== '–') && parseFloat(px[1].replace(',', '.')) < parseFloat(px[0].replace(',', '.')), 'live prices for every pair (EUR below USDT)');
  ok(/^0,0000\d{3}/.test(px[2]), 'XRP/BTC price with enough decimals ' + px[2]);
  // open XRP/EUR
  await p.tap('#list .row[data-c="XRP"][data-q="EUR"]'); await p.waitForTimeout(2500);
  const ch = await p.evaluate(() => [document.getElementById('symName').textContent, document.getElementById('legend').innerText.split('\n')[1]]);
  console.log('chart', ch); ok(ch[0] === 'XRPEUR' && /C 2,\d{4}/.test(ch[1]), 'chart shows XRP/EUR');
  await p.tap('#tabs [data-tab="listView"]'); await p.waitForTimeout(300);
  r = await rows(); ok(r.includes('XRPEUR*<') && r.includes('BTCUSDT') && !r.includes('BTCEUR'), 'list keeps USDT for the others, XRPEUR marked');
  // XRP/BTC chart
  await p.tap('#list .row[data-c="XRP"][data-q="BTC"]'); await p.waitForTimeout(2500);
  const cb = await p.evaluate(() => document.getElementById('legend').innerText.split('\n')[1]); console.log('XRPBTC', cb);
  ok(/C 0,0000\d{4}/.test(cb), 'XRP/BTC chart decimals');
  // reload keeps everything
  await p.reload(); await p.waitForTimeout(2500);
  ok((await p.textContent('#symName')) === 'XRPBTC', 'after reload still on XRP/BTC');
  await p.tap('#tabs [data-tab="listView"]'); await p.waitForTimeout(300);
  r = await rows(); ok(r.includes('XRPEUR*') && r.includes('XRPBTC*<') && r.includes('SUIUSDT*'), 'pairs survive a reload');
  // list currency EUR: XRP/EUR shown once, still removable
  await p.tap('#tabs [data-tab="menuView"]'); await p.tap('#quoteSeg [data-q="EUR"]'); await p.waitForTimeout(1500);
  await p.tap('#tabs [data-tab="listView"]'); await p.waitForTimeout(300);
  r = await rows(); console.log('EUR list', r.join(' '));
  ok(r.filter(x => x.startsWith('XRPEUR')).length === 1 && r.includes('XRPEUR*<') && r.includes('BTCEUR') && r.includes('XRPBTC*') && r.includes('SUIEUR*'), 'EUR list: no double XRP/EUR, pairs stay');
  ok((await p.textContent('#symName')) === 'XRPEUR', 'switching currency moves the chart to EUR');
  await p.tap('#list .del[data-del="XRPEUR"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('kps-coins')).some(m => m[2] === 'EUR')), 'fixed XRP/EUR removed');
  // back to USDT, delete the pair on screen
  await p.tap('#tabs [data-tab="menuView"]'); await p.tap('#quoteSeg [data-q="USDT"]'); await p.waitForTimeout(800);
  await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .row[data-c="ETH"][data-q="BTC"]'); await p.waitForTimeout(1500);
  await p.tap('#tabs [data-tab="listView"]'); await p.tap('#list .del[data-del="ETHBTC"]'); await p.waitForTimeout(1500);
  ok((await p.textContent('#symName')) === 'ETHUSDT', 'deleting the open pair moves to ETH/USDT ' + await p.textContent('#symName'));
  r = await rows(); console.log('end', r.join(' ')); ok(!r.some(x => x.startsWith('ETHBTC')) && !r.some(x => x.startsWith('XRPEUR')), 'deleted pairs are gone');
  // price alarm on a pair
  await p.tap('#list .row[data-c="SOL"][data-q="USDC"]'); await p.waitForTimeout(2000);
  await p.tap('#bell'); await p.tap('#aMode [data-m=p]'); await p.waitForTimeout(200);
  await p.fill('#aPrice', '1'); await p.tap('#aAdd'); await p.waitForTimeout(300);
  ok(/SOLUSDC/.test(await p.innerText('#aList')), 'price alarm on SOL/USDC');
  ok(errs.length === 0, 'no errors ' + errs.join(';'));
  console.log('TOTAL FAILS', fails); await b.close(); })();
