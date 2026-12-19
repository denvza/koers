# Koers per seconde

Gratis Android-app (en losse webpagina) die crypto-koersen **per seconde** laat zien, met kaarsengrafieken, indicatoren, tekentools en alarmen die ook werken als de app dicht is.

- Live koersdata van de openbare marktdata van **Binance** of **Bitvavo** (kies in het menu; geen account of API-sleutel nodig)
- Grafieken met [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache 2.0)
- Eén HTML-bestand voor de hele app; de Android-app is daar een dun omhulsel omheen

> Dit project is niet verbonden aan TradingView, Binance of Bitvavo. Geen beleggingsadvies.

## Functies

**Grafiek**
- Kaarsen of lijn, met volume
- Intervallen van 1 seconde tot 1 week, plus eigen intervallen (1–299 seconden)
- Instelbare tijdlijn (5 minuten tot 1 jaar), met automatisch bijladen van oudere data
- Aftelklok tot de huidige kaars sluit
- Juiste decimalen per munt (ook bij PEPE en SHIB)
- Staand en liggend; liggend met zijbalk, en een volledig-scherm-modus

**Indicatoren** (live per seconde berekend)
- Twee MA's (EMA of SMA), VWAP, Bollinger Bands, RSI, MACD
- Alles in te stellen en los aan of uit te zetten

**Signalen en trend**
- Long/Short-signalen (Supertrend, precies volgens de formule van TradingView): een LONG- of SHORT-pijl als de trend omslaat op een gesloten kaars, met een vak voor instap, stop-loss (rood) en TP1/TP2 (groen), en het resultaat in R. De legenda toont hoe de signalen het in de getoonde grafiek deden (aantal trades, winstpercentage, totaal R)
- Trendlint: Hull-gemiddelde, groen als hij stijgt en rood als hij daalt, met ATR-banden
- Tijdframe-tabel: trend (EMA 20/50) en RSI op 1m, 5m, 15m, 1h, 4h en 1D, plus de volatiliteit
- **Long/Short-paneel** (knop L/S):
  - Trend en RSI op 1h, 4h en 1D (Bullish/Bearish/Neutral)
  - Positionering: long/short-ratio, funding rate en of de open interest stijgt of daalt (Binance Futures, met Bybit als reserve)
  - Bias: Long, Short of Neutral, met de redenen erbij
  - Long-idee en short-idee: boven/onder welk niveau (hoogste/laagste koers van 24 uur), met een stop van 1,5 × ATR, in $ en €
  - Met één tik een alarm op een niveau, of de niveaus als lijnen in de grafiek
- Dit is geen beleggingsadvies: signalen geven geen garantie

**Tekenen**
- Trendlijnen, horizontale en verticale lijnen, Fibonacci retracement
- Opgeslagen per munt; ze blijven op hun plek als je het interval wisselt

**Alarmen**
- Prijsalarm (boven of onder een prijs)
- RSI-alarm (RSI boven of onder een niveau, op een gekozen interval)
- Signaal-alarm: een melding bij elk nieuw LONG- of SHORT-signaal van een munt op een interval (een omslag telt pas als hij ook in een tweede, later beginnende berekening op dezelfde kaars valt, zodat het begin van de opgehaalde geschiedenis geen nep-signalen geeft)
- Alarmen op de RSI of op signalen kunnen pas als de koers na het openen is bijgewerkt, niet op een bewaarde grafiek
- De alarmlijst toont live hoe ver de koers nog van een prijsalarm af is
- In de Android-app ook als de app dicht is: een achtergronddienst controleert prijzen elke 5 seconden, en de RSI en signalen elke 15 seconden

**Volglijst**
- 14 bekende munten, en elke andere munt die op Binance in USDT of EUR verhandeld wordt is toe te voegen
- Bron Bitvavo (Nederlandse beurs): de lijst toont de euro-markten (of USDC); paren uit beide beurzen kunnen naast elkaar in de lijst staan, en elk paar blijft bij zijn eigen beurs

**Bitvavo als bron**
- Bitvavo kent geen kaarsen per seconde: die worden opgebouwd uit de losse transacties (live via de stream); een seconde zonder transactie is een vlakke kaars, zodat de grafiek elke seconde doorloopt
- Minuutkaarsen en groter komen van Bitvavo; minuten zonder handel (die Bitvavo weglaat) worden aangevuld; 3 minuten wordt gebouwd uit 1 minuut
- Volglijst via de 24-uursticker die Bitvavo elke seconde stuurt; is de stream geblokkeerd, dan vraagt de app de koersen op
- Prijs-, RSI- en signaal-alarmen werken ook op Bitvavo-paren, ook op de achtergrond in Android (zelfde berekening als in de app)
- Het L/S-paneel gebruikt altijd Binance Futures (Bitvavo heeft geen futures)
- Standaardlijst in USDT of EUR, plus losse paren zoals XRP/EUR, XRP/BTC of SOL/USDC (typ `XRP/EUR`, `XRP EUR` of `XRPEUR`). Valuta's: USDT, USDC, FDUSD, EUR, TRY, BRL, JPY, BTC, ETH, BNB

**Betrouwbaarheid**
- Onthoudt de laatste 6 grafieken: die staan er direct bij het openen, ook zonder internet (met de tijd erbij), en worden daarna bijgewerkt
- Probeert opnieuw als er geen internet is
- Vult gaten in de grafiek op na een onderbreking of na terugkomen uit de achtergrond
- Valt terug op gewone HTTP-verzoeken als de live-stream geblokkeerd is

## Mappen

| Map | Inhoud |
| --- | --- |
| `web/app.html` | De hele app: HTML, CSS en JavaScript |
| `web/vendor/` | Lightweight Charts v5.3.0 (standalone build) en de licentie daarvan |
| `android/` | Android-omhulsel: `MainActivity` (WebView), `AlarmService` (alarmen op de achtergrond), `Notifs` (meldingen), iconen |
| `scripts/` | Bouwscripts |
| `tests/` | Automatische tests met een nagebootste Binance en Bitvavo |

## Bouwen

**Webversie** (één bestand, werkt in elke browser):

```bash
python3 scripts/build-html.py     # → dist/koers-per-seconde.html
```

**Android-app** (zonder Gradle of Android Studio; op Debian/Ubuntu):

```bash
sudo apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
export KPS_KEYSTORE=/pad/naar/key.jks      # alias: koers
export KPS_KEYSTORE_PASS=...               # wachtwoord van de keystore
scripts/build-apk.sh                       # → dist/KoersPerSeconde.apk
```

Verhoog bij een nieuwe versie `versionCode` en `versionName` in `android/AndroidManifest.xml`.

De keystore staat **niet** in deze repository. Bewaar hem goed: Android installeert een update alleen over de bestaande app als hij met dezelfde sleutel is ondertekend. Een nieuwe sleutel maken kan met:

```bash
keytool -genkeypair -keystore key.jks -alias koers -keyalg RSA -keysize 2048 -validity 10000
```

(Met een nieuwe sleutel moet de oude app eerst verwijderd worden.)

Iconen opnieuw maken: `node scripts/make-icons.js android` (Playwright nodig).

## Testen

De tests draaien de app in Chromium via Playwright, met een realistische nagebootste Binance (`tests/mock.js`: echte prijsniveaus en decimalen per munt, live updates per seconde). Er is geen internet nodig.

```bash
npm install playwright && npx playwright install chromium   # eenmalig
python3 scripts/build-html.py
tests/all.sh          # alle tests, met samenvatting
tests/java/run.sh     # controleert dat de Android-dienst precies dezelfde RSI berekent als de app
```

Wat er getest wordt:
- Alle 14 munten in staand en liggend formaat, en BTC/XRP/PEPE op alle intervallen van 1s tot 1W: geen fouten, juiste decimalen, legenda niet over de prijsas, grafiek groot genoeg
- Alle schermen in beide standen, volledig scherm, de Android-terugknop, draaien tijdens gebruik
- Opstarten zonder internet, geblokkeerde live-stream, wegvallende verbinding
- Kapotte opgeslagen instellingen, munten die niet bestaan
- Heel snel wisselen van munt en interval tijdens het laden
- Prijs-, RSI- en signaal-alarmen, Long/Short-signalen, trendlint, tijdframe-tabel, indicatoren, tekenen, volglijst
- Losse paren toevoegen, openen, verwijderen en bewaren, ook na wisselen van valuta
- Long/Short-paneel met 8 munten en situaties (ook PEPE/SHIB met 1000-contract, munt zonder futures, Binance Futures of beide servers geblokkeerd, offline, via de Android-koppeling) en smalle schermen tot 320 px
- Indicatoren (EMA, SMA, RSI, Bollinger, MACD, ATR, Hull MA) gelijk aan pandas-ta, en de Supertrend gelijk aan de TradingView-formule (`tests/reference/run.sh`)
- Uren open: 14.400 kaarsen in het geheugen blijft licht genoeg voor een trage telefoon (`tests/soak.js`), en een duurtest van 45 minuten met wisselen, wegvallende verbinding en offline (`tests/endurance.js`) houdt geheugen en verbindingen stabiel
- De Android-dienst berekent RSI en signalen precies hetzelfde als de app (`tests/java/run.sh`), ook voor Bitvavo-paren (seconden uit transacties, ontbrekende minuten, 3m, week)
- Bitvavo als bron: grafiek per seconde uit transacties, intervallen zonder gaten, volglijst, zoeken, alarmen, gemengde lijst, geblokkeerde stream, onbekend paar (`tests/bv.js`)
- Alle schermen en panelen op 5 schermformaten (`tests/layout.js`), en een geblokkeerde live-verbinding (`tests/wsblock.js`)
- Geen herhaalde signalen in een meeschuivend venster, oude signaal-alarmen blijven stil na de formule-update, geen alarm op een bewaarde koers, verdwenen paren, korte muntnamen zoals T (`tests/review.js`)

Niet automatisch getest: de echte Android-meldingen, de achtergronddienst en volledig scherm op een telefoon.

## Licenties

- TradingView Lightweight Charts™: Apache License 2.0, zie `web/vendor/LICENSE-lightweight-charts.txt`. Het TradingView-logo in de grafiek blijft staan, zoals de licentie vraagt.
- Koersdata: openbare marktdata-API's van Binance en Bitvavo; zie hun gebruiksvoorwaarden.
