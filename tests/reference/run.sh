#!/bin/bash
# Compares EMA, SMA, RSI, Bollinger, MACD, ATR, Hull MA and Supertrend of the app with pandas-ta. Needs python3, node and Playwright.
set -e; cd "$(dirname "$0")"
[ -x venv/bin/python ] || { python3 -m venv venv && venv/bin/pip install -q pandas-ta; }
node export.js
venv/bin/python -W ignore refcmp.py ref.json | tee ref.out
grep -q "TOTAL FAILS 0" ref.out
