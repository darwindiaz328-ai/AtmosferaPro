import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { WeatherAlert } from '../types/weather';

interface AlertBannerProps {
  alerts: WeatherAlert[];
  fromCache?: boolean;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ alerts, fromCache }) => {
  if (alerts.length === 0 && !fromCache) {
    return (
      <div className="alert-status-ok glass-panel">
        <CheckCircle2 size={18} className="text-emerald" />
        <div className="alert-ok-text">
          <strong>Condiciones estables — Sin alertas activas en la zona</strong>
          <span>Vigilancia automática WMO continua sobre tormentas, rachas, barometría, UV y calidad del aire.</span>
        </div>
        <span className="status-pill-live">
          <span className="pulse-dot" />
          TELEMETRÍA EN VIVO
        </span>
      </div>
    );
  }

  return (
    <div className="alerts-stack">
      {fromCache && (
        <div className="alert-card alert-advisory">
          <Info size={18} />
          <div className="alert-body">
            <div className="alert-title">Modo respaldo offline activo</div>
            <p className="alert-detail">
              Mostrando la última observación en caché local debido a interrupción temporal de red.
            </p>
          </div>
        </div>
      )}

      {alerts.map((alert) => {
        const Icon =
          alert.severity === 'critical'
            ? ShieldAlert
            : alert.severity === 'warning'
            ? AlertTriangle
            : Info;
        return (
          <div key={alert.id} className={`alert-card alert-${alert.severity}`}>
            <Icon size={20} className="alert-icon" />
            <div className="alert-body">
              <div className="alert-head">
                <span className="alert-title">{alert.title}</span>
                <span className="alert-badge mono">{alert.metricValue}</span>
              </div>
              <p className="alert-detail">{alert.detail}</p>
              <p className="alert-rec">
                <strong>Recomendación:</strong> {alert.recommendation}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
