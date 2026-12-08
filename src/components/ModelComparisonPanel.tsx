import React from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import type { ModelConsensus, UnitSystem } from '../types/weather';
import { formatPrecip, formatSpeed, formatTemp } from '../utils/meteoPhysics';

interface ModelComparisonPanelProps {
  consensus: ModelConsensus;
  units: UnitSystem;
}

export const ModelComparisonPanel: React.FC<ModelComparisonPanelProps> = ({ consensus, units }) => {
  const barColor =
    consensus.confidenceLabel === 'Alta'
      ? '#22c55e'
      : consensus.confidenceLabel === 'Moderada'
      ? '#f59e0b'
      : '#ef4444';

  return (
    <section id="multi-model-panel" className="panel-card glass-panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Cpu size={18} className="text-sky" />
          <div>
            <h2>Consenso Multi-Modelo Numérico (ECMWF + GFS + ICON)</h2>
            <p className="panel-subtitle">
              Verificación cruzada en tiempo real entre los tres principales centros meteorológicos globales
            </p>
          </div>
        </div>

        <div className="consensus-badge mono" style={{ borderColor: barColor, color: barColor }}>
          <ShieldCheck size={16} />
          <span>
            Confianza: {consensus.confidenceScore}% ({consensus.confidenceLabel})
          </span>
        </div>
      </div>

      <div className="confidence-meter-wrap">
        <div className="confidence-track">
          <div
            className="confidence-fill"
            style={{ width: `${consensus.confidenceScore}%`, background: barColor }}
          />
        </div>
        <p className="consensus-summary">{consensus.summary}</p>
      </div>

      <div className="models-grid">
        {consensus.models.map((m) => (
          <article key={m.id} className="model-card">
            <div className="model-card-head">
              <div>
                <h3>{m.name}</h3>
                <span>{m.agency}</span>
              </div>
              <span className="res-badge mono">{m.resolution}</span>
            </div>

            {!m.available ? (
              <div className="model-unavailable">Sin respuesta del modelo en esta corrida.</div>
            ) : (
              <div className="model-metrics mono">
                <div>
                  <span>Temp. actual</span>
                  <strong>{formatTemp(m.currentTempC, units, 1)}</strong>
                </div>
                <div>
                  <span>Máx. 24h</span>
                  <strong>{formatTemp(m.maxTemp24hC, units, 1)}</strong>
                </div>
                <div>
                  <span>Lluvia 24h</span>
                  <strong>{formatPrecip(m.rain24hMm, units)}</strong>
                </div>
                <div>
                  <span>Viento</span>
                  <strong>{formatSpeed(m.currentWindKmh, units, 0)}</strong>
                </div>
                <div>
                  <span>Nubosidad</span>
                  <strong>{m.currentCloudPct != null ? `${Math.round(m.currentCloudPct)}%` : '—'}</strong>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>

      <div className="methodology-note">
        <strong>Nota de Ingeniería Meteorológica:</strong> Ningún modelo numérico único es infalible ante microclimas o convección tropical/orográfica. Al contrastar simultáneamente el modelo europeo <strong>ECMWF IFS</strong>, el estadounidense <strong>NOAA GFS</strong> y el alemán <strong>DWD ICON</strong>, medimos la dispersión física real (σT y rango de precipitación) para cuantificar la incertidumbre operativa.
      </div>
    </section>
  );
};
