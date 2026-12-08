import React from 'react';
import {
  ChevronDown,
  FileText,
  LocateFixed,
  MapPin,
  RefreshCw,
  Waves,
} from 'lucide-react';
import type { LocationInfo, UnitSystem } from '../types/weather';
import { triggerHaptic } from '../utils/nativeBridge';

interface TopBarProps {
  currentLocation: LocationInfo | null;
  units: UnitSystem;
  loading: boolean;
  lastUpdatedLabel: string;
  secondsToRefresh: number;
  onOpenLocationModal: () => void;
  onDetectGps: () => void;
  onChangeUnits: (units: UnitSystem) => void;
  onManualRefresh: () => void;
  onOpenBulletin: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentLocation,
  units,
  loading,
  lastUpdatedLabel,
  secondsToRefresh,
  onOpenLocationModal,
  onDetectGps,
  onChangeUnits,
  onManualRefresh,
  onOpenBulletin,
}) => {
  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <header className="topbar glass-panel">
      <div className="topbar-left">
        <div className="brand">
          <div className="brand-badge">
            <Waves size={19} />
          </div>
          <div className="brand-text">
            <div className="brand-title">AtmósferaPro</div>
            <div className="brand-sub">Estación Sinóptica</div>
          </div>
        </div>

        <button
          type="button"
          className="location-pill-btn"
          onClick={() => {
            triggerHaptic('light');
            onOpenLocationModal();
          }}
          title="Cambiar ciudad o gestionar zonas favoritas"
        >
          <MapPin size={15} className="text-sky" />
          <span className="location-pill-name">
            {currentLocation ? currentLocation.name : 'Detectando zona…'}
          </span>
          <ChevronDown size={14} className="text-dim" />
        </button>
      </div>

      <div className="topbar-actions">
        <div className="unit-segmented desktop-only-units" role="group" aria-label="Sistema de unidades">
          <button
            type="button"
            className={units === 'metric' ? 'active' : ''}
            onClick={() => onChangeUnits('metric')}
            title="Sistema Métrico (°C, km/h, hPa)"
          >
            Métrico
          </button>
          <button
            type="button"
            className={units === 'imperial' ? 'active' : ''}
            onClick={() => onChangeUnits('imperial')}
            title="Sistema Imperial (°F, mph, inHg)"
          >
            Imperial
          </button>
          <button
            type="button"
            className={units === 'aviation' ? 'active' : ''}
            onClick={() => onChangeUnits('aviation')}
            title="Aeronáutico (°C, kt, hPa)"
          >
            Aero
          </button>
        </div>

        <button
          type="button"
          className="btn-ghost btn-icon-mobile"
          onClick={() => {
            triggerHaptic('medium');
            onDetectGps();
          }}
          title="Detectar mi ubicación actual por GPS"
          aria-label="Usar GPS"
        >
          <LocateFixed size={16} className="text-sky" />
          <span className="hide-on-xs">GPS</span>
        </button>

        <button
          type="button"
          className="btn-ghost btn-icon-mobile"
          onClick={() => {
            triggerHaptic('light');
            onManualRefresh();
          }}
          disabled={loading}
          title={`Última lectura: ${lastUpdatedLabel} · Auto-refresco en ${formatCountdown(secondsToRefresh)}`}
          aria-label="Actualizar datos"
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
          <span className="mono refresh-time hide-on-xs">{formatCountdown(secondsToRefresh)}</span>
        </button>

        <button
          type="button"
          className="btn-primary btn-icon-mobile"
          onClick={() => {
            triggerHaptic('light');
            onOpenBulletin();
          }}
          title="Abrir Boletín Técnico y Compartir"
          aria-label="Boletín Técnico"
        >
          <FileText size={15} />
          <span className="hide-on-sm">Boletín</span>
        </button>
      </div>
    </header>
  );
};
