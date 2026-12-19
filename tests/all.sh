#!/bin/bash
# Runs every automated test against dist/koers-per-seconde.html (build it first with scripts/build-html.py).
# Needs Node.js and Playwright with Chromium. Binance is replaced by a realistic mock (tests/mock.js), so no network is needed.
cd "$(dirname "$0")"; mkdir -p shots
pass=0; fail=0; report=""
t() { name=$1; shift; out=$("$@" 2>&1); ok=$?
  if [ $ok -eq 0 ] && ! echo "$out" | grep -qE "FAIL |NOT FIRED|pageerror|TimeoutError|errors: \[[^]]|errors=\[[^]]|TOTAL FAILS [1-9]|^FAILS [1-9]|^bad [1-9]"; then
    pass=$((pass+1)); report="$report\nOK    $name"
  else fail=$((fail+1)); report="$report\nFAIL  $name"; echo "==== $name"; echo "$out" | tail -25; fi; }
t "matrix: 14 munten x intervallen x staand/liggend" timeout 900 node run.js
t "schermen staand/liggend, volledig scherm, terugknop, draaien" timeout 200 node ui.js
t "verbinding: offline, stream geblokkeerd, wegvallen" timeout 200 node robust2.js
t "foute opgeslagen instellingen / ontbrekende munt" timeout 200 node robust.js
t "snel wisselen munt+interval" timeout 200 node stress.js
t "RSI-alarm op huidige munt" timeout 200 node rsi.js
t "RSI-alarm andere munt + vergelijking met grafiek" timeout 200 node rsi2.js
t "indicatoren aan/uit" timeout 200 node legacy/t13.js
t "Fibonacci, legenda inklappen, munt zoeken" timeout 200 node legacy/t14.js
t "prijsalarm + tijdlijn" timeout 200 node legacy/t6.js
t "intervalkeuze" timeout 200 node legacy/t7.js
t "Android-koppeling (alarmen delen)" timeout 200 node legacy/t8.js
t "tekenen" timeout 200 node legacy/t9.js
t "MACD/Bollinger panelen" timeout 200 node legacy/t11b.js
t "Long/Short-signalen, trendlint, tijdframe-tabel, signaal-alarm" timeout 300 node sig.js
t "Long/Short-paneel: trend/RSI, positionering, bias, long- en short-idee ($ en €)" timeout 400 node ls.js
t "losse paren in de volglijst (XRP/EUR, XRP/BTC, SOL/USDC)" timeout 200 node pairs.js
t "onthouden grafieken: direct zichtbaar, ook offline" timeout 300 node cache.js
t "alarmlijst met afstand, uitleg in menu" timeout 120 node extras.js
t "reviewfixes: geen dubbele signalen, oude alarmen stil, geen alarm op bewaarde koers, paren" timeout 300 node review.js
t "alle schermen en panelen op 5 schermformaten (klein, groot, liggend, tablet)" timeout 600 node layout.js
t "Bitvavo als tweede bron: grafiek per seconde, intervallen, volglijst, zoeken, alarmen, gemengde lijst" timeout 300 node bv.js
t "live-verbinding geblokkeerd: volglijst en prijsalarmen werken toch" timeout 200 node wsblock.js
t "uren open: 14.400 kaarsen, werk per seconde op trage telefoon" timeout 200 node soak.js
t "Android: RSI, signalen en futures-ophalen gelijk aan de app (Java)" bash java/run.sh
if command -v python3 >/dev/null; then t "indicatoren gelijk aan pandas-ta en TradingView-formule" bash reference/run.sh; fi
echo -e "$report"; echo "GESLAAGD $pass, MISLUKT $fail"; [ $fail -eq 0 ]
