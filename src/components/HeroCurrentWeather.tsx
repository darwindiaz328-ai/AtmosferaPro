import React from 'react';
import {
  Clock,
  Compass,
  Droplets,
  Gauge,
  Mountain,
  Navigation,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';
import type {
  BarometricTrend,
  LocationInfo,
  ModelConsensus,
  UnitSystem,
  WeatherDataBundle,
} from '../types/weather';
import {
  formatLocalTime,
  formatPressure,
  formatSpeed,
  formatTemp,
  getCardinalDirection,
  getWmoInfo,
} from '../utils/meteoPhysics';
import { WeatherIcon } from './WeatherIcon';

interface HeroCurrentWeatherProps {
  location: LocationInfo;
  bundle: WeatherDataBundle;
  trend: BarometricTrend;
  consensus: ModelConsensus;
  diagnosis: string;
  units: UnitSystem;
  lastUpdatedLabel: string;
  onJumpToModels: () => void;
}

const SOURCE_LABELS: Record<LocationInfo['source'], string> = {
  gps: 'GPS de Alta Precisión',
  ip: 'Geolocalización IP',
  search: 'Selección Manual',
  saved: 'Zona Guardada',
};

export const HeroCurrentWeather: React.FC<HeroCurrentWeatherProps> = ({
  location,
  bundle,
  trend,
  consensus,
  diagnosis,
  units,
  lastUpdatedLabel,
  onJumpToModels,
}) => {
  const { current, daily, elevation, timezone, timezone_abbreviation } = bundle.forecast;
  const wmo = getWmoInfo(current.weather_code);
  const tMin = daily.temperature_2m_min[0];
  const tMax = daily.temperature_2m_max[0];

  const confidenceColor =
    consensus.confidenceLabel === 'Alta'
      ? 'pill-emerald'
      : consensus.confidenceLabel === 'Moderada'
      ? 'pill-amber'
      : 'pill-red';

  return (
    <section className="hero-card glass-panel">
      <div className="hero-top-meta">
        <div className="hero-location-block">
          <div className="location-title-row">
            <h1>{location.name}</h1>
            <span className="source-chip">
              <Navigation size={12} />
              {SOURCE_LABELS[location.source]}
            </span>
          </div>
          <p className="location-subtitle">
            {[location.admin1, location.country].filter(Boolean).join(', ')}
          </p>
          <div className="station-coords mono">
            <span>
              <Compass size={13} /> {location.latitude.toFixed(4)}°, {location.longitude.toFixed(4)}°
            </span>
            <span>
              <Mountain size={13} /> {Math.round(elevation)} m s.n.m.
            </span>
            <span>
              <Clock size={13} /> {formatLocalTime(current.time)} ({timezone_abbreviation} · {timezone})
            </span>
          </div>
        </div>

        <div className="hero-top-right">
          <button
            type="button"
            className={`confidence-pill ${confidenceColor}`}
            onClick={onJumpToModels}
            title="Ver comparación detallada entre ECMWF, GFS e ICON"
          >
            <ShieldCheck size={16} />
            <span>
              Consenso Multi-Modelo: <strong className="mono">{consensus.confidenceScore}%</strong> ({consensus.confidenceLabel})
            </span>
          </button>
          <span className="updated-stamp mono">Sincronizado: {lastUpdatedLabel}</span>
        </div>
      </div>

      <div className="hero-main-grid">
        <div className="hero-temp-cluster">
          <div className="hero-icon-wrap">
            <WeatherIcon code={current.weather_code} isDay={current.is_day} size={76} />
          </div>
          <div>
            <div className="hero-temp-value mono">{formatTemp(current.temperature_2m, units, 1)}</div>
            <div className="hero-wmo-label">{wmo.label}</div>
            <div className="hero-sub-temps mono">
              <span>
                <Thermometer size={14} /> Sensación: <strong>{formatTemp(current.apparent_temperature, units, 1)}</strong>
              </span>
              <span>
                Mín: <strong>{formatTemp(tMin, units, 0)}</strong> / Máx: <strong>{formatTemp(tMax, units, 0)}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="hero-quick-stats">
          <div className="quick-stat">
            <div className="quick-stat-label">
              <Droplets size={14} className="text-sky" /> Humedad
            </div>
            <div className="quick-stat-val mono">{Math.round(current.relative_humidity_2m)}%</div>
            <div className="quick-stat-sub">Nubosidad: {Math.round(current.cloud_cover)}%</div>
          </div>

          <div className="quick-stat">
            <div className="quick-stat-label">
              <Wind size={14} className="text-cyan" /> Viento {getCardinalDirection(current.wind_direction_10m)}
            </div>
            <div className="quick-stat-val mono">{formatSpeed(current.wind_speed_10m, units)}</div>
            <div className="quick-stat-sub">Rachas: {formatSpeed(current.wind_gusts_10m, units)}</div>
          </div>

          <div className="quick-stat">
            <div className="quick-stat-label">
              <Gauge size={14} className="text-amber" /> Presión MSL
            </div>
            <div className="quick-stat-val mono">{formatPressure(current.pressure_msl, units)}</div>
            <div className="quick-stat-sub">
              3h: {trend.delta3h >= 0 ? '+' : ''}
              {trend.delta3h.toFixed(1)} hPa ({trend.label})
            </div>
          </div>
        </div>
      </div>

      <div className="expert-diagnosis">
        <div className="diagnosis-header">
          <Sparkles size={16} className="text-sky" />
          <span>Diagnóstico del Ingeniero Meteorológico</span>
        </div>
        <p>{diagnosis}</p>
        <p className="diagnosis-advice">
          <strong>Recomendación operativa:</strong> {wmo.advice}
        </p>
      </div>
    </section>
  );
};
