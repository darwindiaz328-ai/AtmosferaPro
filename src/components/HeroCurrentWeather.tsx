import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Droplets,
  Gauge,
  LayoutGrid,
  Mountain,
  Navigation,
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
  convertTempValue,
  formatLocalTime,
  formatPressure,
  formatSpeed,
  formatTemp,
  getCardinalDirection,
  getTempUnitSymbol,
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
  onPinWidget?: () => void;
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
  onPinWidget,
}) => {
  const [showFullDiagnosis, setShowFullDiagnosis] = useState(false);

  const { current, daily, elevation, timezone_abbreviation } = bundle.forecast;
  const wmo = getWmoInfo(current.weather_code);
  const tMin = daily.temperature_2m_min[0];
  const tMax = daily.temperature_2m_max[0];

  const mainTempNumber = convertTempValue(current.temperature_2m, units).toFixed(1);
  const unitSym = getTempUnitSymbol(units);

  const confidenceColor =
    consensus.confidenceLabel === 'Alta'
      ? 'pill-emerald'
      : consensus.confidenceLabel === 'Moderada'
      ? 'pill-amber'
      : 'pill-red';

  const trendColorClass =
    trend.delta3h < -0.7 ? 'text-amber' : trend.delta3h > 0.7 ? 'text-emerald' : 'text-sky';

  return (
    <section className="hero-card hero-compact hero-luxury glass-panel">
      <div className="hero-ambient-glow" aria-hidden="true" />

      {/* Cabecera de 1 línea */}
      <div className="hero-compact-head">
        <div className="hero-title-inline">
          <h1>{location.name}</h1>
          <span className="live-mini-pill">
            <span className="pulse-dot" />
            EN VIVO
          </span>
        </div>

        <div className="hero-head-actions">
          {onPinWidget && (
            <button
              type="button"
              className="widget-pin-btn"
              onClick={() => {
                triggerHaptic('medium');
                onPinWidget();
              }}
              title="Añadir esta tarjeta como widget en la pantalla de inicio"
              aria-label="Añadir widget a pantalla de inicio"
            >
              <LayoutGrid size={13} />
              <span>Widget</span>
            </button>
          )}

          <button
            type="button"
            className={`confidence-pill confidence-pill-sm ${confidenceColor}`}
            onClick={onJumpToModels}
            title="Ver consenso multi-modelo ECMWF + GFS + ICON"
          >
            <ShieldCheck size={13} />
            <span className="mono">{consensus.confidenceScore}%</span>
            <span className="hide-on-xs">Fiabilidad</span>
          </button>
        </div>
      </div>

      {/* Bloque escultural Temperatura + Condición */}
      <div className="hero-sculpture-row">
        <div className="hero-temp-display">
          <div className="hero-temp-giant mono">
            <span className="temp-gradient-num">{mainTempNumber}</span>
            <sup className="temp-unit-sup">{unitSym}</sup>
          </div>

          <div className="hero-condition-stack">
            <span className="condition-pill">{wmo.label}</span>
            <span className="feels-like-lbl mono">
              Sensación {formatTemp(current.apparent_temperature, units, 1)}
            </span>
          </div>

          <div className="hero-extremes-pills mono">
            <span className="extreme-tag extreme-max">
              ↑ Máx {formatTemp(tMax, units, 0)}
            </span>
            <span className="extreme-tag extreme-min">
              ↓ Mín {formatTemp(tMin, units, 0)}
            </span>
          </div>
        </div>

        <div className="hero-orb-stage">
          <div className="hero-orb-halo" aria-hidden="true" />
          <WeatherIcon code={current.weather_code} isDay={current.is_day} size={74} />
        </div>
      </div>

      {/* 3 KPIs siempre en fila horizontal en 1 sola línea limpia */}
      <div className="hero-kpi-row">
        <div className="kpi-mini-card kpi-luxury">
          <div className="kpi-mini-lbl">
            <Droplets size={12} className="text-sky" />
            <span>HUMEDAD</span>
          </div>
          <div className="kpi-mini-val mono">{Math.round(current.relative_humidity_2m)}%</div>
          <div className="kpi-micro-bar">
            <i
              style={{
                width: `${Math.min(100, Math.max(6, current.relative_humidity_2m))}%`,
                background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
              }}
            />
          </div>
          <div className="kpi-mini-sub mono">Nubes {Math.round(current.cloud_cover)}%</div>
        </div>

        <div className="kpi-mini-card kpi-luxury">
          <div className="kpi-mini-lbl">
            <Wind size={12} className="text-cyan" />
            <span>VIENTO {getCardinalDirection(current.wind_direction_10m)}</span>
          </div>
          <div className="kpi-wind-inline">
            <span className="kpi-mini-val mono">{formatSpeed(current.wind_speed_10m, units)}</span>
            <span
              className="wind-dir-badge"
              style={{ transform: `rotate(${current.wind_direction_10m + 180}deg)` }}
              title={`Dirección ${Math.round(current.wind_direction_10m)}°`}
            >
              <Navigation size={11} />
            </span>
          </div>
          <div className="kpi-mini-sub mono">Racha {formatSpeed(current.wind_gusts_10m, units)}</div>
        </div>

        <div className="kpi-mini-card kpi-luxury">
          <div className="kpi-mini-lbl">
            <Gauge size={12} className="text-amber" />
            <span>PRESIÓN</span>
          </div>
          <div className="kpi-mini-val mono">{formatPressure(current.pressure_msl, units)}</div>
          <div className={`kpi-mini-sub mono ${trendColorClass}`}>
            {trend.delta3h >= 0 ? '▲ +' : '▼ '}
            {trend.delta3h.toFixed(1)} hPa · {trend.label}
          </div>
        </div>
      </div>

      {/* Cápsula colapsable de Diagnóstico Sinóptico */}
      <div className="expert-diagnosis expert-diagnosis-compact diagnosis-iridescent">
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
            <span className="sparkle-badge">
              <Sparkles size={12} />
            </span>
            <span className="diagnosis-preview-text">
              {showFullDiagnosis ? 'Análisis Sinóptico del Meteorólogo' : wmo.advice}
            </span>
          </div>
          <span className="diagnosis-action-lbl">
            {showFullDiagnosis ? 'Cerrar' : 'Análisis'}
            {showFullDiagnosis ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </button>

        {showFullDiagnosis && (
          <div className="diagnosis-expanded-body">
            <p>{diagnosis}</p>
            <p className="diagnosis-advice">
              <strong>Directriz operativa:</strong> {wmo.advice}
            </p>
            <div className="station-coords mono">
              <span>
                <Compass size={12} /> {location.latitude.toFixed(3)}°, {location.longitude.toFixed(3)}°
              </span>
              <span>
                <Mountain size={12} /> {Math.round(elevation)} m s.n.m.
              </span>
              <span>
                <Clock size={12} /> {formatLocalTime(current.time)} ({timezone_abbreviation}) · {lastUpdatedLabel}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
