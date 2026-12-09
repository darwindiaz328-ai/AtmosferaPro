package com.atmosferapro.meteo;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.widget.RemoteViews;

public class WeatherWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "AtmosferaProWidget";
    public static final String ACTION_WIDGET_REFRESH = "com.atmosferapro.meteo.ACTION_WIDGET_REFRESH";
    private static final long REFRESH_INTERVAL_MS = 10L * 60L * 1000L; // 10 minutos

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        scheduleAllRefresh(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelAlarmRefresh(context);
        WeatherSyncWorker.cancelPeriodicIfUnused(context);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidgetView(context, appWidgetManager, appWidgetId);
        }
        scheduleAllRefresh(context);
        WeatherSyncWorker.enqueueImmediate(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_WIDGET_REFRESH.equals(action)) {
            WeatherSyncWorker.enqueueImmediate(context);
        } else if (Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            refreshAllWidgets(context, false);
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            if (prefs.getBoolean("alertsEnabled", true) || hasActiveWidgets(context)) {
                WeatherSyncWorker.schedulePeriodic(context);
            }
        }
    }

    public static boolean hasActiveWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return false;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, WeatherWidgetProvider.class));
        return ids != null && ids.length > 0;
    }

    private static PendingIntent getRefreshPendingIntent(Context context) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        Intent intent = new Intent(context, WeatherWidgetProvider.class);
        intent.setAction(ACTION_WIDGET_REFRESH);
        return PendingIntent.getBroadcast(context, 1, intent, flags);
    }

    public static void scheduleAllRefresh(Context context) {
        WeatherSyncWorker.schedulePeriodic(context);
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = getRefreshPendingIntent(context);
        // ELAPSED_REALTIME (sin WAKEUP): dispara en segundo plano cuando el equipo está despierto, cuidando la batería
        am.setInexactRepeating(
                AlarmManager.ELAPSED_REALTIME,
                SystemClock.elapsedRealtime() + REFRESH_INTERVAL_MS,
                REFRESH_INTERVAL_MS,
                pi
        );
    }

    public static void cancelAlarmRefresh(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        am.cancel(getRefreshPendingIntent(context));
    }

    public static void refreshAllWidgets(Context context, boolean fetchRemote) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, WeatherWidgetProvider.class));
        for (int id : ids) {
            updateAppWidgetView(context, manager, id);
        }
        if (ids.length > 0) {
            scheduleAllRefresh(context);
            if (fetchRemote) {
                WeatherSyncWorker.enqueueImmediate(context);
            }
        }
    }

    private static void updateAppWidgetView(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_weather);

        String city = prefs.getString("city", "AtmósferaPro");
        String temp = prefs.getString("temp", "--");
        String unit = prefs.getString("unit", "°C");
        String condition = prefs.getString("condition", "Toca para sincronizar");
        String feelsLike = prefs.getString("feelsLike", "");
        String maxTemp = prefs.getString("maxTemp", "↑ Máx --");
        String minTemp = prefs.getString("minTemp", "↓ Mín --");
        String humidity = prefs.getString("humidity", "--%");
        String clouds = prefs.getString("clouds", "Nubes --%");
        String windSpeed = prefs.getString("windSpeed", "-- km/h");
        String windDir = prefs.getString("windDir", "VIENTO");
        String windGust = prefs.getString("windGust", "");
        String pressure = prefs.getString("pressure", "-- hPa");
        String pressureTrend = prefs.getString("pressureTrend", "Estable");
        String confidence = prefs.getString("confidence", "85%");
        String iconKey = prefs.getString("iconKey", "partly-cloudy");
        int isDay = prefs.getInt("isDay", 1);

        views.setTextViewText(R.id.widget_city, city);
        views.setTextViewText(R.id.widget_temp, temp);
        views.setTextViewText(R.id.widget_unit, unit);
        views.setTextViewText(R.id.widget_condition, condition);
        views.setTextViewText(R.id.widget_feels, feelsLike);
        views.setTextViewText(R.id.widget_max, maxTemp);
        views.setTextViewText(R.id.widget_min, minTemp);
        views.setTextViewText(R.id.widget_conf, confidence);

        views.setTextViewText(R.id.widget_humidity_val, humidity);
        views.setTextViewText(R.id.widget_clouds_sub, clouds);
        views.setTextViewText(R.id.widget_wind_lbl, windDir);
        views.setTextViewText(R.id.widget_wind_val, windSpeed);
        views.setTextViewText(R.id.widget_wind_gust, windGust);
        views.setTextViewText(R.id.widget_pressure_val, pressure);
        views.setTextViewText(R.id.widget_pressure_sub, pressureTrend);
        views.setImageViewResource(R.id.widget_icon, resolveIconRes(iconKey, isDay));

        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(context, 0, openAppIntent, flags);
        views.setOnClickPendingIntent(R.id.widget_root, openPending);
        views.setOnClickPendingIntent(R.id.widget_refresh_btn, getRefreshPendingIntent(context));

        manager.updateAppWidget(appWidgetId, views);
    }

    private static int resolveIconRes(String iconKey, int isDay) {
        if ("sun".equals(iconKey)) {
            return isDay == 1 ? R.drawable.ic_wx_sun : R.drawable.ic_wx_moon;
        }
        if ("partly-cloudy".equals(iconKey)) {
            return R.drawable.ic_wx_partly;
        }
        if ("cloud".equals(iconKey)) {
            return R.drawable.ic_wx_cloud;
        }
        if ("fog".equals(iconKey)) {
            return R.drawable.ic_wx_fog;
        }
        if ("drizzle".equals(iconKey) || "rain".equals(iconKey)) {
            return R.drawable.ic_wx_rain;
        }
        if ("snow".equals(iconKey)) {
            return R.drawable.ic_wx_snow;
        }
        if ("storm".equals(iconKey)) {
            return R.drawable.ic_wx_storm;
        }
        return R.drawable.ic_wx_partly;
    }
}
