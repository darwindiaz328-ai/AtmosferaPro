import React from 'react';
import {
  Cloud,
  Droplets,
  Gauge,
  Sun,
  Sunrise,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  BarometricTrend,
  OpenMeteoForecastResponse,
  UnitSystem,
} from '../types/weather';
import {
  computeMoonPhase,
  evaluateCape,
  evaluateDewPointComfort,
  evaluateUvIndex,
  findCurrentHourIndex,
  formatLocalTime,
  formatPressure,
  formatSpeed,
  formatTemp,
  formatVisibility,
  getBeaufortScale,
  getCardinalDirection,
} from '../utils/meteoPhysics';

interface AtmosphericMetricsGridProps {
  forecast: OpenMeteoForecastResponse;
  trend: BarometricTrend;
  units: UnitSystem;
}

export const AtmosphericMetricsGrid: React.FC<AtmosphericMetricsGridProps> = ({
  forecast,
  trend,
  units,
}) => {
  const { current, hourly, daily } = forecast;
  const idx = findCurrentHourIndex(hourly.time, current.time);

  const dewPoint = hourly.dew_point_2m[idx] ?? current.temperature_2m - 4;
  const dewComfort = evaluateDewPointComfort(dewPoint);

  const cloudLow = hourly.cloud_cover_low[idx] ?? 0;
  const cloudMid = hourly.cloud_cover_mid[idx] ?? 0;
  const cloudHigh = hourly.cloud_cover_high[idx] ?? 0;
  const visibility = hourly.visibility[idx] ?? 10000;
  const radiation = hourly.shortwave_radiation[idx] ?? 0;

  const cape = hourly.cape[idx] ?? 0;
  const capeInfo = evaluateCape(cape);
  const freezingM = hourly.freezing_level_height[idx];

  const uvNow = hourly.uv_index[idx] ?? 0;
  const uvMaxToday = daily.uv_index_max[0] ?? uvNow;
  const uvInfo = evaluateUvIndex(uvNow);

  const beaufort = getBeaufortScale(current.wind_speed_10m);
  const windCardinal = getCardinalDirection(current.wind_direction_10m);

  // Ciclo solar y lunar
  const sunriseIso = daily.sunrise[0];
  const sunsetIso = daily.sunset[0];
  const daylightSec = daily.daylight_duration[0] ?? 43200;
  const daylightHours = Math.floor(daylightSec / 3600);
  const daylightMins = Math.round((daylightSec % 3600) / 60);

  const nowMs = new Date(current.time).getTime();
  const riseMs = sunriseIso ? new Date(sunriseIso).getTime() : nowMs;
  const setMs = sunsetIso ? new Date(sunsetIso).getTime() : nowMs + 43200000;
  const sunProgress =
    setMs > riseMs ? Math.max(0, Math.min(1, (nowMs - riseMs) / (setMs - riseMs))) : 0.5;
  const sunAngle = Math.PI * (1 - sunProgress);
  const sunX = 100 + 74 * Math.cos(sunAngle);
  const sunY = 92 - 66 * Math.sin(sunAngle);

  const moon = computeMoonPhase(new Date(current.time));

  return (
    <section className="metrics-grid">
      {/* 1. Viento y Rosa de los Vientos */}
      <article className="metric-card glass-panel">
        <div className="metric-head">
          <Wind size={17} className="text-cyan" />
          <h3>Viento y Rosa de los Vientos</h3>
        </div>
        <div className="wind-card-body">
          <svg viewBox="0 0 120 120" className="compass-svg" aria-label="Rosa de los vientos">
            <circle cx="60" cy="60" r="50" fill="rgba(15,23,42,0.55)" stroke="rgba(148,163,184,0.28)" strokeWidth="1.5" />
            <circle cx="60" cy="60" r="34" fill="none" stroke="rgba(148,163,184,0.12)" strokeDasharray="2 3" />
            <text x="60" y="19" textAnchor="middle" className="compass-lbl">N</text>
            <text x="103" y="64" textAnchor="middle" className="compass-lbl">E</text>
            <text x="60" y="109" textAnchor="middle" className="compass-lbl">S</text>
            <text x="17" y="64" textAnchor="middle" className="compass-lbl">O</text>
            <g transform={`rotate(${current.wind_direction_10m} 60 60)`}>
              <polygon points="60,16 65,58 60,52 55,58" fill="#38bdf8" />
              <polygon points="60,104 64,62 60,68 56,62" fill="rgba(148,163,184,0.45)" />
            </g>
            <circle cx="60" cy="60" r="4" fill="#e2e8f0" />
          </svg>

          <div className="metric-kv-list">
            <div>
              <span>Sostenido</span>
              <strong className="mono">{formatSpeed(current.wind_speed_10m, units)}</strong>
            </div>
            <div>
              <span>Rachas</span>
              <strong className="mono text-amber">{formatSpeed(current.wind_gusts_10m, units)}</strong>
            </div>
            <div>
              <span>Rumbo</span>
              <strong className="mono">{windCardinal} ({Math.round(current.wind_direction_10m)}°)</strong>
            </div>
            <div>
              <span>Beaufort {beaufort.force}</span>
              <strong>{beaufort.name}</strong>
            </div>
          </div>
        </div>
        <p className="metric-foot">{beaufort.effect}</p>
      </article>

      {/* 2. Barómetro y Tendencia 3h */}
      <article className="metric-card glass-panel">
        <div className="metric-head">
          <Gauge size={17} className="text-amber" />
          <h3>Barómetro y Tendencia (3h)</h3>
        </div>
        <div className="metric-big mono">{formatPressure(current.pressure_msl, units)}</div>
        <div className="baro-meta mono">
          <span>Superficie: {formatPressure(current.surface_pressure, units)}</span>
          <span className={trend.delta3h < -0.7 ? 'text-amber' : trend.delta3h > 0.7 ? 'text-emerald' : 'text-sky'}>
            Δ3h: {trend.delta3h >= 0 ? '+' : ''}
            {trend.delta3h.toFixed(1)} hPa ({trend.label})
          </span>
        </div>
        <div className="baro-scale">
          <div
            className="baro-marker"
            style={{
              left: `${Math.max(4, Math.min(96, ((current.pressure_msl - 980) / 60) * 100))}%`,
            }}
          />
        </div>
        <div className="baro-labels mono">
          <span>980 Baja</span>
          <span>1013 Normal</span>
          <span>1040 Alta</span>
        </div>
        <p className="metric-foot">{trend.interpretation}</p>
      </article>

      {/* 3. Humedad y Punto de Rocío */}
      <article className="metric-card glass-panel">
        <div className="metric-head">
          <Droplets size={17} className="text-sky" />
          <h3>Humedad y Punto de Rocío</h3>
        </div>
        <div className="metric-split-values">
          <div>
            <span className="small-lbl">Humedad Relativa</span>
            <div className="metric-big mono">{Math.round(current.relative_humidity_2m)}%</div>
          </div>
          <div>
            <span className="small-lbl">Punto de Rocío</span>
            <div className="metric-big mono">{formatTemp(dewPoint, units, 1)}</div>
          </div>
        </div>
        <div className="comfort-badge" style={{ borderColor: dewComfort.color, color: dewComfort.color }}>
          Confort Higrotérmico: <strong>{dewComfort.level}</strong>
        </div>
        <p className="metric-foot">{dewComfort.description}</p>
      </article>

      {/* 4. Capas de Nubosidad y Visibilidad */}
      <article className="metric-card glass-panel">
        <div className="metric-head">
          <Cloud size={17} className="text-slate" />
          <h3>Capas de Nubosidad y Visibilidad</h3>
        </div>
        <div className="cloud-bars">
          {[
            { label: 'Baja (< 2 km)', val: cloudLow },
            { label: 'Media (2–6 km)', val: cloudMid },
            { label: 'Alta (> 6 km)', val: cloudHigh },
          ].map((c) => (
            <div key={c.label} className="cloud-row">
              <div className="cloud-row-lbl">
                <span>{c.label}</span>
                <span className="mono">{Math.round(c.val)}%</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill bg-sky" style={{ width: `${Math.min(100, c.val)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="metric-kv-inline mono">
          <span>Visibilidad: <strong>{formatVisibility(visibility, units)}</strong></span>
          <span>Radiación: <strong>{Math.round(radiation)} W/m²</strong></span>
        </div>
      </article>

      {/* 5. Estabilidad Convectiva (CAPE) y Nivel de Congelación */}
      <article className="metric-card glass-panel">
        <div className="metric-head">
          <Zap size={17} className="text-amber" />
          <h3>Convección (CAPE) e Isoterma 0°C</h3>
        </div>
        <div className="metric-big mono">{Math.round(cape)} J/kg</div>
        <div className="comfort-badge" style={{ borderColor: capeInfo.color, color: capeInfo.color }}>
          Estabilidad: <strong>{capeInfo.level}</strong>
        </div>
        <div className="metric-kv-inline mono">
          <span>
            Nivel 0 °C:{' '}
            <strong>
              {freezingM != null
                ? `${Math.round(freezingM)} m (${Math.round(freezingM * 3.28084)} ft)`
                : 'N/D'}
            </strong>
          </span>
        </div>
        <p className="metric-foot">{capeInfo.description}</p>
      </article>

      {/* 6. Índice UV y Radiación */}
      <article className="metric-card glass-panel">
        <div className="metric-head">
          <Sun size={17} className="text-amber" />
          <h3>Índice UV y Radiación Solar</h3>
        </div>
        <div className="metric-split-values">
          <div>
            <span className="small-lbl">UV Actual</span>
            <div className="metric-big mono" style={{ color: uvInfo.color }}>
              {uvNow.toFixed(1)}
            </div>
          </div>
          <div>
            <span className="small-lbl">Máximo Hoy</span>
            <div className="metric-big mono">{uvMaxToday.toFixed(1)}</div>
          </div>
        </div>
        <div className="uv-spectrum">
          <div
            className="uv-pin"
            style={{ left: `${Math.max(3, Math.min(97, (uvNow / 12) * 100))}%` }}
          />
        </div>
        <p className="metric-foot">
          <strong>Nivel {uvInfo.level}:</strong> {uvInfo.advice}
        </p>
      </article>

      {/* 7. Ciclo Solar y Fase Lunar */}
      <article className="metric-card glass-panel metric-card-wide">
        <div className="metric-head">
          <Sunrise size={17} className="text-amber" />
          <h3>Ciclo Solar y Efemérides Lunares</h3>
        </div>
        <div className="astro-grid">
          <div className="solar-arc-box">
            <svg viewBox="0 0 200 105" className="solar-svg">
              <line x1="16" y1="92" x2="184" y2="92" stroke="rgba(148,163,184,0.3)" strokeWidth="1.5" />
              <path
                d="M 26 92 A 74 66 0 0 1 174 92"
                fill="none"
                stroke="rgba(250, 204, 21, 0.35)"
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
              <circle cx={sunX} cy={sunY} r="7" fill="#facc15" />
              <circle cx={sunX} cy={sunY} r="13" fill="rgba(250, 204, 21, 0.2)" />
            </svg>
            <div className="solar-times mono">
              <span>Amanecer: <strong>{formatLocalTime(sunriseIso)}</strong></span>
              <span>Duración luz: <strong>{daylightHours}h {daylightMins}m</strong></span>
              <span>Atardecer: <strong>{formatLocalTime(sunsetIso)}</strong></span>
            </div>
          </div>

          <div className="lunar-box">
            <div className="lunar-emoji" aria-hidden="true">{moon.emoji}</div>
            <div>
              <div className="lunar-phase">{moon.phaseName}</div>
              <div className="lunar-meta mono">
                Iluminación: {moon.illuminationPct}% · Edad: {moon.ageDays} días
              </div>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
};
