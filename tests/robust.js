const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
async function run(b, name, mock, st, fn) {
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(`(${mockInit})(${JSON.stringify(mock)});localStorage.setItem('kps', JSON.stringify(${JSON.stringify(st)}))`);
  await p.goto(KPS_URL); await p.waitForTimeout(2500);
  const out = fn ? await fn(p) : '';
  const leg = (await p.textContent('#legend')).replace(/\s+/g,' ').slice(0,140);
  await p.screenshot({path:`shots/rb-${name}.png`});
  console.log(`${name}: legend="${leg}" ${out||''} errors=${JSON.stringify(errs)}`);
  await ctx.close();
}
(async () => { const b = await chromium.launch();
  await run(b, 'offline', {fail:{rest:true, ws:true}}, {coin:'BTC',quote:'USDT',iv:15,tab:'chartView'});
  await run(b, 'ws-down', {fail:{ws:true}}, {coin:'BTC',quote:'USDT',iv:15,tab:'chartView'});
  await run(b, 'missing-eur', {fail:{missing:['TRXEUR']}}, {coin:'TRX',quote:'EUR',iv:15,tab:'chartView'});
  await run(b, 'drop-and-recover', {}, {coin:'ETH',quote:'USDT',iv:5,tab:'chartView'}, async p => {
    await p.evaluate(() => { window.__offline = true; }); 
    await p.evaluate(() => { /* force close current sockets */ });
    await p.waitForTimeout(500);
    const net0 = await p.evaluate(() => __net.ws);
    await p.evaluate(() => { window.__offline = false; });
    await p.waitForTimeout(4000);
    return 'ws opened: ' + (await p.evaluate(() => __net.ws)) + ' (was ' + net0 + ')';
  });
  await run(b, 'bad-state', {}, {coin:'NOPE',quote:'XYZ',iv:7777,range:-5,tab:'weird',ind:{rsi:{len:'abc'},macd:null}});
  await run(b, 'custom-coin', {}, {coin:'SUI',quote:'USDT',iv:60,tab:'chartView'}, async p => {
    return 'coin=' + await p.evaluate(() => JSON.parse(localStorage.kps).coin);
  });
  await b.close(); })();
