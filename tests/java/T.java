package nl.koers.seconde;
public class T {
  public static void main(String[] a) throws Exception {
    java.lang.reflect.Field f = AlarmService.class.getDeclaredField("HOSTS"); f.setAccessible(true);
    f.set(null, new String[]{"http://127.0.0.1:18765"});
    AlarmService.class.getDeclaredField("BV").set(null, "http://127.0.0.1:18765/v2");
    String[][] cases = {{"BTCUSDT","15"},{"BTCUSDT","60"},{"XRPUSDT","90"},{"PEPEUSDT","3600"},{"ETHUSDT","1"},{"BTC-EUR","1"},{"XRP-EUR","15"},{"DOT-EUR","60"},{"ETH-EUR","180"},{"SOL-USDC","3600"},{"PEPE-EUR","604800"}};
    for (String[] c : cases) System.out.println(c[0] + " " + c[1] + "s RSI14 java=" + AlarmService.rsiFor(c[0], Integer.parseInt(c[1]), 14));
    String[][] sc = {{"BTCUSDT","60","10","3"},{"SOLUSDT","15","10","3"},{"XRPUSDT","300","7","2.5"},{"PEPEUSDT","3600","10","3"},{"ETHUSDT","5","14","2"},{"DOGEUSDT","90","10","3"},{"BTC-EUR","5","10","3"},{"DOT-EUR","60","10","3"},{"XRP-EUR","180","10","3"},{"ETH-EUR","3600","7","2.5"}};
    for (String[] c : sc) { double[] r = AlarmService.sigFor(c[0], Integer.parseInt(c[1]), Integer.parseInt(c[2]), Double.parseDouble(c[3]));
      System.out.println(c[0] + " " + c[1] + "s SIG " + c[2] + "/" + c[3] + " java=" + (r == null ? "null" : (long) r[0] + " " + (int) r[1])); }
    System.out.println("unknown symbol -> " + AlarmService.rsiFor("NOPEUSDT", 60, 14));
    System.out.println("unknown Bitvavo pair -> " + AlarmService.rsiFor("NOPE-EUR", 60, 14));
    java.util.Set<String> ps = new java.util.LinkedHashSet<String>(java.util.Arrays.asList("BTCUSDT", "XRP-EUR", "NOPE-EUR", "ETHUSDT"));
    System.out.println("prices " + new java.util.TreeMap<String, Double>(AlarmService.fetch(ps)).keySet());
  }
}
