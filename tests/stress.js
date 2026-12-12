const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const BASE = {BTC:97000,ETH:3600,SOL:230,XRP:2.2,DOGE:0.4,PEPE:0.000021,SHIB:0.000025,LTC:120};
(async () => { const b = await chromium.launch(); let bad = 0;
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // slow REST to widen race windows
  await p.addInitScript(`(${mockInit})();const f0=window.fetch;window.fetch=async(u)=>{await new Promise(r=>setTimeout(r,50+Math.random()*400));return f0(u)};localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:15,tab:'chartView'}))`);
  await p.goto(KPS_URL); await p.waitForTimeout(1500);
  const coins = Object.keys(BASE), ivs = [1, 5, 15, 60, 300, 3600];
  for (let round = 0; round < 25; round++) {
    const c = coins[Math.floor(Math.random() * coins.length)], iv = ivs[Math.floor(Math.random() * ivs.length)];
    await p.evaluate(([c, iv]) => {
      // switch coin via the list, interval via the sheet, without waiting
      document.querySelector('#tabs [data-tab=listView]').click();
      document.querySelector(`#list [data-c="${c}"]`).click();
      document.getElementById('ivBtn').click();
      const btn = document.querySelector(`#ivGrid [data-s="${iv}"]`); if (btn) btn.click(); else document.getElementById('ivClose').click();
    }, [c, iv]);
    await p.waitForTimeout(Math.random() * 300);
    if (round % 5 === 4) {
      await p.waitForTimeout(3000);
      const r = await p.evaluate(() => { const a = __agg(); const st = JSON.parse(localStorage.kps); return {coin: st.coin, iv: st.iv, n: a.length, min: Math.min(...a.map(x => x.l)), max: Math.max(...a.map(x => x.h)), leg: document.querySelector('#legend .t').textContent}; });
      const base = BASE[r.coin]; const ok = r.n > 0 && r.min > base * 0.9 && r.max < base * 1.1 && r.leg.includes(r.coin);
      if (!ok) bad++;
      console.log(ok ? 'ok ' : 'BAD', JSON.stringify(r));
    }
  }
  console.log('bad', bad, 'errors', errs); await b.close(); })();
