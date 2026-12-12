package com.atmosferapro.meteo;

import android.Manifest;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
        name = "WeatherWidget",
        permissions = {
                @Permission(
                        alias = "notifications",
                        strings = { Manifest.permission.POST_NOTIFICATIONS }
                )
        }
)
public class WeatherWidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidgetData(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = prefs.edit();

        ed.putString("city", call.getString("city", "AtmósferaPro"));
        ed.putString("temp", call.getString("temp", "--"));
        ed.putString("unit", call.getString("unit", "°C"));
        ed.putString("condition", call.getString("condition", "Sincronizado"));
        ed.putString("feelsLike", call.getString("feelsLike", ""));
        ed.putString("maxTemp", call.getString("maxTemp", "↑ Máx --"));
        ed.putString("minTemp", call.getString("minTemp", "↓ Mín --"));
        ed.putString("minShort", call.getString("minShort", "--° Mín"));
        ed.putString("maxShort", call.getString("maxShort", "--° Máx"));
        ed.putInt("tempProgress", call.getInt("tempProgress", 55));
        ed.putString("humidity", call.getString("humidity", "--%"));
        ed.putString("clouds", call.getString("clouds", "Nubes --%"));
        ed.putString("windSpeed", call.getString("windSpeed", "-- km/h"));
        ed.putString("windDir", call.getString("windDir", "VIENTO"));
        ed.putString("windCardinal", call.getString("windCardinal", ""));
        ed.putString("windGust", call.getString("windGust", ""));
        ed.putString("pressure", call.getString("pressure", "-- hPa"));
        ed.putString("pressureTrend", call.getString("pressureTrend", "Estable"));
        ed.putString("confidence", call.getString("confidence", "85%"));
        ed.putString("iconKey", call.getString("iconKey", "partly-cloudy"));
        ed.putInt("isDay", call.getInt("isDay", 1));
        ed.putString("latitude", String.valueOf(call.getDouble("latitude", 10.4806)));
        ed.putString("longitude", String.valueOf(call.getDouble("longitude", -66.9036)));
        ed.putBoolean("autoLocation", Boolean.TRUE.equals(call.getBoolean("autoLocation", true)));
        ed.putString("unitSystem", call.getString("unitSystem", "metric"));
        ed.putString("updatedAt", call.getString("updatedAt", ""));
        ed.putLong("updatedAtMs", System.currentTimeMillis());
        ed.apply();

        WeatherWidgetProvider.refreshAllWidgets(ctx, false);
        if (prefs.getBoolean("alertsEnabled", true)) {
            WeatherAlertNotifier.ensureChannel(ctx);
            WeatherSyncWorker.schedulePeriodic(ctx);
        }

        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getCachedWeather(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("city", prefs.getString("city", "AtmósferaPro"));
        ret.put("temp", prefs.getString("temp", "--"));
        ret.put("unit", prefs.getString("unit", "°C"));
        ret.put("condition", prefs.getString("condition", ""));
        ret.put("feelsLike", prefs.getString("feelsLike", ""));
        ret.put("maxTemp", prefs.getString("maxTemp", "↑ Máx --"));
        ret.put("minTemp", prefs.getString("minTemp", "↓ Mín --"));
        ret.put("humidity", prefs.getString("humidity", "--%"));
        ret.put("clouds", prefs.getString("clouds", "Nubes --%"));
        ret.put("windSpeed", prefs.getString("windSpeed", "-- km/h"));
        ret.put("windDir", prefs.getString("windDir", "VIENTO"));
        ret.put("windGust", prefs.getString("windGust", ""));
        ret.put("pressure", prefs.getString("pressure", "-- hPa"));
        ret.put("pressureTrend", prefs.getString("pressureTrend", "Estable"));
        ret.put("confidence", prefs.getString("confidence", "85%"));
        ret.put("updatedAt", prefs.getString("updatedAt", ""));
        call.resolve(ret);
    }

    @PluginMethod
    public void getNativeSettings(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("alertsEnabled", prefs.getBoolean("alertsEnabled", true));
        ret.put("notificationsGranted", WeatherAlertNotifier.hasPermission(ctx));
        ret.put("workManagerActive", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void setAlertsEnabled(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putBoolean("alertsEnabled", enabled).apply();

        if (!enabled) {
            WeatherSyncWorker.cancelPeriodicIfUnused(ctx);
            JSObject ret = new JSObject();
            ret.put("alertsEnabled", false);
            ret.put("notificationsGranted", WeatherAlertNotifier.hasPermission(ctx));
            call.resolve(ret);
            return;
        }

        WeatherAlertNotifier.ensureChannel(ctx);
        WeatherSyncWorker.schedulePeriodic(ctx);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !WeatherAlertNotifier.hasPermission(ctx)) {
            requestPermissionForAlias("notifications", call, "enableAlertsPermsCallback");
            return;
        }

        JSObject ret = new JSObject();
        ret.put("alertsEnabled", true);
        ret.put("notificationsGranted", true);
        call.resolve(ret);
    }

    @PermissionCallback
    private void enableAlertsPermsCallback(PluginCall call) {
        Context ctx = getContext();
        boolean granted = WeatherAlertNotifier.hasPermission(ctx);
        JSObject ret = new JSObject();
        ret.put("alertsEnabled", granted);
        ret.put("notificationsGranted", granted);
        if (!granted) {
            SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putBoolean("alertsEnabled", false).apply();
            WeatherSyncWorker.cancelPeriodicIfUnused(ctx);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void sendTestAlert(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !WeatherAlertNotifier.hasPermission(ctx)) {
            requestPermissionForAlias("notifications", call, "testAlertPermsCallback");
            return;
        }
        SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        WeatherAlertNotifier.sendTestNotification(ctx, prefs.getString("city", "tu zona"));
        JSObject ret = new JSObject();
        ret.put("sent", true);
        call.resolve(ret);
    }

    @PermissionCallback
    private void testAlertPermsCallback(PluginCall call) {
        Context ctx = getContext();
        boolean granted = WeatherAlertNotifier.hasPermission(ctx);
        if (granted) {
            SharedPreferences prefs = ctx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            WeatherAlertNotifier.sendTestNotification(ctx, prefs.getString("city", "tu zona"));
        }
        JSObject ret = new JSObject();
        ret.put("sent", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void clearNotifications(PluginCall call) {
        WeatherAlertNotifier.clearAll(getContext());
        JSObject ret = new JSObject();
        ret.put("cleared", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AppWidgetManager appWidgetManager = ctx.getSystemService(AppWidgetManager.class);
            if (appWidgetManager != null && appWidgetManager.isRequestPinAppWidgetSupported()) {
                ComponentName provider = new ComponentName(ctx, WeatherWidgetProvider.class);
                boolean requested = appWidgetManager.requestPinAppWidget(provider, null, null);
                ret.put("supported", true);
                ret.put("requested", requested);
                call.resolve(ret);
                return;
            }
        }

        ret.put("supported", false);
        ret.put("requested", false);
        call.resolve(ret);
    }
}
