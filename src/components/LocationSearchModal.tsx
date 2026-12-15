import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  LocateFixed,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { LocationInfo, UnitSystem } from '../types/weather';
import { loadCachedWeather, searchLocations } from '../services/weatherApi';
import { formatTemp } from '../utils/meteoPhysics';
import { triggerHaptic } from '../utils/nativeBridge';
import { WeatherIcon } from './WeatherIcon';

interface LocationSearchModalProps {
  open: boolean;
  currentLocation: LocationInfo | null;
  savedLocations: LocationInfo[];
  units?: UnitSystem;
  onClose: () => void;
  onSelectLocation: (loc: LocationInfo) => void;
  onDetectGps: () => void;
  onToggleSaveLocation: (loc: LocationInfo) => void;
  onRemoveSavedLocation: (loc: LocationInfo) => void;
}

export const LocationSearchModal: React.FC<LocationSearchModalProps> = ({
  open,
  currentLocation,
  savedLocations,
  units = 'metric',
  onClose,
  onSelectLocation,
  onDetectGps,
  onToggleSaveLocation,
  onRemoveSavedLocation,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationInfo[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      return;
    }
  }, [open]);

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchLocations(clean);
        setResults(res);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [query]);

  if (!open) return null;

  const isCurrentSaved =
    !!currentLocation &&
    savedLocations.some(
      (s) =>
        Math.abs(s.latitude - currentLocation.latitude) < 0.02 &&
        Math.abs(s.longitude - currentLocation.longitude) < 0.02
    );

  return (
    <div className="modal-backdrop sheet-backdrop" role="dialog" aria-modal="true" aria-label="Seleccionar zona meteorológica">
      <div className="sheet-card glass-panel">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="modal-head">
          <div>
            <h2>Seleccionar Zona o Estación</h2>
            <p className="panel-subtitle">Búsqueda global en tiempo real, GPS nativo y favoritas</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar selector">
            <X size={18} />
          </button>
        </div>

        <div className="search-input-box sheet-search-box">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Escribe ciudad o localidad (ej. Valencia, Bogotá, Madrid)..."
            aria-label="Buscar ciudad"
          />
          {searching && <span className="search-spinner" aria-hidden="true" />}
        </div>

        <div className="sheet-quick-actions">
          <button
            type="button"
            className="btn-primary sheet-gps-btn"
            onClick={() => {
              triggerHaptic('medium');
              onDetectGps();
              onClose();
            }}
          >
            <LocateFixed size={16} />
            <span>Usar mi ubicación GPS actual</span>
          </button>

          {currentLocation && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                triggerHaptic('light');
                onToggleSaveLocation(currentLocation);
              }}
            >
              {isCurrentSaved ? (
                <BookmarkCheck size={16} className="text-emerald" />
              ) : (
                <Bookmark size={16} />
              )}
              <span>{isCurrentSaved ? 'Guardada' : 'Guardar zona'}</span>
            </button>
          )}
        </div>

        <div className="sheet-scroll-area">
          {query.trim().length >= 2 && (
            <div className="sheet-section">
              <div className="sheet-section-title">Resultados de búsqueda</div>
              {results.length === 0 && !searching ? (
                <div className="dropdown-empty">No se encontraron localidades para "{query}".</div>
              ) : (
                results.map((loc, i) => (
                  <button
                    key={`${loc.latitude}-${loc.longitude}-${i}`}
                    type="button"
                    className="dropdown-item sheet-result-item"
                    onClick={() => {
                      triggerHaptic('light');
                      onSelectLocation(loc);
                      onClose();
                    }}
                  >
                    <MapPin size={16} className="text-sky" />
                    <div className="dropdown-item-text">
                      <strong>{loc.name}</strong>
                      <span>{[loc.admin1, loc.country].filter(Boolean).join(', ')}</span>
                    </div>
                    <span className="dropdown-meta mono">
                      {loc.elevation != null ? `${Math.round(loc.elevation)} m` : `${loc.latitude.toFixed(2)}°`}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="sheet-section">
            <div className="sheet-section-title">Zonas favoritas ({savedLocations.length})</div>
            {savedLocations.length === 0 ? (
              <div className="dropdown-empty">
                Aún no tienes zonas guardadas. Toca "Guardar zona" para tener acceso rápido con un toque.
              </div>
            ) : (
              savedLocations.map((loc, idx) => {
                const snap = loadCachedWeather(loc)?.forecast?.current;
                return (
                  <div key={`${loc.latitude}-${loc.longitude}-${idx}`} className="saved-row sheet-saved-row">
                    <button
                      type="button"
                      className="saved-select-btn"
                      onClick={() => {
                        triggerHaptic('light');
                        onSelectLocation({ ...loc, source: 'saved' });
                        onClose();
                      }}
                    >
                      <MapPin size={15} className="text-sky" />
                      <span className="saved-name-col">
                        <strong>{loc.name}</strong>
                        {loc.country ? ` · ${loc.country}` : ''}
                      </span>
                      {snap && (
                        <span className="saved-mini-wx mono">
                          <WeatherIcon code={snap.weather_code} isDay={snap.is_day} size={18} />
                          <strong>{formatTemp(snap.temperature_2m, units, 0)}</strong>
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-btn-danger"
                      title="Eliminar de favoritas"
                      onClick={() => {
                        triggerHaptic('light');
                        onRemoveSavedLocation(loc);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LocationSearchModal;
