#!/usr/bin/env python3
"""Builds dist/koers-per-seconde.html: the app template with the chart library inlined (one self-contained file)."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
tpl = (root / 'web/app.html').read_text(encoding='utf-8')
lib = (root / 'web/vendor/lightweight-charts.standalone.production.js').read_text(encoding='utf-8')
lic = ("/*! TradingView Lightweight Charts v5.3.0 | Copyright (c) 2025 TradingView, Inc. | Apache License 2.0 | "
       "https://github.com/tradingview/lightweight-charts */\n")
marker = '<script>/*LWC*/</script>'
assert tpl.count(marker) == 1, 'library marker not found in web/app.html'
out = root / 'dist/koers-per-seconde.html'
out.parent.mkdir(exist_ok=True)
out.write_text(tpl.replace(marker, '<script>' + lic + lib + '</script>'), encoding='utf-8')
print('geschreven:', out.relative_to(root))
