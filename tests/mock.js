// Realistic deterministic Binance mock, injected into the page.
module.exports = function mockInit(opts) {
  const SPEC = {BTC:[97000,0.01],ETH:[3600,0.01],SOL:[230,0.01],XRP:[2.2,0.0001],BNB:[700,0.01],DOGE:[0.4,0.00001],ADA:[1.05,0.0001],LINK:[25,0.001],AVAX:[45,0.01],LTC:[120,0.01],TRX:[0.25,0.00001],SHIB:[0.000025,0.00000001],PEPE:[0.000021,0.00000001],DOT:[9,0.001],SUI:[4.5,0.0001],WIF:[2.8,0.001],FET:[1.6,0.0001],T:[0.02,0.00001]};
  const IVS = {'1s':1,'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'12h':43200,'1d':86400,'1w':604800};
  const fail = opts && opts.fail || {};
  window.__net = {rest: 0, ws: 0}; window.__socks = [];
  window.__drop = () => { for (const k of window.__socks) if (k.readyState === 1) { k.close(); k.onclose && k.onclose({}); } };
  const hash = n => { let x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
  function parse(sym) {
    // quotes: USDT, EUR (x0.95), USDC (x1) and BTC (priced in bitcoin); BTCBTC does not exist
    const q = ['USDT', 'USDC', 'EUR', 'BTC'].find(q => sym.endsWith(q) && sym.length > q.length); if (!q) return null;
    const c = sym.slice(0, -q.length), sp = SPEC[c]; if (!sp || (q === 'BTC' && c === 'BTC')) return null;
    if (fail.missing && fail.missing.includes(sym)) return null;
    if (q === 'BTC') return {base: sp[0] / 97000, tick: 1e-8, seed: c.length * 7 + c.charCodeAt(0)};
    return {base: sp[0] * (q === 'EUR' ? 0.95 : 1), tick: sp[1], seed: c.length * 7 + c.charCodeAt(0)};
  }
  function px(info, s) { // s = unix seconds
    const w = info.seed;
    const r = 0.03 * Math.sin(s / 86400 * 2 + w) + 0.012 * Math.sin(s / 7200 + w * 2) + 0.004 * Math.sin(s / 600 + w * 3) + 0.0012 * Math.sin(s / 47 + w) + 0.0006 * (hash(s + w * 1000) - 0.5);
    return info.base * (1 + r);
  }
  const rnd = (info, p) => +(Math.round(p / info.tick) * info.tick).toFixed(10);
  function candle(info, t0, sec) {
    const n = Math.min(sec, 24); let h = -Infinity, l = Infinity;
    for (let i = 0; i <= n; i++) { const p = px(info, t0 + Math.floor(sec * i / n)); h = Math.max(h, p); l = Math.min(l, p); }
    const o = px(info, t0), c = px(info, t0 + sec - 1);
    const v = (1 + hash(t0 + 3) * 4) * sec * 1000 / info.base;
    return [t0 * 1000, rnd(info, o) + '', rnd(info, Math.max(h, o, c)) + '', rnd(info, Math.min(l, o, c)) + '', rnd(info, c) + '', v.toFixed(4), t0 * 1000 + sec * 1000 - 1, '0', 1 + Math.floor(hash(t0) * 50), '0', '0', '0'];
  }
  const resp = j => ({ok: true, status: 200, json: async () => j});
  // Bitvavo: markets C-EUR / C-USDC, few trades (DOT-EUR almost none: minutes without candles), candles newest first
  const bvInfo = m => { const p = /^([A-Z0-9]+)-(EUR|USDC)$/.exec(m || ''); return p && !(fail.missing && fail.missing.includes(m)) ? parse(p[1] + p[2]) : null; };
  const bvRate = m => m === 'DOT-EUR' ? 0.03 : 0.45;
  const bvTrade = (m, i, sec) => hash(sec * 7 + i.seed) < bvRate(m) ? {id: 'x' + sec, timestamp: sec * 1000 + 300, amount: (0.1 + hash(sec + 1)).toFixed(4), price: rnd(i, px(i, sec)) + '', side: hash(sec + 2) < 0.5 ? 'buy' : 'sell'} : null;
  const BVI = {'1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '6h': 21600, '8h': 28800, '12h': 43200, '1d': 86400, '1W': 604800, '1M': 2592000};
  const bvErr = (e, c = 205) => ({ok: false, status: 400, json: async () => ({errorCode: c, error: e})});
  function bitvavo(url) {
    window.__net.bv = (window.__net.bv || 0) + 1;
    const pth = url.pathname.replace(/^\/v2/, ''), q = k => url.searchParams.get(k), now = Date.now() / 1000 | 0;
    if (pth === '/markets') { const i = bvInfo(q('market')); return i ? resp({market: q('market'), status: 'trading', base: q('market').split('-')[0], quote: q('market').split('-')[1], pricePrecision: null, tickSize: i.tick.toFixed(10)}) : bvErr('market parameter is invalid.'); }
    if (pth === '/ticker/price') { const i = bvInfo(q('market')); return i ? resp({market: q('market'), price: rnd(i, px(i, now)) + ''}) : bvErr('market parameter is invalid.'); }
    if (pth === '/ticker/24h') { window.__net.bv24 = (window.__net.bv24 || 0) + 1; const i = bvInfo(q('market')); return i ? resp({market: q('market'), open: rnd(i, px(i, now - 86400)) + '', last: rnd(i, px(i, now)) + '', high: '0', low: '0', volume: '1'}) : bvErr('market parameter is invalid.'); }
    const mt = /^\/([A-Z0-9]+-[A-Z]+)\/(candles|trades)$/.exec(pth); if (!mt) return bvErr('not found', 110);
    const m = mt[1], i = bvInfo(m); if (!i) return bvErr('market parameter is invalid.');
    const lim = +q('limit') || 500, end = q('end') ? Math.ceil(+q('end') / 1000) : now + 1, start = q('start') ? Math.ceil(+q('start') / 1000) : 0;
    if (q('start') && !q('end') || q('end') && q('start') && +q('end') - +q('start') >= 86400000) return bvErr('end parameter is invalid. Difference between start and end must be less than 24 hours.');
    if (mt[2] === 'trades') {
      if (lim > 1000) return bvErr('limit parameter is invalid.');
      const out = []; for (let x = Math.min(end - 1, now); x >= Math.max(start, end - 86400) && out.length < lim; x--) { const t = bvTrade(m, i, x); if (t && t.timestamp < end * 1000) out.push(t); }
      return resp(out);
    }
    const sec = BVI[q('interval')]; if (!sec) return bvErr('interval parameter is invalid.'); if (lim > 1440) return bvErr('limit parameter is invalid.');
    const out = [], wk = t => sec === 604800 ? Math.floor((t - 345600) / sec) * sec + 345600 : Math.floor(t / sec) * sec;
    for (let t = wk(Math.min(end - 1, now)); out.length < lim && t > now - 3e8; t -= sec) {
      if (m === 'DOT-EUR' && sec <= 300 && hash(t + 11) < 0.3) continue; // nobody traded in this period: Bitvavo leaves the candle out
      const k = candle(i, t, Math.max(1, Math.min(sec, now - t + 1))); out.push([k[0], k[1], k[2], k[3], k[4], k[5]]);
    }
    return resp(out);
  }
  window.fetch = async (u) => {
    window.__net.rest++;
    if (fail.rest || window.__offline) throw new TypeError('Failed to fetch');
    const url = new URL(u, 'https://x/'), sym = url.searchParams.get('symbol');
    if (url.hostname === 'api.bitvavo.com') { if (fail.bitvavo) throw new TypeError('Failed to fetch'); return bitvavo(url); }
    // futures (Binance USDS-M and Bybit linear): PEPE and SHIB trade per 1000; DOT has no perpetual here
    const FUTN = {binance: {PEPE: '1000PEPEUSDT', SHIB: '1000SHIBUSDT'}, bybit: {PEPE: '1000PEPEUSDT', SHIB: 'SHIB1000USDT'}};
    const fut = (ex, f) => { const c = Object.keys(SPEC).find(c => (FUTN[ex][c] || c + 'USDT') === f); return c && c !== 'DOT' ? parse(c + 'USDT') : null; };
    const now = Date.now() / 1000 | 0, h0 = Math.floor(now / 3600) * 3600;
    const fundOf = i => 0.0001 + 0.0004 * Math.sin(i.seed * 1.7), longOf = i => 0.5 + 0.22 * Math.sin(i.seed * 3.1), oiOf = (i, t) => 1e6 * (1 + 0.06 * Math.sin(t / 86400 * 2 + i.seed));
    if (url.hostname === 'fapi.binance.com') {
      if (fail.fapi) throw new TypeError('Failed to fetch');
      const i = fut('binance', sym || ''); if (!i) return {ok: false, status: 400, json: async () => ({code: -1121, msg: 'Invalid symbol.'})};
      if (url.pathname === '/fapi/v1/premiumIndex') return resp({symbol: sym, markPrice: px(i, now) + '', lastFundingRate: fundOf(i).toFixed(8), nextFundingTime: (Math.floor(now / 28800) + 1) * 28800000});
      if (url.pathname === '/futures/data/globalLongShortAccountRatio') { const l = longOf(i); return resp([{symbol: sym, longShortRatio: (l / (1 - l)).toFixed(4), longAccount: l.toFixed(4), shortAccount: (1 - l).toFixed(4), timestamp: h0 * 1000}]); }
      if (url.pathname === '/futures/data/openInterestHist') { const n = +url.searchParams.get('limit') || 30, out = []; for (let k = n - 1; k >= 0; k--) { const t = h0 - k * 3600; out.push({symbol: sym, sumOpenInterest: oiOf(i, t).toFixed(3), sumOpenInterestValue: (oiOf(i, t) * px(i, t)).toFixed(2), timestamp: t * 1000}); } return resp(out); }
      return {ok: false, status: 404, json: async () => ({})};
    }
    if (url.hostname === 'api.bybit.com') {
      if (fail.bybit) throw new TypeError('Failed to fetch');
      const i = fut('bybit', sym || ''); if (!i) return resp({retCode: 10001, retMsg: 'params error', result: {}});
      if (url.pathname === '/v5/market/tickers') return resp({retCode: 0, result: {list: [{symbol: sym, fundingRate: (fundOf(i) * 0.9).toFixed(8), nextFundingTime: (Math.floor(now / 28800) + 1) * 28800000 + '', openInterest: oiOf(i, now).toFixed(3)}]}});
      if (url.pathname === '/v5/market/account-ratio') { const l = longOf(i) * 0.97; return resp({retCode: 0, result: {list: [{symbol: sym, buyRatio: l.toFixed(4), sellRatio: (1 - l).toFixed(4), timestamp: h0 * 1000 + ''}]}}); }
      if (url.pathname === '/v5/market/open-interest') { const n = +url.searchParams.get('limit') || 50, out = []; for (let k = 0; k < n; k++) { const t = h0 - k * 3600; out.push({openInterest: oiOf(i, t).toFixed(3), timestamp: t * 1000 + ''}); } return resp({retCode: 0, result: {list: out}}); }
      return resp({retCode: 10001, retMsg: 'params error', result: {}});
    }
    if (url.pathname.endsWith('ticker/price') && sym === 'EURUSDT') return resp({symbol: 'EURUSDT', price: (1 / 0.95).toFixed(4)});
    if (url.pathname.endsWith('exchangeInfo')) {
      const info = parse(sym || '');
      if (!info) return {ok: false, status: 400, json: async () => ({code: -1121, msg: 'Invalid symbol.'})};
      return resp({symbols: [{symbol: sym, status: 'TRADING', filters: [{filterType: 'PRICE_FILTER', tickSize: info.tick.toFixed(8)}]}]});
    }
    if (url.pathname.endsWith('klines')) {
      const info = parse(sym || ''); if (!info) return {ok: false, status: 400, json: async () => ({code: -1121, msg: 'Invalid symbol.'})};
      const sec = IVS[url.searchParams.get('interval')], lim = +url.searchParams.get('limit') || 500;
      let end = url.searchParams.get('endTime'); end = Math.floor((end ? +end : Date.now()) / 1000);
      let last = sec === 604800 ? Math.floor((end - 345600) / sec) * sec + 345600 : Math.floor(end / sec) * sec; // weeks start Monday
      const out = []; for (let i = lim - 1; i >= 0; i--) out.push(candle(info, last - i * sec, sec));
      return resp(out);
    }
    if (url.pathname.endsWith('ticker/24hr')) { // type=MINI: last price and the price 24 hours ago
      window.__net.t24 = (window.__net.t24 || 0) + 1;
      const one = url.searchParams.get('symbol'), syms = one ? [one] : JSON.parse(url.searchParams.get('symbols') || '[]'), now = Date.now() / 1000 | 0;
      if (syms.some(s => !parse(s))) return {ok: false, status: 400, json: async () => ({code: -1121, msg: 'Invalid symbol.'})};
      const out = syms.map(s => { const i = parse(s); return {symbol: s, lastPrice: rnd(i, px(i, now)) + '', openPrice: rnd(i, px(i, now - 86400)) + ''}; });
      return resp(one ? out[0] : out);
    }
    if (url.pathname.endsWith('ticker/price')) {
      const syms = JSON.parse(url.searchParams.get('symbols') || '[]');
      return resp(syms.map(s => { const i = parse(s); return i ? {symbol: s, price: rnd(i, px(i, Date.now() / 1000 | 0)) + ''} : null; }).filter(Boolean));
    }
    return {ok: false, status: 404, json: async () => ({})};
  };
  window.WebSocket = class {
    constructor(url) {
      window.__net.ws++; this.url = url; this.readyState = 0; window.__socks.push(this);
      if (url.startsWith('wss://ws.bitvavo.com')) { // Bitvavo: subscribe message, 24h ticker every second, trades as they happen
        this.send = msg => {
          const j = JSON.parse(msg); if (j.action !== 'subscribe') return;
          const ch = {}; for (const c of j.channels) ch[c.name] = c.markets;
          this.onmessage && this.onmessage({data: JSON.stringify({event: 'subscribed', subscriptions: ch})});
          let prev = Date.now() / 1000 | 0;
          const tick = () => {
            const now = Date.now() / 1000 | 0;
            for (const m of ch.trades || []) { const i = bvInfo(m); if (i) for (let x = prev + 1; x <= now; x++) { const t = bvTrade(m, i, x); if (t) this.onmessage && this.onmessage({data: JSON.stringify({event: 'trade', market: m, ...t})}); } }
            prev = now;
            const d = (ch.ticker24h || []).map(m => [m, bvInfo(m)]).filter(x => x[1]).map(([m, i]) => ({market: m, open: rnd(i, px(i, now - 86400)) + '', last: rnd(i, px(i, now)) + ''}));
            if (d.length) this.onmessage && this.onmessage({data: JSON.stringify({event: 'ticker24h', data: d})});
          };
          this.iv = setInterval(() => { if (!window.__offline && this.readyState === 1) tick(); }, 1000);
        };
        setTimeout(() => {
          if (fail.bvws || window.__offline) { this.readyState = 3; this.onclose && this.onclose({}); return; }
          this.readyState = 1; this.onopen && this.onopen();
        }, 30);
        return;
      }
      setTimeout(() => {
        if (fail.ws || window.__offline) { this.readyState = 3; this.onclose && this.onclose({}); return; }
        this.readyState = 1; this.onopen && this.onopen();
        const tick = () => {
          const now = Date.now() / 1000 | 0;
          const m = /\/ws\/([a-z0-9]+)@kline_(\w+)/.exec(url);
          if (m) {
            const info = parse(m[1].toUpperCase()), sec = IVS[m[2]];
            if (info) { const t0 = sec === 604800 ? Math.floor((now - 345600) / sec) * sec + 345600 : Math.floor(now / sec) * sec;
              const k = candle(info, t0, Math.max(1, Math.min(sec, now - t0 + 1)));
              this.onmessage && this.onmessage({data: JSON.stringify({e: 'kline', k: {t: k[0], o: k[1], h: k[2], l: k[3], c: k[4], v: k[5], n: k[8]}})}); }
          } else {
            const q = /streams=(.*)$/.exec(url); if (q) for (const st of q[1].split('/')) {
              const s = st.split('@')[0].toUpperCase(), i = parse(s); if (!i) continue;
              this.onmessage && this.onmessage({data: JSON.stringify({stream: st, data: {e: '24hrMiniTicker', s, c: rnd(i, px(i, now)) + '', o: rnd(i, px(i, now - 86400)) + ''}})});
            }
          }
        };
        tick(); this.iv = setInterval(() => { if (!window.__offline) tick(); }, 1000);
      }, 30);
    }
    send() {}
    close() { clearInterval(this.iv); this.readyState = 3; }
  };
};
