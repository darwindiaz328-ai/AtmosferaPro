import React, { useEffect, useState } from 'react';
import {
  Activity,
  ChevronRight,
  Cloud,
  Droplets,
  Gauge,
  Navigation,
  Sun,
  Sunrise,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type {
  AirQualityResponse,
  BarometricTrend,
  OpenMeteoForecastResponse,
  UnitSystem,
} from '../types/weather';
import {
  computeMoonPhase,
  evaluateAqi,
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
import { triggerHaptic } from '../utils/nativeBridge';

interface AtmosphericMetricsGridProps {
  forecast: OpenMeteoForecastResponse;
  airQuality: AirQualityResponse | null;
  trend: BarometricTrend;
  units: UnitSystem;
  onDetailOpenChange?: (open: boolean) => void;
  closeDetailSignal?: number;
}

type SensorKey = 'wind' | 'barometer' | 'humidity' | 'aqi' | 'clouds' | 'cape' | 'uv' | 'astro';

export const AtmosphericMetricsGrid: React.FC<AtmosphericMetricsGridProps> = ({
  forecast,
  airQuality,
  trend,
  units,
  onDetailOpenChange,
  closeDetailSignal,
}) => {
  const [selectedSensor, setSelectedSensor] = useState<SensorKey | null>(null);

  useEffect(() => {
    onDetailOpenChange?.(selectedSensor !== null);
  }, [selectedSensor, onDetailOpenChange]);

  useEffect(() => {
    if (closeDetailSignal && closeDetailSignal > 0) {
      setSelectedSensor(null);
    }
  }, [closeDetailSignal]);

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

  const aq = airQuality?.current ?? null;
  const usAqi = aq?.us_aqi ?? null;
  const euAqi = aq?.european_aqi ?? null;
  const aqiInfo = evaluateAqi(usAqi);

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

  const baroPinPct = Math.max(5, Math.min(95, ((current.pressure_msl - 980) / 60) * 100));
  const uvPinPct = Math.max(4, Math.min(96, (uvNow / 12) * 100));
  const aqiPinPct = usAqi != null ? Math.max(4, Math.min(96, (usAqi / 200) * 100)) : 8;

  const openDetail = (key: SensorKey) => {
    triggerHaptic('light');
    setSelectedSensor(key);
  };

  return (
    <>
      <div className="bento-header-row">
        <div>
          <h2 className="bento-section-title">Instrumentación Atmosférica</h2>
          <p className="panel-subtitle">Toca cualquier módulo para desplegar su telemetría detallada</p>
        </div>
      </div>

      <section className="bento-grid">
        {/* 1. Viento */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('wind')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-cyan">
              <Wind size={13} />
            </span>
            <span>VIENTO</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value-row">
            <span className="bento-value mono">{formatSpeed(current.wind_speed_10m, units)}</span>
            <span
              className="bento-mini-compass"
              style={{ transform: `rotate(${current.wind_direction_10m + 180}deg)` }}
            >
              <Navigation size={12} />
            </span>
          </div>
          <div className="bento-sub mono">
            {windCardinal} {Math.round(current.wind_direction_10m)}° · Racha {formatSpeed(current.wind_gusts_10m, units)}
          </div>
          <div className="bento-micro-footer">
            <span className="bento-tag">Beaufort {beaufort.force} · {beaufort.name}</span>
          </div>
        </button>

        {/* 2. Barómetro */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('barometer')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-amber">
              <Gauge size={13} />
            </span>
            <span>BARÓMETRO</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value mono">{formatPressure(current.pressure_msl, units)}</div>
          <div className="bento-mini-spectrum baro-mini-grad">
            <i style={{ left: `${baroPinPct}%` }} />
          </div>
          <div className="bento-sub mono">
            {trend.delta3h >= 0 ? '▲ +' : '▼ '}{trend.delta3h.toFixed(1)} hPa · {trend.label}
          </div>
        </button>

        {/* 3. Humedad y Rocío */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('humidity')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-sky">
              <Droplets size={13} />
            </span>
            <span>HUMEDAD · ROCÍO</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value mono">{Math.round(current.relative_humidity_2m)}%</div>
          <div className="bento-mini-progress">
            <i style={{ width: `${Math.min(100, current.relative_humidity_2m)}%`, background: dewComfort.color }} />
          </div>
          <div className="bento-sub mono">
            Rocío {formatTemp(dewPoint, units, 1)} · <strong style={{ color: dewComfort.color }}>{dewComfort.level}</strong>
          </div>
        </button>

        {/* 4. Calidad del Aire */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('aqi')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-emerald">
              <Activity size={13} />
            </span>
            <span>CALIDAD AIRE</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value mono" style={{ color: aqiInfo.color }}>
            {usAqi != null ? `AQI ${Math.round(usAqi)}` : 'N/D'}
          </div>
          <div className="bento-mini-spectrum uv-mini-grad">
            <i style={{ left: `${aqiPinPct}%` }} />
          </div>
          <div className="bento-sub mono">
            {aqiInfo.level} · PM2.5 {aq?.pm2_5 != null ? `${aq.pm2_5.toFixed(1)}` : '—'}
          </div>
        </button>

        {/* 5. Nubosidad y Visibilidad */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('clouds')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-slate">
              <Cloud size={13} />
            </span>
            <span>NUBES · VISIB.</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value mono">{Math.round(current.cloud_cover)}%</div>
          <div className="bento-mini-progress">
            <i style={{ width: `${Math.min(100, current.cloud_cover)}%`, background: 'linear-gradient(90deg, #64748b, #cbd5e1)' }} />
          </div>
          <div className="bento-sub mono">
            Vis {formatVisibility(visibility, units)} · {Math.round(radiation)} W/m²
          </div>
        </button>

        {/* 6. Convección CAPE */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('cape')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-amber">
              <Zap size={13} />
            </span>
            <span>CONVECCIÓN CAPE</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value mono">{Math.round(cape)} <small>J/kg</small></div>
          <div className="bento-sub mono">
            Isoterma 0°C: {freezingM != null ? `${Math.round(freezingM)} m` : 'N/D'}
          </div>
          <div className="bento-micro-footer">
            <span className="bento-tag" style={{ color: capeInfo.color, borderColor: capeInfo.color }}>
              {capeInfo.level}
            </span>
          </div>
        </button>

        {/* 7. Índice UV */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('uv')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-amber">
              <Sun size={13} />
            </span>
            <span>RADIACIÓN UV</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-value mono" style={{ color: uvInfo.color }}>
            UV {uvNow.toFixed(1)}
          </div>
          <div className="bento-mini-spectrum uv-mini-grad">
            <i style={{ left: `${uvPinPct}%` }} />
          </div>
          <div className="bento-sub mono">
            {uvInfo.level} · Pico hoy {uvMaxToday.toFixed(1)}
          </div>
        </button>

        {/* 8. Sol y Luna */}
        <button type="button" className="bento-tile bento-luxury glass-panel" onClick={() => openDetail('astro')}>
          <div className="bento-top">
            <span className="bento-icon-pill pill-amber">
              <Sunrise size={13} />
            </span>
            <span>CICLO ASTRAL</span>
            <ChevronRight size={13} className="bento-chevron" />
          </div>
          <div className="bento-astro-mini">
            <span className="bento-value mono">{moon.emoji} {moon.illuminationPct}%</span>
            <svg viewBox="0 0 64 26" className="bento-mini-arc" aria-hidden="true">
              <path d="M 4 22 A 28 20 0 0 1 60 22" fill="none" stroke="rgba(250,204,21,0.3)" strokeWidth="2" strokeDasharray="2 2" />
              <circle
                cx={32 + 28 * Math.cos(sunAngle)}
                cy={22 - 18 * Math.sin(sunAngle)}
                r="3.2"
                fill="#facc15"
              />
            </svg>
          </div>
          <div className="bento-sub mono">
            ☀ {formatLocalTime(sunriseIso)} → {formatLocalTime(sunsetIso)}
          </div>
        </button>
      </section>

      {/* Bottom Sheet de detalle técnico */}
      {selectedSensor && (
        <div
          className="modal-backdrop sheet-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedSensor(null)}
        >
          <div className="sheet-card glass-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="modal-head">
              <div className="panel-title-wrap">
                <h3>
                  {selectedSensor === 'wind' && 'Viento y Rosa de los Vientos'}
                  {selectedSensor === 'barometer' && 'Barómetro y Tendencia Sinóptica (3h)'}
                  {selectedSensor === 'humidity' && 'Humedad y Punto de Rocío'}
                  {selectedSensor === 'aqi' && 'Calidad del Aire y Aerosoles (CAMS)'}
                  {selectedSensor === 'clouds' && 'Capas de Nubosidad y Visibilidad'}
                  {selectedSensor === 'cape' && 'Estabilidad Convectiva (CAPE) e Isoterma 0°C'}
                  {selectedSensor === 'uv' && 'Índice UV y Radiación Solar'}
                  {selectedSensor === 'astro' && 'Ciclo Solar y Efemérides Lunares'}
                </h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedSensor(null)}
                aria-label="Cerrar detalle"
              >
                <X size={18} />
              </button>
            </div>

            {selectedSensor === 'wind' && (
              <div className="sensor-detail-body">
                <div className="wind-card-body">
                  <svg viewBox="0 0 120 120" className="compass-svg">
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
              </div>
            )}

            {selectedSensor === 'barometer' && (
              <div className="sensor-detail-body">
                <div className="metric-big mono">{formatPressure(current.pressure_msl, units)}</div>
                <div className="baro-meta mono">
                  <span>Presión superficie: {formatPressure(current.surface_pressure, units)}</span>
                  <span>
                    Δ3h: {trend.delta3h >= 0 ? '+' : ''}{trend.delta3h.toFixed(1)} hPa ({trend.label})
                  </span>
                </div>
                <div className="baro-scale">
                  <div className="baro-marker" style={{ left: `${baroPinPct}%` }} />
                </div>
                <div className="baro-labels mono">
                  <span>980 Baja</span>
                  <span>1013 Normal</span>
                  <span>1040 Alta</span>
                </div>
                <p className="metric-foot">{trend.interpretation}</p>
              </div>
            )}

            {selectedSensor === 'humidity' && (
              <div className="sensor-detail-body">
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
              </div>
            )}

            {selectedSensor === 'aqi' && (
              <div className="sensor-detail-body">
                {!aq ? (
                  <div className="empty-box">Datos CAMS no disponibles para esta coordenada.</div>
                ) : (
                  <>
                    <div className="aqi-hero">
                      <div className="aqi-score-box" style={{ borderColor: aqiInfo.color }}>
                        <span className="aqi-lbl">US AQI</span>
                        <strong className="mono" style={{ color: aqiInfo.color }}>
                          {usAqi != null ? Math.round(usAqi) : '—'}
                        </strong>
                        <span className="aqi-cat" style={{ color: aqiInfo.color }}>{aqiInfo.level}</span>
                      </div>
                      <div className="aqi-details">
                        <div className="aqi-eu mono">
                          Índice Europeo (EAQI): <strong>{euAqi != null ? Math.round(euAqi) : '—'}</strong>
                        </div>
                        <p>{aqiInfo.advice}</p>
                      </div>
                    </div>
                    <div className="pollutants-grid">
                      {[
                        { name: 'PM2.5', desc: 'Partículas finas', val: aq.pm2_5, unit: 'µg/m³' },
                        { name: 'PM10', desc: 'Partículas gruesas', val: aq.pm10, unit: 'µg/m³' },
                        { name: 'O₃', desc: 'Ozono troposférico', val: aq.ozone, unit: 'µg/m³' },
                        { name: 'NO₂', desc: 'Dióxido nitrógeno', val: aq.nitrogen_dioxide, unit: 'µg/m³' },
                        { name: 'SO₂', desc: 'Dióxido azufre', val: aq.sulphur_dioxide, unit: 'µg/m³' },
                        { name: 'CO', desc: 'Monóxido carbono', val: aq.carbon_monoxide, unit: 'µg/m³' },
                        { name: 'Polvo', desc: 'Aerosoles / Polvo', val: aq.dust, unit: 'µg/m³' },
                      ].map((p) => (
                        <div key={p.name} className="pollutant-cell">
                          <div className="pollutant-top">
                            <strong>{p.name}</strong>
                            <span className="mono">{p.val != null ? `${p.val.toFixed(1)} ${p.unit}` : '—'}</span>
                          </div>
                          <span className="pollutant-desc">{p.desc}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {selectedSensor === 'clouds' && (
              <div className="sensor-detail-body">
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
              </div>
            )}

            {selectedSensor === 'cape' && (
              <div className="sensor-detail-body">
                <div className="metric-big mono">{Math.round(cape)} J/kg</div>
                <div className="comfort-badge" style={{ borderColor: capeInfo.color, color: capeInfo.color }}>
                  Estabilidad: <strong>{capeInfo.level}</strong>
                </div>
                <div className="metric-kv-inline mono">
                  <span>
                    Isoterma 0 °C:{' '}
                    <strong>
                      {freezingM != null
                        ? `${Math.round(freezingM)} m (${Math.round(freezingM * 3.28084)} ft)`
                        : 'N/D'}
                    </strong>
                  </span>
                </div>
                <p className="metric-foot">{capeInfo.description}</p>
              </div>
            )}

            {selectedSensor === 'uv' && (
              <div className="sensor-detail-body">
                <div className="metric-split-values">
                  <div>
                    <span className="small-lbl">UV Actual</span>
                    <div className="metric-big mono" style={{ color: uvInfo.color }}>{uvNow.toFixed(1)}</div>
                  </div>
                  <div>
                    <span className="small-lbl">Máximo Hoy</span>
                    <div className="metric-big mono">{uvMaxToday.toFixed(1)}</div>
                  </div>
                </div>
                <div className="uv-spectrum">
                  <div className="uv-pin" style={{ left: `${uvPinPct}%` }} />
                </div>
                <p className="metric-foot">
                  <strong>Nivel {uvInfo.level}:</strong> {uvInfo.advice}
                </p>
              </div>
            )}

            {selectedSensor === 'astro' && (
              <div className="sensor-detail-body">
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
                    <span>Luz: <strong>{daylightHours}h {daylightMins}m</strong></span>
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
            )}
          </div>
        </div>
      )}
    </>
  );
};
