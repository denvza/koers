const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../../dist/koers-per-seconde.html')).href;
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:420,height:820}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{
  window.__store='';window.__calls=[];
  window.KoersApp={getAlarms:()=>window.__store,setAlarms:j=>{window.__store=j;window.__calls.push('set')},notify:()=>window.__calls.push('notify'),askNotify:()=>{},batteryFree:()=>false,askBattery:()=>window.__calls.push('bat')};
  const now=Math.floor(Date.now()/1000)*1000;
  window.fetch=async(u)=>{ if(u.includes('exchangeInfo')) return {json:async()=>({symbols:[{filters:[{filterType:'PRICE_FILTER',tickSize:'0.0001'}]}]})};
    const out=[];for(let i=999;i>=0;i--){const t=now-i*1000;out.push([t,'0.786','0.786','0.786','0.786','1',t+999,'0',1,'0','0','0'])}return {json:async()=>out}};
  window.WebSocket=class{constructor(){}close(){}};
  localStorage.setItem('kps',JSON.stringify({coin:'XRP',quote:'USDT',iv:1,range:900,tab:'chartView'}));
});
await p.goto(KPS_URL);await p.waitForTimeout(1000);
await p.click('#bell');await p.fill('#aPrice','0,8000');await p.click('#aAdd');await p.click('#aClose');
console.log('native store:',await p.evaluate(()=>window.__store));
// simulate service firing
await p.evaluate(()=>{const a=JSON.parse(window.__store);a[0].fired=Date.now();window.__store=JSON.stringify(a)});
await p.waitForTimeout(2500);
console.log('toast:',await p.isVisible('#toast'),await p.textContent('#toastT'));
console.log('bell count hidden:',await p.evaluate(()=>document.getElementById('bellN').hidden));
await p.click('#tabs button[data-tab=menuView]');await p.waitForTimeout(200);
await p.screenshot({path:'menu-bg.png'});
console.log('errors:',errs);await b.close()})();
