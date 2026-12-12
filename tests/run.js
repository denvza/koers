const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright');
const mockInit = require('./mock.js');
const TICKDEC = {BTC:2,ETH:2,SOL:2,XRP:4,BNB:2,DOGE:5,ADA:4,LINK:3,AVAX:2,LTC:2,TRX:5,SHIB:8,PEPE:8,DOT:3};
const PORT = {viewport:{width:412,height:915}, isMobile:true, hasTouch:true, deviceScaleFactor:1};
const LAND = {viewport:{width:915,height:412}, isMobile:true, hasTouch:true, deviceScaleFactor:1};
const only = process.argv[2];
async function check(b, coin, iv, orient, quote='USDT', extra={}) {
  const ctx = await b.newContext(orient === 'P' ? PORT : LAND);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.addInitScript(`(${mockInit.toString()})(${JSON.stringify(extra.mock||{})});localStorage.setItem('kps', ${JSON.stringify(JSON.stringify(Object.assign({coin, quote, iv, tab:'chartView'}, extra.s||{})))});`);
  await p.goto(KPS_URL); await p.waitForTimeout(extra.wait || 2600);
  const r = await p.evaluate(() => {
    const L = document.getElementById('legend'), top = document.getElementById('top');
    const axis = [...document.querySelectorAll('#chart table tr:first-child td')].pop();
    const ax = axis ? axis.getBoundingClientRect() : null, lr = L.getBoundingClientRect();
    const spans = [...L.querySelectorAll('span')].map(s => s.getBoundingClientRect().right);
    const panes = [...document.querySelectorAll('#chart table tr')].map(tr => tr.getBoundingClientRect().height);
    return {text: L.innerText.replace(/\s+/g, ' '), legendRight: lr.right, spanMax: Math.max(0, ...spans.filter(x => x)), legendBottom: lr.bottom, axisLeft: ax && ax.left,
      topOverflow: top.scrollWidth - top.clientWidth, panes, vh: innerHeight, title: document.title};
  });
  const issues = [...errs];
  if (/NaN|undefined|Infinity|null/.test(r.text)) issues.push('bad legend text');
  const m = /C ([\d.,]+)/.exec(r.text);
  const dec = m ? (m[1].split(',')[1] || '').length : -1;
  if (TICKDEC[coin] != null && dec !== TICKDEC[coin]) issues.push(`decimals ${dec} != ${TICKDEC[coin]}`);
  if (r.axisLeft && r.legendRight > r.axisLeft + 1) issues.push(`legend overlaps axis (${Math.round(r.legendRight)} > ${Math.round(r.axisLeft)})`);
  if (orient === 'P' && r.spanMax > r.legendRight + 1) issues.push(`legend text clipped (${Math.round(r.spanMax)} > ${Math.round(r.legendRight)})`);
  if (r.topOverflow > 0) issues.push(`top bar overflows ${r.topOverflow}px`);
  if (r.panes[0] < 120) issues.push(`main pane small ${Math.round(r.panes[0])}px`);
  const name = `${coin}${quote}-${iv}-${orient}`;
  if (extra.shot !== false) await p.screenshot({path: `shots/${name}.png`});
  await ctx.close();
  console.log(`${issues.length ? 'FAIL' : 'ok  '} ${name.padEnd(20)} C=${m ? m[1] : '?'} panes=${r.panes.map(Math.round).join('/')} ${issues.join('; ')}`);
  return issues.length;
}
module.exports = check;
if (require.main === module) (async () => {
  const b = await chromium.launch(); let fails = 0;
  const coins = Object.keys(TICKDEC);
  for (const o of ['P', 'L']) for (const c of coins) fails += await check(b, c, 15, o);
  for (const o of ['P', 'L']) for (const c of ['BTC', 'XRP', 'PEPE']) for (const iv of [1, 5, 60, 300, 3600, 14400, 86400, 604800]) fails += await check(b, c, iv, o);
  for (const o of ['P', 'L']) fails += await check(b, 'ETH', 15, o, 'EUR');
  console.log('TOTAL FAILS', fails); await b.close();
})();
