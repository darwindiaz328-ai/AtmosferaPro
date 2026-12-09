package com.atmosferapro.meteo;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class WeatherWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "AtmosferaProWidget";
    public static final String ACTION_WIDGET_REFRESH = "com.atmosferapro.meteo.ACTION_WIDGET_REFRESH";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidgetView(context, appWidgetManager, appWidgetId);
        }
        fetchLiveInBackground(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_WIDGET_REFRESH.equals(intent.getAction())) {
            fetchLiveInBackground(context);
        }
    }

    public static void refreshAllWidgets(Context context, boolean fetchRemote) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, WeatherWidgetProvider.class));
        for (int id : ids) {
            updateAppWidgetView(context, manager, id);
        }
        if (fetchRemote && ids.length > 0) {
            fetchLiveInBackground(context);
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

        Intent refreshIntent = new Intent(context, WeatherWidgetProvider.class);
        refreshIntent.setAction(ACTION_WIDGET_REFRESH);
        PendingIntent refreshPending = PendingIntent.getBroadcast(context, 1, refreshIntent, flags);
        views.setOnClickPendingIntent(R.id.widget_refresh_btn, refreshPending);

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

    private static void fetchLiveInBackground(Context context) {
        final Context appCtx = context.getApplicationContext();
        EXECUTOR.execute(() -> {
            try {
                SharedPreferences prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String lat = prefs.getString("latitude", "10.4806");
                String lon = prefs.getString("longitude", "-66.9036");
                String unitSystem = prefs.getString("unitSystem", "metric");

                String urlStr = "https://api.open-meteo.com/v1/forecast?latitude=" + lat
                        + "&longitude=" + lon
                        + "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m"
                        + "&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1";

                HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setRequestProperty("User-Agent", "AtmosferaPro-Widget/1.3");

                if (conn.getResponseCode() != 200) return;

                BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
                reader.close();

                JSONObject json = new JSONObject(sb.toString());
                JSONObject current = json.getJSONObject("current");
                JSONObject daily = json.getJSONObject("daily");
                JSONArray maxArr = daily.getJSONArray("temperature_2m_max");
                JSONArray minArr = daily.getJSONArray("temperature_2m_min");

                double tempC = current.getDouble("temperature_2m");
                double appC = current.getDouble("apparent_temperature");
                double tMaxC = maxArr.getDouble(0);
                double tMinC = minArr.getDouble(0);
                int hum = (int) Math.round(current.getDouble("relative_humidity_2m"));
                int clouds = (int) Math.round(current.getDouble("cloud_cover"));
                double windKmh = current.getDouble("wind_speed_10m");
                double gustKmh = current.getDouble("wind_gusts_10m");
                double windDeg = current.getDouble("wind_direction_10m");
                double pressureHpa = current.getDouble("pressure_msl");
                int wmoCode = current.getInt("weather_code");
                int isDay = current.getInt("is_day");

                boolean isImp = "imperial".equals(unitSystem);
                boolean isAero = "aviation".equals(unitSystem);

                String unitSym = isImp ? "°F" : "°C";
                String tempStr = String.format(Locale.US, "%.1f", isImp ? (tempC * 9.0 / 5.0 + 32.0) : tempC);
                String feelsStr = "Sensación " + String.format(Locale.US, "%.1f %s", isImp ? (appC * 9.0 / 5.0 + 32.0) : appC, unitSym);
                String maxStr = "↑ Máx " + Math.round(isImp ? (tMaxC * 9.0 / 5.0 + 32.0) : tMaxC) + " " + unitSym;
                String minStr = "↓ Mín " + Math.round(isImp ? (tMinC * 9.0 / 5.0 + 32.0) : tMinC) + " " + unitSym;

                String windUnit = isImp ? "mph" : (isAero ? "kt" : "km/h");
                double windFactor = isImp ? 0.621371 : (isAero ? 0.539957 : 1.0);
                String windStr = Math.round(windKmh * windFactor) + " " + windUnit;
                String gustStr = "Racha " + Math.round(gustKmh * windFactor) + " " + windUnit;
                String pressureStr = isImp
                        ? String.format(Locale.US, "%.2f inHg", pressureHpa * 0.02953)
                        : String.format(Locale.US, "%.1f hPa", pressureHpa);

                String[] dirs = {"N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"};
                int dirIdx = (int) (Math.round((((windDeg % 360) + 360) % 360) / 22.5) % 16);

                String[] wmoInfo = mapWmo(wmoCode);
                String nowTime = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date());

                prefs.edit()
                        .putString("temp", tempStr)
                        .putString("unit", unitSym)
                        .putString("condition", wmoInfo[0])
                        .putString("iconKey", wmoInfo[1])
                        .putInt("isDay", isDay)
                        .putString("feelsLike", feelsStr)
                        .putString("maxTemp", maxStr)
                        .putString("minTemp", minStr)
                        .putString("humidity", hum + "%")
                        .putString("clouds", "Nubes " + clouds + "%")
                        .putString("windSpeed", windStr)
                        .putString("windDir", "VIENTO " + dirs[dirIdx])
                        .putString("windGust", gustStr)
                        .putString("pressure", pressureStr)
                        .putString("pressureTrend", "Sync " + nowTime)
                        .apply();

                new Handler(Looper.getMainLooper()).post(() -> refreshAllWidgets(appCtx, false));
            } catch (Exception ignored) {
                // Mantiene últimos valores en caché si no hay red
            }
        });
    }

    private static String[] mapWmo(int code) {
        if (code == 0) return new String[]{"Cielo despejado", "sun"};
        if (code == 1) return new String[]{"Mayormente despejado", "sun"};
        if (code == 2) return new String[]{"Parcialmente nublado", "partly-cloudy"};
        if (code == 3) return new String[]{"Cielo cubierto", "cloud"};
        if (code == 45 || code == 48) return new String[]{"Niebla", "fog"};
        if (code >= 51 && code <= 57) return new String[]{"Llovizna", "rain"};
        if (code >= 61 && code <= 67) return new String[]{"Lluvia", "rain"};
        if (code >= 71 && code <= 77) return new String[]{"Nieve", "snow"};
        if (code >= 80 && code <= 82) return new String[]{"Chubascos", "rain"};
        if (code >= 85 && code <= 86) return new String[]{"Chubascos nieve", "snow"};
        if (code >= 95) return new String[]{"Tormenta eléctrica", "storm"};
        return new String[]{"Nubosidad variable", "partly-cloudy"};
    }
}
