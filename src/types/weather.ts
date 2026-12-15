export type LocationSource = 'gps' | 'ip' | 'search' | 'saved';

export interface LocationInfo {
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
  source: LocationSource;
}

export type UnitSystem = 'metric' | 'imperial' | 'aviation';

export interface ForecastCurrent {
  time: string;
  interval: number;
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  precipitation: number;
  rain: number;
  showers: number;
  snowfall: number;
  weather_code: number;
  cloud_cover: number;
  pressure_msl: number;
  surface_pressure: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  wind_gusts_10m: number;
}

export interface ForecastHourly {
  time: string[];
  temperature_2m: number[];
  relative_humidity_2m: number[];
  dew_point_2m: number[];
  apparent_temperature: number[];
  precipitation_probability: (number | null)[];
  precipitation: number[];
  weather_code: number[];
  pressure_msl: number[];
  cloud_cover: number[];
  cloud_cover_low: number[];
  cloud_cover_mid: number[];
  cloud_cover_high: number[];
  visibility: number[];
  wind_speed_10m: number[];
  wind_direction_10m: number[];
  wind_gusts_10m: number[];
  uv_index: number[];
  cape: (number | null)[];
  freezing_level_height: (number | null)[];
  shortwave_radiation: number[];
}

export interface ForecastDaily {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  apparent_temperature_max: number[];
  apparent_temperature_min: number[];
  sunrise: string[];
  sunset: string[];
  daylight_duration: number[];
  uv_index_max: number[];
  precipitation_sum: number[];
  rain_sum: number[];
  precipitation_probability_max: (number | null)[];
  wind_speed_10m_max: number[];
  wind_gusts_10m_max: number[];
  wind_direction_10m_dominant: number[];
}

export interface ForecastMinutely15 {
  time: string[];
  precipitation: (number | null)[];
}

export interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  generationtime_ms: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation: string;
  elevation: number;
  current: ForecastCurrent;
  hourly: ForecastHourly;
  daily: ForecastDaily;
  minutely_15?: ForecastMinutely15;
}

export interface AirQualityCurrent {
  time: string;
  european_aqi: number | null;
  us_aqi: number | null;
  pm10: number | null;
  pm2_5: number | null;
  carbon_monoxide: number | null;
  nitrogen_dioxide: number | null;
  sulphur_dioxide: number | null;
  ozone: number | null;
  dust: number | null;
  uv_index: number | null;
}

export interface AirQualityResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  current: AirQualityCurrent;
}

export interface MultiModelHourly {
  time: string[];
  temperature_2m_ecmwf_ifs025?: (number | null)[];
  precipitation_ecmwf_ifs025?: (number | null)[];
  wind_speed_10m_ecmwf_ifs025?: (number | null)[];
  cloud_cover_ecmwf_ifs025?: (number | null)[];
  temperature_2m_gfs_seamless?: (number | null)[];
  precipitation_gfs_seamless?: (number | null)[];
  wind_speed_10m_gfs_seamless?: (number | null)[];
  cloud_cover_gfs_seamless?: (number | null)[];
  temperature_2m_icon_seamless?: (number | null)[];
  precipitation_icon_seamless?: (number | null)[];
  wind_speed_10m_icon_seamless?: (number | null)[];
  cloud_cover_icon_seamless?: (number | null)[];
}

export interface MultiModelResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  hourly: MultiModelHourly;
}

export interface RainViewerFrame {
  time: number;
  path: string;
}

export interface RainViewerResponse {
  version: string;
  generated: number;
  host: string;
  radar: {
    past: RainViewerFrame[];
    nowcast?: RainViewerFrame[];
  };
  satellite?: {
    infrared?: RainViewerFrame[];
  };
}

export interface WeatherDataBundle {
  forecast: OpenMeteoForecastResponse;
  airQuality: AirQualityResponse | null;
  multiModel: MultiModelResponse | null;
  rainViewer: RainViewerResponse | null;
  yesterdayDeltaC?: number | null;
  fetchedAt: string;
  fromCache: boolean;
}

export interface MinutelyRainSlot {
  timeLabel: string;
  mm: number;
  pctHeight: number;
}

export interface MinutelyNowcastInfo {
  hasRain: boolean;
  isRainingNow: boolean;
  minutesToStart: number | null;
  headline: string;
  subline: string;
  widgetAlert: string;
  slots: MinutelyRainSlot[];
}

export interface LifestyleIndexItem {
  id: 'driving' | 'outdoor' | 'umbrella' | 'drying';
  title: string;
  status: string;
  level: 'optimal' | 'caution' | 'poor';
  detail: string;
}

export type AlertSeverity = 'critical' | 'warning' | 'advisory';

export interface WeatherAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  recommendation: string;
  metricValue: string;
}

export interface BarometricTrend {
  delta3h: number;
  label: string;
  interpretation: string;
  trend: 'rising-fast' | 'rising' | 'steady' | 'falling' | 'falling-fast';
}

export interface ModelSummary {
  id: 'ecmwf_ifs025' | 'gfs_seamless' | 'icon_seamless';
  name: string;
  agency: string;
  resolution: string;
  currentTempC: number | null;
  maxTemp24hC: number | null;
  rain24hMm: number | null;
  currentWindKmh: number | null;
  currentCloudPct: number | null;
  available: boolean;
}

export interface ModelConsensus {
  models: ModelSummary[];
  confidenceScore: number;
  confidenceLabel: 'Alta' | 'Moderada' | 'Baja';
  tempStdDevC: number;
  rainSpreadMm: number;
  summary: string;
}

export interface MoonPhaseInfo {
  phaseName: string;
  illuminationPct: number;
  ageDays: number;
  emoji: string;
}

export interface WmoCodeInfo {
  code: number;
  label: string;
  shortLabel: string;
  category: 'clear' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
  iconKey: 'sun' | 'partly-cloudy' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';
  advice: string;
}
