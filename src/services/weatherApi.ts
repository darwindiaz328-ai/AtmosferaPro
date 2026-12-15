import type {
  AirQualityResponse,
  LocationInfo,
  MultiModelResponse,
  OpenMeteoForecastResponse,
  RainViewerResponse,
  WeatherDataBundle,
} from '../types/weather';
import { getNativeGpsCoordinates } from '../utils/nativeBridge';

const CACHE_PREFIX = 'meteo_cache_';
const CACHE_LRU_INDEX_KEY = 'meteo_cache_lru_v1';
const MAX_CACHED_ZONES = 10;
const SAVED_LOCATIONS_KEY = 'meteo_saved_locations_v1';
const LAST_LOCATION_KEY = 'meteo_last_location_v1';

interface BigDataCloudResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

interface GeoJsResponse {
  city?: string;
  region?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
  timezone?: string;
}

export interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  admin1?: string;
  timezone?: string;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 10000,
  externalSignal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} en ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<LocationInfo> {
  try {
    const data = await fetchJsonWithTimeout<BigDataCloudResponse>(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=es`,
      3500
    );
    const cityName = data.city || data.locality || data.principalSubdivision || 'Ubicación GPS';
    return {
      name: cityName,
      admin1: data.principalSubdivision && data.principalSubdivision !== cityName ? data.principalSubdivision : undefined,
      country: data.countryName || 'Coordenadas GPS',
      latitude: lat,
      longitude: lon,
      source: 'gps',
    };
  } catch {
    return {
      name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      country: 'Ubicación GPS',
      latitude: lat,
      longitude: lon,
      source: 'gps',
    };
  }
}

export async function detectUserLocation(forceGpsOnly = false): Promise<LocationInfo> {
  // 1. Intentar GPS nativo (en arranque automático usa lectura rápida/caché para no bloquear)
  try {
    const coords = await getNativeGpsCoordinates(
      forceGpsOnly
        ? { highAccuracy: true, maximumAgeMs: 60000, timeoutMs: 8000 }
        : { highAccuracy: false, maximumAgeMs: 300000, timeoutMs: 2500 }
    );
    return await reverseGeocode(coords.latitude, coords.longitude);
  } catch (err) {
    if (forceGpsOnly) {
      throw err;
    }
  }

  // 2. Fallback por IP
  try {
    const ipData = await fetchJsonWithTimeout<GeoJsResponse>('https://get.geojs.io/v1/ip/geo.json', 3500);
    const lat = Number(ipData.latitude);
    const lon = Number(ipData.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
      return {
        name: ipData.city || ipData.region || 'Mi Zona',
        admin1: ipData.region && ipData.region !== ipData.city ? ipData.region : undefined,
        country: ipData.country || 'Detección IP',
        latitude: lat,
        longitude: lon,
        timezone: ipData.timezone,
        source: 'ip',
      };
    }
  } catch {
    // Continuar al fallback seguro
  }

  // 3. Fallback de seguridad
  return {
    name: 'Caracas',
    admin1: 'Distrito Capital',
    country: 'Venezuela',
    latitude: 10.4806,
    longitude: -66.9036,
    source: 'search',
  };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function refreshAutoGpsLocation(currentLoc: LocationInfo): Promise<LocationInfo> {
  // Respeta ubicaciones buscadas manualmente o guardadas en favoritas
  if (currentLoc.source !== 'gps' && currentLoc.source !== 'ip') {
    return currentLoc;
  }

  try {
    // Lectura de bajo consumo (red/Wi-Fi/GPS pasivo, caché hasta 5 min)
    const coords = await getNativeGpsCoordinates({
      highAccuracy: false,
      maximumAgeMs: 300000,
    });
    const movedKm = haversineKm(
      currentLoc.latitude,
      currentLoc.longitude,
      coords.latitude,
      coords.longitude
    );

    if (movedKm >= 2) {
      return await reverseGeocode(coords.latitude, coords.longitude);
    }
    return currentLoc;
  } catch {
    return currentLoc;
  }
}

export async function searchLocations(query: string): Promise<LocationInfo[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=6&language=es&format=json`;
  const data = await fetchJsonWithTimeout<{ results?: GeocodingResult[] }>(url, 7000);
  if (!data.results?.length) return [];
  return data.results.map((r) => ({
    name: r.name,
    admin1: r.admin1,
    country: r.country || '',
    latitude: r.latitude,
    longitude: r.longitude,
    elevation: r.elevation,
    timezone: r.timezone,
    source: 'search',
  }));
}

function getCacheKey(lat: number, lon: number): string {
  return `${CACHE_PREFIX}${lat.toFixed(2)}_${lon.toFixed(2)}`;
}

function normalizeForecastAndComputeYesterday(raw: OpenMeteoForecastResponse): {
  normalized: OpenMeteoForecastResponse;
  yesterdayDeltaC: number | null;
} {
  let yesterdayDeltaC: number | null = null;
  const curPrefix = raw.current?.time?.slice(0, 13) ?? '';
  if (curPrefix && Array.isArray(raw.hourly?.time)) {
    const curIdx = raw.hourly.time.findIndex((t) => t.startsWith(curPrefix));
    if (curIdx >= 24) {
      const yTemp = raw.hourly.temperature_2m?.[curIdx - 24];
      if (typeof yTemp === 'number' && Number.isFinite(yTemp)) {
        yesterdayDeltaC = Number((raw.current.temperature_2m - yTemp).toFixed(1));
      }
    }
  }

  const todayDate = raw.current?.time?.slice(0, 10) ?? '';
  const d = raw.daily;
  let normalizedDaily = d;
  if (todayDate && Array.isArray(d?.time)) {
    const todayIdx = d.time.findIndex((t) => t >= todayDate);
    if (todayIdx > 0) {
      normalizedDaily = {
        time: d.time.slice(todayIdx),
        weather_code: (d.weather_code ?? []).slice(todayIdx),
        temperature_2m_max: (d.temperature_2m_max ?? []).slice(todayIdx),
        temperature_2m_min: (d.temperature_2m_min ?? []).slice(todayIdx),
        apparent_temperature_max: (d.apparent_temperature_max ?? []).slice(todayIdx),
        apparent_temperature_min: (d.apparent_temperature_min ?? []).slice(todayIdx),
        sunrise: (d.sunrise ?? []).slice(todayIdx),
        sunset: (d.sunset ?? []).slice(todayIdx),
        daylight_duration: (d.daylight_duration ?? []).slice(todayIdx),
        uv_index_max: (d.uv_index_max ?? []).slice(todayIdx),
        precipitation_sum: (d.precipitation_sum ?? []).slice(todayIdx),
        rain_sum: (d.rain_sum ?? []).slice(todayIdx),
        precipitation_probability_max: (d.precipitation_probability_max ?? []).slice(todayIdx),
        wind_speed_10m_max: (d.wind_speed_10m_max ?? []).slice(todayIdx),
        wind_gusts_10m_max: (d.wind_gusts_10m_max ?? []).slice(todayIdx),
        wind_direction_10m_dominant: (d.wind_direction_10m_dominant ?? []).slice(todayIdx),
      };
    }
  }

  return {
    normalized: { ...raw, daily: normalizedDaily },
    yesterdayDeltaC,
  };
}

function saveWeatherBundleLru(key: string, bundle: WeatherDataBundle): void {
  try {
    localStorage.setItem(key, JSON.stringify(bundle));
    const rawIdx = localStorage.getItem(CACHE_LRU_INDEX_KEY);
    const list: string[] = rawIdx ? JSON.parse(rawIdx) : [];
    const updated = [key, ...list.filter((k) => k !== key)];
    while (updated.length > MAX_CACHED_ZONES) {
      const evicted = updated.pop();
      if (evicted) localStorage.removeItem(evicted);
    }
    localStorage.setItem(CACHE_LRU_INDEX_KEY, JSON.stringify(updated));
  } catch {
    // Ignorar si el almacenamiento local está lleno
  }
}

export async function fetchFullWeather(
  location: LocationInfo,
  signal?: AbortSignal
): Promise<WeatherDataBundle> {
  const { latitude, longitude } = location;

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&minutely_15=precipitation` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,pressure_msl,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,cape,freezing_level_height,shortwave_radiation` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_sum,rain_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant` +
    `&timezone=auto&past_days=1&forecast_days=10`;

  const airQualityUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}` +
    `&current=european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust,uv_index&timezone=auto`;

  const multiModelUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&hourly=temperature_2m,precipitation,wind_speed_10m,cloud_cover&models=ecmwf_ifs025,gfs_seamless,icon_seamless&forecast_days=2&timezone=auto`;

  const rainViewerUrl = 'https://api.rainviewer.com/public/weather-maps.json';

  const [forecastRes, aqRes, multiRes, rvRes] = await Promise.allSettled([
    fetchJsonWithTimeout<OpenMeteoForecastResponse>(forecastUrl, 7500, signal),
    fetchJsonWithTimeout<AirQualityResponse>(airQualityUrl, 4500, signal),
    fetchJsonWithTimeout<MultiModelResponse>(multiModelUrl, 4500, signal),
    fetchJsonWithTimeout<RainViewerResponse>(rainViewerUrl, 4500, signal),
  ]);

  if (signal?.aborted) {
    throw new DOMException('Petición cancelada por cambio de ubicación', 'AbortError');
  }

  if (forecastRes.status === 'fulfilled') {
    const { normalized, yesterdayDeltaC } = normalizeForecastAndComputeYesterday(forecastRes.value);
    const bundle: WeatherDataBundle = {
      forecast: normalized,
      airQuality: aqRes.status === 'fulfilled' ? aqRes.value : null,
      multiModel: multiRes.status === 'fulfilled' ? multiRes.value : null,
      rainViewer: rvRes.status === 'fulfilled' ? rvRes.value : null,
      yesterdayDeltaC,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
    };

    saveWeatherBundleLru(getCacheKey(latitude, longitude), bundle);
    return bundle;
  }

  // Fallback a caché local si falla la red
  try {
    const raw = localStorage.getItem(getCacheKey(latitude, longitude));
    if (raw) {
      const cached = JSON.parse(raw) as WeatherDataBundle;
      return { ...cached, fromCache: true };
    }
  } catch {
    // Continuar con error
  }

  throw new Error('No se pudo obtener el estado meteorológico en tiempo real. Verifique su conexión.');
}

export function loadSavedLocations(): LocationInfo[] {
  try {
    const raw = localStorage.getItem(SAVED_LOCATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocationInfo[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocationsList(locations: LocationInfo[]): void {
  try {
    localStorage.setItem(SAVED_LOCATIONS_KEY, JSON.stringify(locations));
  } catch {
    // Ignorar error de almacenamiento
  }
}

export function loadLastLocation(): LocationInfo | null {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocationInfo;
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      Number.isFinite(parsed.latitude) &&
      Number.isFinite(parsed.longitude)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastLocation(location: LocationInfo): void {
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(location));
  } catch {
    // Ignorar error de almacenamiento
  }
}

export function loadCachedWeather(location: LocationInfo | null): WeatherDataBundle | null {
  if (!location) return null;
  try {
    const raw = localStorage.getItem(getCacheKey(location.latitude, location.longitude));
    if (!raw) return null;
    const cached = JSON.parse(raw) as WeatherDataBundle;
    if (!cached?.forecast?.current || !cached?.forecast?.hourly || !cached?.forecast?.daily) {
      return null;
    }
    return cached;
  } catch {
    return null;
  }
}
