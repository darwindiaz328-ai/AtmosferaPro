import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, ShieldCheck } from 'lucide-react';
import type { ModelConsensus, UnitSystem } from '../types/weather';
import { formatPrecip, formatSpeed, formatTemp } from '../utils/meteoPhysics';

interface ModelComparisonPanelProps {
  consensus: ModelConsensus;
  units: UnitSystem;
}

export const ModelComparisonPanel: React.FC<ModelComparisonPanelProps> = ({ consensus, units }) => {
  const [showNote, setShowNote] = useState(false);

  const barColor =
    consensus.confidenceLabel === 'Alta'
      ? '#22c55e'
      : consensus.confidenceLabel === 'Moderada'
      ? '#f59e0b'
      : '#ef4444';

  const shortNames: Record<string, { title: string; badge: string }> = {
    ecmwf_ifs025: { title: 'ECMWF', badge: 'EUROPA' },
    gfs_seamless: { title: 'GFS', badge: 'NOAA' },
    icon_seamless: { title: 'ICON', badge: 'DWD' },
  };

  return (
    <section id="multi-model-panel" className="panel-card panel-compact glass-panel">
      <div className="panel-header panel-header-tight">
        <div className="panel-title-wrap">
          <Cpu size={17} className="text-sky" />
          <div>
            <h2>Consenso Multi-Modelo</h2>
            <p className="panel-subtitle">Convergencia física entre centros globales NWP</p>
          </div>
        </div>

        <div className="consensus-badge mono" style={{ borderColor: barColor, color: barColor }}>
          <ShieldCheck size={14} />
          <span>
            {consensus.confidenceScore}% · {consensus.confidenceLabel}
          </span>
        </div>
      </div>

      <div className="confidence-meter-wrap">
        <div className="confidence-track confidence-track-luxury">
          <div
            className="confidence-fill"
            style={{
              width: `${consensus.confidenceScore}%`,
              background: `linear-gradient(90deg, #38bdf8, ${barColor})`,
            }}
          />
        </div>
        <p className="consensus-summary">{consensus.summary}</p>
      </div>

      {/* Matriz comparativa elegante */}
      <div className="model-matrix-wrap">
        <table className="model-matrix mono">
          <thead>
            <tr>
              <th>PARÁMETRO</th>
              {consensus.models.map((m) => {
                const meta = shortNames[m.id] ?? { title: m.name, badge: m.resolution };
                return (
                  <th key={m.id}>
                    <div className="matrix-model-title">{meta.title}</div>
                    <small>{meta.badge} · {m.resolution}</small>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Temp. actual</td>
              {consensus.models.map((m) => (
                <td key={m.id}>
                  <strong>
                    {m.available && m.currentTempC != null ? formatTemp(m.currentTempC, units, 1) : '—'}
                  </strong>
                </td>
              ))}
            </tr>
            <tr>
              <td>Máx. 24h</td>
              {consensus.models.map((m) => (
                <td key={m.id}>
                  {m.available && m.maxTemp24hC != null ? formatTemp(m.maxTemp24hC, units, 1) : '—'}
                </td>
              ))}
            </tr>
            <tr>
              <td>Lluvia 24h</td>
              {consensus.models.map((m) => (
                <td key={m.id}>
                  {m.available && m.rain24hMm != null ? formatPrecip(m.rain24hMm, units) : '—'}
                </td>
              ))}
            </tr>
            <tr>
              <td>Viento 10m</td>
              {consensus.models.map((m) => (
                <td key={m.id}>
                  {m.available && m.currentWindKmh != null ? formatSpeed(m.currentWindKmh, units, 0) : '—'}
                </td>
              ))}
            </tr>
            <tr>
              <td>Nubosidad</td>
              {consensus.models.map((m) => (
                <td key={m.id}>
                  {m.available && m.currentCloudPct != null ? `${Math.round(m.currentCloudPct)}%` : '—'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <button
        type="button"
        className="note-collapse-btn"
        onClick={() => setShowNote((v) => !v)}
      >
        <span>Criterio de incertidumbre sinóptica</span>
        {showNote ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {showNote && (
        <div className="methodology-note">
          Al contrastar simultáneamente el modelo europeo <strong>ECMWF IFS</strong>, el estadounidense <strong>NOAA GFS</strong> y el alemán <strong>DWD ICON</strong>, medimos la dispersión térmica (σT) y el rango pluviométrico para cuantificar la fiabilidad real en tu zona.
        </div>
      )}
    </section>
  );
};

export default ModelComparisonPanel;
