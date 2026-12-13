const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../../dist/koers-per-seconde.html')).href;
const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({...devices['Pixel 7']});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.addInitScript(()=>{
  if(!localStorage.getItem('kps'))localStorage.setItem('kps',JSON.stringify({coin:'BTC',quote:'USDT',iv:15,range:1800,tab:'chartView',ind:{rsi:{on:false},macd:{on:false}}}));
  const now=Math.floor(Date.now()/1000)*1000; let price=97000;
  const mk=(end)=>{end=Math.floor(end/1000)*1000;const out=[];let pr=price;for(let i=999;i>=0;i--){const t=end-i*1000;const o=pr;pr+=Math.sin(i/120)*3+(Math.random()-.5)*3;const c=pr;out.push([t,o+'',Math.max(o,c)+1+'',Math.min(o,c)-1+'',c+'',(Math.random()*2).toFixed(3),t+999,'0',5,'0','0','0'])}price=pr;return out};
  window.fetch=async(u)=>{ if(u.includes('exchangeInfo')){ const ok=!u.includes('FAKE'); return {json:async()=>ok?({symbols:[{status:'TRADING',filters:[{filterType:'PRICE_FILTER',tickSize:'0.0001'}]}]}):({code:-1121,msg:'Invalid symbol.'})};}
    const m=/endTime=(\d+)/.exec(u);return {json:async()=>mk(m?+m[1]:now)}};
  window.WebSocket=class{constructor(url){window.lastWs=url;setTimeout(()=>this.onopen&&this.onopen(),50)}close(){}};
});
await p.goto(KPS_URL);await p.waitForTimeout(2000);
console.log('legend:',(await p.textContent('#legend')).replace(/\s+/g,' '));
// fib
await p.tap('#pen');await p.tap('[data-tool="fib"]');
const box=await p.locator('#dcv').boundingBox();
await p.touchscreen.tap(box.x+120,box.y+150);await p.waitForTimeout(100);await p.touchscreen.tap(box.x+300,box.y+380);await p.waitForTimeout(300);
console.log('dbg',await p.evaluate(()=>[document.getElementById('dtools').hidden,document.querySelector('[data-tool=fib]').className,document.getElementById('dhint').textContent,getComputedStyle(document.getElementById('dcv')).pointerEvents]),box);console.log('draws:',await p.evaluate(()=>localStorage.getItem('kps-draw')).then(x=>x.slice(0,120)));
await p.screenshot({path:'f-fib.png'});
await p.tap('#pen');
// collapse legend
await p.tap('#legend .t');await p.waitForTimeout(200);
console.log('legend min:',(await p.textContent('#legend')).replace(/\s+/g,' '));
await p.screenshot({path:'f-min.png'});
// search
await p.tap('#sym');await p.fill('#findIn','fake');await p.press('#findIn','Enter');await p.waitForTimeout(300);
console.log('msg1:',await p.textContent('#findMsg'));
await p.fill('#findIn','sui');await p.press('#findIn','Enter');await p.waitForTimeout(300);
console.log('msg2:',await p.textContent('#findMsg'), 'ws has sui:', await p.evaluate(()=>lastWs.includes('suiusdt')));
await p.screenshot({path:'f-list.png'});
await p.tap('[data-del="SUIUSDT"]');await p.waitForTimeout(200);
console.log('after del rows:',await p.locator('.row').count(), await p.evaluate(()=>localStorage.getItem('kps-coins')));
console.log(errs);await b.close()})();
