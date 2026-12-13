package nl.koers.seconde;
/** Tests the app's native fetch for the Long/Short panel (MainActivity.fetchAllowed + callbackJs) against the local mock server. */
public class BridgeT {
  public static void main(String[] a) throws Exception {
    String H = "http://127.0.0.1:18765/";
    MainActivity.ALLOWED = new String[]{H};
    String[] urls = {H + "fapi/v1/premiumIndex?symbol=BTCUSDT", H + "fapi/v1/premiumIndex?symbol=NOPEUSDT", H + "v5/market/tickers?category=linear&symbol=SHIB1000USDT",
      "https://evil.example.com/steal", "http://127.0.0.1:1/closed"};
    for (int i = 0; i < urls.length; i++) System.out.println(MainActivity.callbackJs("g" + i, MainActivity.fetchAllowed(urls[i])));
    // a body with characters that must survive the trip into JavaScript
    System.out.println(MainActivity.callbackJs("q\"'</script>", new Object[]{200, "{\"a\":\"line\u2028sep \\\" quote </script> \u00e9 \ud83d\ude00\"}"}));
  }
}
