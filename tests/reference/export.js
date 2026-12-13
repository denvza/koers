// Exports candles and the app's indicator values (used by refcmp.py)
const {chromium} = require('playwright'); const mockInit = require('../mock.js');
(async () => { const b = await chromium.launch(); const out = {};
  for (const [coin, iv] of [['BTC', 60], ['PEPE', 15], ['XRP', 3600], ['ETH', 1], ['DOGE', 300], ['SOL', 14400]]) {
    const p = await b.newPage();
    await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'${coin}',quote:'USDT',iv:${iv},range:${iv*900},tab:'chartView'}))`);
    await p.goto(process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../../dist/koers-per-seconde.html')).href); await p.waitForTimeout(3500);
    out[coin + iv] = await p.evaluate(() => { const a = __agg(), IV = __iv(), st = __calc.supertrend(a, 10, 3);
      const m = k => Object.fromEntries(IV[k].map(x => [x.time, x.value]));
      return {bars: a.map(x => [Math.floor(x.t / 1000), x.o, x.h, x.l, x.c, x.v]), ema9: m('ma1'), sma21: m('ma2'), rsi: m('rsi'), bbU: m('bbU'), bbM: m('bbM'), bbL: m('bbL'),
        macd: m('macd'), sig: m('sig'), hist: m('hist'), hma: m('ribM'), atr: __calc.atrArr(a, 14), stdir: st.dir, stline: st.line}; });
    await p.close();
  }
  require('fs').writeFileSync(require('path').join(__dirname, 'ref.json'), JSON.stringify(out)); await b.close(); })();
