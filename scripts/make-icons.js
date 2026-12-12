const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="40" fill="#131722"/>
<g stroke-width="5"><line x1="48" y1="62" x2="48" y2="124" stroke="#2fd08a"/><rect x="38" y="76" width="20" height="36" fill="#2fd08a"/>
<line x1="84" y1="84" x2="84" y2="150" stroke="#ff5470"/><rect x="74" y="96" width="20" height="40" fill="#ff5470"/>
<line x1="120" y1="56" x2="120" y2="128" stroke="#2fd08a"/><rect x="110" y="68" width="20" height="44" fill="#2fd08a"/></g>
<polyline points="30,140 66,104 102,118 138,62 164,44" fill="none" stroke="#f7e463" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
for(const [d,s] of [['xxxhdpi',192],['xxhdpi',144],['xhdpi',96],['hdpi',72],['mdpi',48]]){
 await p.setViewportSize({width:s,height:s});
 await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ','<svg width="'+s+'" height="'+s+'" ')}</body></html>`);
 await p.screenshot({path:process.argv[2]+'/res/mipmap-'+d+'/ic_launcher.png',omitBackground:true});}
await b.close()})();
