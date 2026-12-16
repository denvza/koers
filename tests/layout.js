// Every screen and every panel on 5 screen sizes (small and large phone, landscape, tablet): nothing sticks out of the
// screen, panels scroll to their last button, the close button and the tab bar stay visible, text does not overlap
const KPS_URL = process.env.KPS_URL || require('url').pathToFileURL(require('path').resolve(__dirname, '../dist/koers-per-seconde.html')).href;
const SHOTS = process.env.SHOTS || require('path').resolve(__dirname, 'shots');
const {chromium} = require('playwright'); const mockInit = require('./mock.js');
const SIZES = [[320, 568], [360, 640], [412, 915], [800, 360], [768, 1024]];
(async () => { const b = await chromium.launch(); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };
  let checks = 0;
  for (const [w, h] of SIZES) {
    const ctx = await b.newContext({viewport: {width: w, height: h}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(`(${mockInit})();if (!sessionStorage.i) { sessionStorage.i = 1; localStorage.setItem('kps', JSON.stringify({coin:'XRP',quote:'USDT',iv:60,range:9000,tab:'chartView'}));
      localStorage.setItem('kps-alarms', JSON.stringify([{s:'XRPUSDT',p:3,up:true,d:4,at:1},{s:'BTCUSDT',p:90000,up:false,d:2,at:2},{k:'rsi',s:'XRPUSDT',p:70,up:true,iv:60,lab:'1m',len:14,d:1,at:3},{k:'sig',v:2,s:'ETHUSDT',iv:300,lab:'5m',atr:10,mult:3,last:0,lastSide:0,d:2,at:4}])); }`);
    await p.goto(KPS_URL); await p.waitForTimeout(3500);
    // check: everything visible inside the viewport horizontally, scroll containers reach their end, tab bar visible
    const audit = async (name, root) => {
      const r = await p.evaluate(root => {
        const W = innerWidth, H = innerHeight, out = [];
        const R = root ? document.querySelector(root) : document.body;
        const vis = e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length; };
        const inHScroll = e => { for (let x = e.parentElement; x; x = x.parentElement) { const s = getComputedStyle(x); if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && x.scrollWidth > x.clientWidth) return true; } return false; };
        // scroll every scroller to the end
        for (const e of [R, ...R.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6;
        for (const e of R.querySelectorAll('button,input,select,label,h3,p,summary,small,span,b,td,th')) {
          if (!vis(e) || e.closest('#chart') || inHScroll(e)) continue;
          const c = e.getBoundingClientRect(); if (c.width === 0) continue;
          if (c.right > W + 1 || c.left < -1) out.push(`sticks out ${Math.round(c.left)}..${Math.round(c.right)}>${W}: ${e.tagName}#${e.id}.${e.className} "${(e.textContent || '').trim().slice(0, 30)}"`);
        }
        // last interactive element of every scroll container reachable (inside the container and the viewport)
        for (const e of [R, ...R.querySelectorAll('*')]) {
          if (!vis(e) || !/auto|scroll/.test(getComputedStyle(e).overflowY) || e.clientHeight < 20) continue;
          const items = [...e.querySelectorAll('button,input,summary,select')].filter(vis); const last = items.pop(); if (!last) continue;
          const c = last.getBoundingClientRect(), box = e.getBoundingClientRect();
          if (c.bottom > Math.min(box.bottom, H) + 1) out.push(`last control not reachable in ${e.id || e.className}: ${last.tagName}#${last.id} "${last.textContent.trim().slice(0, 20)}" bottom ${Math.round(c.bottom)} > ${Math.round(Math.min(box.bottom, H))}`);
        }
        // the tab bar (outside full screen) and close buttons on screen
        const t = document.getElementById('tabs'); if (vis(t) && !root) { const c = t.getBoundingClientRect(); if (c.bottom > H + 1 || c.right > W + 1) out.push('tab bar off screen ' + JSON.stringify(c)); }
        if (root) for (const e of R.querySelectorAll('[id$="Close"],#aClose')) if (vis(e)) { const c = e.getBoundingClientRect(); if (c.bottom > H + 1 || c.top < 0) out.push('close button off screen ' + e.id); }
        // text that overlaps other text in the same row (header, legend)
        const hdr = [...document.querySelectorAll('#top > *')].filter(vis).map(e => e.getBoundingClientRect());
        for (let i = 1; i < hdr.length; i++) if (hdr[i].left < hdr[i - 1].right - 1) out.push(`header items overlap ${i}`);
        return out;
      }, root);
      checks++;
      for (const x of r) ok(false, `${w}x${h} ${name}: ${x}`);
      await p.screenshot({path: `${SHOTS}/lay-${w}x${h}-${name}.png`});
    };
    for (const tab of ['chartView', 'listView', 'menuView']) {
      await p.tap(`#tabs [data-tab="${tab}"]`); await p.waitForTimeout(400);
      if (tab === 'menuView') await p.evaluate(() => document.querySelectorAll('#help details').forEach(d => d.open = true));
      await audit(tab);
    }
    await p.tap('#tabs [data-tab="chartView"]'); await p.waitForTimeout(300);
    const sheets = [['alarm-prijs', '#bell', '#sheet', '[data-m="p"]'], ['alarm-rsi', '#bell', '#sheet', '[data-m="r"]'], ['alarm-signaal', '#bell', '#sheet', '[data-m="s"]'],
      ['indicatoren', '#fx', '#indSheet'], ['interval', '#ivBtn', '#ivSheet'], ['long-short', '#lsBtn', '#lsSheet']];
    for (const [name, btn, sheet, sub] of sheets) {
      await p.tap(btn); await p.waitForTimeout(name === 'long-short' ? 2500 : 500);
      if (sub) { await p.tap(`${sheet} ${sub}`); await p.waitForTimeout(200); }
      if (name === 'indicatoren') await p.evaluate(() => document.querySelectorAll('#indSheet details').forEach(d => d.open = true));
      ok(await p.isVisible(sheet), `${w}x${h} ${name}: panel opens`);
      await audit(name, sheet + ' .panel');
      await p.keyboard.press('Escape'); await p.evaluate(s => { const c = document.querySelector(s + ' [id$="Close"]'); if (c && !document.querySelector(s).hidden) c.click(); }, sheet); await p.waitForTimeout(250);
      ok(await p.isHidden(sheet), `${w}x${h} ${name}: panel closes`);
    }
    // drawing toolbar
    await p.tap('#pen'); await p.waitForTimeout(300); await audit('tekenen'); await p.tap('#pen'); await p.waitForTimeout(200);
    // full screen
    await p.tap('#fsBtn').catch(() => {}); await p.waitForTimeout(400); await audit('volledig-scherm'); await p.tap('#fsX').catch(() => {}); await p.waitForTimeout(300);
    ok(errs.length === 0, `${w}x${h}: no errors ${errs.join(';')}`);
    await ctx.close();
  }
  console.log(`${checks} screens checked on ${SIZES.length} sizes`);
  console.log('TOTAL FAILS', fails); await b.close(); })();
