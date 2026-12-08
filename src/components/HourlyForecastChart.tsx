import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { OpenMeteoForecastResponse, UnitSystem } from '../types/weather';
import {
  convertSpeedValue,
  convertTempValue,
  findCurrentHourIndex,
  formatLocalTime,
  formatPrecip,
  formatPressure,
  formatSpeed,
  formatTemp,
  getSpeedUnitSymbol,
  getTempUnitSymbol,
} from '../utils/meteoPhysics';
import { WeatherIcon } from './WeatherIcon';

interface HourlyForecastChartProps {
  forecast: OpenMeteoForecastResponse;
  units: UnitSystem;
}

type ChartMode = 'temp' | 'precip' | 'wind' | 'pressure' | 'convection';

interface HourPoint {
  time: string;
  tempC: number;
  apparentC: number;
  dewPointC: number;
  precipMm: number;
  popPct: number;
  windKmh: number;
  gustKmh: number;
  pressureHpa: number;
  cape: number;
  uv: number;
  code: number;
}

export const HourlyForecastChart: React.FC<HourlyForecastChartProps> = ({ forecast, units }) => {
  const [mode, setMode] = useState<ChartMode>('temp');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const hours: HourPoint[] = useMemo(() => {
    const start = findCurrentHourIndex(forecast.hourly.time, forecast.current.time);
    const sliceEnd = Math.min(forecast.hourly.time.length, start + 48);
    const out: HourPoint[] = [];
    for (let i = start; i < sliceEnd; i++) {
      out.push({
        time: forecast.hourly.time[i],
        tempC: forecast.hourly.temperature_2m[i] ?? 0,
        apparentC: forecast.hourly.apparent_temperature[i] ?? 0,
        dewPointC: forecast.hourly.dew_point_2m[i] ?? 0,
        precipMm: forecast.hourly.precipitation[i] ?? 0,
        popPct: forecast.hourly.precipitation_probability[i] ?? 0,
        windKmh: forecast.hourly.wind_speed_10m[i] ?? 0,
        gustKmh: forecast.hourly.wind_gusts_10m[i] ?? 0,
        pressureHpa: forecast.hourly.pressure_msl[i] ?? 1013,
        cape: forecast.hourly.cape[i] ?? 0,
        uv: forecast.hourly.uv_index[i] ?? 0,
        code: forecast.hourly.weather_code[i] ?? 0,
      });
    }
    return out;
  }, [forecast]);

  const activeIdx = hoverIdx != null && hoverIdx < hours.length ? hoverIdx : 0;
  const activePoint = hours[activeIdx];

  const width = 920;
  const height = 230;
  const padL = 48;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const chartData = useMemo(() => {
    if (!hours.length) return null;

    const getX = (i: number) =>
      padL + (hours.length > 1 ? (i / (hours.length - 1)) * innerW : innerW / 2);

    const buildPath = (vals: number[], minV: number, maxV: number) => {
      const span = Math.max(0.001, maxV - minV);
      return vals
        .map((v, i) => {
          const x = getX(i);
          const y = padT + innerH - ((v - minV) / span) * innerH;
          return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ');
    };

    if (mode === 'temp') {
      const tVals = hours.map((h) => convertTempValue(h.tempC, units));
      const aVals = hours.map((h) => convertTempValue(h.apparentC, units));
      const dVals = hours.map((h) => convertTempValue(h.dewPointC, units));
      const all = [...tVals, ...aVals, ...dVals];
      const minV = Math.floor(Math.min(...all) - 2);
      const maxV = Math.ceil(Math.max(...all) + 2);
      return {
        minV,
        maxV,
        unitLabel: getTempUnitSymbol(units),
        series: [
          { label: 'Temperatura', color: '#38bdf8', path: buildPath(tVals, minV, maxV), vals: tVals, dashed: false },
          { label: 'Sensación', color: '#f59e0b', path: buildPath(aVals, minV, maxV), vals: aVals, dashed: true },
          { label: 'Punto de rocío', color: '#34d399', path: buildPath(dVals, minV, maxV), vals: dVals, dashed: false },
        ],
        bars: null as number[] | null,
      };
    }

    if (mode === 'precip') {
      const pops = hours.map((h) => h.popPct);
      const rains = hours.map((h) => h.precipMm);
      const maxRain = Math.max(2, ...rains);
      return {
        minV: 0,
        maxV: 100,
        unitLabel: '%',
        series: [
          { label: 'Prob. lluvia (%)', color: '#38bdf8', path: buildPath(pops, 0, 100), vals: pops, dashed: false },
        ],
        bars: rains.map((r) => (r / maxRain) * innerH),
        maxRain,
      };
    }

    if (mode === 'wind') {
      const wVals = hours.map((h) => convertSpeedValue(h.windKmh, units));
      const gVals = hours.map((h) => convertSpeedValue(h.gustKmh, units));
      const minV = 0;
      const maxV = Math.max(15, Math.ceil(Math.max(...wVals, ...gVals) * 1.15));
      return {
        minV,
        maxV,
        unitLabel: getSpeedUnitSymbol(units),
        series: [
          { label: 'Viento sostenido', color: '#22d3ee', path: buildPath(wVals, minV, maxV), vals: wVals, dashed: false },
          { label: 'Rachas máx.', color: '#f97316', path: buildPath(gVals, minV, maxV), vals: gVals, dashed: true },
        ],
        bars: null,
      };
    }

    if (mode === 'pressure') {
      const pVals = hours.map((h) => h.pressureHpa);
      const minV = Math.floor(Math.min(...pVals) - 2);
      const maxV = Math.ceil(Math.max(...pVals) + 2);
      return {
        minV,
        maxV,
        unitLabel: 'hPa',
        series: [
          { label: 'Presión MSL', color: '#a78bfa', path: buildPath(pVals, minV, maxV), vals: pVals, dashed: false },
        ],
        bars: null,
      };
    }

    // convection
    const capeVals = hours.map((h) => h.cape);
    const uvScaled = hours.map((h) => h.uv * 150);
    const maxCape = Math.max(500, Math.ceil(Math.max(...capeVals, ...uvScaled) * 1.1));
    return {
      minV: 0,
      maxV: maxCape,
      unitLabel: 'J/kg',
      series: [
        { label: 'CAPE (J/kg)', color: '#f43f5e', path: buildPath(capeVals, 0, maxCape), vals: capeVals, dashed: false },
        { label: 'UV (escalado ×150)', color: '#facc15', path: buildPath(uvScaled, 0, maxCape), vals: uvScaled, dashed: true },
      ],
      bars: null,
    };
  }, [hours, mode, units, innerH, innerW]);

  const getX = (i: number) =>
    padL + (hours.length > 1 ? (i / (hours.length - 1)) * innerW : innerW / 2);

  return (
    <section className="panel-card glass-panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <BarChart3 size={18} className="text-sky" />
          <div>
            <h2>Evolución Horaria Sinóptica (48 Horas)</h2>
            <p className="panel-subtitle">Pase el cursor o toque cualquier punto para inspeccionar variables horarias exactas</p>
          </div>
        </div>

        <div className="chart-tabs" role="tablist">
          {[
            { id: 'temp', label: 'Temperatura' },
            { id: 'precip', label: 'Lluvia / Prob.' },
            { id: 'wind', label: 'Viento / Rachas' },
            { id: 'pressure', label: 'Presión' },
            { id: 'convection', label: 'CAPE / UV' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              className={mode === tab.id ? 'active' : ''}
              onClick={() => setMode(tab.id as ChartMode)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activePoint && (
        <div className="chart-inspector mono">
          <div className="inspector-time">
            <WeatherIcon code={activePoint.code} size={18} />
            <strong>{activePoint.time.replace('T', ' · ')}</strong>
          </div>
          <div className="inspector-metrics">
            <span>T: {formatTemp(activePoint.tempC, units)}</span>
            <span>ST: {formatTemp(activePoint.apparentC, units)}</span>
            <span>Rocío: {formatTemp(activePoint.dewPointC, units)}</span>
            <span>Lluvia: {formatPrecip(activePoint.precipMm, units)} ({Math.round(activePoint.popPct)}%)</span>
            <span>Viento: {formatSpeed(activePoint.windKmh, units)} (G {formatSpeed(activePoint.gustKmh, units)})</span>
            <span>P: {formatPressure(activePoint.pressureHpa, units)}</span>
            <span>CAPE: {Math.round(activePoint.cape)} J/kg</span>
            <span>UV: {activePoint.uv.toFixed(1)}</span>
          </div>
        </div>
      )}

      {chartData && (
        <div className="svg-chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="hourly-svg"
            onMouseLeave={() => setHoverIdx(null)}
          >
            {/* Líneas horizontales de guía */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padT + innerH * ratio;
              const val = chartData.maxV - (chartData.maxV - chartData.minV) * ratio;
              return (
                <g key={ratio}>
                  <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="rgba(148,163,184,0.14)" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" className="svg-axis-text">
                    {Math.round(val)}
                  </text>
                </g>
              );
            })}

            {/* Barras de precipitación en modo lluvia */}
            {chartData.bars &&
              chartData.bars.map((barH, i) => {
                const x = getX(i);
                const bw = Math.max(4, innerW / hours.length - 3);
                return (
                  <rect
                    key={`bar-${i}`}
                    x={x - bw / 2}
                    y={padT + innerH - barH}
                    width={bw}
                    height={barH}
                    rx={2}
                    fill="rgba(56, 189, 248, 0.35)"
                  />
                );
              })}

            {/* Curvas */}
            {chartData.series.map((s) => (
              <path
                key={s.label}
                d={s.path}
                fill="none"
                stroke={s.color}
                strokeWidth={2.5}
                strokeDasharray={s.dashed ? '6 4' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Etiquetas eje X cada 6h */}
            {hours.map((h, i) => {
              if (i % 6 !== 0) return null;
              const x = getX(i);
              return (
                <text key={`x-${i}`} x={x} y={height - 10} textAnchor="middle" className="svg-axis-text">
                  {formatLocalTime(h.time)}
                </text>
              );
            })}

            {/* Cursor activo */}
            {activePoint && (
              <line
                x1={getX(activeIdx)}
                y1={padT}
                x2={getX(activeIdx)}
                y2={padT + innerH}
                stroke="rgba(226, 232, 240, 0.45)"
                strokeWidth={1.2}
              />
            )}

            {/* Zonas interactivas por hora */}
            {hours.map((_, i) => {
              const x = getX(i);
              const sliceW = innerW / Math.max(1, hours.length);
              return (
                <rect
                  key={`hit-${i}`}
                  x={x - sliceW / 2}
                  y={padT}
                  width={sliceW}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
              );
            })}
          </svg>

          <div className="chart-legend">
            {chartData.series.map((s) => (
              <span key={s.label} className="legend-pill">
                <i style={{ background: s.color }} />
                {s.label} ({chartData.unitLabel})
              </span>
            ))}
            {mode === 'precip' && (
              <span className="legend-pill">
                <i style={{ background: 'rgba(56, 189, 248, 0.5)' }} />
                Barras: Precipitación horaria (mm)
              </span>
            )}
          </div>
        </div>
      )}

      {/* Tira horizontal resumida */}
      <div className="hourly-strip">
        {hours.slice(0, 24).map((h, i) => (
          <button
            key={h.time}
            type="button"
            className={`hourly-chip ${activeIdx === i ? 'active' : ''}`}
            onClick={() => setHoverIdx(i)}
          >
            <span className="mono">{formatLocalTime(h.time)}</span>
            <WeatherIcon code={h.code} size={20} />
            <strong className="mono">{formatTemp(h.tempC, units, 0)}</strong>
            <span className="chip-pop mono">{Math.round(h.popPct)}%</span>
          </button>
        ))}
      </div>
    </section>
  );
};
