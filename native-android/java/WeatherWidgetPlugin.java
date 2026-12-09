package com.atmosferapro.meteo;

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

@CapacitorPlugin(name = "WeatherWidget")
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
        ed.putString("humidity", call.getString("humidity", "--%"));
        ed.putString("clouds", call.getString("clouds", "Nubes --%"));
        ed.putString("windSpeed", call.getString("windSpeed", "-- km/h"));
        ed.putString("windDir", call.getString("windDir", "VIENTO"));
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
        ed.apply();

        WeatherWidgetProvider.refreshAllWidgets(ctx, false);

        JSObject ret = new JSObject();
        ret.put("ok", true);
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
