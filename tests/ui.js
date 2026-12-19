const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const V = {P:{width:412,height:915}, L:{width:915,height:412}};
(async () => {
  const b = await chromium.launch(); const issues = [];
  for (const o of ['P','L']) {
    const ctx = await b.newContext({viewport: V[o], isMobile:true, hasTouch:true, deviceScaleFactor:1});
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
    await p.addInitScript(`(${mockInit})();localStorage.setItem('kps', JSON.stringify({coin:'XRP',quote:'USDT',iv:15,tab:'chartView'}))`);
    await p.goto(KPS_URL); await p.waitForTimeout(2200);
    const vis = async sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return 'missing'; const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 ? 'ok' : `off ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`; }, sel);
    const fits = async (sheet, closeSel, name) => {
      const r = await p.evaluate(s => { const pn = document.querySelector(s + ' .panel'); return {h: pn.getBoundingClientRect().height, sh: pn.scrollHeight, ch: pn.clientHeight, ih: innerHeight}; }, sheet);
      await p.screenshot({path: `shots/ui-${name}-${o}.png`});
      // close button reachable by scrolling?
      await p.locator(closeSel).scrollIntoViewIfNeeded(); const v = await vis(closeSel);
      if (v !== 'ok') issues.push(`${o} ${name}: close button ${v}`);
      if (r.h > r.ih) issues.push(`${o} ${name}: panel taller than screen`);
      await p.tap(closeSel); await p.waitForFunction(s => document.querySelector(s).hidden, sheet, {timeout: 3000}).catch(() => {}); // closing recalculates indicators: wait for it, not a fixed time
      if (!(await p.evaluate(s => document.querySelector(s).hidden, sheet))) issues.push(`${o} ${name}: did not close`);
    };
    await p.tap('#ivBtn'); await p.waitForTimeout(200); await fits('#ivSheet', '#ivClose', 'interval').catch(e => issues.push(o+' interval '+e.message.split('\n')[0]));
    await p.tap('#fx'); await p.waitForTimeout(200); await fits('#indSheet', '#indClose', 'indicators');
    await p.tap('#bell'); await p.waitForTimeout(200); await fits('#sheet', '#aClose', 'alarm');
    // fullscreen
    const h0 = await p.evaluate(() => document.getElementById('chart').getBoundingClientRect().height);
    await p.tap('#fsBtn'); await p.waitForTimeout(400);
    const h1 = await p.evaluate(() => document.getElementById('chart').getBoundingClientRect().height);
    await p.screenshot({path: `shots/ui-fs-${o}.png`});
    if (!(h1 > h0 + 50)) issues.push(`${o} fullscreen chart not bigger ${h0}->${h1}`);
    const back = await p.evaluate(() => [koersBack(), document.body.classList.contains('fs')]);
    if (back[0] !== true || back[1]) issues.push(`${o} back did not exit fullscreen`);
    // back closes sheet
    await p.tap('#fx'); await p.waitForTimeout(100);
    const b2 = await p.evaluate(() => [koersBack(), document.getElementById('indSheet').hidden]);
    if (!b2[0] || !b2[1]) issues.push(`${o} back did not close sheet`);
    // list + menu
    await p.tap('#sym'); await p.waitForTimeout(400); await p.screenshot({path: `shots/ui-list-${o}.png`});
    const b3 = await p.evaluate(() => [koersBack(), S_tab = document.getElementById('chartView').hidden]);
    if (!b3[0] || b3[1]) issues.push(`${o} back did not return to chart`);
    if (await p.evaluate(() => koersBack()) !== false) issues.push(`${o} back on chart should exit app`);
    await p.evaluate(() => document.querySelector('#tabs [data-tab=menuView]').click()); await p.waitForTimeout(200);
    await p.screenshot({path: `shots/ui-menu-${o}.png`});
    await p.evaluate(() => document.querySelector('#tabs [data-tab=chartView]').click());
    // rotate mid-session with a drawing
    await p.tap('#pen'); await p.tap('[data-tool=h]'); const bx = await p.locator('#dcv').boundingBox();
    await p.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.tap('#pen');
    await p.setViewportSize(o === 'P' ? V.L : V.P); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const c = document.getElementById('chart').getBoundingClientRect(), d = document.getElementById('dcv').getBoundingClientRect(); return {cw: c.width, ch: c.height, dw: d.width, iw: innerWidth}; });
    await p.screenshot({path: `shots/ui-rotated-from-${o}.png`});
    if (Math.abs(r.dw - (r.cw - 0)) > 130 || r.cw > r.iw) issues.push(`${o} rotate: sizes ${JSON.stringify(r)}`);
    if (errs.length) issues.push(`${o} errors: ${errs.join(' | ')}`);
    await ctx.close();
  }
  console.log(issues.length ? issues.join('\n') : 'ALL UI CHECKS OK'); await b.close();
})();
