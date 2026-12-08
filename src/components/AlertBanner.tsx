import React from 'react';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import type { WeatherAlert } from '../types/weather';

interface AlertBannerProps {
  alerts: WeatherAlert[];
  fromCache?: boolean;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ alerts, fromCache }) => {
  // Cero ruido visual cuando todo está estable: solo aparece si hay alerta o caché offline
  if (alerts.length === 0 && !fromCache) {
    return null;
  }

  return (
    <div className="alerts-stack">
      {fromCache && (
        <div className="alert-card alert-advisory alert-compact">
          <Info size={16} />
          <div className="alert-body">
            <div className="alert-head">
              <span className="alert-title">Modo respaldo offline</span>
              <span className="alert-badge mono">CACHÉ</span>
            </div>
            <p className="alert-detail">Mostrando última lectura guardada sin conexión.</p>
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
          <div key={alert.id} className={`alert-card alert-${alert.severity} alert-compact`}>
            <Icon size={17} className="alert-icon" />
            <div className="alert-body">
              <div className="alert-head">
                <span className="alert-title">{alert.title}</span>
                <span className="alert-badge mono">{alert.metricValue}</span>
              </div>
              <p className="alert-detail">{alert.detail}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
