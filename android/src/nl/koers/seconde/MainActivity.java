package nl.koers.seconde;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

public class MainActivity extends Activity {
    static volatile boolean foreground;
    private WebView web;
    private boolean fullscreen;

    private void applyFullscreen() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(fullscreen
                ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                  | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                : 0);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && fullscreen) applyFullscreen();
    }

    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(window.koersBack && window.koersBack()) ? '1' : '0'", new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (v == null || !v.contains("1")) finish();
            }
        });
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int bg = Color.rgb(19, 23, 34);
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        Notifs.channels(this);
        web = new WebView(this);
        web.setBackgroundColor(bg);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "KoersApp");
        setContentView(web);
        String html;
        try {
            InputStream in = getAssets().open("index.html");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            html = out.toString("UTF-8");
        } catch (Exception e) {
            html = "<p>Kon de app niet laden.</p>";
        }
        web.loadDataWithBaseURL("https://koers.app/", html, "text/html", "UTF-8", null);
        syncService();
    }

    private void syncService() {
        Intent i = new Intent(this, AlarmService.class);
        if (AlarmService.activeCount(this) == 0) { stopService(i); return; }
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                android.content.Context.class.getMethod("startForegroundService", Intent.class).invoke(this, i);
            } else {
                startService(i);
            }
        } catch (Exception e) { }
    }

    private class Bridge {
        @JavascriptInterface
        public String getAlarms() {
            return AlarmService.prefs(MainActivity.this).getString("alarms", "");
        }

        @JavascriptInterface
        public void setAlarms(String json) {
            synchronized (AlarmService.class) {
                AlarmService.prefs(MainActivity.this).edit().putString("alarms", json).commit();
            }
            runOnUiThread(new Runnable() { public void run() { syncService(); } });
        }

        @JavascriptInterface
        public void notify(final String title, final String text) {
            Notifs.alarm(MainActivity.this, title, text);
        }

        @JavascriptInterface
        public void askNotify() {
            runOnUiThread(new Runnable() {
                public void run() {
                    if (Build.VERSION.SDK_INT >= 33
                            && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
                    }
                }
            });
        }

        @JavascriptInterface
        public void setFullscreen(final boolean on) {
            runOnUiThread(new Runnable() {
                public void run() {
                    fullscreen = on;
                    applyFullscreen();
                }
            });
        }

        @JavascriptInterface
        public boolean batteryFree() {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            return pm.isIgnoringBatteryOptimizations(getPackageName());
        }

        @JavascriptInterface
        public void askBattery() {
            runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                        i.setData(Uri.parse("package:" + getPackageName()));
                        startActivity(i);
                    } catch (Exception e) {
                        try { startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception e2) { }
                    }
                }
            });
        }
    }

    @Override protected void onPause() { super.onPause(); foreground = false; web.onPause(); }
    @Override protected void onResume() { super.onResume(); foreground = true; web.onResume(); }
    @Override protected void onDestroy() { foreground = false; web.destroy(); super.onDestroy(); }
}
