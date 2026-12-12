const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const gaps = p => p.evaluate(() => { const iv = JSON.parse(localStorage.kps).iv * 1000; let g = 0; const a = window.__agg(); for (let i = 1; i < a.length; i++) if (a[i].t - a[i-1].t > iv) g++; return {n: a.length, gaps: g, lastAge: Date.now() - a[a.length-1].t}; });
async function mk(b, mock, st) {
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.addInitScript(`(${mockInit})(${JSON.stringify(mock)});localStorage.setItem('kps', JSON.stringify(${JSON.stringify(st)}))`);
  return [ctx, p];
}
(async () => { const b = await chromium.launch(); const st = {coin:'ETH',quote:'USDT',iv:1,range:300,tab:'chartView'};
  // 1. start offline, come online
  let [c, p] = await mk(b, {}, st);
  await p.addInitScript(() => { window.__offline = true; });
  await p.goto(KPS_URL); await p.waitForTimeout(1500);
  console.log('offline status:', await p.textContent('#legend .t'));
  await p.evaluate(() => { window.__offline = false; dispatchEvent(new Event('online')); }); await p.waitForTimeout(3000);
  console.log('after online:', (await p.textContent('#legend')).slice(0, 90), await gaps(p), p.errs); await c.close();
  // 2. websocket blocked -> REST polling
  [c, p] = await mk(b, {fail: {ws: true}}, st);
  await p.goto(KPS_URL); await p.waitForTimeout(9000);
  console.log('ws blocked:', await p.textContent('#legend .t'), await gaps(p), 'conn:', await p.textContent('#conn'), p.errs); await c.close();
  // 3. stream stalls 12s then socket drops and reconnects -> gap must be filled
  [c, p] = await mk(b, {}, st);
  await p.goto(KPS_URL); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__offline = true; }); await p.waitForTimeout(12000);
  await p.evaluate(() => { window.__offline = false; window.__drop(); }); await p.waitForTimeout(5000);
  console.log('after drop:', await gaps(p), p.errs); await c.close();
  await b.close(); })();
