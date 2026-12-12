const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../../dist/koers-per-seconde.html')).href;
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:700},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.addInitScript(()=>{
  localStorage.setItem('kps',JSON.stringify({coin:'XRP',quote:'USDT',iv:5,range:1800,tab:'chartView'}));
  const now=Math.floor(Date.now()/1000)*1000; let price=2.1;
  const mk=(end)=>{end=Math.floor(end/1000)*1000;const out=[];let pr=price;for(let i=999;i>=0;i--){const t=end-i*1000;const o=pr;pr+=(Math.random()-.49)*0.0003;const c=pr;out.push([t,o+'',Math.max(o,c)+0.0001+'',Math.min(o,c)-0.0001+'',c+'',(Math.random()*2000).toFixed(1),t+999,'0',5,'0','0','0'])}price=pr;return out};
  window.fetch=async(u)=>{ if(u.includes('exchangeInfo')) return {json:async()=>({symbols:[{filters:[{filterType:'PRICE_FILTER',tickSize:'0.0001'}]}]})};
    const m=/endTime=(\d+)/.exec(u);return {json:async()=>mk(m?+m[1]:now)}};
  window.WebSocket=class{constructor(url){let t=now+1000;let pr=2.1;setTimeout(()=>this.onopen&&this.onopen(),50);if(url.includes('miniTicker'))return;
   this.iv=setInterval(()=>{const o=pr;pr+=(Math.random()-.5)*0.0003;this.onmessage&&this.onmessage({data:JSON.stringify({k:{t,o:o+'',h:Math.max(o,pr)+'',l:Math.min(o,pr)+'',c:pr+'',v:'100',n:3}})});t+=1000},100)}close(){clearInterval(this.iv)}};
});
await p.goto(KPS_URL);await p.waitForTimeout(2500);
await p.screenshot({path:'m-x.png'});
console.log('legend:',(await p.textContent('#legend')).replace(/\s+/g,' '));
const tog=async ids=>{await p.click('#fx');console.log('sheet hidden?',await p.evaluate(()=>$=document.getElementById('indSheet').hidden));
  for(const id of ids){await p.evaluate(id=>{const e=document.getElementById(id);e.checked=!e.checked;e.dispatchEvent(new Event('change',{bubbles:true}))},id);
  console.log(' after',id,'hidden?',await p.evaluate(()=>document.getElementById('indSheet').hidden));}
  await p.click('#indClose');await p.waitForTimeout(600);};
const panes=()=>p.evaluate(()=>document.querySelectorAll('#chart table tr').length);
await tog(['i_rsi','i_macd','i_bb']);console.log('all off panes',await panes());
await tog(['i_macd']);console.log('macd only',await panes());await p.screenshot({path:'m-y.png'});
await tog(['i_rsi']);console.log('both',await panes());
console.log('legend:',(await p.textContent('#legend')).replace(/\s+/g,' '));
console.log('errors:',errs);await b.close()})();
