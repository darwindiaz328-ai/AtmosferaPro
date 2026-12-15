package com.atmosferapro.meteo;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;

public class WeatherWidgetCompactProvider extends AppWidgetProvider {

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        WeatherWidgetProvider.scheduleAllRefresh(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        if (!WeatherWidgetProvider.hasActiveWidgets(context)) {
            WeatherWidgetProvider.cancelAlarmRefresh(context);
            WeatherSyncWorker.cancelPeriodicIfUnused(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateCompactWidgetView(context, appWidgetManager, id);
        }
        WeatherWidgetProvider.scheduleAllRefresh(context);
        WeatherSyncWorker.enqueueImmediate(context);
    }

    public static void showCompactRefreshing(Context context, AppWidgetManager manager, int[] ids) {
        if (ids == null || ids.length == 0) return;
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_weather_compact);
        views.setTextViewText(R.id.compact_sub, "Actualizando telemetría…");
        views.setTextColor(R.id.compact_sub, Color.parseColor("#7DD3FC"));
        for (int id : ids) {
            manager.partiallyUpdateAppWidget(id, views);
        }
    }

    public static void updateCompactWidgetView(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_weather_compact);

        String city = prefs.getString("city", "AtmósferaPro");
        String temp = prefs.getString("temp", "--");
        String unit = prefs.getString("unit", "°C");
        String condition = prefs.getString("condition", "Toca para sincronizar");
        String minShort = prefs.getString("minShort", "--°");
        String maxShort = prefs.getString("maxShort", "--°");
        String iconKey = prefs.getString("iconKey", "cloud");
        int isDay = prefs.getInt("isDay", 1);

        String minNum = minShort.replace(" Mín", "");
        String maxNum = maxShort.replace(" Máx", "");
        String subLine = condition + " · " + minNum + " / " + maxNum;

        views.setTextViewText(R.id.compact_city, city);
        views.setTextViewText(R.id.compact_temp, temp);
        views.setTextViewText(R.id.compact_unit, unit);
        views.setTextViewText(R.id.compact_sub, subLine);
        views.setTextColor(
                R.id.compact_sub,
                condition.startsWith("☔") ? Color.parseColor("#7DD3FC") : Color.parseColor("#CBD5E1")
        );
        views.setImageViewResource(R.id.compact_icon, WeatherWidgetProvider.resolveIconRes(iconKey, isDay));

        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);

        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(context, 2, openAppIntent, flags);
        views.setOnClickPendingIntent(R.id.compact_root, openPending);

        Intent refreshIntent = new Intent(context, WeatherWidgetProvider.class);
        refreshIntent.setAction(WeatherWidgetProvider.ACTION_WIDGET_REFRESH);
        PendingIntent refreshPending = PendingIntent.getBroadcast(context, 3, refreshIntent, flags);
        views.setOnClickPendingIntent(R.id.compact_refresh_btn, refreshPending);

        manager.updateAppWidget(appWidgetId, views);
    }
}
