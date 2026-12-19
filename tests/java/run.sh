#!/bin/bash
# Checks that the Android background service computes exactly the same RSI as the app (needs javac, node, curl).
set -e; cd "$(dirname "$0")"
AJ=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
[ -f json.jar ] || curl -sSfL -o json.jar https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar
rm -rf cls; javac -source 8 -target 8 -nowarn -cp json.jar:$AJ -d cls ../../android/src/nl/koers/seconde/*.java T.java BridgeT.java 2>/dev/null
export FIXED_NOW=$(date +%s000)
node server.js > /dev/null & SRV=$!; trap "kill $SRV 2>/dev/null" EXIT; sleep 1
java -cp cls:json.jar:$AJ nl.koers.seconde.T > java.raw
grep -v "unknown\|^prices" java.raw | sed 's/ java=/ = /' | sort > java.out
# unknown pairs give no value; prices: Binance pairs in one request, Bitvavo pairs one by one, an unknown pair left out
grep -q "^unknown symbol -> null" java.raw && grep -q "^unknown Bitvavo pair -> null" java.raw && grep -q "^prices \[BTCUSDT, ETHUSDT, XRP-EUR\]" java.raw || { echo "VERSCHIL bij onbekende paren of prijzen:"; grep "unknown\|prices" java.raw; exit 1; }
node cmp.js | sed 's/ js  =/ =/' | sort > js.out
java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -Dsun.stdout.encoding=UTF-8 -cp cls:json.jar:$AJ nl.koers.seconde.BridgeT > bridge.out; node bridge-check.js < bridge.out || exit 1
if diff java.out js.out; then echo "RSI en signalen Android == app: OK"; cat java.out; else echo "VERSCHIL"; exit 1; fi
