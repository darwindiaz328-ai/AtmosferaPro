package com.atmosferapro.meteo;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.util.Locale;

public class WeatherAlertNotifier {

    public static final String CHANNEL_ID = "atmosfera_weather_alerts";
    private static final String CHANNEL_NAME = "Alertas Meteorológicas";
    private static final long ALERT_COOLDOWN_MS = 3L * 60L * 60L * 1000L; // 3 horas

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Avisos tempranos de tormentas, lluvias intensas, ráfagas fuertes y cambios bruscos de presión.");
        channel.enableVibration(true);
        nm.createNotificationChannel(channel);
    }

    public static boolean hasPermission(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return true;
        }
        return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
    }

    public static void maybeNotifySevereWeather(
            Context context,
            String city,
            int wmoCode,
            double precipMm,
            double gustKmh,
            double apparentC,
            double delta3h,
            int next2hRainProb,
            double next2hRainMm
    ) {
        SharedPreferences prefs = context.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean("alertsEnabled", true)) return;
        if (!hasPermission(context)) return;

        String key = null;
        String title = null;
        String body = null;
        int notifId = 2001;

        if (wmoCode >= 95) {
            key = "storm";
            title = "Tormenta eléctrica en " + city;
            body = String.format(Locale.US, "Actividad convectiva activa con ráfagas de hasta %.0f km/h. Toma precauciones.", gustKmh);
            notifId = 2001;
        } else if (precipMm >= 6.0 || wmoCode == 65 || wmoCode == 82) {
            key = "heavy_rain";
            title = "Lluvia intensa en " + city;
            body = String.format(Locale.US, "Precipitación significativa (%.1f mm/h). Posibles acumulaciones rápidas en vía.", precipMm);
            notifId = 2002;
        } else if (gustKmh >= 55.0) {
            key = "wind";
            title = "Ráfagas fuertes en " + city;
            body = String.format(Locale.US, "Viento con ráfagas de %.0f km/h. Asegura objetos expuestos.", gustKmh);
            notifId = 2003;
        } else if (apparentC >= 39.0) {
            key = "heat";
            title = "Calor extremo en " + city;
            body = String.format(Locale.US, "Sensación térmica de %.1f °C. Mantén hidratación y evita exposición directa.", apparentC);
            notifId = 2004;
        } else if (delta3h <= -3.5) {
            key = "pressure_drop";
            title = "Caída brusca de presión en " + city;
            body = String.format(Locale.US, "Descenso barométrico de %.1f hPa en 3 h. Posible ingreso frontal o tormenta.", delta3h);
            notifId = 2005;
        } else if (next2hRainProb >= 75 && next2hRainMm >= 1.5 && precipMm < 0.5) {
            key = "rain_soon";
            title = "Lluvia próxima en " + city;
            body = String.format(Locale.US, "%d%% de probabilidad en las próximas 2 horas (acumulado estimado %.1f mm).", next2hRainProb, next2hRainMm);
            notifId = 2006;
        }

        if (key == null) return;

        long nowMs = System.currentTimeMillis();
        String lastKey = prefs.getString("lastAlertKey", "");
        long lastTimeMs = prefs.getLong("lastAlertTimeMs", 0L);
        if (key.equals(lastKey) && (nowMs - lastTimeMs) < ALERT_COOLDOWN_MS) {
            return;
        }

        prefs.edit()
                .putString("lastAlertKey", key)
                .putLong("lastAlertTimeMs", nowMs)
                .apply();

        dispatchNotification(context, notifId, title, body);
    }

    public static void sendTestNotification(Context context, String city) {
        if (!hasPermission(context)) return;
        String zone = (city != null && !city.isEmpty()) ? city : "tu zona";
        dispatchNotification(
                context,
                2099,
                "Alertas activas en " + zone,
                "AtmósferaPro v2.0 monitoreará tormentas, lluvias intensas, ráfagas y caídas de presión con WorkManager."
        );
    }

    public static void clearAll(Context context) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancelAll();
        }
    }

    private static void dispatchNotification(Context context, int id, String title, String body) {
        ensureChannel(context);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent contentIntent = PendingIntent.getActivity(context, id, openIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setOngoing(false)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .setContentIntent(contentIntent);

        nm.notify(id, builder.build());
    }
}
