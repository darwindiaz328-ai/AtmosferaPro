import React from 'react';
import { AlertTriangle, Info, ShieldAlert, X } from 'lucide-react';
import type { WeatherAlert } from '../types/weather';
import { triggerHaptic } from '../utils/nativeBridge';

interface AlertBannerProps {
  alerts: WeatherAlert[];
  fromCache?: boolean;
  onDismissAlert: (alertId: string) => void;
  onDismissCache?: () => void;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({
  alerts,
  fromCache,
  onDismissAlert,
  onDismissCache,
}) => {
  // Cero ruido visual cuando todo está estable o descartado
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
              <div className="alert-head-right">
                <span className="alert-badge mono">CACHÉ</span>
                {onDismissCache && (
                  <button
                    type="button"
                    className="alert-dismiss-btn"
                    aria-label="Descartar aviso de caché"
                    onClick={() => {
                      triggerHaptic('light');
                      onDismissCache();
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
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
                <div className="alert-head-right">
                  <span className="alert-badge mono">{alert.metricValue}</span>
                  <button
                    type="button"
                    className="alert-dismiss-btn"
                    aria-label={`Descartar alerta ${alert.title}`}
                    onClick={() => {
                      triggerHaptic('light');
                      onDismissAlert(alert.id);
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              <p className="alert-detail">{alert.detail}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
