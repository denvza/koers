const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'XRP',quote:'USDT',iv:1,range:300,tab:'chartView'}))`);
  await p.goto(KPS_URL); await p.waitForTimeout(2500);
  await p.tap('#bell'); await p.tap('#aMode [data-m=r]'); await p.waitForTimeout(200);
  const info = await p.evaluate(() => [document.getElementById('rLen').textContent, document.getElementById('rIv').textContent, document.getElementById('rNow').textContent, document.getElementById('aRsi').value]);
  console.log('sheet:', info);
  await p.screenshot({path: 'shots/rsi-sheet.png'});
  // invalid inputs
  for (const v of ['150', 'abc', info[2]]) { await p.fill('#aRsi', v); await p.tap('#aAdd'); console.log(' input', v, '->', await p.textContent('#aErr')); }
  // level a bit above and below now -> one of them should fire within some seconds
  const now = parseFloat(info[2].replace(',', '.'));
  await p.fill('#aRsi', String(Math.min(99, Math.round(now + 3)))); await p.tap('#aAdd');
  await p.fill('#aRsi', String(Math.max(1, Math.round(now - 3)))); await p.tap('#aAdd');
  // alarm on other coin, custom interval 15s (needs 1s pages) and native 1m
  await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('kps-alarms')); a.push({k:'rsi',s:'BTCUSDT',p:99,up:true,iv:15,lab:'15s',len:14,d:1,at:1}); a.push({k:'rsi',s:'ETHUSDT',p:1,up:false,iv:60,lab:'1m',len:14,d:1,at:2}); localStorage.setItem('kps-alarms', JSON.stringify(a)); });
  console.log('list:', (await p.textContent('#aList')).replace(/✕/g, ' | '));
  await p.tap('#aClose');
  await p.screenshot({path: 'shots/rsi-lines.png'});
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(2000); const f = await p.evaluate(() => JSON.parse(localStorage.getItem('kps-alarms')).filter(a => a.fired).length); if (f) { console.log('fired after', (i+1)*2, 's:', await p.textContent('#toastT')); break; } }
  // remote fetch check directly
  console.log('remote RSI BTC 15s:', await p.evaluate(() => fetchRsiTest('BTCUSDT', 15, 14)), 'ETH 1m:', await p.evaluate(() => fetchRsiTest('ETHUSDT', 60, 14)));
  console.log('net', await p.evaluate(() => __net), 'errors', errs); await b.close(); })();
