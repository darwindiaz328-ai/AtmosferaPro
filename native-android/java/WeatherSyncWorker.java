package com.atmosferapro.meteo;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;

import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

public class WeatherSyncWorker extends Worker {

    public static final String PERIODIC_WORK_NAME = "AtmosferaProPeriodicSync";
    public static final String IMMEDIATE_WORK_NAME = "AtmosferaProImmediateSync";

    public WeatherSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    public static void schedulePeriodic(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                WeatherSyncWorker.class,
                15,
                TimeUnit.MINUTES
        )
                .setConstraints(constraints)
                .build();

        WorkManager.getInstance(context.getApplicationContext()).enqueueUniquePeriodicWork(
                PERIODIC_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
        );
    }

    public static void enqueueImmediate(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(WeatherSyncWorker.class)
                .setConstraints(constraints)
                .build();

        WorkManager.getInstance(context.getApplicationContext()).enqueueUniqueWork(
                IMMEDIATE_WORK_NAME,
                ExistingWorkPolicy.REPLACE,
                request
        );
    }

    public static void cancelPeriodicIfUnused(Context context) {
        Context appCtx = context.getApplicationContext();
        if (WeatherWidgetProvider.hasActiveWidgets(appCtx)) {
            return;
        }
        SharedPreferences prefs = appCtx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        if (prefs.getBoolean("alertsEnabled", true)) {
            return;
        }
        WorkManager.getInstance(appCtx).cancelUniqueWork(PERIODIC_WORK_NAME);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context appCtx = getApplicationContext();
        try {
            SharedPreferences prefs = appCtx.getSharedPreferences(WeatherWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
            String latStr = prefs.getString("latitude", "10.4806");
            String lonStr = prefs.getString("longitude", "-66.9036");
            String city = prefs.getString("city", "AtmósferaPro");
            String unitSystem = prefs.getString("unitSystem", "metric");
            boolean autoLocation = prefs.getBoolean("autoLocation", true);

            double lat = Double.parseDouble(latStr);
            double lon = Double.parseDouble(lonStr);

            // Lectura pasiva en caché (0% impacto batería): cambia zona solo si se desplazó >= 2 km
            if (autoLocation) {
                Location passiveLoc = readPassiveLocation(appCtx);
                if (passiveLoc != null) {
                    double movedKm = haversineKm(lat, lon, passiveLoc.getLatitude(), passiveLoc.getLongitude());
                    if (movedKm >= 2.0) {
                        lat = passiveLoc.getLatitude();
                        lon = passiveLoc.getLongitude();
                        latStr = String.format(Locale.US, "%.4f", lat);
                        lonStr = String.format(Locale.US, "%.4f", lon);
                        try {
                            String revStr = httpGet("https://api.bigdatacloud.net/data/reverse-geocode-client?latitude="
                                    + latStr + "&longitude=" + lonStr + "&localityLanguage=es");
                            JSONObject rev = new JSONObject(revStr);
                            String resolved = rev.optString("city", "");
                            if (resolved.isEmpty()) resolved = rev.optString("locality", "");
                            if (resolved.isEmpty()) resolved = rev.optString("principalSubdivision", "");
                            if (!resolved.isEmpty()) {
                                city = resolved;
                            }
                        } catch (Exception ignored) {
                            // Conserva el último nombre conocido si falla la geocodificación inversa
                        }
                    }
                }
            }

            String urlStr = "https://api.open-meteo.com/v1/forecast?latitude=" + latStr
                    + "&longitude=" + lonStr
                    + "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m"
                    + "&minutely_15=precipitation"
                    + "&hourly=pressure_msl,precipitation_probability,precipitation"
                    + "&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1";

            JSONObject json = new JSONObject(httpGet(urlStr));
            JSONObject current = json.getJSONObject("current");
            JSONObject hourly = json.getJSONObject("hourly");
            JSONObject daily = json.getJSONObject("daily");
            JSONArray maxArr = daily.getJSONArray("temperature_2m_max");
            JSONArray minArr = daily.getJSONArray("temperature_2m_min");

            double tempC = current.getDouble("temperature_2m");
            double appC = current.getDouble("apparent_temperature");
            double precipMm = current.optDouble("precipitation", 0.0);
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
            String currentIso = current.optString("time", "");

            // Calcular tendencia barométrica real de 3h y lluvia en próximas 2h
            JSONArray hTime = hourly.optJSONArray("time");
            JSONArray hPres = hourly.optJSONArray("pressure_msl");
            JSONArray hRainProb = hourly.optJSONArray("precipitation_probability");
            JSONArray hRainMm = hourly.optJSONArray("precipitation");

            int curHourIdx = findCurrentHourIndex(hTime, currentIso);
            double delta3h = 0.0;
            if (hPres != null && curHourIdx >= 3 && curHourIdx < hPres.length()) {
                delta3h = hPres.optDouble(curHourIdx, pressureHpa) - hPres.optDouble(curHourIdx - 3, pressureHpa);
            }

            int next2hRainProb = 0;
            double next2hRainMm = 0.0;
            if (curHourIdx >= 0) {
                for (int offset = 1; offset <= 2; offset++) {
                    int idx = curHourIdx + offset;
                    if (hRainProb != null && idx < hRainProb.length() && !hRainProb.isNull(idx)) {
                        next2hRainProb = Math.max(next2hRainProb, hRainProb.optInt(idx, 0));
                    }
                    if (hRainMm != null && idx < hRainMm.length() && !hRainMm.isNull(idx)) {
                        next2hRainMm += hRainMm.optDouble(idx, 0.0);
                    }
                }
            }

            boolean isImp = "imperial".equals(unitSystem);
            boolean isAero = "aviation".equals(unitSystem);

            String unitSym = isImp ? "°F" : "°C";
            double dispTemp = isImp ? (tempC * 9.0 / 5.0 + 32.0) : tempC;
            double dispApp = isImp ? (appC * 9.0 / 5.0 + 32.0) : appC;
            double dispMax = isImp ? (tMaxC * 9.0 / 5.0 + 32.0) : tMaxC;
            double dispMin = isImp ? (tMinC * 9.0 / 5.0 + 32.0) : tMinC;

            String tempStr = String.format(Locale.US, "%.1f", dispTemp);
            String feelsStr = "Sensación " + String.format(Locale.US, "%.1f %s", dispApp, unitSym);
            String maxStr = "↑ Máx " + Math.round(dispMax) + " " + unitSym;
            String minStr = "↓ Mín " + Math.round(dispMin) + " " + unitSym;
            String minShort = Math.round(dispMin) + "° Mín";
            String maxShort = Math.round(dispMax) + "° Máx";
            int tempProgress = (int) Math.round(
                    Math.max(5.0, Math.min(95.0, ((tempC - tMinC) / Math.max(1.0, tMaxC - tMinC)) * 100.0))
            );

            String windUnit = isImp ? "mph" : (isAero ? "kt" : "km/h");
            double windFactor = isImp ? 0.621371 : (isAero ? 0.539957 : 1.0);
            String windStr = Math.round(windKmh * windFactor) + " " + windUnit;
            String gustStr = "Racha " + Math.round(gustKmh * windFactor) + " " + windUnit;
            String pressureStr = isImp
                    ? String.format(Locale.US, "%.2f inHg", pressureHpa * 0.02953)
                    : String.format(Locale.US, "%.1f hPa", pressureHpa);
            String pressureTrendStr = (delta3h >= 0 ? "▲ +" : "▼ ")
                    + String.format(Locale.US, "%.1f hPa", delta3h);

            String[] dirs = {"N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"};
            int dirIdx = (int) (Math.round((((windDeg % 360) + 360) % 360) / 22.5) % 16);

            String[] wmoInfo = mapWmo(wmoCode);
            String nowcastLabel = computeMinutelyAlert(json.optJSONObject("minutely_15"), currentIso, precipMm);
            String displayCondition = (nowcastLabel != null && !nowcastLabel.isEmpty()) ? nowcastLabel : wmoInfo[0];
            String nowTime = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date());

            prefs.edit()
                    .putString("city", city)
                    .putString("latitude", latStr)
                    .putString("longitude", lonStr)
                    .putString("temp", tempStr)
                    .putString("unit", unitSym)
                    .putString("condition", displayCondition)
                    .putString("iconKey", wmoInfo[1])
                    .putInt("isDay", isDay)
                    .putString("feelsLike", feelsStr)
                    .putString("maxTemp", maxStr)
                    .putString("minTemp", minStr)
                    .putString("minShort", minShort)
                    .putString("maxShort", maxShort)
                    .putInt("tempProgress", tempProgress)
                    .putString("humidity", hum + "%")
                    .putString("clouds", "Nubes " + clouds + "%")
                    .putString("windSpeed", windStr)
                    .putString("windDir", "VIENTO " + dirs[dirIdx])
                    .putString("windCardinal", dirs[dirIdx])
                    .putString("windGust", gustStr)
                    .putString("pressure", pressureStr)
                    .putString("pressureTrend", pressureTrendStr)
                    .putString("updatedAt", nowTime)
                    .putLong("updatedAtMs", System.currentTimeMillis())
                    .apply();

            WeatherAlertNotifier.maybeNotifySevereWeather(
                    appCtx,
                    city,
                    wmoCode,
                    precipMm,
                    gustKmh,
                    appC,
                    delta3h,
                    next2hRainProb,
                    next2hRainMm
            );

            WeatherWidgetProvider.refreshAllWidgets(appCtx, false);
            return Result.success();
        } catch (Exception e) {
            WeatherWidgetProvider.refreshAllWidgets(appCtx, false);
            return getRunAttemptCount() < 2 ? Result.retry() : Result.failure();
        }
    }

    private static String computeMinutelyAlert(JSONObject minutely15, String currentIso, double currentPrecipMm) {
        if (minutely15 == null) return null;
        JSONArray mTimes = minutely15.optJSONArray("time");
        JSONArray mPrecip = minutely15.optJSONArray("precipitation");
        if (mTimes == null || mPrecip == null || mTimes.length() < 4) return null;

        int startIdx = 0;
        if (currentIso != null && currentIso.length() >= 15) {
            String hourPrefix = currentIso.substring(0, 13);
            for (int i = 0; i < mTimes.length(); i++) {
                if (mTimes.optString(i, "").startsWith(hourPrefix)) {
                    startIdx = i;
                    break;
                }
            }
        }

        int count = Math.min(8, mPrecip.length() - startIdx);
        if (count < 2) return null;

        double first = Math.max(currentPrecipMm, mPrecip.optDouble(startIdx, 0.0));
        if (first >= 0.1) {
            for (int k = 1; k < count; k++) {
                if (mPrecip.optDouble(startIdx + k, 0.0) < 0.1) {
                    return "☔ Amaina en ~" + (k * 15) + " min";
                }
            }
            return null;
        }

        for (int k = 1; k < count; k++) {
            if (mPrecip.optDouble(startIdx + k, 0.0) >= 0.1) {
                return "☔ Lluvia en ~" + (k * 15) + " min";
            }
        }
        return null;
    }

    private static int findCurrentHourIndex(JSONArray times, String currentIso) {
        if (times == null || times.length() == 0) return -1;
        if (currentIso != null && currentIso.length() >= 13) {
            String prefix = currentIso.substring(0, 13);
            for (int i = 0; i < times.length(); i++) {
                String t = times.optString(i, "");
                if (t.startsWith(prefix)) {
                    return i;
                }
            }
        }
        return -1;
    }

    private static String httpGet(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        conn.setRequestProperty("User-Agent", "AtmosferaPro-Worker/2.0");
        if (conn.getResponseCode() != 200) {
            throw new RuntimeException("HTTP " + conn.getResponseCode());
        }
        BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) {
            sb.append(line);
        }
        reader.close();
        return sb.toString();
    }

    private static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private static Location readPassiveLocation(Context ctx) {
        boolean hasFine = ctx.checkCallingOrSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ctx.checkCallingOrSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) return null;

        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) return null;
        try {
            Location loc = lm.getLastKnownLocation(LocationManager.PASSIVE_PROVIDER);
            if (loc == null && hasCoarse) {
                loc = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            }
            return loc;
        } catch (SecurityException ignored) {
            return null;
        }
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
