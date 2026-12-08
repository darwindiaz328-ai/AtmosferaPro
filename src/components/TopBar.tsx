import React, { useRef } from 'react';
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
  hasMultipleFavorites?: boolean;
  onOpenLocationModal: () => void;
  onCycleFavorite?: (dir: 1 | -1) => void;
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
  hasMultipleFavorites = false,
  onOpenLocationModal,
  onCycleFavorite,
  onDetectGps,
  onChangeUnits,
  onManualRefresh,
  onOpenBulletin,
}) => {
  const touchStartX = useRef<number | null>(null);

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
            <Waves size={17} />
          </div>
          <div className="brand-text">
            <div className="brand-title">AtmósferaPro</div>
            <div className="brand-sub"> CENTRO SINÓPTICO</div>
          </div>
        </div>

        <button
          type="button"
          className="location-pill-btn"
          onClick={() => {
            triggerHaptic('light');
            onOpenLocationModal();
          }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (!hasMultipleFavorites || !onCycleFavorite || touchStartX.current == null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) > 42) {
              e.preventDefault();
              triggerHaptic('light');
              onCycleFavorite(dx < 0 ? 1 : -1);
            }
          }}
          title={
            hasMultipleFavorites
              ? 'Toca para buscar o desliza para cambiar entre favoritas'
              : 'Cambiar ciudad o gestionar zonas favoritas'
          }
        >
          <span className="loc-pin-circle">
            <MapPin size={12} />
          </span>
          <span className="location-pill-stack">
            <span className="location-pill-name">
              {currentLocation ? currentLocation.name : 'Detectando…'}
            </span>
            {currentLocation?.country && (
              <span className="location-pill-sub">{currentLocation.country}</span>
            )}
          </span>
          <ChevronDown size={13} className="text-dim" />
        </button>
      </div>

      <div className="topbar-actions">
        <div className="unit-segmented desktop-only-units" role="group" aria-label="Sistema de unidades">
          <button
            type="button"
            className={units === 'metric' ? 'active' : ''}
            onClick={() => onChangeUnits('metric')}
          >
            Métrico
          </button>
          <button
            type="button"
            className={units === 'imperial' ? 'active' : ''}
            onClick={() => onChangeUnits('imperial')}
          >
            Imperial
          </button>
          <button
            type="button"
            className={units === 'aviation' ? 'active' : ''}
            onClick={() => onChangeUnits('aviation')}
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
          <LocateFixed size={15} className="text-sky" />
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
          <RefreshCw size={14} className={loading ? 'spin' : ''} />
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
          <FileText size={14} />
          <span className="hide-on-sm">Boletín</span>
        </button>
      </div>
    </header>
  );
};
