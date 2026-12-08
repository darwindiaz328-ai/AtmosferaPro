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
import { WeatherIcon } from './WeatherIcon';

interface DailyForecastProps {
  forecast: OpenMeteoForecastResponse;
  units: UnitSystem;
}

export const DailyForecast: React.FC<DailyForecastProps> = ({ forecast, units }) => {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const { daily } = forecast;

  const globalMin = Math.min(...daily.temperature_2m_min);
  const globalMax = Math.max(...daily.temperature_2m_max);
  const totalSpan = Math.max(1, globalMax - globalMin);

  return (
    <section className="panel-card glass-panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <CalendarDays size={18} className="text-sky" />
          <div>
            <h2>Pronóstico Extendido a 10 Días</h2>
            <p className="panel-subtitle">Rango térmico diario, precipitación acumulada, viento dominante y detalle sinóptico</p>
          </div>
        </div>
      </div>

      <div className="daily-list">
        {daily.time.map((dateStr, idx) => {
          const tMin = daily.temperature_2m_min[idx];
          const tMax = daily.temperature_2m_max[idx];
          const leftPct = ((tMin - globalMin) / totalSpan) * 100;
          const widthPct = Math.max(6, ((tMax - tMin) / totalSpan) * 100);
          const code = daily.weather_code[idx];
          const wmo = getWmoInfo(code);
          const pop = daily.precipitation_probability_max[idx] ?? 0;
          const precip = daily.precipitation_sum[idx] ?? 0;
          const isOpen = expandedIdx === idx;

          return (
            <div key={dateStr} className={`daily-item ${isOpen ? 'expanded' : ''}`}>
              <button
                type="button"
                className="daily-row-btn"
                onClick={() => setExpandedIdx(isOpen ? null : idx)}
                aria-expanded={isOpen}
              >
                <div className="daily-day">
                  <strong>{formatDayLabel(dateStr, idx)}</strong>
                  <span className="daily-cond">{wmo.shortLabel}</span>
                </div>

                <div className="daily-icon-pop">
                  <WeatherIcon code={code} size={22} />
                  <span className="mono pop-val">
                    <Droplets size={12} /> {Math.round(pop)}%
                  </span>
                </div>

                <div className="daily-temp-range">
                  <span className="mono temp-min">{formatTemp(tMin, units, 0)}</span>
                  <div className="temp-bar-track">
                    <div
                      className="temp-bar-fill"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="mono temp-max">{formatTemp(tMax, units, 0)}</span>
                </div>

                <div className="daily-extra mono">
                  <span>{formatPrecip(precip, units)}</span>
                  {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </button>

              {isOpen && (
                <div className="daily-detail">
                  <p className="daily-detail-desc">
                    <strong>{wmo.label}.</strong> {wmo.advice}
                  </p>
                  <div className="daily-detail-grid mono">
                    <span>
                      Sensación térmica: {formatTemp(daily.apparent_temperature_min[idx], units, 0)} /{' '}
                      {formatTemp(daily.apparent_temperature_max[idx], units, 0)}
                    </span>
                    <span>
                      <Wind size={13} /> Viento máx: {formatSpeed(daily.wind_speed_10m_max[idx], units)} (Rachas{' '}
                      {formatSpeed(daily.wind_gusts_10m_max[idx], units)},{' '}
                      {getCardinalDirection(daily.wind_direction_10m_dominant[idx])})
                    </span>
                    <span>
                      <Sun size={13} /> UV máx: {(daily.uv_index_max[idx] ?? 0).toFixed(1)}
                    </span>
                    <span>
                      Luz: {formatLocalTime(daily.sunrise[idx])} → {formatLocalTime(daily.sunset[idx])}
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
