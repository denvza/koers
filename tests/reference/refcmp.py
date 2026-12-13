"""Compares the app's indicators with pandas-ta (an independent library) on the same candles. Usage: python refcmp.py ref.json"""
import json, numpy as np, pandas as pd, pandas_ta as ta, sys
d = json.load(open(sys.argv[1])); fails = 0
def cmp(name, ours, ref, tol=1e-6, skip=None):
    global fails
    ref = ref.dropna(); skip = skip if skip is not None else min(300, len(ref) // 3); common = [t for t in ref.index[skip:] if t in ours]
    if not common: print('  ?', name, 'geen overlap'); fails += 1; return
    a = np.array([ours[t] for t in common]); r = ref.loc[common].values
    rel = np.max(np.abs(a - r) / np.maximum(np.abs(r), 1e-12)); ok = rel < tol
    fails += not ok
    print(f"  {'ok  ' if ok else 'FAIL'} {name:12s} n={len(common):4d} max rel. verschil {rel:.2e}")
for key, v in d.items():
    b = pd.DataFrame(v['bars'], columns=['t', 'open', 'high', 'low', 'close', 'volume']).set_index('t')
    print(key, len(b), 'kaarsen')
    o = lambda k: {int(t): x for t, x in v[k].items()}
    cmp('EMA 9', o('ema9'), ta.ema(b.close, 9))
    cmp('SMA 21', o('sma21'), ta.sma(b.close, 21))
    cmp('RSI 14', o('rsi'), ta.rsi(b.close, 14), 1e-6 if len(b) >= 300 else 1e-3, skip=max(min(300, len(b) // 3), 100))  # RSI needs a warm-up: libraries seed it differently
    bb = ta.bbands(b.close, 20, 2, ddof=0); cols = list(bb.columns)
    cmp('BB boven', o('bbU'), bb[[c for c in cols if c.startswith('BBU')][0]]); cmp('BB midden', o('bbM'), bb[[c for c in cols if c.startswith('BBM')][0]]); cmp('BB onder', o('bbL'), bb[[c for c in cols if c.startswith('BBL')][0]])
    mc = ta.macd(b.close, 12, 26, 9)
    cmp('MACD', o('macd'), mc['MACD_12_26_9'], 1e-5); cmp('MACD signaal', o('sig'), mc['MACDs_12_26_9'], 1e-5); cmp('MACD hist', o('hist'), mc['MACDh_12_26_9'], 1e-4)
    cmp('HMA 55', o('hma'), ta.hma(b.close, 55))
    atr = dict(zip(b.index, v['atr'])); atr = {t: x for t, x in atr.items() if x is not None}
    cmp('ATR 14', atr, ta.atr(b.high, b.low, b.close, 14), 1e-6)
    # Supertrend: a direct translation of TradingView's pine_supertrend (Pine Script reference, ta.supertrend), with pandas-ta's ATR (RMA)
    atr10 = ta.atr(b.high, b.low, b.close, 10).values; hl2 = ((b.high + b.low) / 2).values; c = b.close.values
    pdir = [0] * len(b); pline = [np.nan] * len(b); lo = hi = None; d = 0
    for i in range(len(b)):
        if np.isnan(atr10[i]): continue
        up, dn = hl2[i] - 3 * atr10[i], hl2[i] + 3 * atr10[i]; plo, phi = lo or 0.0, hi or 0.0; pc = c[i - 1] if i else c[i]
        l = up if (up > plo or pc < plo) else plo; u = dn if (dn < phi or pc > phi) else phi
        if lo is None: d = -1          # Pine: direction := 1 (down) when atr[1] is na
        elif d == -1: d = 1 if c[i] > u else -1
        else: d = -1 if c[i] < l else 1
        lo, hi = l, u; pdir[i] = d; pline[i] = l if d == 1 else u
    w = min(300, len(b) // 3); ours = np.array(v['stdir'][w:]); ref = np.array(pdir[w:])
    agree = np.mean(ours == ref); fails += agree < 1
    flips = int(np.sum(ours[1:] != ours[:-1]))
    print(f"  {'ok  ' if agree == 1 else 'FAIL'} Supertrend   richting gelijk aan TradingView-formule op {agree*100:.2f}% van {len(ours)} kaarsen ({flips} omslagen)")
    line = dict(zip(b.index, v['stline'])); cmp('ST-lijn', {t: x for t, x in line.items() if x is not None}, pd.Series(pline, index=b.index), 1e-6)
    pst = ta.supertrend(b.high, b.low, b.close, length=10, atr_length=10, multiplier=3.0); pdc = [x for x in pst.columns if x.startswith('SUPERTd')][0]
    print(f"  info pandas-ta Supertrend wijkt af van TradingView en de app op {np.mean(pst[pdc].values[w:] != ours) * 100:.1f}% van de kaarsen")
print('TOTAL FAILS', fails)
