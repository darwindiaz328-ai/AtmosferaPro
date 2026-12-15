import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Droplets,
  Gauge,
  LayoutGrid,
  Mountain,
  Share2,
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
  favoritesCount?: number;
  activeFavoriteIndex?: number;
  onCycleFavorite?: (dir: 1 | -1) => void;
  onShareWeather?: () => void;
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
  favoritesCount = 0,
  activeFavoriteIndex = -1,
  onCycleFavorite,
  onShareWeather,
  onJumpToModels,
  onPinWidget,
}) => {
  const [showFullDiagnosis, setShowFullDiagnosis] = useState(false);
  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);

  const { current, daily, elevation, timezone_abbreviation } = bundle.forecast;
  const wmo = getWmoInfo(current.weather_code);
  const tMin = daily.temperature_2m_min[0] ?? current.temperature_2m - 4;
  const tMax = daily.temperature_2m_max[0] ?? current.temperature_2m + 4;
  const minDisp = Math.round(convertTempValue(tMin, units));
  const maxDisp = Math.round(convertTempValue(tMax, units));
  const tempPct = Math.max(
    8,
    Math.min(92, ((current.temperature_2m - tMin) / Math.max(1, tMax - tMin)) * 100)
  );
  const windCard = getCardinalDirection(current.wind_direction_10m);

  const mainTempNumber = convertTempValue(current.temperature_2m, units).toFixed(1);
  const unitSym = getTempUnitSymbol(units);

  const confidenceColor =
    consensus.confidenceLabel === 'Alta'
      ? 'pill-emerald'
      : consensus.confidenceLabel === 'Moderada'
      ? 'pill-amber'
      : 'pill-red';

  const trendColorClass = trend.delta3h >= 0 ? 'text-emerald' : 'text-sky';

  const yesterdayLabel = (() => {
    const dC = bundle.yesterdayDeltaC;
    if (dC == null || !Number.isFinite(dC)) return null;
    const mag = units === 'imperial' ? Math.abs(dC * 1.8) : Math.abs(dC);
    if (mag < 0.5) return 'Similar a ayer a esta hora';
    const sym = getTempUnitSymbol(units);
    return dC > 0
      ? `↑ ${mag.toFixed(1)} ${sym} más cálido que ayer`
      : `↓ ${mag.toFixed(1)} ${sym} más fresco que ayer`;
  })();

  return (
    <section
      className="hero-card hero-compact hero-luxury glass-panel"
      onTouchStart={(e) => {
        if (favoritesCount < 2 || !onCycleFavorite) return;
        swipeStartX.current = e.touches[0].clientX;
        swipeStartY.current = e.touches[0].clientY;
      }}
      onTouchEnd={(e) => {
        if (
          favoritesCount < 2 ||
          !onCycleFavorite ||
          swipeStartX.current == null ||
          swipeStartY.current == null
        ) {
          return;
        }
        const dx = e.changedTouches[0].clientX - swipeStartX.current;
        const dy = e.changedTouches[0].clientY - swipeStartY.current;
        swipeStartX.current = null;
        swipeStartY.current = null;
        if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          triggerHaptic('light');
          onCycleFavorite(dx < 0 ? 1 : -1);
        }
      }}
    >
      <div className="hero-ambient-glow" aria-hidden="true" />

      {/* Cabecera de 1 línea */}
      <div className="hero-compact-head">
        <div>
          <div className="hero-title-inline">
            <h1>{location.name}</h1>
            <span className="live-mini-pill">
              <span className="pulse-dot" />
              EN VIVO
            </span>
          </div>
          {favoritesCount >= 2 && (
            <div className="fav-carousel-dots" aria-label="Ciudades favoritas">
              {Array.from({ length: Math.min(favoritesCount, 6) }).map((_, i) => (
                <span
                  key={i}
                  className={`fav-dot ${i === activeFavoriteIndex ? 'active' : ''}`}
                />
              ))}
            </div>
          )}
        </div>

        <div className="hero-head-actions">
          {onShareWeather && (
            <button
              type="button"
              className="widget-pin-btn hero-share-btn"
              onClick={() => {
                triggerHaptic('light');
                onShareWeather();
              }}
              title="Compartir reporte o postal del clima"
              aria-label="Compartir clima"
            >
              <Share2 size={13} />
            </button>
          )}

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
            <span className="feels-like-lbl feels-like-inline mono">
              <Thermometer size={12} className="text-slate" />
              <span>Sensación {formatTemp(current.apparent_temperature, units, 1)}</span>
            </span>
          </div>

          {yesterdayLabel && <div className="yesterday-delta-lbl mono">{yesterdayLabel}</div>}

          <div className="hero-temp-range-row mono">
            <span className="range-end">
              <strong>{minDisp}°</strong> Mín
            </span>
            <div className="hero-range-track" aria-label={`Rango térmico de ${minDisp}° a ${maxDisp}°`}>
              <div className="hero-range-fill" style={{ width: `${tempPct}%` }} />
              <span className="hero-range-thumb" style={{ left: `${tempPct}%` }} />
            </div>
            <span className="range-end">
              <strong>{maxDisp}°</strong> Máx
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
            <span>VIENTO {windCard}</span>
          </div>
          <div className="kpi-wind-inline">
            <span className="kpi-mini-val mono">{formatSpeed(current.wind_speed_10m, units)}</span>
            <span className="wind-card-chip mono" title={`Dirección ${Math.round(current.wind_direction_10m)}°`}>
              ➤ {windCard}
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
            {trend.delta3h.toFixed(1)} hPa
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
