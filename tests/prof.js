const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
(async () => { const b = await chromium.launch();
  const ctx = await b.newContext({viewport:{width:412,height:915}, isMobile:true, hasTouch:true});
  const p = await ctx.newPage();
  await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'BTC',quote:'USDT',iv:1,range:3600,tab:'chartView'}))`);
  await p.goto(KPS_URL); await p.waitForTimeout(8000);
  console.log('bars', await p.evaluate(() => __agg().length));
  const cdp = await ctx.newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {interval: 200}); await cdp.send('Profiler.start');
  await p.waitForTimeout(8000);
  const {profile} = await cdp.send('Profiler.stop');
  const self = {}; const dt = profile.timeDeltas; const byId = {}; for (const n of profile.nodes) byId[n.id] = n;
  for (let i = 0; i < profile.samples.length; i++) { const n = byId[profile.samples[i]]; const k = n.callFrame.functionName + ':' + n.callFrame.lineNumber; self[k] = (self[k] || 0) + (dt[i] || 0); }
  const tot = Object.values(self).reduce((a, b) => a + b, 0);
  console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => `${(v/1000).toFixed(0)}ms ${k}`).join('\n'), '\ntotal ms', tot/1000);
  await b.close(); })();
