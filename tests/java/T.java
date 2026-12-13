package nl.koers.seconde;
public class T {
  public static void main(String[] a) throws Exception {
    java.lang.reflect.Field f = AlarmService.class.getDeclaredField("HOSTS"); f.setAccessible(true);
    f.set(null, new String[]{"http://127.0.0.1:18765"});
    String[][] cases = {{"BTCUSDT","15"},{"BTCUSDT","60"},{"XRPUSDT","90"},{"PEPEUSDT","3600"},{"ETHUSDT","1"}};
    for (String[] c : cases) System.out.println(c[0] + " " + c[1] + "s RSI14 java=" + AlarmService.rsiFor(c[0], Integer.parseInt(c[1]), 14));
    String[][] sc = {{"BTCUSDT","60","10","3"},{"SOLUSDT","15","10","3"},{"XRPUSDT","300","7","2.5"},{"PEPEUSDT","3600","10","3"},{"ETHUSDT","5","14","2"},{"DOGEUSDT","90","10","3"}};
    for (String[] c : sc) { double[] r = AlarmService.sigFor(c[0], Integer.parseInt(c[1]), Integer.parseInt(c[2]), Double.parseDouble(c[3]));
      System.out.println(c[0] + " " + c[1] + "s SIG " + c[2] + "/" + c[3] + " java=" + (r == null ? "null" : (long) r[0] + " " + (int) r[1])); }
    System.out.println("unknown symbol -> " + AlarmService.rsiFor("NOPEUSDT", 60, 14));
  }
}
