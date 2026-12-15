import React, { useId, useMemo, useState } from 'react';
import { Clock, Sunrise, Sunset } from 'lucide-react';
import type { OpenMeteoForecastResponse, UnitSystem } from '../types/weather';
import {
  computeHourIsDay,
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
import { triggerHaptic } from '../utils/nativeBridge';
import { WeatherIcon } from './WeatherIcon';

interface HourlyForecastChartProps {
  forecast: OpenMeteoForecastResponse;
  units: UnitSystem;
}

type ChartMode = 'temp' | 'precip' | 'wind' | 'pressure' | 'convection';
type ViewKind = 'strip' | 'chart';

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
  isDay: number;
}

function buildSmoothCurve(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const HourlyForecastChart: React.FC<HourlyForecastChartProps> = ({ forecast, units }) => {
  const areaGradId = useId().replace(/:/g, '');
  const [mode, setMode] = useState<ChartMode>('temp');
  const [viewKind, setViewKind] = useState<ViewKind>('strip');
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
        isDay: computeHourIsDay(
          forecast.hourly.time[i],
          forecast.daily.sunrise,
          forecast.daily.sunset
        ),
      });
    }
    return out;
  }, [forecast]);

  const activeIdx = hoverIdx != null && hoverIdx < hours.length ? hoverIdx : 0;
  const activePoint = hours[activeIdx];

  const width = 920;
  const height = 165;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const chartData = useMemo(() => {
    if (!hours.length) return null;

    const getX = (i: number) =>
      padL + (hours.length > 1 ? (i / (hours.length - 1)) * innerW : innerW / 2);

    const toCoords = (vals: number[], minV: number, maxV: number) => {
      const span = Math.max(0.001, maxV - minV);
      return vals.map((v, i) => ({
        x: getX(i),
        y: padT + innerH - ((v - minV) / span) * innerH,
      }));
    };

    const makeSeries = (label: string, color: string, vals: number[], minV: number, maxV: number, dashed = false) => {
      const pts = toCoords(vals, minV, maxV);
      const path = buildSmoothCurve(pts);
      const areaPath =
        pts.length > 1
          ? `${path} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
          : '';
      return { label, color, path, areaPath, pts, dashed };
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
        primaryColor: '#38bdf8',
        series: [
          makeSeries('Temp', '#38bdf8', tVals, minV, maxV, false),
          makeSeries('Sensación', '#f59e0b', aVals, minV, maxV, true),
          makeSeries('Rocío', '#34d399', dVals, minV, maxV, false),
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
        primaryColor: '#38bdf8',
        series: [makeSeries('Prob. lluvia', '#38bdf8', pops, 0, 100, false)],
        bars: rains.map((r) => (r / maxRain) * innerH),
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
        primaryColor: '#22d3ee',
        series: [
          makeSeries('Viento', '#22d3ee', wVals, minV, maxV, false),
          makeSeries('Rachas', '#fb923c', gVals, minV, maxV, true),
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
        primaryColor: '#a78bfa',
        series: [makeSeries('Presión', '#a78bfa', pVals, minV, maxV, false)],
        bars: null,
      };
    }

    const capeVals = hours.map((h) => h.cape);
    const uvScaled = hours.map((h) => h.uv * 150);
    const maxCape = Math.max(500, Math.ceil(Math.max(...capeVals, ...uvScaled) * 1.1));
    return {
      minV: 0,
      maxV: maxCape,
      unitLabel: 'J/kg',
      primaryColor: '#f43f5e',
      series: [
        makeSeries('CAPE', '#f43f5e', capeVals, 0, maxCape, false),
        makeSeries('UV×150', '#facc15', uvScaled, 0, maxCape, true),
      ],
      bars: null,
    };
  }, [hours, mode, units, innerH, innerW]);

  const getX = (i: number) =>
    padL + (hours.length > 1 ? (i / (hours.length - 1)) * innerW : innerW / 2);

  const focusedSummary = useMemo(() => {
    if (!activePoint) return '';
    switch (mode) {
      case 'temp':
        return `${formatTemp(activePoint.tempC, units)} · ST ${formatTemp(activePoint.apparentC, units)} · Rocío ${formatTemp(activePoint.dewPointC, units)}`;
      case 'precip':
        return `${formatPrecip(activePoint.precipMm, units)} · Prob. ${Math.round(activePoint.popPct)}%`;
      case 'wind':
        return `${formatSpeed(activePoint.windKmh, units)} · Rachas ${formatSpeed(activePoint.gustKmh, units)}`;
      case 'pressure':
        return `${formatPressure(activePoint.pressureHpa, units)}`;
      case 'convection':
        return `CAPE ${Math.round(activePoint.cape)} J/kg · UV ${activePoint.uv.toFixed(1)}`;
    }
  }, [activePoint, mode, units]);

  const activePrimaryPt = chartData?.series[0]?.pts[activeIdx];

  return (
    <section className="panel-card panel-compact glass-panel">
      <div className="panel-header panel-header-tight hourly-header-stack">
        <div className="panel-title-wrap">
          <Clock size={16} className="text-sky" />
          <h2>Evolución Horaria</h2>
        </div>

        <div className="segmented-mini" role="tablist" aria-label="Modo de vista horaria">
          <button
            type="button"
            className={viewKind === 'strip' ? 'active' : ''}
            onClick={() => {
              triggerHaptic('light');
              setViewKind('strip');
            }}
          >
            24h Cápsulas
          </button>
          <button
            type="button"
            className={viewKind === 'chart' ? 'active' : ''}
            onClick={() => {
              triggerHaptic('light');
              setViewKind('chart');
            }}
          >
            Curva 48h
          </button>
        </div>
      </div>

      {viewKind === 'strip' ? (
        <div className="hourly-strip hourly-strip-modern">
          {hours.slice(0, 24).map((h, i) => {
            const pop = Math.round(h.popPct);
            const hourPrefix = h.time.slice(0, 13);
            const matchingRise = (forecast.daily.sunrise ?? []).find(
              (s) => s && s.slice(0, 13) === hourPrefix
            );
            const matchingSet = (forecast.daily.sunset ?? []).find(
              (s) => s && s.slice(0, 13) === hourPrefix
            );

            return (
              <React.Fragment key={h.time}>
                <button
                  type="button"
                  className={`hourly-chip hourly-capsule ${activeIdx === i ? 'active' : ''} ${i === 0 ? 'is-now' : ''}`}
                  onClick={() => {
                    triggerHaptic('light');
                    setHoverIdx(i);
                  }}
                >
                  <span className="capsule-time mono">{i === 0 ? 'Ahora' : formatLocalTime(h.time)}</span>
                  <WeatherIcon code={h.code} isDay={h.isDay} size={26} />
                  <strong className="capsule-temp mono">{formatTemp(h.tempC, units, 0)}</strong>
                  <div className="capsule-rain-track" title={`Probabilidad de lluvia ${pop}%`}>
                    <i style={{ width: `${Math.max(pop > 0 ? 14 : 0, pop)}%` }} />
                  </div>
                  <span className="chip-pop mono">{pop > 0 ? `${pop}%` : '·'}</span>
                </button>

                {matchingRise && (
                  <div className="hourly-chip hourly-capsule capsule-sun-event capsule-sunrise" aria-label="Amanecer">
                    <span className="capsule-time mono">{formatLocalTime(matchingRise)}</span>
                    <Sunrise size={22} className="text-amber" />
                    <strong className="capsule-event-lbl">Amanecer</strong>
                  </div>
                )}

                {matchingSet && (
                  <div className="hourly-chip hourly-capsule capsule-sun-event capsule-sunset" aria-label="Atardecer">
                    <span className="capsule-time mono">{formatLocalTime(matchingSet)}</span>
                    <Sunset size={22} className="text-amber" />
                    <strong className="capsule-event-lbl">Atardecer</strong>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        <>
          <div className="chart-tabs" role="tablist">
            {[
              { id: 'temp', label: 'Temp' },
              { id: 'precip', label: 'Lluvia' },
              { id: 'wind', label: 'Viento' },
              { id: 'pressure', label: 'Presión' },
              { id: 'convection', label: 'CAPE/UV' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                className={mode === tab.id ? 'active' : ''}
                onClick={() => {
                  triggerHaptic('light');
                  setMode(tab.id as ChartMode);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activePoint && (
            <div className="chart-inspector chart-inspector-single mono">
              <span className="inspector-time">
                <WeatherIcon code={activePoint.code} size={18} />
                <strong>{formatLocalTime(activePoint.time)}</strong>
              </span>
              <span className="inspector-focused">{focusedSummary}</span>
            </div>
          )}

          {chartData && (
            <div className="svg-chart-wrap">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="hourly-svg"
                onMouseLeave={() => setHoverIdx(null)}
              >
                <defs>
                  <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartData.primaryColor} stopOpacity="0.34" />
                    <stop offset="100%" stopColor={chartData.primaryColor} stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {[0, 0.5, 1].map((ratio) => {
                  const y = padT + innerH * ratio;
                  const val = chartData.maxV - (chartData.maxV - chartData.minV) * ratio;
                  return (
                    <g key={ratio}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={width - padR}
                        y2={y}
                        stroke="rgba(148,163,184,0.12)"
                        strokeDasharray="3 4"
                      />
                      <text x={padL - 8} y={y + 4} textAnchor="end" className="svg-axis-text">
                        {Math.round(val)}
                      </text>
                    </g>
                  );
                })}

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
                        rx={2.5}
                        fill="rgba(56, 189, 248, 0.38)"
                      />
                    );
                  })}

                {/* Relleno degradado bajo la serie principal */}
                {chartData.series[0]?.areaPath && (
                  <path d={chartData.series[0].areaPath} fill={`url(#${areaGradId})`} />
                )}

                {chartData.series.map((s) => (
                  <path
                    key={s.label}
                    d={s.path}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.dashed ? 2 : 2.6}
                    strokeDasharray={s.dashed ? '6 4' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {hours.map((h, i) => {
                  if (i % 6 !== 0) return null;
                  const x = getX(i);
                  return (
                    <text key={`x-${i}`} x={x} y={height - 5} textAnchor="middle" className="svg-axis-text">
                      {formatLocalTime(h.time)}
                    </text>
                  );
                })}

                {activePrimaryPt && (
                  <g>
                    <line
                      x1={activePrimaryPt.x}
                      y1={padT}
                      x2={activePrimaryPt.x}
                      y2={padT + innerH}
                      stroke="rgba(226, 232, 240, 0.35)"
                      strokeWidth={1}
                      strokeDasharray="2 3"
                    />
                    <circle
                      cx={activePrimaryPt.x}
                      cy={activePrimaryPt.y}
                      r={7}
                      fill={chartData.primaryColor}
                      opacity={0.25}
                    />
                    <circle
                      cx={activePrimaryPt.x}
                      cy={activePrimaryPt.y}
                      r={3.8}
                      fill="#ffffff"
                      stroke={chartData.primaryColor}
                      strokeWidth={2}
                    />
                  </g>
                )}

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
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
