if (process.env.FIXED_NOW) { const f = +process.env.FIXED_NOW; Date.now = () => f; }
globalThis.window = globalThis; globalThis.WebSocket = class {};
require('../mock.js')();
// copy of the app's rsiCalc + fetchRsi and the signal code (extracted from the HTML)
const src = require('fs').readFileSync('../../web/app.html', 'utf8');
const grab = name => { const i = src.indexOf(name); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const NATIVE = {60:'1m',180:'3m',300:'5m',900:'15m',1800:'30m',3600:'1h',7200:'2h',14400:'4h',43200:'12h',86400:'1d',604800:'1w'};
const REST = ['https://api.binance.com']; const tsec = t => Math.floor(t / 1000);
eval(['function rsiCalc', 'async function fetchRsi', 'function atrArr', 'function supertrend', 'function sigScan', 'async function restOHLC', 'async function candlesFor'].map(grab).join('\n')
  + ';Object.assign(globalThis,{fetchRsi,sigScan,candlesFor})');
(async () => {
  for (const [s, iv] of [['BTCUSDT',15],['BTCUSDT',60],['XRPUSDT',90],['PEPEUSDT',3600],['ETHUSDT',1]]) console.log(s, iv + 's RSI14 js  =', await fetchRsi(s, iv, 14));
  for (const [s, iv, n, m] of [['BTCUSDT',60,10,3],['SOLUSDT',15,10,3],['XRPUSDT',300,7,2.5],['PEPEUSDT',3600,10,3],['ETHUSDT',5,14,2],['DOGEUSDT',90,10,3]]) {
    const r = sigScan(await candlesFor(s, iv, n * 6 + 50), n, m); console.log(`${s} ${iv}s SIG ${n}/${m} js  =`, r ? r.t + ' ' + r.side : 'null'); }
})();
