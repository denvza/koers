const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../../dist/koers-per-seconde.html')).href;
const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({...devices['Pixel 7']});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{
  if(!localStorage.getItem('kps'))localStorage.setItem('kps',JSON.stringify({coin:'BTC',quote:'USDT',iv:15,range:1800,tab:'chartView'}));
  const now=Math.floor(Date.now()/1000)*1000; let price=97000;
  const mk=(end)=>{end=Math.floor(end/1000)*1000;const out=[];let pr=price;for(let i=999;i>=0;i--){const t=end-i*1000;const o=pr;pr+=(Math.random()-.5)*4;const c=pr;out.push([t,o+'',Math.max(o,c)+1+'',Math.min(o,c)-1+'',c+'',(Math.random()*2).toFixed(3),t+999,'0',5,'0','0','0'])}price=pr;return out};
  window.fetch=async(u)=>{ if(u.includes('exchangeInfo')) return {json:async()=>({symbols:[{filters:[{filterType:'PRICE_FILTER',tickSize:'0.01'}]}]})};
    const m=/endTime=(\d+)/.exec(u);return {json:async()=>mk(m?+m[1]:now)}};
  window.WebSocket=class{constructor(url){setTimeout(()=>this.onopen&&this.onopen(),50)}close(){}};
});
// serve the page from the same origin as the Android app (https://koers.app/); headless Chromium sometimes loses localStorage of file:// pages on reload
const FILE = require('url').fileURLToPath(KPS_URL);
await p.route('https://koers.app/**', r => r.fulfill({path: FILE, contentType: 'text/html'}));
await p.goto('https://koers.app/');await p.waitForTimeout(2000);
await p.tap('#legend .ind');await p.waitForTimeout(200);
console.log('sheet via legend open:',!(await p.evaluate(()=>document.getElementById('indSheet').hidden)));
await p.screenshot({path:'n-sheet.png'});
await p.tap('#indAllOff');await p.tap('#indClose');await p.waitForTimeout(500);
console.log('panes after alles uit:',await p.evaluate(()=>document.querySelectorAll('#chart table tr').length));
await p.screenshot({path:'n-off.png'});
await p.reload();await p.waitForTimeout(1500);
console.log('after reload ind:',await p.evaluate(()=>JSON.stringify(Object.values(JSON.parse(localStorage.kps).ind).map(x=>x.on))));
await p.evaluate(()=>document.querySelector('[data-tab="menuView"],#tabs button:last-child')?.click());await p.waitForTimeout(300);
await p.screenshot({path:'n-menu.png'});
await p.tap('#mInd');await p.waitForTimeout(200);
console.log('sheet via menu open:',!(await p.evaluate(()=>document.getElementById('indSheet').hidden)));
console.log(errs);await b.close()})();
