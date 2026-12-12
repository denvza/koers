package nl.koers.seconde;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

final class Notifs {
    static final String ALARM = "prijsalarm";
    static final String WATCH = "bewaking";
    private static int next = 100;

    static void channels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        channel(ctx, ALARM, "Prijsalarm", 4);
        channel(ctx, WATCH, "Alarmbewaking", 2);
    }

    private static void channel(Context ctx, String id, String name, int importance) {
        try {
            Class<?> ch = Class.forName("android.app.NotificationChannel");
            Object c = ch.getConstructor(String.class, CharSequence.class, int.class).newInstance(id, name, importance);
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationManager.class.getMethod("createNotificationChannel", ch).invoke(nm, c);
        } catch (Exception e) { }
    }

    static Notification.Builder builder(Context ctx, String channel, String title, String text) {
        Intent open = new Intent(ctx, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(ctx)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(pi);
        if (Build.VERSION.SDK_INT >= 26) {
            try { Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, channel); } catch (Exception e) { }
        }
        return b;
    }

    static void alarm(Context ctx, String title, String text) {
        try {
            Notification n = builder(ctx, ALARM, title, text)
                    .setAutoCancel(true)
                    .setPriority(Notification.PRIORITY_HIGH)
                    .setDefaults(Notification.DEFAULT_ALL)
                    .build();
            ((NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE)).notify(next++, n);
        } catch (Exception e) { }
    }
}
