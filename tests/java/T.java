package nl.koers.seconde;
public class T {
  public static void main(String[] a) throws Exception {
    java.lang.reflect.Field f = AlarmService.class.getDeclaredField("HOSTS"); f.setAccessible(true);
    f.set(null, new String[]{"http://127.0.0.1:18765"});
    String[][] cases = {{"BTCUSDT","15"},{"BTCUSDT","60"},{"XRPUSDT","90"},{"PEPEUSDT","3600"},{"ETHUSDT","1"}};
    for (String[] c : cases) System.out.println(c[0] + " " + c[1] + "s RSI14 java=" + AlarmService.rsiFor(c[0], Integer.parseInt(c[1]), 14));
    System.out.println("unknown symbol -> " + AlarmService.rsiFor("NOPEUSDT", 60, 14));
  }
}
