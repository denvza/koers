package nl.koers.seconde;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.IBinder;
import android.os.PowerManager;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Checks the saved price alarms every few seconds, also when the app is closed. */
public class AlarmService extends Service {
    static final int ID = 42;
    static String[] HOSTS = {"https://api.binance.com", "https://data-api.binance.vision"};
    private long lastRsi;
    private volatile boolean running;
    private Thread worker;
    private PowerManager.WakeLock lock;
    private int shownCount = -1;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("koers", MODE_PRIVATE); }

    static int activeCount(Context c) {
        try {
            JSONArray a = new JSONArray(prefs(c).getString("alarms", "[]"));
            int n = 0;
            for (int i = 0; i < a.length(); i++) if (!isFired(a.getJSONObject(i))) n++;
            return n;
        } catch (Exception e) { return 0; }
    }

    static boolean isFired(JSONObject o) { return o.has("fired") && !o.isNull("fired") && o.optLong("fired", 0) > 0; }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notifs.channels(this);
        startForeground(ID, watchNotification(activeCount(this)));
        if (worker == null) {
            running = true;
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "koers:alarm");
            lock.acquire();
            worker = new Thread(new Runnable() { public void run() { loop(); } }, "alarm");
            worker.start();
        }
        return START_STICKY;
    }

    private Notification watchNotification(int n) {
        String text = n == 1 ? "1 alarm wordt bewaakt, ook als de app dicht is" : n + " alarmen worden bewaakt, ook als de app dicht is";
        return Notifs.builder(this, Notifs.WATCH, "Alarm actief", text).setOngoing(true).build();
    }

    private void loop() {
        while (running) {
            try {
                JSONArray a;
                synchronized (AlarmService.class) { a = new JSONArray(prefs(this).getString("alarms", "[]")); }
                Set<String> syms = new LinkedHashSet<String>();
                for (int i = 0; i < a.length(); i++) {
                    JSONObject o = a.getJSONObject(i);
                    if (!isFired(o)) syms.add(o.getString("s"));
                }
                if (syms.isEmpty()) { stopSelf(); break; }
                int n = activeCount(this);
                if (n != shownCount) {
                    shownCount = n;
                    ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(ID, watchNotification(n));
                }
                // while the app is on screen it checks the alarms itself
                if (!MainActivity.foreground) check(syms);
            } catch (Exception e) { }
            try { Thread.sleep(5000); } catch (InterruptedException e) { break; }
        }
    }

    private void check(Set<String> syms) throws Exception {
        // RSI alarms need candles, so they are checked every 15 seconds instead of every 5
        Map<String, Double> rsi = new HashMap<String, Double>();
        Map<String, double[]> sig = new HashMap<String, double[]>();
        if (System.currentTimeMillis() - lastRsi >= 14000) {
            lastRsi = System.currentTimeMillis();
            JSONArray a0;
            synchronized (AlarmService.class) { a0 = new JSONArray(prefs(this).getString("alarms", "[]")); }
            for (int i = 0; i < a0.length(); i++) {
                JSONObject o = a0.getJSONObject(i);
                if (isFired(o)) continue;
                if ("sig".equals(o.optString("k"))) {
                    String key = sigKey(o);
                    if (!sig.containsKey(key)) sig.put(key, sigFor(o.getString("s"), o.getInt("iv"), o.optInt("atr", 10), o.optDouble("mult", 3)));
                    continue;
                }
                if (!"rsi".equals(o.optString("k"))) continue;
                String key = rsiKey(o);
                if (!rsi.containsKey(key)) rsi.put(key, rsiFor(o.getString("s"), o.getInt("iv"), o.optInt("len", 14)));
            }
        }
        Map<String, Double> prices = fetch(syms);
        if (prices.isEmpty() && rsi.isEmpty() && sig.isEmpty()) return;
        synchronized (AlarmService.class) {
            JSONArray a = new JSONArray(prefs(this).getString("alarms", "[]"));
            boolean changed = false;
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                if (isFired(o)) continue;
                if ("sig".equals(o.optString("k"))) {
                    // signal alarms stay active: they notify on every new LONG or SHORT
                    double[] st = sig.get(sigKey(o));
                    if (st != null && o.optInt("v", 1) < 2) {
                        // first check after the update to TradingView's formula: only record the latest signal, no message
                        o.put("v", 2);
                        if (st[0] > 0) { o.put("last", (long) Math.max(st[0], o.optDouble("last", 0))); o.put("lastSide", (int) st[1]); }
                        changed = true;
                        continue;
                    }
                    if (st == null || st[0] <= o.optDouble("last", 0)) continue;
                    o.put("last", (long) st[0]);
                    o.put("lastSide", (int) st[1]);
                    changed = true;
                    String side = st[1] > 0 ? "LONG" : "SHORT";
                    Notifs.alarm(this, side + "-signaal " + o.getString("s"), side + "-signaal " + o.getString("s") + " (" + o.optString("lab")
                            + ", Supertrend " + o.optInt("atr", 10) + " " + num(o.optDouble("mult", 3), o.optDouble("mult", 3) == Math.floor(o.optDouble("mult", 3)) ? 0 : 1) + ")");
                    continue;
                }
                boolean isRsi = "rsi".equals(o.optString("k"));
                Double now = isRsi ? rsi.get(rsiKey(o)) : prices.get(o.getString("s"));
                if (now == null) continue;
                double p = o.getDouble("p");
                boolean up = o.getBoolean("up");
                if (isRsi && (up ? now >= p : now <= p)) {
                    o.put("fired", System.currentTimeMillis());
                    changed = true;
                    String lv = p == Math.floor(p) ? num(p, 0) : num(p, 1);
                    String msg = o.getString("s") + " RSI " + o.optInt("len", 14) + " (" + o.optString("lab") + ") is "
                            + (up ? "boven " : "onder ") + lv + " gekomen (nu " + num(now, 1) + ")";
                    Notifs.alarm(this, "RSI-alarm " + o.getString("s"), msg);
                    continue;
                }
                if (isRsi) continue;
                if (up ? now >= p : now <= p) {
                    o.put("fired", System.currentTimeMillis());
                    changed = true;
                    int d = o.optInt("d", 2);
                    String msg = o.getString("s") + " is " + (up ? "boven " : "onder ") + num(p, d) + " gekomen (nu " + num(now, d) + ")";
                    Notifs.alarm(this, "Prijsalarm " + o.getString("s"), msg);
                }
            }
            if (changed) prefs(this).edit().putString("alarms", a.toString()).commit();
        }
    }

    private static String rsiKey(JSONObject o) {
        return o.optString("s") + "|" + o.optInt("iv") + "|" + o.optInt("len", 14);
    }

    private static String sigKey(JSONObject o) {
        return o.optString("s") + "|" + o.optInt("iv") + "|" + o.optInt("atr", 10) + "|" + o.optDouble("mult", 3);
    }

    /** Candles [t, close, high, low] for any interval; custom intervals are built from 1s candles, as in the app. */
    static List<double[]> candles(String sym, int iv, int need) {
        String nat = null;
        for (int i = 0; i < NAT.length; i++) if (NAT[i] == iv) nat = NAT_S[i];
        if (nat != null) return klines(sym, nat, Math.min(1000, need), 0);
        List<double[]> all = new ArrayList<double[]>();
        long end = 0;
        for (int pg = 0; pg < 8; pg++) {
            List<double[]> r = klines(sym, "1s", 1000, end);
            if (r == null || r.isEmpty()) break;
            all.addAll(0, r);
            end = (long) r.get(0)[0] - 1;
            if ((all.get(all.size() - 1)[0] - all.get(0)[0]) / 1000.0 / iv >= need) break;
        }
        return aggregate(all, iv);
    }

    /** Latest Supertrend flip on a closed candle: {time, +1 long / -1 short}; {0, 0} if none; null without data. Same as sigScan in the app. */
    static double[] sigFor(String sym, int iv, int n, double m) {
        List<double[]> src = candles(sym, iv, n * 6 + 50);
        return sigScan(src, n, m);
    }

    /** As sigScan in the app: a flip only counts when a second run that starts k candles later finds it at the same candle
     *  (the first flip of a limited window can be an artefact of where the window begins). */
    static double[] sigScan(List<double[]> src, int n, double m) {
        if (src == null || src.size() < n + 3) return null;
        int k = Math.min(n * 3, src.size() / 3);
        int[] A = supertrend(src, n, m), B = supertrend(src.subList(k, src.size()), n, m);
        for (int i = src.size() - 2; i > k + n; i--)
            if (A[i] != 0 && A[i - 1] != 0 && A[i] != A[i - 1])
                return B[i - k] == A[i] && B[i - k - 1] == A[i - 1] ? new double[]{src.get(i)[0], A[i]} : new double[]{0, 0};
        return new double[]{0, 0};
    }

    static int[] supertrend(List<double[]> src, int n, double m) {
        int N = src.size();
        double[] atr = new double[N];
        boolean[] has = new boolean[N];
        double a = 0, sum = 0;
        for (int i = 0; i < N; i++) {
            double[] b = src.get(i);
            double pc = i > 0 ? src.get(i - 1)[1] : b[1];
            double tr = Math.max(b[2] - b[3], Math.max(Math.abs(b[2] - pc), Math.abs(b[3] - pc)));
            if (i < n) { sum += tr; if (i == n - 1) { a = sum / n; atr[i] = a; has[i] = true; } }
            else { a = (a * (n - 1) + tr) / n; atr[i] = a; has[i] = true; }
        }
        int[] dir = new int[N];
        // same as TradingView's ta.supertrend and the app (see supertrend() in app.html)
        Double lo = null, hi = null;
        int d = 0;
        for (int i = 0; i < N; i++) {
            if (!has[i]) continue;
            double[] b = src.get(i);
            double hl2 = (b[2] + b[3]) / 2, pc = i > 0 ? src.get(i - 1)[1] : b[1];
            double plo = lo == null ? 0 : lo, phi = hi == null ? 0 : hi;
            double l = hl2 - m * atr[i] > plo || pc < plo ? hl2 - m * atr[i] : plo;
            double u = hl2 + m * atr[i] < phi || pc > phi ? hl2 + m * atr[i] : phi;
            if (lo == null) d = -1;
            else if (d == -1) d = b[1] > u ? 1 : -1;
            else d = b[1] < l ? -1 : 1;
            lo = l; hi = u;
            dir[i] = d;
        }
        return dir;
    }

    private static final int[] NAT = {60, 180, 300, 900, 1800, 3600, 7200, 14400, 43200, 86400, 604800};
    private static final String[] NAT_S = {"1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "12h", "1d", "1w"};

    /** RSI (Wilder) of the latest candle, the same way the app computes it. Null when there is too little data. */
    static Double rsiFor(String sym, int iv, int len) {
        String nat = null;
        for (int i = 0; i < NAT.length; i++) if (NAT[i] == iv) nat = NAT_S[i];
        int need = len * 4 + 2;
        List<double[]> rows;
        if (nat != null) {
            rows = klines(sym, nat, Math.min(1000, Math.max(need, len * 10)), 0);
            if (rows == null) return null;
        } else {
            List<double[]> all = new ArrayList<double[]>();
            long end = 0;
            for (int pg = 0; pg < 8; pg++) {
                List<double[]> r = klines(sym, "1s", 1000, end);
                if (r == null || r.isEmpty()) break;
                all.addAll(0, r);
                end = (long) r.get(0)[0] - 1;
                if ((all.get(all.size() - 1)[0] - all.get(0)[0]) / 1000.0 / iv >= need) break;
            }
            rows = aggregate(all, iv);
        }
        return rsi(rows, len);
    }

    static List<double[]> aggregate(List<double[]> rows, int iv) {
        long ms = iv * 1000L;
        List<double[]> out = new ArrayList<double[]>();
        for (double[] b : rows) {
            double t = Math.floor(b[0] / ms) * ms;
            double[] last = out.isEmpty() ? null : out.get(out.size() - 1);
            if (last != null && last[0] == t) { last[1] = b[1]; last[2] = Math.max(last[2], b[2]); last[3] = Math.min(last[3], b[3]); }
            else out.add(new double[]{t, b[1], b[2], b[3]});
        }
        return out;
    }

    static Double rsi(List<double[]> src, int n) {
        if (src.size() < n + 1) return null;
        double ag = 0, al = 0, out = 50;
        for (int i = 1; i < src.size(); i++) {
            double ch = src.get(i)[1] - src.get(i - 1)[1], g = Math.max(ch, 0), l = Math.max(-ch, 0);
            if (i <= n) { ag += g / n; al += l / n; if (i < n) continue; }
            else { ag = (ag * (n - 1) + g) / n; al = (al * (n - 1) + l) / n; }
            out = al == 0 ? (ag == 0 ? 50 : 100) : 100 - 100 / (1 + ag / al);
        }
        return out;
    }

    /** [openTime, close, high, low] per candle, oldest first. */
    static List<double[]> klines(String sym, String interval, int limit, long end) {
        String body = get("/api/v3/klines?symbol=" + sym + "&interval=" + interval + "&limit=" + limit + (end > 0 ? "&endTime=" + end : ""));
        if (body == null) return null;
        try {
            JSONArray arr = new JSONArray(body);
            List<double[]> out = new ArrayList<double[]>();
            for (int i = 0; i < arr.length(); i++) {
                JSONArray k = arr.getJSONArray(i);
                out.add(new double[]{k.getLong(0), Double.parseDouble(k.getString(4)), Double.parseDouble(k.getString(2)), Double.parseDouble(k.getString(3))});
            }
            return out;
        } catch (Exception e) { return null; }
    }

    static String get(String path) {
        for (String host : HOSTS) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(host + path).openConnection();
                c.setConnectTimeout(4000);
                c.setReadTimeout(6000);
                if (c.getResponseCode() != 200) { c.disconnect(); continue; }
                InputStream in = c.getInputStream();
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                int n;
                while ((n = in.read(b)) > 0) buf.write(b, 0, n);
                in.close();
                c.disconnect();
                return buf.toString("UTF-8");
            } catch (Exception e) { }
        }
        return null;
    }

    private static String num(double v, int d) {
        return String.format(new Locale("nl", "NL"), "%,." + d + "f", v);
    }

    private static Map<String, Double> fetch(Set<String> syms) {
        Map<String, Double> out = new HashMap<String, Double>();
        StringBuilder q = new StringBuilder("[");
        for (String s : syms) { if (q.length() > 1) q.append(','); q.append('"').append(s).append('"'); }
        q.append(']');
        for (String host : HOSTS) {
            try {
                URL url = new URL(host + "/api/v3/ticker/price?symbols=" + URLEncoder.encode(q.toString(), "UTF-8"));
                HttpURLConnection c = (HttpURLConnection) url.openConnection();
                c.setConnectTimeout(4000);
                c.setReadTimeout(4000);
                if (c.getResponseCode() != 200) { c.disconnect(); continue; }
                InputStream in = c.getInputStream();
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] b = new byte[4096];
                int n;
                while ((n = in.read(b)) > 0) buf.write(b, 0, n);
                in.close();
                c.disconnect();
                JSONArray arr = new JSONArray(buf.toString("UTF-8"));
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.getJSONObject(i);
                    out.put(o.getString("symbol"), Double.parseDouble(o.getString("price")));
                }
                return out;
            } catch (Exception e) { }
        }
        return out;
    }

    @Override
    public void onDestroy() {
        running = false;
        if (worker != null) worker.interrupt();
        worker = null;
        if (lock != null && lock.isHeld()) lock.release();
        super.onDestroy();
    }
}
