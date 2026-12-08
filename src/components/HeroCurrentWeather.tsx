import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Droplets,
  Gauge,
  Mountain,
  ShieldCheck,
  Sparkles,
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
import { triggerHaptic } from '../utils/nativeBridge';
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
  const [showFullDiagnosis, setShowFullDiagnosis] = useState(false);

  const { current, daily, elevation, timezone_abbreviation } = bundle.forecast;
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
    <section className="hero-card hero-compact glass-panel">
      {/* Cabecera de 1 línea */}
      <div className="hero-compact-head">
        <div className="hero-title-inline">
          <h1>{location.name}</h1>
          <span className="live-mini-pill">
            <span className="pulse-dot" />
            En vivo
          </span>
        </div>

        <button
          type="button"
          className={`confidence-pill confidence-pill-sm ${confidenceColor}`}
          onClick={onJumpToModels}
          title="Ver consenso ECMWF + GFS + ICON"
        >
          <ShieldCheck size={14} />
          <span className="mono">{consensus.confidenceScore}%</span>
        </button>
      </div>

      {/* Temperatura + Condición */}
      <div className="hero-compact-main">
        <div className="hero-icon-wrap hero-icon-sm">
          <WeatherIcon code={current.weather_code} isDay={current.is_day} size={54} />
        </div>
        <div className="hero-temp-meta">
          <div className="hero-temp-row">
            <span className="hero-temp-value hero-temp-sm mono">
              {formatTemp(current.temperature_2m, units, 1)}
            </span>
            <div className="hero-minmax mono">
              <span>↑ {formatTemp(tMax, units, 0)}</span>
              <span>↓ {formatTemp(tMin, units, 0)}</span>
            </div>
          </div>
          <div className="hero-wmo-compact">
            <strong>{wmo.label}</strong> · ST {formatTemp(current.apparent_temperature, units, 1)}
          </div>
        </div>
      </div>

      {/* 3 KPIs siempre en fila horizontal fija (incluso en teléfono) */}
      <div className="hero-kpi-row">
        <div className="kpi-mini-card">
          <div className="kpi-mini-lbl">
            <Droplets size={13} className="text-sky" /> Humedad
          </div>
          <div className="kpi-mini-val mono">{Math.round(current.relative_humidity_2m)}%</div>
          <div className="kpi-mini-sub mono">Nubes {Math.round(current.cloud_cover)}%</div>
        </div>

        <div className="kpi-mini-card">
          <div className="kpi-mini-lbl">
            <Wind size={13} className="text-cyan" /> {getCardinalDirection(current.wind_direction_10m)}
          </div>
          <div className="kpi-mini-val mono">{formatSpeed(current.wind_speed_10m, units)}</div>
          <div className="kpi-mini-sub mono">Racha {formatSpeed(current.wind_gusts_10m, units)}</div>
        </div>

        <div className="kpi-mini-card">
          <div className="kpi-mini-lbl">
            <Gauge size={13} className="text-amber" /> Presión
          </div>
          <div className="kpi-mini-val mono">{formatPressure(current.pressure_msl, units)}</div>
          <div className="kpi-mini-sub mono">
            {trend.delta3h >= 0 ? '+' : ''}
            {trend.delta3h.toFixed(1)} hPa/3h
          </div>
        </div>
      </div>

      {/* Diagnóstico sinóptico colapsable */}
      <div className="expert-diagnosis expert-diagnosis-compact">
        <button
          type="button"
          className="diagnosis-toggle-btn"
          onClick={() => {
            triggerHaptic('light');
            setShowFullDiagnosis((v) => !v);
          }}
          aria-expanded={showFullDiagnosis}
        >
          <div className="diagnosis-toggle-left">
            <Sparkles size={14} className="text-sky" />
            <span className="diagnosis-preview-text">
              {showFullDiagnosis ? 'Diagnóstico del Meteorólogo' : wmo.advice}
            </span>
          </div>
          <span className="diagnosis-action-lbl">
            {showFullDiagnosis ? 'Ocultar' : 'Ver análisis'}
            {showFullDiagnosis ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        </button>

        {showFullDiagnosis && (
          <div className="diagnosis-expanded-body">
            <p>{diagnosis}</p>
            <p className="diagnosis-advice">
              <strong>Recomendación:</strong> {wmo.advice}
            </p>
            <div className="station-coords mono">
              <span>
                <Compass size={12} /> {location.latitude.toFixed(3)}°, {location.longitude.toFixed(3)}°
              </span>
              <span>
                <Mountain size={12} /> {Math.round(elevation)} m
              </span>
              <span>
                <Clock size={12} /> {formatLocalTime(current.time)} ({timezone_abbreviation}) · Sync {lastUpdatedLabel}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
