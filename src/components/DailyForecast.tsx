import React, { useState } from 'react';
import { CalendarDays, ChevronDown, ChevronUp, Droplets, Sun, Wind } from 'lucide-react';
import type { OpenMeteoForecastResponse, UnitSystem } from '../types/weather';
import {
  formatDayLabel,
  formatLocalTime,
  formatPrecip,
  formatSpeed,
  formatTemp,
  getCardinalDirection,
  getWmoInfo,
} from '../utils/meteoPhysics';
import { triggerHaptic } from '../utils/nativeBridge';
import { WeatherIcon } from './WeatherIcon';

interface DailyForecastProps {
  forecast: OpenMeteoForecastResponse;
  units: UnitSystem;
}

export const DailyForecast: React.FC<DailyForecastProps> = ({ forecast, units }) => {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const { daily } = forecast;
  const times = Array.isArray(daily?.time) ? daily.time : [];
  const validMins = (daily?.temperature_2m_min ?? []).filter((v): v is number => Number.isFinite(v));
  const validMaxs = (daily?.temperature_2m_max ?? []).filter((v): v is number => Number.isFinite(v));
  const globalMin = validMins.length > 0 ? Math.min(...validMins) : 0;
  const globalMax = validMaxs.length > 0 ? Math.max(...validMaxs) : 30;
  const totalSpan = Math.max(1, globalMax - globalMin);

  return (
    <section className="panel-card panel-compact glass-panel">
      <div className="panel-header panel-header-tight">
        <div className="panel-title-wrap">
          <CalendarDays size={17} className="text-sky" />
          <div>
            <h2>Tendencia a 10 Días</h2>
            <p className="panel-subtitle">Toca cualquier jornada para inspeccionar su perfil completo</p>
          </div>
        </div>
      </div>

      <div className="daily-list daily-list-compact">
        {times.map((dateStr, idx) => {
          const tMin = Number.isFinite(daily.temperature_2m_min?.[idx]) ? daily.temperature_2m_min[idx] : globalMin;
          const tMax = Number.isFinite(daily.temperature_2m_max?.[idx]) ? daily.temperature_2m_max[idx] : globalMax;
          const leftPct = Math.max(0, Math.min(92, ((tMin - globalMin) / totalSpan) * 100));
          const widthPct = Math.max(8, Math.min(100 - leftPct, ((tMax - tMin) / totalSpan) * 100));
          const code = daily.weather_code?.[idx] ?? 0;
          const wmo = getWmoInfo(code);
          const pop = Math.round(daily.precipitation_probability_max?.[idx] ?? 0);
          const precip = daily.precipitation_sum?.[idx] ?? 0;
          const isOpen = expandedIdx === idx;
          const appMin = daily.apparent_temperature_min?.[idx] ?? tMin;
          const appMax = daily.apparent_temperature_max?.[idx] ?? tMax;
          const windMax = daily.wind_speed_10m_max?.[idx] ?? 0;
          const gustMax = daily.wind_gusts_10m_max?.[idx] ?? windMax;
          const windDom = daily.wind_direction_10m_dominant?.[idx] ?? 0;
          const uvMax = daily.uv_index_max?.[idx] ?? 0;
          const sunrise = daily.sunrise?.[idx];
          const sunset = daily.sunset?.[idx];

          return (
            <div key={dateStr} className={`daily-item daily-item-luxury ${isOpen ? 'expanded' : ''}`}>
              <button
                type="button"
                className="daily-row-btn daily-row-compact"
                onClick={() => {
                  triggerHaptic('light');
                  setExpandedIdx(isOpen ? null : idx);
                }}
                aria-expanded={isOpen}
              >
                <div className="daily-day">
                  <strong>{formatDayLabel(dateStr, idx)}</strong>
                </div>

                <div className="daily-icon-pop">
                  <WeatherIcon code={code} size={22} />
                  <span className={`mono pop-val ${pop >= 40 ? 'pop-high' : ''}`}>
                    <Droplets size={10} /> {pop}%
                  </span>
                </div>

                <div className="daily-temp-range">
                  <span className="mono temp-min">{formatTemp(tMin, units, 0)}</span>
                  <div className="temp-bar-track temp-track-luxury">
                    <div
                      className="temp-bar-fill temp-fill-luxury"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="mono temp-max">{formatTemp(tMax, units, 0)}</span>
                </div>

                <div className="daily-extra mono">
                  {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </div>
              </button>

              {isOpen && (
                <div className="daily-detail">
                  <p className="daily-detail-desc">
                    <strong>{wmo.label}.</strong> Acumulado estimado: {formatPrecip(precip, units)}. {wmo.advice}
                  </p>
                  <div className="daily-detail-grid mono">
                    <span>
                      ST: {formatTemp(appMin, units, 0)} / {formatTemp(appMax, units, 0)}
                    </span>
                    <span>
                      <Wind size={12} /> {formatSpeed(windMax, units)} (Racha{' '}
                      {formatSpeed(gustMax, units)}, {getCardinalDirection(windDom)})
                    </span>
                    <span>
                      <Sun size={12} /> UV {uvMax.toFixed(1)}
                    </span>
                    <span>
                      ☀ {sunrise ? formatLocalTime(sunrise) : '—'} → {sunset ? formatLocalTime(sunset) : '—'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default DailyForecast;
