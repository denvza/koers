#!/bin/bash
# Builds and signs dist/KoersPerSeconde.apk without Gradle.
# Needs (Debian/Ubuntu): aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk (javac)
#   sudo apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
# Signing: set KPS_KEYSTORE (path to your .jks) and KPS_KEYSTORE_PASS. Keep the keystore private and backed up:
# Android only installs updates that are signed with the same key. The keystore alias must be "koers".
set -euo pipefail
cd "$(dirname "$0")/.."
AJ=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
: "${KPS_KEYSTORE:?Zet KPS_KEYSTORE op het pad van je keystore (.jks)}"
: "${KPS_KEYSTORE_PASS:?Zet KPS_KEYSTORE_PASS op het wachtwoord van je keystore}"
python3 scripts/build-html.py
B=build/apk; rm -rf $B; mkdir -p $B/assets $B/gen
cp dist/koers-per-seconde.html $B/assets/index.html
cp web/vendor/LICENSE-lightweight-charts.txt $B/assets/LIGHTWEIGHT-CHARTS-LICENSE.txt
aapt package -f -m -J $B/gen -M android/AndroidManifest.xml -S android/res -A $B/assets -I "$AJ" -F $B/res.apk
javac -source 8 -target 8 -nowarn -bootclasspath "$AJ" -classpath "$AJ" -d $B/classes $(find android/src $B/gen -name '*.java')
dalvik-exchange --dex --output=$B/classes.dex $B/classes
cp $B/res.apk $B/unsigned.apk; (cd $B && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 $B/unsigned.apk $B/aligned.apk
apksigner sign --ks "$KPS_KEYSTORE" --ks-key-alias koers --ks-pass env:KPS_KEYSTORE_PASS --out dist/KoersPerSeconde.apk $B/aligned.apk
apksigner verify dist/KoersPerSeconde.apk
echo "klaar: dist/KoersPerSeconde.apk ($(grep -o 'versionName="[^"]*"' android/AndroidManifest.xml))"
